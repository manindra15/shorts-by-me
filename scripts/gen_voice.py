import asyncio
import os
import json
import re
import subprocess
import edge_tts

VOICE = "en-US-ChristopherNeural"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUTPUT_DIR = os.path.join(ROOT, "voice")
MP3_FILE = os.path.join(OUTPUT_DIR, "voice_raw.mp3")
WAV_FILE = os.path.join(OUTPUT_DIR, "voice.wav")
WORDS_FILE = os.path.join(OUTPUT_DIR, "words.json")

SCRIPT_TEXT = (
    "A Boeing 777 weighs 350 tonnes, and 270 kilograms of that is just paint. "
    "In the 1950s, some planes were painted dark and looked sleek on the tarmac. "
    "But in direct sun, the aluminium skin hit seventy degrees. "
    "Metal expands, rivets loosen, and fatigue cracks early. "
    "White reflects ninety percent of sunlight, keeping the plane thirty degrees cooler. "
    "Fewer stress fractures, and longer between inspections. "
    "Luckily, white has a second trick. "
    "Every scratch, oil streak, and dent shows up instantly in one walk-around. "
    "On a dark plane, you would need a torch. "
    "So the whole industry quietly agreed, not by regulation, just by maths. "
    "The cheapest colour to own turned out to be no colour at all."
)


async def generate():
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    c = edge_tts.Communicate(SCRIPT_TEXT, VOICE, rate="+38%")

    sentences = []
    audio_data = bytearray()

    async for chunk in c.stream():
        if chunk["type"] == "audio":
            audio_data.extend(chunk["data"])
        elif chunk["type"] == "SentenceBoundary":
            s = chunk["offset"] / 1e7
            e = (chunk["offset"] + chunk["duration"]) / 1e7
            txt = chunk["text"]
            sentences.append({"s": s, "e": e, "text": txt})

    with open(MP3_FILE, "wb") as f:
        f.write(audio_data)

    subprocess.run([
        "ffmpeg", "-y", "-i", MP3_FILE,
        "-ar", "48000", "-ac", "2", WAV_FILE
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    words = []
    for sent in sentences:
        s_time = sent["s"]
        e_time = sent["e"]
        raw_words = [w for w in sent["text"].split() if w]
        if not raw_words:
            continue
        total_chars = sum(len(w) for w in raw_words)
        duration = e_time - s_time
        curr = s_time
        for w in raw_words:
            w_dur = max(0.10, duration * (len(w) / total_chars))
            w_end = min(e_time, curr + w_dur)
            clean_w = re.sub(r'^[^\w]+|[^\w]+$', '', w)
            words.append({
                "w": clean_w,
                "s": round(curr, 3),
                "e": round(w_end, 3)
            })
            curr = w_end

    with open(WORDS_FILE, "w", encoding="utf-8") as f:
        json.dump(words, f, indent=2)

    if os.path.exists(MP3_FILE):
        os.remove(MP3_FILE)

    print(f"Generated {len(words)} words in {sentences[-1]['e']:.2f}s.")
    print("Target: ~36s-39s for 40s short.")


if __name__ == "__main__":
    asyncio.run(generate())
