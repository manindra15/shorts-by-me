// Whiteplanes world: open tarmac apron, sky, distant town silhouette.
// No bridge geometry. Reuses the bridge World class's sky/light/cast machinery.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Batch, V, lam, buildTown, Kit, Ray, kitClone } from "./build";
import { grassHD, cobbleHD, cloudHD } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, SIGN_AT } from "./cast";
import {
  FPS, GND, SHOTS, camAt, bridgeState, V3, FOREGROUND, ShotDef,
} from "./story";

// Minimal kit — no bridge props needed, just the cart for the foreground
const KIT_NAMES = ["cart", "tree_oak", "tree_default", "plant_bushLarge", "plant_bushDetailed"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KIT_NAMES.map((n) =>
      loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`))
        .then((g) => [n, g.scene] as const)
        .catch(() => [n, null] as const)
    )).then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};

/** every lens position across all shots (for sight-line culling if buildTown is used) */
const sightLines = (): Ray[] => {
  const out: Ray[] = [];
  for (const s of SHOTS) for (let f = s.a; f < s.b; f += 4) {
    const c = camAt(s.id, Math.max(0, f)), o = V(...c.pos), look = V(...c.look);
    const fw = look.clone().sub(o); fw.normalize();
    const rt = fw.clone().cross(V(0, 1, 0)).normalize(), up = rt.clone().cross(fw);
    const ty = Math.tan((c.fov * Math.PI) / 360), tx = ty * (9 / 16);
    for (const [sx, sy] of [[0, 0], [-0.6, 0], [0.6, 0], [0, 0.5]])
      out.push({ o, d: fw.clone().addScaledVector(rt, sx * tx).addScaledVector(up, sy * ty), len: fw.length(), core: sx === 0 && sy === 0 });
  }
  return out;
};

type Mats = Record<string, THREE.Material>;

/** Build a stylized cartoon 3D commercial airliner oriented along +X (nose at -X, tail at +X) */
function buildAirliner(bodyColor: string, accentColor: string, showDamage = false, showHeat = false): THREE.Group {
  const g = new THREE.Group();
  const bodyM = twoTone(new THREE.MeshLambertMaterial({ color: bodyColor }));
  const wingM = twoTone(new THREE.MeshLambertMaterial({ color: bodyColor === "#f2f3f6" ? "#e2e5ec" : "#3b4154" }));
  const accentM = twoTone(new THREE.MeshLambertMaterial({ color: accentColor }));
  const darkM = twoTone(new THREE.MeshLambertMaterial({ color: "#222633" }));
  const gearM = twoTone(new THREE.MeshLambertMaterial({ color: "#555a66" }));

  const fy = 2.6; // fuselage centerline height

  // Fuselage cylinder along X
  const fuse = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 13.5, 20), bodyM);
  fuse.rotation.z = Math.PI / 2;
  fuse.position.set(0, fy, 0);
  fuse.castShadow = true; fuse.receiveShadow = true;
  g.add(fuse);

  // Nose cone (-X)
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1.55, 20, 14), bodyM);
  nose.scale.set(1.55, 1, 1);
  nose.position.set(-6.75, fy, 0);
  nose.castShadow = true; nose.receiveShadow = true;
  g.add(nose);

  // Tail cone (+X)
  const tailCone = new THREE.Mesh(new THREE.ConeGeometry(1.55, 4.2, 20), bodyM);
  tailCone.rotation.z = -Math.PI / 2;
  tailCone.position.set(8.85, fy + 0.25, 0);
  tailCone.castShadow = true; tailCone.receiveShadow = true;
  g.add(tailCone);

  // Cockpit windshield
  const cockpit = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.52, 1.8), darkM);
  cockpit.position.set(-7.1, fy + 0.65, 0);
  cockpit.rotation.z = 0.28;
  g.add(cockpit);

  // Passenger window strip (both sides)
  for (const sz of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.08), darkM);
      win.position.set(-4.4 + i * 1.05, fy + 0.35, sz * 1.53);
      g.add(win);
    }
  }

  // Swept main wings
  for (const sz of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.24, 8.2), wingM);
    wing.position.set(0.6, fy - 0.55, sz * 4.8);
    wing.rotation.y = sz * -0.26;
    wing.rotation.x = sz * -0.05;
    wing.castShadow = true; wing.receiveShadow = true;
    g.add(wing);

    // Wingtip winglet
    const tip = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 0.16), accentM);
    tip.position.set(1.65, fy + 0.1, sz * 8.8);
    tip.rotation.z = -0.18;
    tip.castShadow = true;
    g.add(tip);

    // Underwing jet engine
    const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.55, 2.3, 14), wingM);
    eng.rotation.z = Math.PI / 2;
    eng.position.set(-0.5, fy - 1.15, sz * 3.6);
    eng.castShadow = true;
    g.add(eng);

    const intake = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.2, 14), darkM);
    intake.rotation.z = Math.PI / 2;
    intake.position.set(-1.62, fy - 1.15, sz * 3.6);
    g.add(intake);
  }

  // Vertical tail fin
  const vfin = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.6, 0.24), accentM);
  vfin.position.set(8.2, fy + 2.3, 0);
  vfin.rotation.z = -0.32;
  vfin.castShadow = true; vfin.receiveShadow = true;
  g.add(vfin);

  // Horizontal tail stabilizers
  for (const sz of [-1, 1]) {
    const hstab = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.16, 3.0), wingM);
    hstab.position.set(8.6, fy + 0.45, sz * 1.7);
    hstab.rotation.y = sz * -0.25;
    hstab.castShadow = true;
    g.add(hstab);
  }

  // Landing gear (nose + 2 main)
  for (const [gx, gz, r] of [[-5.6, 0, 0.36], [0.6, -1.6, 0.46], [0.6, 1.6, 0.46]] as const) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, fy - 0.9, 8), gearM);
    strut.position.set(gx, (fy - 0.9) / 2 + 0.3, gz);
    strut.castShadow = true;
    g.add(strut);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.34, 12), darkM);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(gx, r, gz);
    wheel.castShadow = true;
    g.add(wheel);
  }

  // Inspection mark (oil streak / dent) visible on white fuselage in walk-around shot
  if (showDamage) {
    const markM = new THREE.MeshBasicMaterial({ color: "#3b2e26" });
    const scuff = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, 0.06), markM);
    scuff.position.set(-1.2, fy - 0.15, -1.56);
    scuff.rotation.z = -0.15;
    scuff.layers.set(NOINK);
    g.add(scuff);
  }

  // Thermal stress / rivet highlight on dark fuselage (shot 3)
  if (showHeat) {
    const heatM = new THREE.MeshBasicMaterial({ color: "#e85d2a" });
    const seam = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.06), heatM);
    seam.position.set(-0.5, fy + 0.1, -1.56);
    seam.layers.set(NOINK);
    g.add(seam);
  }

  return g;
}

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight;
  private sun: THREE.DirectionalLight;
  private sky: THREE.Mesh;
  private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#b8d0ec", 40, 400);
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private fgs: { o: THREE.Object3D; a: number; b: number }[] = [];
  private darkPlane: THREE.Group;
  private whitePlane: THREE.Group;
  private fleetPlanes: THREE.Group[] = [];
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4();
  private v = new THREE.Vector3();
  private sph = new THREE.Sphere();
  // swing stub (cast.ts references it)
  private swing: Actor;

  constructor(kit: Kit) {
    const R = this.root, M: Mats = {};

    // ---- sky ----
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: {
        c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() },
        c2: { value: new THREE.Color() }, c3: { value: new THREE.Color() },
        c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() },
      },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);

    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048);
    R.add(this.hemi, this.sun, this.sun.target);

    this.cloudMaps = {
      day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)),
      golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)),
    };
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.5, d = 580 + (i % 3) * 70;
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false })
      );
      const w = 120 + (i % 4) * 25;
      m.position.set(Math.cos(a) * d, 100 + (i % 4) * 30, Math.sin(a) * d);
      m.scale.set(w, w / 2, 1); m.layers.set(NOINK);
      this.clouds.push(m); R.add(m);
    }

    // ---- tarmac ground ----
    const b = new Batch();
    M.tarmac = lam("tarmac", () => ({ color: "#4a4a52" }));     // dark asphalt
    M.line   = lam("line",   () => ({ color: "#e8e0c8" }));     // apron markings
    M.grass  = lam("grassHD", () => ({ map: grassHD() }));

    // Ground plane (tarmac) — large enough to cover all cameras
    const tarmacG = new THREE.PlaneGeometry(400, 400); tarmacG.rotateX(-Math.PI / 2);
    b.add(tarmacG, M.tarmac, new THREE.Matrix4().makeTranslation(0, GND, 0));

    // Grass beyond the apron edge (z > 20 and z < -20)
    for (const s of [-1, 1]) {
      const g = new THREE.PlaneGeometry(400, 180); g.rotateX(-Math.PI / 2);
      b.add(g, M.grass, new THREE.Matrix4().makeTranslation(0, GND + 0.01, s * 110));
    }

    // Simple apron runway lines
    for (let i = -6; i <= 6; i++) {
      const stripe = new THREE.PlaneGeometry(0.3, 30); stripe.rotateX(-Math.PI / 2);
      b.add(stripe, M.line, new THREE.Matrix4().makeTranslation(i * 4, GND + 0.005, 0));
    }

    b.build(R);
    // Distant town silhouette (uses same buildTown, sight-line culled)
    buildTown(R, kit, sightLines());

    // Near foreground objects (cart during walk-around)
    for (const fg of FOREGROUND) {
      const o = kitClone(kit, fg.kit, fg.s ?? 1);
      if (!o) continue;
      o.position.set(...fg.pos); o.rotation.y = fg.yaw ?? 0; o.visible = false;
      this.fgs.push({ o, a: fg.a, b: fg.b }); R.add(o);
    }

    // Swing stub (never shown, satisfies cast.ts)
    this.swing = new Actor(R);
    this.swing.mesh.visible = false;

    // ---- 3D Airliners ----
    // Dark 1950s plane (shots 1-3)
    this.darkPlane = buildAirliner("#2b3040", "#c44536", false, true);
    this.darkPlane.position.set(0, GND, 3.5);
    R.add(this.darkPlane);

    // Hero white commercial plane (shots 4-8) with inspection scuff mark
    this.whitePlane = buildAirliner("#f2f3f6", "#2a62b5", true, false);
    this.whitePlane.position.set(0, GND, 3.5);
    this.whitePlane.visible = false;
    R.add(this.whitePlane);

    // Background white fleet on the golden-hour apron (shots 7-8)
    for (const [fx, fz, fyaw] of [[-24, 20, 0.25], [24, 24, -0.35]] as const) {
      const fp = buildAirliner("#f2f3f6", "#d23b3b", false, false);
      fp.position.set(fx, GND, fz);
      fp.rotation.y = fyaw;
      fp.visible = false;
      this.fleetPlanes.push(fp);
      R.add(fp);
    }
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id); if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const ss = s as ShotDef & { sunAz?: number; sunEl?: number };
    const az = THREE.MathUtils.degToRad(ss.sunAz ?? L.az), el = THREE.MathUtils.degToRad(ss.sunEl ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v); return v;
  }

  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], b = bridgeState(id, t), L = LIGHTS[s.light];
    const K = LOOK[s.light];

    // Camera
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);

    // Light
    const sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    const Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term;
    TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);

    // Sky + fog
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg: number) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;

    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
    }

    // Foreground objects
    for (const g of this.fgs) g.o.visible = f >= g.a && f < g.b && g.a < s.b && g.b > s.a;

    // Airliners visibility per shot
    this.darkPlane.visible = id <= 3;
    this.whitePlane.visible = id >= 4;
    for (const fp of this.fleetPlanes) fp.visible = id >= 7;

    // Cast
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, b, { pos: cam.position, right });

    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint);
      a.mesh.castShadow = L.actorShadow;
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    this.swing.mesh.visible = false;

    let fi = 0;
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft); e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (let i = 0; i < ai; i++) this.actors[i].bind();
    for (let i = 0; i < fi; i++) this.fxs[i].bind();
    return focus;
  }
}
