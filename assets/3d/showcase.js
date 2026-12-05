// 하드웨어 3D 영상: 패드 → 큐브 → 도크 → 도크에 넣기 → 패드에 얹기를 한 화면에서 차례로 돌린다.
// 섹션이 화면에 가까워질 때 three.js와 STL(assets/3d/models.js, 2.3 MB)을 불러온다.
(() => {
const box = document.getElementById("show");
if (!box) return;
const load = src => new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
const io = new IntersectionObserver(es => {
  if (!es.some(e => e.isIntersecting)) return;
  io.disconnect();
  load("https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js")
    .then(() => Promise.all([load("https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/STLLoader.js"), load("assets/3d/models.js")]))
    .then(start)
    .catch(() => { box.classList.add("fail"); box.querySelector(".sload").textContent = "3D를 불러오지 못했어요. 새로고침해 보세요."; });
}, { rootMargin: "400px 0px" });
io.observe(box);

function start() {
// 좌표(mm): 책상 z=0, 물체 가운데 x=y=0, 카메라는 -y 쪽(앞)에서 본다
const SHOTS = [
  { id: "pad", title: "패드", sub: "222 × 147 × 35.4 mm", dur: 6 },
  { id: "cube", title: "큐브", sub: "35.8 mm 정육면체", dur: 5 },
  { id: "dock", title: "도크", sub: "143.8 × 112.8 mm · 6칸", dur: 6 },
  { id: "dockin", title: "큐브를 도크에 넣기", sub: "칸에 넣으면 눈을 감고 꺼짐", dur: 6 },
  { id: "padon", title: "큐브를 패드에 얹기", sub: "올리면 깨어나 눈이 초록색, 둘레에 빛이 켜짐", dur: 6, wide: true },
];
// 겉면: 무광 검정 락카
const LACQUER = 0x1b1c1f, ABS_PAD = LACQUER, ABS_CUBE = LACQUER, ABS_DOCK = LACQUER;
const BLUE = new THREE.Color(0x2f7bff), WHITE = new THREE.Color(0xeef4ff), LED_OFF = new THREE.Color(0x56534e);
const CYAN = new THREE.Color(0x4cf2e8), PURPLE = new THREE.Color(0xb48cff), PAD_OFF = new THREE.Color(0x2b313a);

const loader = new THREE.STLLoader(), geoCache = {};
function geo(k) {
  if (geoCache[k]) return geoCache[k];
  const s = atob(window.M[k]), u = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  const g = loader.parse(u.buffer); g.computeVertexNormals(); return (geoCache[k] = g);
}
const mat = (c, r = 0.55) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0.05, side: THREE.DoubleSide, envMapIntensity: 0.35 });
// 아크릴: 거의 투명하지만 위 조명 · 창문이 비쳐 판이 있는 게 보이게
const acrylic = () => new THREE.MeshPhysicalMaterial({ color: 0x0c1016, roughness: 0.02, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, reflectivity: 0.9,
  transparent: true, opacity: 0.2, envMapIntensity: 2.6, depthWrite: false });
// 아크릴 판 테두리: 잘린 면이 빛을 받아 밝게 보이는 선
function acrylicEdge(geo) { return new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0xdfe9f5, transparent: true, opacity: 0.45 })); }
// 아크릴 윗면 광택: 비스듬한 빛 띠. 물체가 돌아도 띠는 카메라 쪽에 머물게 update에서 반대로 돌린다
const glossTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 512; const x = c.getContext("2d");
  const band = (a, w, k) => { const g = x.createLinearGradient(0, 512, 512, 0); g.addColorStop(Math.max(0, a - w), "rgba(255,255,255,0)"); g.addColorStop(a, `rgba(255,255,255,${k})`); g.addColorStop(Math.min(1, a + w), "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 512, 512); };
  band(0.36, 0.13, 0.55); band(0.58, 0.05, 0.4); band(0.75, 0.2, 0.18);
  const t = new THREE.CanvasTexture(c); t.center.set(0.5, 0.5); return t; })();
const GLOSS = [];
function gloss(w, d, k) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: glossTex.clone(), transparent: true, opacity: k, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.material.map.needsUpdate = true; m.renderOrder = 3; GLOSS.push(m); return m;
}
// 창 가장자리: 아크릴 윗면이 턱 아래로 들어가는 선
function rim(w, d, color = 0xcfdae8, k = 0.5) { const h = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2], [-w / 2, -d / 2]];
  return new THREE.Line(new THREE.BufferGeometry().setFromPoints(h.map(([x, y]) => new THREE.Vector3(x, y, 0))), new THREE.LineBasicMaterial({ color, transparent: true, opacity: k })); }
// 반사용 주변 환경: 밝은 천장과 소프트박스 두 개
function envFor(renderer) {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 512; const x = c.getContext("2d");
  const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, "#f4f7fb"); g.addColorStop(0.48, "#c9d1dc"); g.addColorStop(0.52, "#5d6672"); g.addColorStop(1, "#2a2f36");
  x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
  x.fillStyle = "#ffffff"; x.fillRect(120, 70, 220, 120); x.fillRect(600, 40, 330, 90); x.fillRect(430, 150, 60, 80);
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.encoding = THREE.sRGBEncoding;
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromEquirectangular(t).texture; pm.dispose(); t.dispose(); return env;
}
function radial(stops) { const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d");
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [o, s] of stops) g.addColorStop(o, s); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); }
const glowTex = radial([[0, "rgba(255,255,255,0.95)"], [1, "rgba(255,255,255,0)"]]);
const shadowTex = radial([[0, "rgba(0,0,0,0.26)"], [0.5, "rgba(0,0,0,0.14)"], [1, "rgba(0,0,0,0)"]]);
function shadow(w, d) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })); m.position.z = 0.05; return m; }
// LED 한 칸: 칩 + 빛 번짐. set(색, 세기 0~1)
function led(size, off, glowSize) {
  const g = new THREE.Group();
  const chip = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ color: off.clone() }));
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(glowSize, glowSize), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.position.z = 0.05; g.add(chip, halo);
  g.userData.set = (c, k) => { chip.material.color.copy(off).lerp(c, k); halo.material.color.copy(c); halo.material.opacity = 0.6 * k; };
  return g;
}

// 큐브 눈: 펌웨어 CubeSpace-Firmware/cube_fw/eyes.h 의 EYE_ART · pose() · rgb()를 옮겼다. 맨 윗줄이 큐브 뒤쪽
const ART = {
  Dark: [],
  Round: ["........", "........", ".##..##.", ".##..##.", ".##..##."],
  Wide: ["........", "........", ".##..##.", ".##..##.", ".##..##."],
  Happy: ["........", "........", "..#..#..", ".##..##.", ".#....#."],
  Blink: ["........", "........", "........", "........", ".##..##."],
  Sleeping: ["........", "........", "........", "........", ".##..##."],
  HalfLidded: ["........", "........", "........", ".##..##.", "..#..#.."],
  Low: ["........", "........", "........", ".##..##.", ".##..##."],
};
const EYE = { ready: 0x48e66d, offline: 0x4589ff, docking: 0xe1b5ff, waking: 0xffc395 }; // rgb(): 초록 연결 · 파랑 무선 없음 · 연보라 도크 · 깨어남
const SPARK = new THREE.Color(0xffffff);
// 상태별 눈 모양: [모양, 색, 밝기 0~1, 위아래 이동]
const LOOK = {
  ready: ms => { const p = ms % 4200; return [p < 3860 ? "Round" : p < 3940 ? "HalfLidded" : p < 4090 ? "Blink" : "HalfLidded", EYE.ready, 1, 0]; },
  offline: ms => { const p = ms % 2410; return [p < 2160 ? "Low" : p < 2230 ? "Blink" : p < 2330 ? "Dark" : "Blink", EYE.offline, 200 / 255, 0]; },
  docking: ms => ms >= 1500 ? ["Dark", 0, 0, 0] : [ms < 300 ? "Round" : ms < 650 ? "HalfLidded" : "Sleeping", EYE.docking, 1 - ms / 1500, 0],
  waking: ms => [ms < 115 ? "Sleeping" : ms < 225 ? "HalfLidded" : ms < 535 ? "Wide" : "Happy", EYE.waking, 1, ms >= 225 && ms < 535 ? -1 : 0],
  dark: () => ["Dark", 0, 0, 0],
  lifted: ms => { const p = ms % 2410; return [p < 2160 ? "Low" : p < 2230 ? "Blink" : p < 2330 ? "Dark" : "Blink", EYE.ready, 1, 0]; },
};
function makeCube() {
  const root = new THREE.Group(), g = new THREE.Group(); g.position.set(-17.9, -17.9, 0); root.add(g);
  const m = mat(ABS_CUBE, 0.92);
  g.add(new THREE.Mesh(geo("cubeLid"), m), new THREE.Mesh(geo("cubeBody"), m));
  const base = new THREE.Mesh(new THREE.PlaneGeometry(29, 29), new THREE.MeshBasicMaterial({ color: 0x0b0c0e })); base.position.set(17.9, 17.9, 31.8); g.add(base);
  const leds = [];
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const l = led(2.3, LED_OFF, 6); l.position.set(17.9 + (i - 3.5) * 3.1, 17.9 + (j - 3.5) * 3.1, 31.85); g.add(l); leds.push(l); }
  const gg = new THREE.BoxGeometry(29, 29, 2), glass = new THREE.Mesh(gg, acrylic());
  glass.position.set(17.9, 17.9, 34); glass.renderOrder = 2; g.add(glass);
  const gl = gloss(29, 29, 0.42); gl.position.set(17.9, 17.9, 35.05); g.add(gl);
  const rl = rim(28.6, 28.6, 0xcfdae8, 0.55); rl.position.set(17.9, 17.9, 35.06); g.add(rl);
  // look(상태, 그 상태가 된 뒤 ms). 두 줄 이상인 눈은 맨 윗줄 왼쪽 칸이 흰색(sparkle)
  const col = new THREE.Color();
  root.userData.look = (state, ms) => {
    const [art, hex, k, dy] = LOOK[state](Math.max(0, ms)); for (const l of leds) l.userData.set(LED_OFF, 0);
    const rows = ART[art]; col.setHex(hex || 0);
    for (let half = 0; half < 2; half++) {
      const cells = []; rows.forEach((r, row) => { for (let c = half * 4; c < half * 4 + 4; c++) if (r[c] === "#") cells.push([row + dy, c]); });
      const tall = cells.length && cells[cells.length - 1][0] > cells[0][0];
      cells.forEach(([row, c], n) => { if (row >= 0 && row < 8) leds[(7 - row) * 8 + c].userData.set(n === 0 && tall ? SPARK : col, k); });
    }
  };
  root.userData.look("ready", 0);
  return root;
}

// 패드: 덮개 + 바닥판 + 고무발 + 뒤 벽 버튼, 아크릴 아래 LED 24 × 16
const PW = 222, PD = 147, PAD_TOP = 34.2; // 아크릴 윗면(책상 기준, 고무발 3 mm 포함)
function makePad() {
  const root = new THREE.Group(), g = new THREE.Group(); g.position.set(-PW / 2, -PD / 2, 3); root.add(g);
  const m = mat(ABS_PAD, 0.92);
  const cover = new THREE.Mesh(geo("padCover"), m); cover.position.z = 3; g.add(cover, new THREE.Mesh(geo("padPlate"), m));
  for (const [x, y] of [[20, 20], [PW - 20, 20], [PW - 20, PD - 20], [20, PD - 20]]) {
    const c = new THREE.CylinderGeometry(6, 6, 5, 24); c.rotateX(Math.PI / 2); const f = new THREE.Mesh(c, mat(0x15181c, 0.9)); f.position.set(x, y, -0.5); g.add(f);
  }
  { const b = new THREE.Mesh(geo("btn"), mat(LACQUER, 0.92)); b.rotation.y = Math.PI / 2; b.position.set(PD - 6.5, -188, 15.1);
    const s = new THREE.Group(); s.rotation.z = Math.PI / 2; s.add(b); g.add(s); }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(215, 140), mat(0x0e1014, 0.9)); floor.position.set(PW / 2, PD / 2, 26); g.add(floor);
  const leds = [];
  for (let j = 0; j < 16; j++) for (let i = 0; i < 24; i++) {
    const l = led(3, PAD_OFF, 11); l.position.set(19 + 8 * i, 13.5 + 8 * j, 26.1); l.userData.xy = [19 + 8 * i - PW / 2, 13.5 + 8 * j - PD / 2]; g.add(l); leds.push(l);
  }
  const ag = new THREE.BoxGeometry(215, 140, 5), acr = new THREE.Mesh(ag, acrylic());
  acr.position.set(PW / 2, PD / 2, 28.7); acr.renderOrder = 2; g.add(acr);
  const gl = gloss(215, 140, 0.3); gl.position.set(PW / 2, PD / 2, 31.25); g.add(gl);
  const rl = rim(198.6, 131.6); rl.position.set(PW / 2, PD / 2, 31.26); g.add(rl);
  root.add(shadow(340, 260));
  // 큐브 둘레 한 줄(가운데에서 24 mm)의 LED를 켠다
  root.userData.ring = (cx, cy, c, k) => { for (const l of leds) { const dx = Math.abs(l.userData.xy[0] - cx), dy = Math.abs(l.userData.xy[1] - cy);
    if (dx <= 24.5 && dy <= 24.5 && (dx > 20 || dy > 20)) l.userData.set(c, k); } };
  root.userData.clear = () => { for (const l of leds) l.userData.set(PAD_OFF, 0); };
  return root;
}

// 도크: 바닥판 + 아래 · 위 조각, 큐브 칸 3 × 2
const DW = 143.8, DD = 112.8, DOCK_FLOOR = 12; // 칸 바닥(책상 기준)
const POCKETS = []; for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) POCKETS.push([28.3 + c * 43.6 - DW / 2, 28.3 + r * 43.6 - DD / 2]);
function makeDock() {
  const root = new THREE.Group(), g = new THREE.Group(); g.position.set(-DW / 2, -DD / 2, 3); root.add(g);
  const m = mat(ABS_DOCK, 0.92);
  const cv = new THREE.Mesh(geo("dockCover"), m); cv.position.z = -3; g.add(cv, new THREE.Mesh(geo("dockLower"), m), new THREE.Mesh(geo("dockUpper"), m));
  root.add(shadow(240, 200));
  return root;
}

// 떨어지는 큐브 밑 그림자: 가까울수록 진하고 작다
function dropShadow(z) { const m = shadow(64, 64); m.position.z = z + 0.2; m.userData.at = (x, y, h) => { m.position.x = x; m.position.y = y; const k = clamp01(1 - h / 90); m.material.opacity = 0.25 + 0.75 * k; m.scale.setScalar(1.5 - 0.5 * k); }; return m; }
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = t => Math.min(1, Math.max(0, t));
const seg = (u, a, b) => ease(clamp01((u - a) / (b - a)));

// 장면마다 { scene, camera, update(u) }. u는 0~1 한 바퀴
function build(id, renderer) {
  GLOSS.length = 0;
  const r = build0(id, renderer), gl = GLOSS.slice(), up = r.update;
  r.update = u => { up(u); for (const m of gl) { let a = 0; for (let o = m.parent; o; o = o.parent) a += o.rotation.z; m.material.map.rotation = a; } };
  return r;
}
function build0(id, renderer) {
  const scene = new THREE.Scene(); scene.environment = envFor(renderer);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x6b7584, 0.7); scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffffff, 0.9); key.position.set(-220, -320, 480); scene.add(key);
  const rim = new THREE.DirectionalLight(0xbfd4ff, 0.5); rim.position.set(300, 300, 200); scene.add(rim);
  // 어두운 판: 검은 물체가 배경에 묻히지 않게 전체를 밝히고 뒤에서 윤곽 빛을 세게 준다
  const back = new THREE.DirectionalLight(0xdfe8ff, 0); back.position.set(0, 400, 120); scene.add(back);
  scene.userData.theme = dark => { hemi.intensity = dark ? 1.0 : 0.7; key.intensity = dark ? 1.05 : 0.9; rim.intensity = dark ? 1.2 : 0.5; back.intensity = dark ? 1.0 : 0; };
  const camera = new THREE.PerspectiveCamera(26, 4 / 3, 1, 5000); camera.up.set(0, 0, 1);
  const turn = new THREE.Group(); scene.add(turn);
  const look = (x, y, z, tz) => { camera.position.set(x, y, z); camera.lookAt(0, 0, tz); };
  const spin = u => { turn.rotation.z = u * Math.PI * 2; };
  if (id === "pad") {
    const pad = makePad(); turn.add(pad); pad.userData.ring(-52, -4, PURPLE, 1); pad.userData.ring(36, 4, CYAN, 1);
    look(0, -405, 483, 8); return { scene, camera, update: spin };
  }
  if (id === "cube") {
    const cube = makeCube(); turn.add(cube, shadow(80, 80));
    look(0, -120, 142, 14); return { scene, camera, update: u => { spin(u); cube.userData.look("ready", u * 10000); } };
  }
  if (id === "dock") {
    turn.add(makeDock());
    look(0, -243, 290, 6); return { scene, camera, update: spin };
  }
  if (id === "dockin") {
    turn.add(makeDock());
    for (const i of [0, 3, 4, 5]) { const c = makeCube(); c.position.set(...POCKETS[i], DOCK_FLOOR); c.userData.look("dark", 0); turn.add(c); }
    const cube = makeCube(); turn.add(cube);
    const [tx, ty] = POCKETS[1], sh = dropShadow(DOCK_FLOOR); turn.add(sh);
    look(0, -260, 335, 20);
    return { scene, camera, update: u => {
      turn.rotation.z = -0.35 + 0.18 * Math.sin(u * Math.PI * 2);
      // 위에서 내려와 칸에 들어가고, 잠시 뒤 다시 들어 올린다
      const down = seg(u, 0.08, 0.42), up = seg(u, 0.78, 0.98);
      const h = 70 * (1 - down) + 70 * up; cube.position.set(tx, ty, DOCK_FLOOR + h); sh.userData.at(tx, ty, h);
      // 들고 있을 땐 파란 낮은 눈, 칸에 닿으면 연보라로 감고 꺼진다. 다시 들어도 꺼진 채(패드에 올려야 켜짐)
      const ms = u * 6000;
      cube.userData.look(u < 0.42 ? "offline" : u < 0.78 ? "docking" : "dark", u < 0.42 ? ms : ms - 0.42 * 6000);
    } };
  }
  if (id === "padon") {
    const pad = makePad(); turn.add(pad);
    const ox = -60, oy = 28, cx = 36, cy = -28;
    const other = makeCube(); other.position.set(ox, oy, PAD_TOP); turn.add(other);
    other.userData.phase = 1700;
    const cube = makeCube(), sh = dropShadow(PAD_TOP); turn.add(cube, sh);
    camera.fov = 22; look(0, -372, 496, 22);
    return { scene, camera, update: u => {
      turn.rotation.z = -0.15 + 0.12 * Math.sin(u * Math.PI * 2);
      const down = seg(u, 0.08, 0.4), up = seg(u, 0.8, 0.98);
      const h = 80 * (1 - down) + 80 * up; cube.position.set(cx, cy, PAD_TOP + h); sh.userData.at(cx, cy, h);
      const on = clamp01((u - 0.4) / 0.08) * (1 - clamp01((u - 0.78) / 0.04));
      pad.userData.clear(); pad.userData.ring(ox, oy, PURPLE, 1); pad.userData.ring(cx, cy, CYAN, on);
      // 도크에서 꺼진 채 와서, 패드에 닿으면 깨어나(살구색) 초록 눈으로 깜빡인다. 들면 초록 낮은 눈
      const ms = u * 6000, land = 0.4 * 6000;
      other.userData.look("ready", ms + 1700);
      if (u < 0.4) cube.userData.look("dark", 0);
      else if (u < 0.8) cube.userData.look(ms - land < 900 ? "waking" : "ready", ms - land < 900 ? ms - land : ms - land - 900);
      else cube.userData.look("lifted", ms - 0.8 * 6000);
    } };
  }
}


const canvas = box.querySelector("canvas"), cap = box.querySelector(".scap"), dots = box.querySelector(".sdots");
dots.innerHTML = SHOTS.map(sh => `<button type="button" aria-label="${sh.title} 보기"><i></i></button>`).join("");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches, FADE = 0.45;
// 장면 끝에서 빨라지고 다음 장면 시작에서 다시 느려지게: 속도 1 + A·(e^(-p/W) + e^(-(1-p)/W))를 적분한 시간
const A = 12, W = 0.05, E = Math.exp(-1 / W);
const F = p => p + A * W * (1 - Math.exp(-p / W)) + A * W * (Math.exp(-(1 - p) / W) - E);
const warp = p => F(p) / F(1);
const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); r.setClearColor(0, 0); r.setPixelRatio(Math.min(devicePixelRatio, 2));
const scenes = SHOTS.map(sh => build(sh.id, r));
const root = document.documentElement, mq = matchMedia("(prefers-color-scheme: dark)");
const theme = () => { const d = root.dataset.theme ? root.dataset.theme === "dark" : mq.matches; for (const s of scenes) s.scene.userData.theme(d); if (still && cur >= 0) draw(cur, 1.2); };
theme(); mq.addEventListener("change", theme); new MutationObserver(theme).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
const total = SHOTS.reduce((a, sh) => a + sh.dur, 0);
// 물체 둘레에 여백을 두려고 조금 멀리서 본다
const ZOOM = 0.78;
const fit = () => { const w = box.clientWidth, h = box.clientHeight; r.setSize(w, h, false); for (const s of scenes) { s.camera.aspect = w / h; s.camera.zoom = ZOOM; s.camera.updateProjectionMatrix(); } if (still) draw(cur < 0 ? 0 : cur, 1.2); };
let cur = -1, seen = true, clock = 0, last = performance.now();
const starts = SHOTS.map((_, i) => SHOTS.slice(0, i).reduce((a, sh) => a + sh.dur, 0));
function draw(i, tt) {
  const sh = SHOTS[i], s = scenes[i];
  if (i !== cur) { cur = i; cap.querySelector("b").textContent = sh.title; cap.querySelector("span").textContent = sh.sub; [...dots.children].forEach((d, k) => { d.classList.toggle("on", k === i); d.setAttribute("aria-current", k === i); }); }
  const fade = still ? 1 : Math.min(1, tt / FADE, (sh.dur - tt) / FADE);
  canvas.style.opacity = cap.style.opacity = fade.toFixed(3);
  s.update(still ? 0.2 : warp(tt / sh.dur)); r.render(s.scene, s.camera);
}
new ResizeObserver(fit).observe(box); fit();
box.classList.add("ready");
// 직접 넘기기: 이전 · 다음 버튼, 점, 좌우 화살표 키. 넘긴 장면의 처음부터 이어서 돈다
const go = i => { i = (i + SHOTS.length) % SHOTS.length; clock = starts[i]; if (still) draw(i, 1.2); };
box.querySelector(".sprev").addEventListener("click", () => go(cur - 1));
box.querySelector(".snext").addEventListener("click", () => go(cur + 1));
[...dots.children].forEach((d, k) => d.addEventListener("click", () => go(k)));
box.addEventListener("keydown", e => { if (e.key === "ArrowLeft") { go(cur - 1); e.preventDefault(); } if (e.key === "ArrowRight") { go(cur + 1); e.preventDefault(); } });
if (still) return;
// 화면 밖이거나 탭이 가려지면 멈춘다(시간도 멈춰서 돌아오면 이어서)
new IntersectionObserver(es => { seen = es.some(e => e.isIntersecting); }).observe(box);
(function loop(t) {
  const dt = Math.min(0.1, (t - last) / 1000); last = t;
  if (seen && !document.hidden) {
    clock = (clock + dt) % total;
    let tt = clock, i = 0; while (tt >= SHOTS[i].dur) { tt -= SHOTS[i].dur; i++; }
    draw(i, tt);
  }
  requestAnimationFrame(loop);
})(last);
}
})();
