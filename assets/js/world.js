// omen · the world: an hourglass drawn in light behind every page. Ruby grains fall through it; the base pulses each time drand signs a round.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
const rng = s => () => (s = (s * 48271) % 2147483647) / 2147483647, lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function soft(col, a, p = 2.2){ const N = 128, c = document.createElement("canvas"); c.width = c.height = N; const x = c.getContext("2d"), g = x.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
  for (let i = 0; i <= 20; i++) { const t = i / 20; g.addColorStop(t, `rgba(${col},${(a * Math.pow(1 - t, p)).toFixed(4)})`); } x.fillStyle = g; x.fillRect(0, 0, N, N); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx; }
const NECK = .055, BULB = .62, HALF = 1.2;
const prof = y => { const top = y > HALF, u = top ? (2 * HALF - y) / HALF : y / HALF; return NECK + (BULB - NECK) * Math.pow(Math.max(0, Math.sin(Math.PI * (u * .75 + .25))), .9); };

export class World {
  constructor(cv, o){ o = o || {}; this.low = !!o.low; this.cv = cv;
    const R = this.R = new THREE.WebGLRenderer({ canvas: cv, antialias: !this.low, preserveDrawingBuffer: !!o.keep }); R.setPixelRatio(Math.min(devicePixelRatio || 1, this.low ? 1.25 : 2)); R.setClearColor(0x060307, 1); R.toneMapping = THREE.ACESFilmicToneMapping; R.outputColorSpace = THREE.SRGBColorSpace;
    const S = this.S = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(26, 1, .1, 100);
    const G = this.G = new THREE.Group(); G.rotation.y = .25; S.add(G); this.mats = [];
    const RUBY = new THREE.Color(3, .3, .75), PALE = new THREE.Color(2.4, 1.3, 1.6), GOLD = new THREE.Color(1.6, 1.15, .62);
    const lineM = (col, op) => { const m = new THREE.ShaderMaterial({ uniforms: { uC: { value: col }, uO: { value: op }, uK: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aT; varying float vF; varying float vT; void main(){ vT = aT; vec4 w = modelMatrix * vec4(position,1.); vec3 v = normalize(cameraPosition - w.xyz); vec3 n = normalize(vec3(w.x, 0., w.z) + 1e-5); vF = .25 + .75 * smoothstep(-.4, .6, dot(n, normalize(vec3(v.x, 0., v.z) + 1e-5))); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform vec3 uC; uniform float uO; uniform float uK; varying float vF; varying float vT; void main(){ if (vT > uK) discard; gl_FragColor = vec4(uC * vF * uO, 1.); }` }); this.mats.push(m); return m; };
    // lines carry aT: how far along they are, so the intro can draw them in
    const line = (pts, m) => { const g = new THREE.BufferGeometry().setFromPoints(pts), T = new Float32Array(pts.length); for (let i = 0; i < pts.length; i++) T[i] = i / (pts.length - 1); g.setAttribute("aT", new THREE.BufferAttribute(T, 1)); const l = new THREE.Line(g, m); G.add(l); return l; };
    const glassM = lineM(PALE, .22), ringM = lineM(PALE, .14), sil = lineM(PALE, .95), goldM = lineM(GOLD, .9); this.goldM = goldM;
    for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 2, pts = []; for (let i = 0; i <= 140; i++) { const y = .07 + i / 140 * (2 * HALF - .14), r = prof(y); pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); } line(pts, glassM); }
    for (const y of [.42, .95, 1.45, 1.98]) { const r = prof(y), pts = []; for (let i = 0; i <= 120; i++) { const a = i / 120 * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); } line(pts, ringM); }
    for (const sg of [-1, 1]) { const pts = []; for (let i = 0; i <= 200; i++) { const y = .07 + i / 200 * (2 * HALF - .14); pts.push(new THREE.Vector3(sg * prof(y), y, 0)); } const l = line(pts, sil); l.rotation.y = -G.rotation.y; }
    const ell = (y, r, m) => { const pts = []; for (let i = 0; i <= 160; i++) { const a = i / 160 * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); } return line(pts, m || goldM); };
    for (const y of [-.02, .02, 2 * HALF - .02, 2 * HALF + .02, 2 * HALF + .06]) ell(y, .8); ell(-.08, .82); ell(-.2, .84); ell(-.3, .88);
    this.pulseM = lineM(new THREE.Color(3, .8, 1.3), 0); this.pulse = ell(-.3, .88, this.pulseM);
    for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 + .5; line([new THREE.Vector3(Math.cos(a) * .72, 0, Math.sin(a) * .72), new THREE.Vector3(Math.cos(a) * .72, 2 * HALF, Math.sin(a) * .72)], goldM); }
    ell(HALF, NECK * 1.3);
    // sand: ruby dots; the stream moves
    const lvl = .42, top1 = HALF + .06 + lvl * (HALF - .2), pk = .07 + (1 - lvl) * .58, yb = .08 + pk * .45, rb = prof(yb) * .9; this.streamTop = HALF; this.streamBot = pk + .1;
    { const q = rng(7), P = [], C = [], N = this.low ? 6000 : 12000, add = (x, y, z, b) => { P.push(x, y, z); C.push(RUBY.r * b, RUBY.g * b, RUBY.b * b); };
      for (let i = 0; i < N; i++) { const a = q() * Math.PI * 2;
        if (i % 2) { const y = HALF + .07 + Math.pow(q(), .7) * (top1 - HALF - .07), rmax = prof(y) * .9, r = Math.sqrt(q()) * rmax; add(Math.cos(a) * r, y, Math.sin(a) * r, y > top1 - .012 || r > rmax * .96 ? 1 + q() * .6 : .45 + q() * .4); }
        else { const r = Math.sqrt(q()) * rb, h = yb + (pk - yb + .08) * Math.pow(1 - r / rb, .75), y = .09 + q() * (h - .09); add(Math.cos(a) * r, y, Math.sin(a) * r, y > h - .015 ? 1 + q() * .6 : .45 + q() * .4); } }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3));
      this.sandM = new THREE.PointsMaterial({ size: .026, map: soft("255,255,255", 1, 1.2), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }); G.add(new THREE.Points(g, this.sandM)); }
    { const q = rng(9), N = 220; this.grains = []; const P = new Float32Array(N * 3); for (let i = 0; i < N; i++) this.grains.push({ ph: q(), x: (q() - .5) * .012, z: (q() - .5) * .012, sp: .5 + q() * .5 });
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); this.streamG = g;
      this.streamM = new THREE.PointsMaterial({ size: .03, map: soft("255,190,210", 1, 1.2), color: new THREE.Color(2.6, .5, 1), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }); G.add(new THREE.Points(g, this.streamM)); }
    // the base band: the round it opens at
    { const c = document.createElement("canvas"); c.width = 4096; c.height = 96; this.bandC = c; this.bandT = new THREE.CanvasTexture(c); this.bandT.colorSpace = THREE.SRGBColorSpace;
      this.band = new THREE.Mesh(new THREE.CylinderGeometry(.83, .83, .09, 128, 1, true), new THREE.MeshBasicMaterial({ map: this.bandT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); this.band.position.y = -.14; G.add(this.band); this.setBand("SEALED · OPENS ON ITS ROUND · DRAND QUICKNET · "); }
    // behind: rings of time, a ruby glow, dust
    { this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft("170,20,70", .35), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); this.halo.position.set(0, 1.15, -2); this.halo.scale.setScalar(6.4); S.add(this.halo);
      this.ringsG = new THREE.Group(); this.ringsG.position.set(0, 1.15, -1.6); S.add(this.ringsG); this.ringM = new THREE.LineBasicMaterial({ color: new THREE.Color(.55, .1, .22), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
      for (const [r, n] of [[1.6, 60], [2.05, 0], [2.5, 120]]) { const pts = []; for (let i = 0; i <= 240; i++) { const a = i / 240 * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0)); } const g = new THREE.Group(); g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), this.ringM));
        for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, r0 = r - (k % 5 ? .035 : .07); g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(Math.cos(a) * r0, Math.sin(a) * r0, 0), new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0)]), this.ringM)); } g.userData.sp = n ? (r < 2 ? .02 : -.012) : 0; this.ringsG.add(g); }
      const q = rng(4), P = []; for (let i = 0; i < (this.low ? 220 : 460); i++) P.push((q() - .5) * 16, q() * 6 - 1.5, -3 - q() * 5); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
      this.dustM = new THREE.PointsMaterial({ size: .028, color: new THREE.Color(.9, .35, .5), map: soft("255,255,255", 1), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }); this.dust = new THREE.Points(g, this.dustM); S.add(this.dust);
      this.floorM = new THREE.MeshBasicMaterial({ map: soft("200,16,60", .35), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }); const f = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.floorM); f.rotation.x = -Math.PI / 2; f.position.y = -.32; f.scale.set(4.4, 2.6, 1); S.add(f); }
    this.states = { hero: { shift: .2, z: 8.6, y: 2.1, ry: .25, k: 1, dim: 0 }, right: { shift: .24, z: 9.4, y: 2.4, ry: .7, k: 1, dim: .25 }, left: { shift: -.24, z: 9.4, y: 2.4, ry: -.3, k: 1, dim: .25 },
      wide: { shift: 0, z: 12, y: 2.6, ry: .9, k: 1, dim: .65 }, close: { shift: 0, z: 7.6, y: 1.9, ry: .25, k: 1, dim: 0 }, seal: { shift: .26, z: 8.8, y: 2.2, ry: .1, k: 1, dim: .1 } };
    this.target = o.state || "hero"; const s0 = this.states[this.target]; this.st = Object.assign({}, s0); this.draw = o.intro ? 0 : 1; this.t0 = performance.now(); this.last = this.t0; this.pulseT = -9; this.fill = 0;
    this.C = new EffectComposer(R); this.C.addPass(new RenderPass(S, this.cam)); this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .75, .5, .55); if (!this.low) this.C.addPass(this.bloom); this.C.addPass(new OutputPass());
    this.resize(); addEventListener("resize", () => this.resize()); }
  setBand(txt){ const x = this.bandC.getContext("2d"); x.clearRect(0, 0, 4096, 96); x.font = "500 46px JB, monospace"; x.textBaseline = "middle"; let cx = 10; while (cx < 4096) { for (const ch of txt) { x.fillStyle = /[0-9]/.test(ch) ? "rgba(255,230,215,1)" : "rgba(233,190,140,.7)"; x.fillText(ch, cx, 50); cx += 29; } } this.bandT.needsUpdate = true; }
  go(n){ if (this.states[n]) this.target = n; }
  tick(){ this.pulseT = performance.now(); }
  flip(){ this.flipT = performance.now(); this.pulseT = this.flipT + 700; }
  resize(){ const w = innerWidth, h = innerHeight; this.R.setSize(w, h, false); this.C.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.w = w; this.h = h; if (this.bloom) this.bloom.resolution.set(w / 2, h / 2); }
  frame(now, mx, my){ now = now || performance.now(); const dt = Math.min(.05, (now - this.last) / 1000), t = (now - this.t0) / 1000; this.last = now; const S = this.states[this.target], st = this.st, k = 1 - Math.pow(.035, dt), mob = this.w <= 820;
    ["shift", "z", "y", "ry", "dim"].forEach(n => { st[n] = lerp(st[n], n === "shift" && mob ? 0 : S[n], k); });
    if (this.draw < 1) this.draw = Math.min(1, this.draw + dt / 2.6); const d = this.draw, dl = clamp(d * 1.15, 0, 1), ds = clamp((d - .45) / .55, 0, 1), vis = 1 - st.dim * .6;
    this.mats.forEach(m => { m.uniforms.uK.value = dl * 1.0001; }); this.sandM.opacity = ds * vis; this.streamM.opacity = ds * vis; this.band.material.opacity = ds * vis; this.halo.material.opacity = ds * (1 - st.dim * .4); this.ringM.opacity = .32 * ds; this.dustM.opacity = ds * .9; this.floorM.opacity = ds * vis;
    this.mats.forEach(m => { if (m !== this.pulseM) m.uniforms.uO.value = m.userData.o == null ? (m.userData.o = m.uniforms.uO.value) * vis : m.userData.o * vis; });
    const pk = Math.max(0, 1 - (now - this.pulseT) / 900); this.pulseM.uniforms.uO.value = pk * 1.4; this.pulse.scale.setScalar(1 + (1 - pk) * .25);
    const P = this.streamG.attributes.position.array; this.grains.forEach((g, i) => { const f = (g.ph + t * g.sp * .55) % 1; P[i * 3] = g.x * (1 + f * 2); P[i * 3 + 1] = lerp(this.streamTop, this.streamBot, f * f); P[i * 3 + 2] = g.z * (1 + f * 2); }); this.streamG.attributes.position.needsUpdate = true;
    this.ringsG.children.forEach(g => { g.rotation.z += g.userData.sp * dt; }); this.dust.rotation.y = Math.sin(t * .03) * .1; this.dust.position.y = Math.sin(t * .2) * .08;
    this.G.rotation.y = st.ry + t * .06 + (mx || 0) * .15; const fp = this.flipT ? clamp((now - this.flipT) / 1500, 0, 1) : 1, fe = fp < .5 ? 4 * fp * fp * fp : 1 - Math.pow(-2 * fp + 2, 3) / 2, fa = fe * Math.PI * 2, fc = 1.05; this.G.rotation.z = fa; const pv = (this._pv || (this._pv = new THREE.Vector3())).set(0, fc, 0).applyEuler(this.G.rotation); this.G.position.set(-pv.x, Math.sin(t * .5) * .03 + fc - pv.y, -pv.z);
    this.cam.position.set((mx || 0) * .3, st.y + (my || 0) * .15, st.z * (mob ? 1.3 : 1)); this.cam.lookAt(0, 1.05, 0); this.cam.setViewOffset(this.w, this.h, -st.shift * this.w, mob ? -this.h * .1 : 0, this.w, this.h);
    this.C.render(); }
  snapshot(){ this.C.render(); return this.cv.toDataURL("image/png"); } }
