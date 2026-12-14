// 하드웨어 3D 영상: 패드 → 큐브 → 도크 → 도크에 넣기 → 패드에 얹기를 한 화면에서 차례로 돌린다.
// 섹션이 화면에 가까워질 때 three.js와 STL(assets/3d/models.js, 2.3 MB)을 불러온다.
(() => {
const box = document.getElementById("show");
const assembly = document.getElementById("assemblyScroll");
const aiStage = document.querySelector(".ai-work-stage");
if (!box) return;
const load = src => new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
const io = new IntersectionObserver(es => {
  if (!es.some(e => e.isIntersecting)) return;
  io.disconnect();
  load("https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js")
    .then(() => Promise.all([load("https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/STLLoader.js"), load("assets/3d/models.js")]))
    .then(start)
    .catch(() => {
      box.classList.add("fail");
      box.querySelector(".sload").textContent = "3D를 불러오지 못했어요. 새로고침해 보세요.";
      if (assembly && !assembly.classList.contains("ready")) assemblyFailed();
    });
}, { rootMargin: "400px 0px" });
io.observe(box);
if (assembly) io.observe(assembly);
if (aiStage) io.observe(aiStage);
function assemblyFailed() {
  assembly.classList.add("failed");
  assembly.querySelector(".assembly-loading").textContent = "3D 장면을 불러오지 못했어요.";
}

function start() {
// 좌표(mm): 책상 z=0, 물체 가운데 x=y=0, 카메라는 -y 쪽(앞)에서 본다
const SHOTS = [
  { id: "pad", title: "패드", dur: 6 },
  { id: "cube", title: "큐브", dur: 5 },
  { id: "dock", title: "도크", dur: 6 },
  { id: "dockin", title: "큐브를 도크에 얹기", dur: 6 },
  { id: "padon", title: "큐브를 패드에 얹기", dur: 6 },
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
const acrylic = (reflection = 1) => new THREE.MeshPhysicalMaterial({ color: 0x0c1016, roughness: 0.02, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, reflectivity: 0.9 * reflection,
  transparent: true, opacity: 0.2, envMapIntensity: 2.6 * reflection, depthWrite: false });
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
function led(size, off, glowSize, glowOpacity = 0.6) {
  const g = new THREE.Group();
  const chip = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ color: off.clone() }));
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(glowSize, glowSize), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.position.z = 0.05; g.add(chip, halo);
  g.userData.set = (c, k) => { chip.material.color.copy(off).lerp(c, k); halo.material.color.copy(c); halo.material.opacity = glowOpacity * k; };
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
function makeCube({ glowSize = 6, glowOpacity, reflection, glossOpacity = 0.42 } = {}) {
  const root = new THREE.Group(), g = new THREE.Group(); g.position.set(-17.9, -17.9, 0); root.add(g);
  const m = mat(ABS_CUBE, 0.92);
  g.add(new THREE.Mesh(geo("cubeLid"), m), new THREE.Mesh(geo("cubeBody"), m));
  const base = new THREE.Mesh(new THREE.PlaneGeometry(29, 29), new THREE.MeshBasicMaterial({ color: 0x0b0c0e })); base.position.set(17.9, 17.9, 31.8); g.add(base);
  const leds = [];
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const l = led(2.3, LED_OFF, glowSize, glowOpacity); l.position.set(17.9 + (i - 3.5) * 3.1, 17.9 + (j - 3.5) * 3.1, 31.85); g.add(l); leds.push(l); }
  const gg = new THREE.BoxGeometry(29, 29, 2), glass = new THREE.Mesh(gg, acrylic(reflection));
  glass.position.set(17.9, 17.9, 34); glass.renderOrder = 2; g.add(glass);
  const gl = gloss(29, 29, glossOpacity); gl.position.set(17.9, 17.9, 35.05); g.add(gl);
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
  root.userData.icon = ({ palette, pixels }) => {
    for (let i = 0; i < pixels.length; i++) {
      const color = palette[Number(pixels[i]) - 1];
      leds[(7 - Math.floor(i / 8)) * 8 + (i % 8)].userData.set(color || LED_OFF, color ? 1 : 0);
    }
  };
  root.userData.look("ready", 0);
  return root;
}

// 패드: 덮개 + 바닥판 + 고무발 + 뒤 벽 버튼, 아크릴 아래 LED 24 × 16
const PW = 222, PD = 147, PAD_TOP = 34.2; // 아크릴 윗면(책상 기준, 고무발 3 mm 포함)
const PAD_COLS = 24, PAD_ROWS = 16;
const placements = [
  [],
  [[0, 0, PAD_COLS, PAD_ROWS]],
  [[0, 0, 12, PAD_ROWS], [12, 0, 12, PAD_ROWS]],
  [[0, 0, 12, PAD_ROWS], [12, 0, 12, 8], [12, 8, 12, 8]],
];
const AI_TAP_STARTS = [.65, 2.42];
const AI_STATUS_DELAY = .58;
const AI_WINDOW_DELAY = 1.07;
const AI_ZOOM_START = 4.25;
const AI_ZOOM_END = 5.89;
const splitLayout = divider => [
  [0, 0, divider, PAD_ROWS],
  [divider, 0, PAD_COLS - divider, 8],
  [divider, 8, PAD_COLS - divider, 8],
];
const placementColors = [PURPLE, CYAN, BLUE];
// CubeSpace-Application의 8×8 앱 도안. 순서는 모니터의 창 순서와 같다.
const placementIcons = [
  [["#2F80ED", "#1B5FB5"], ".....111 2...1111 22.11.11 .222..11 .222..11 22.11.11 2...1111 .....111"],
  [["#EA4335", "#FBBC05", "#34A853", "#4285F4", "#F2F2F2"], "..1111.. .111111. 33555511 33544522 33544522 33555522 .333222. ..3322.."],
  [["#FF0000", "#FFFFFF"], "........ .111111. 11121111 11122111 11122111 11121111 .111111. ........"],
].map(([palette, rows]) => ({ palette: palette.map(color => new THREE.Color(color)), pixels: rows.replace(/ /g, "") }));


function makePad({ glowSize = 11, glowOpacity, reflection, glossOpacity = 0.3 } = {}) {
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
  for (let j = 0; j < PAD_ROWS; j++) for (let i = 0; i < PAD_COLS; i++) {
    const l = led(3, PAD_OFF, glowSize, glowOpacity); l.position.set(19 + 8 * i, 13.5 + 8 * j, 26.1); l.userData.xy = [19 + 8 * i - PW / 2, 13.5 + 8 * j - PD / 2]; g.add(l); leds.push(l);
  }
  const ag = new THREE.BoxGeometry(215, 140, 5), acr = new THREE.Mesh(ag, acrylic(reflection));
  acr.position.set(PW / 2, PD / 2, 28.7); acr.renderOrder = 2; g.add(acr);
  const gl = gloss(215, 140, glossOpacity); gl.position.set(PW / 2, PD / 2, 31.25); g.add(gl);
  const rl = rim(198.6, 131.6); rl.position.set(PW / 2, PD / 2, 31.26); g.add(rl);
  root.add(shadow(340, 260));
  // 큐브 둘레 한 줄(가운데에서 24 mm)의 LED를 켠다
  root.userData.ring = (cx, cy, c, k) => { for (const l of leds) { const dx = Math.abs(l.userData.xy[0] - cx), dy = Math.abs(l.userData.xy[1] - cy);
    if (dx <= 24.5 && dy <= 24.5 && (dx > 20 || dy > 20)) l.userData.set(c, k); } };
  root.userData.chaseRing = (cx, cy, color) => {
    const ring = leds.flatMap(l => {
      const [x, y] = l.userData.xy;
      const dx = x - cx, dy = y - cy;
      const radius = Math.max(Math.abs(dx), Math.abs(dy));
      return radius >= 25 && radius <= 29 ? [{ l, turn: Math.atan2(dy, dx) / (2 * Math.PI) + .5 }] : [];
    });
    return (turn, strength) => ring.forEach(({ l, turn: angle }) => {
      const trail = (turn - angle + 1) % 1;
      l.userData.set(color, strength * (.18 + .82 * clamp01(1 - trail / .34)));
    });
  };
  root.userData.layout = regions => leds.forEach((l, index) => {
    const x = index % PAD_COLS, y = PAD_ROWS - 1 - Math.floor(index / PAD_COLS);
    const region = regions.findIndex(([left, top, width, height]) =>
      x >= left && x < left + width && y >= top && y < top + height &&
      (x === left || x === left + width - 1 || y === top || y === top + height - 1));
    l.userData.set(placementColors[region] || PAD_OFF, region < 0 ? 0 : 1);
  });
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
  r.update = u => { const state = up(u); for (const m of gl) { let a = 0; for (let o = m.parent; o; o = o.parent) a += o.rotation.z; m.material.map.rotation = a; } return state; };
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
  if (id === "assembly" || id === "ai-assembly") {
    const isAi = id === "ai-assembly";
    const pad = makePad({ glowSize: 7.8, glowOpacity: 0.4, reflection: 0.48, glossOpacity: 0.12 });
    const cubeSurface = { glowSize: 4.4, glowOpacity: 0.45, reflection: 0.66, glossOpacity: 0.24 };
    turn.add(pad);
    const slots = isAi ? [[-55, 0], [55, 0]] : [[-55, 0], [49, 35], [49, -35]];
    let previousLayout = "";
    const cubes = slots.map(() => {
      const cube = makeCube(cubeSurface), shade = dropShadow(PAD_TOP);
      turn.add(cube, shade);
      return { cube, shade };
    });
    scene.userData.theme(true);
    camera.fov = 34;
    if (isAi) {
      const rings = cubes.map(({ cube, shade }, i) => {
        const [x, y] = slots[i];
        cube.position.set(x, y, PAD_TOP);
        shade.userData.at(x, y, 0);
        cube.userData.icon(placementIcons[i]);
        return pad.userData.chaseRing(x, y, placementColors[i]);
      });
      pad.userData.layout(placements[2]);
      look(0, -582, 414, 18);
      const tap = (seconds, start) => seg(seconds, start, start + .07) - seg(seconds, start + .07, start + .24);
      return { scene, camera, update: seconds => cubes.forEach(({ cube }, i) => {
        const time = seconds - AI_TAP_STARTS[i];
        const pressure = tap(time, 0) + tap(time, .34);
        cube.scale.z = 1 - .10 * pressure;
        cube.rotation.y = -.11 * pressure;
        rings[i](Math.max(0, time) * .92 % 1, seg(time, AI_STATUS_DELAY, AI_STATUS_DELAY + .22));
      }) };
    }
    function lightLayout(regions) {
      const key = regions.flat().join(",");
      if (key !== previousLayout) {
        pad.userData.layout(regions);
        previousLayout = key;
      }
    }

    const notionIcon = {
      palette: [new THREE.Color("#ffffff"), new THREE.Color("#292929")],
      pixels: "..11111. .1222221 12111111 21122121 21212121 21221121 21222121 .1111111".replace(/ /g, ""),
    };

    const dialIcon = {
      palette: [new THREE.Color("#88e2ca")],
      pixels: "....11.. ....111. ....1111 ....1111 ........ ........ ........ ........".replace(/ /g, ""),
    };

    function feature(index, seconds) {
      const wave = .5 - .5 * Math.cos(seconds * Math.PI / 3.2);
      if (index === 0) {
        const t = seconds % 7.2;
        const right = seg(t, .45, 2.1);
        const togetherLeft = seg(t, 2.65, 4.35);
        const reset = seg(t, 5.0, 6.9);
        const codeX = slots[0][0] + 32 * right - 32 * togetherLeft;
        const chromeX = slots[1][0] - 32 * togetherLeft + 32 * reset;
        for (const [i, x] of [codeX, chromeX].entries()) {
          const { cube, shade } = cubes[i], y = slots[i][1];
          cube.position.set(x, y, PAD_TOP);
          shade.userData.at(x, y, 0);
        }
        const divider = PAD_COLS / 2 + (codeX + chromeX) / 16;
        const regions = splitLayout(divider);
        lightLayout(splitLayout(Math.round(divider)));
        return { regions };
      }
      if (index === 2) {
        const duration = 6.4, time = seconds % duration;
        const startsInNotion = Math.floor(seconds / duration) % 2 === 1;
        const choices = startsInNotion ? [2, 1, 0] : [0, 1, 2];
        const picker = time >= 1.6 && time < 4.7 ? choices[Math.min(2, Math.floor((time - 1.6) / .7))] : -1;
        const alternate = time < 4.7 ? startsInNotion : !startsInNotion;
        const turnRight = seg(time, .65, 1.6), turnBack = seg(time, 3.55, 4.7);
        const { cube } = cubes[0];
        cube.rotation.z = -(Math.PI / 4) * (turnRight - turnBack);
        const turning = (turnRight > 0 && turnRight < 1) || (turnBack > 0 && turnBack < 1);
        const icon = turning || picker >= 0 ? dialIcon : alternate ? notionIcon : placementIcons[0];
        cube.userData.icon(icon);
        lightLayout(placements[3]);
        return { regions: placements[3], alternate, picker };
      }
      const lift = 48 * wave;
      const { cube, shade } = cubes[2], [x, y] = slots[2];
      cube.position.set(x, y, PAD_TOP + lift);
      shade.userData.at(x, y, lift);
      cube.userData.icon(placementIcons[2]);
      const regions = placements[lift > 7 ? 2 : 3];
      lightLayout(regions);
      return { regions };
    }

    return { scene, camera, feature, update: progress => {
      const dropRemaining = 1 - seg(progress, .035, .335);
      pad.visible = progress > .035;
      pad.position.set(0, 24 * dropRemaining, 145 * dropRemaining);
      pad.rotation.x = -.08 * dropRemaining;
      let count = 0;
      cubes.forEach(({ cube, shade }, i) => {
        const start = .34 + i * .18, landed = start + .16;
        const down = seg(progress, start, landed), [x, y] = slots[i];
        const lift = 112 * (1 - down);
        cube.visible = shade.visible = progress >= start;
        cube.position.set(x, y + 28 * (1 - down), PAD_TOP + lift);
        cube.rotation.z = .28 * (1 - down);
        shade.userData.at(x, y, lift);
        if (progress >= landed) {
          cube.userData.icon(placementIcons[i]);
          count++;
        } else {
          cube.userData.look("dark", 0);
        }
      });
      lightLayout(placements[count]);
      look(0, -582, 414, 18);
      return count;
    } };
  }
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


function startAssembly() {
  const stage = assembly.querySelector(".assembly-stage");
  const canvas = stage.querySelector("canvas");
  const peripherals = stage.querySelector(".assembly-peripherals");
  const screen = stage.querySelector(".work-screen");
  const windows = [...screen.querySelectorAll(".work-window")];
  const picker = screen.querySelector(".assembly-picker");
  const choices = [...picker.querySelectorAll(".assembly-choice")];
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setClearColor(0, 0);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const shot = build("assembly", renderer);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const panel = stage.querySelector(".assembly-feature");
  const button = assembly.nextElementSibling;
  const heading = panel.querySelector("h3");
  const featureLabel = panel.querySelector(".assembly-feature-label");
  const description = panel.querySelector("p");
  const slide = stage.querySelector(".assembly-slide");
  const controls = stage.querySelector(".assembly-carousel-controls");
  const rail = stage.querySelector(".assembly-rail");
  const previews = [...rail.querySelectorAll(".assembly-preview")];
  const previousArrow = stage.querySelector(".assembly-prev");
  const nextArrow = stage.querySelector(".assembly-next");
  const pages = [...controls.querySelectorAll(".assembly-carousel-pages button")];
  const playback = controls.querySelector(".assembly-carousel-toggle");
  const features = [
    ["큐브를 옮기면\n창 크기도 바뀝니다.", "패드 위에서 큐브를 좌우로 옮기면,\n위치에 맞춰 창 너비가 달라져요."],
    ["큐브를 들면 창이 접힙니다", "큐브를 들어 올리면 연결된 창이 최소화돼요.\n다시 내려놓으면 창이 돌아옵니다."],
    ["큐브를 돌려\n새 창을 고릅니다.", "오른쪽으로 45도 돌리면 창\u00a0목록이\u00a0열려요.\n다시 왼쪽으로 돌려 세우면, 강조된 창이 열려요."],
  ];
  const durations = [7.2, 6.4, 6.4];
  let frame = 0, previousLayout = "", previousAlternate = false, previousPicker = -1;
  let activeFeature = -1, elapsed = 0, lastTick = null, playing = !motion.matches, animation = null;

  function updatePlayback() {
    playback.textContent = playing ? "Ⅱ" : "▶";
    playback.setAttribute("aria-label", playing ? "일시정지" : "재생");
  }

  function setPreview(card, index) {
    const offset = Number(card.dataset.offset);
    const [title, copy] = features[index];
    card.querySelector(".assembly-feature-label").textContent = `기능 ${index + 1}`;
    card.querySelector("h3").textContent = title;
    card.querySelector("p").textContent = copy;
    card.querySelector("button").setAttribute("aria-label", `${offset < 0 ? "이전" : "다음"} 기능 보기. ${title.replace(/\s+/g, " ")}`);
  }

  function preparePreviews() {
    if (previews[0].firstChild) return;
    showWindows(placements[shot.update(1)]);
    renderer.render(shot.scene, shot.camera);
    const snapshot = canvas.toDataURL();
    previews.forEach(card => {
      const copy = panel.cloneNode(true);
      copy.removeAttribute("hidden");
      copy.setAttribute("aria-hidden", "true");
      const setup = stage.querySelector(".assembly-setup").cloneNode(true);
      setup.setAttribute("aria-hidden", "true");
      setup.querySelector(".assembly-picker").remove();
      setup.querySelector(".assembly-peripherals").remove();
      const image = new Image();
      image.src = snapshot;
      image.alt = "";
      image.className = "assembly-preview-image";
      setup.querySelector("canvas").replaceWith(image);
      const hit = document.createElement("button");
      hit.type = "button";
      hit.className = "assembly-preview-hit";
      hit.tabIndex = -1;
      hit.addEventListener("click", () => {
        const offset = Number(card.dataset.offset);
        slideTo((activeFeature + offset + features.length) % features.length, offset);
      });
      card.append(copy, setup, hit);
    });
  }

  function selectFeature(index) {
    activeFeature = index;
    elapsed = 0;
    lastTick = null;
    if (index >= 0) {
      shot.update(1);
      featureLabel.textContent = `기능 ${index + 1}`;
      [heading.textContent, description.textContent] = features[index];
      previews.forEach(card => {
        const offset = Number(card.dataset.offset);
        card.hidden = offset < 0 ? index === 0 : index === features.length - 1;
        if (!card.hidden) setPreview(card, (index + offset + features.length) % features.length);
      });
      previousArrow.hidden = index === 0;
      nextArrow.hidden = index === features.length - 1;
      pages.forEach((page, i) => page.setAttribute("aria-current", String(i === index)));
      controls.style.setProperty("--progress", "0%");
    }
    schedule();
  }

  async function slideTo(index, direction) {
    if (index === activeFeature || animation || activeFeature < 0) return;
    if (motion.matches) {
      selectFeature(index);
      return;
    }
    const rewinding = activeFeature === features.length - 1 && index === 0;
    const offset = rewinding ? -1 : direction;
    const neighbor = previews.find(card => Number(card.dataset.offset) === offset);
    let buffer;
    if (rewinding || (direction > 0 ? index < features.length - 1 : index > 0)) {
      buffer = neighbor.cloneNode(true);
      buffer.dataset.offset = 2 * offset;
      buffer.inert = true;
      setPreview(buffer, rewinding ? index : (index + direction + features.length) % features.length);
      rail.append(buffer);
    }
    const incoming = rewinding ? buffer : neighbor;
    if (!rewinding) setPreview(incoming, index);
    const distance = slide.offsetLeft - incoming.offsetLeft;
    const slideMotion = rail.animate(
      [{ transform: "translateX(0)" }, { transform: `translateX(${distance}px)` }],
      { duration: rewinding ? 430 : 560, easing: "cubic-bezier(.25,.65,.2,1)", fill: "forwards" },
    );
    animation = slideMotion;
    try {
      await slideMotion.finished;
      selectFeature(index);
    } catch {
      // Closing the demo cancels the active transition.
    } finally {
      slideMotion.cancel();
      buffer?.remove();
      animation = null;
      lastTick = null;
      schedule();
    }
  }

  function showWindows(regions, alternate = false, selection = -1) {
    if (selection !== previousPicker) {
      picker.hidden = selection < 0;
      choices.forEach((choice, i) => choice.classList.toggle("is-selected", i === selection));
      previousPicker = selection;
    }
    const replacement = alternate !== previousAlternate;
    if (replacement) {
      const first = windows[0];
      first.classList.toggle("work-code", !alternate);
      first.classList.toggle("work-notion", alternate);
      first.querySelector(".work-caption").textContent = alternate ? "Notion" : "VS Code";
      previousAlternate = alternate;
    }
    const key = regions.flat().join(",") + ":" + alternate;
    if (key === previousLayout) return;
    previousLayout = key;
    screen.hidden = regions.length === 0;
    windows.forEach((win, i) => {
      const region = regions[i];
      const opening = win.hidden && !!region;
      win.hidden = !region;
      if (!region) return;
      ["col", "row", "cols", "rows"].forEach((name, j) => win.style.setProperty("--" + name, region[j]));
      win.style.setProperty("--window-edge", "#" + placementColors[i].getHexString());
      if ((opening || (i === 0 && replacement)) && !motion.matches) {
        win.animate([
          { opacity: 0, transform: "translateY(.65em) scale(.9)" },
          { opacity: 1, transform: "translateY(0) scale(1)" },
        ], { duration: 300, easing: "cubic-bezier(.2,.75,.25,1)" });
      }
    });
  }

  function drawAssembly(now) {
    frame = 0;
    const bounds = assembly.getBoundingClientRect(), stageBounds = stage.getBoundingClientRect();
    if (bounds.bottom < 0 || bounds.top > innerHeight) {
      lastTick = null;
      return;
    }
    if (activeFeature >= 0) {
      peripherals.style.opacity = 0;
      canvas.style.opacity = 1;
      if (playing && !animation && !document.hidden && lastTick !== null) elapsed += Math.min(.08, (now - lastTick) / 1000);
      lastTick = playing && !animation && !document.hidden ? now : null;
      const duration = durations[activeFeature];
      controls.style.setProperty("--progress", `${100 * clamp01(elapsed / duration)}%`);
      const seconds = motion.matches && !playing && elapsed === 0 && activeFeature === 2 ? 2.5 : Math.min(duration, elapsed);
      const { regions, alternate, picker: selection } = shot.feature(activeFeature, seconds);
      showWindows(regions, alternate, selection);
      if (playing && elapsed >= duration && !animation) slideTo((activeFeature + 1) % features.length, 1);
      if (playing || animation) schedule();
    } else {
      const progress = motion.matches ? 1 : clamp01((stageBounds.top - bounds.top) / Math.max(1, bounds.height - stageBounds.height));
      peripherals.style.opacity = 1 - seg(progress, .07, .27);
      canvas.style.opacity = seg(progress, .035, .14);
      showWindows(placements[shot.update(progress)]);
    }
    renderer.render(shot.scene, shot.camera);
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(drawAssembly);
  }

  const fitFeatureCard = new ResizeObserver(() => {
    if (activeFeature < 0 || !slide.clientHeight) return;
    const style = getComputedStyle(slide);
    const padding = Number.parseFloat(style.paddingTop) + Number.parseFloat(style.paddingBottom);
    const copyHeight = Number.parseFloat(style.gridTemplateRows);
    const available = slide.clientHeight - copyHeight - padding;
    // The pad ends around 82% down the 3:2 composite. Ignore the clear area below it.
    const visibleFraction = .82;
    const width = Math.min(slide.clientWidth, 1120, Math.max(250, innerHeight * 1.5 - 360),
      Math.max(140, available * 1.5 / visibleFraction));
    stage.style.setProperty("--assembly-model-width", `${width}px`);
    stage.style.setProperty("--assembly-model-tail", `${-width / 1.5 * (1 - visibleFraction)}px`);
  });
  fitFeatureCard.observe(slide);

  new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    shot.camera.aspect = width / height;
    shot.camera.zoom = Math.min(1.12, Math.max(.49, shot.camera.aspect * .87));
    shot.camera.updateProjectionMatrix();
    schedule();
  }).observe(canvas);
  addEventListener("scroll", schedule, { passive: true });
  motion.addEventListener("change", () => {
    if (motion.matches) { playing = false; animation?.cancel(); }
    updatePlayback();
    schedule();
  });
  document.addEventListener("visibilitychange", () => { lastTick = null; schedule(); });
  assembly.classList.add("ready");
  button.hidden = false;
  heading.tabIndex = -1;
  button.addEventListener("click", () => {
    const opening = activeFeature < 0;
    panel.hidden = controls.hidden = !opening;
    if (!opening) {
      previews.forEach(card => { card.hidden = true; });
      previousArrow.hidden = nextArrow.hidden = true;
    }
    animation?.cancel();
    if (opening) playing = !motion.matches;
    updatePlayback();
    assembly.classList.toggle("feature-open", opening);
    button.setAttribute("aria-expanded", String(opening));
    button.textContent = opening ? "기능 닫기" : "기능 더보기";
    if (opening) preparePreviews();
    selectFeature(opening ? 0 : -1);
    if (opening) {
      heading.focus({ preventScroll: true });
      stage.scrollIntoView({ block: "nearest", behavior: motion.matches ? "instant" : "smooth" });
    }
  });
  playback.addEventListener("click", () => {
    playing = !playing;
    lastTick = null;
    updatePlayback();
    schedule();
  });
  previousArrow.addEventListener("click", () => {
    if (activeFeature > 0) slideTo(activeFeature - 1, -1);
  });
  nextArrow.addEventListener("click", () => {
    if (activeFeature < features.length - 1) slideTo(activeFeature + 1, 1);
  });
  pages.forEach((page, i) => page.addEventListener("click", () => slideTo(i, i > activeFeature ? 1 : -1)));
  controls.addEventListener("keydown", event => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const direction = event.key === "ArrowRight" ? 1 : -1;
    const index = activeFeature + direction;
    if (index < 0 || index >= pages.length) return;
    pages[index].focus();
    slideTo(index, direction);
  });
  schedule();
}

function startAiWork() {
  const setup = aiStage.querySelector(".assembly-setup");
  const fallbackProcesses = [...aiStage.querySelectorAll(".ai-work-fallback .ai-process")];
  const screen = setup.querySelector(".work-screen");
  const canvas = setup.querySelector("canvas");
  const status = setup.querySelector(".ai-work-status");
  const header = document.querySelector("body > header");
  const dock = document.querySelector("body > .dock");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setClearColor(0, 0);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const shot = build("ai-assembly", renderer);
  const duration = AI_ZOOM_END + 5;
  const phaseTimes = [[2.55, 5.25], [1.95, 4.82]];
  const playbackRate = .8;
  let visible = false, started = false, elapsed = 0, frame = 0, lastTick = null;
  let lastSceneTime = -1;
  let visibilityObserver;
  let zoom = { x: 0, y: 0, scale: 1 };

  const sourceWindows = [...assembly.querySelectorAll(".assembly-slide .work-window")];
  const aiWindows = placements[2].map((region, i) => {
    const copy = sourceWindows[i].cloneNode(true);
    if (i === 0) {
      copy.classList.remove("work-notion");
      copy.classList.add("work-code");
      copy.querySelector(".work-caption").textContent = "VS Code";
    }
    copy.hidden = false;
    ["col", "row", "cols", "rows"].forEach((name, j) => copy.style.setProperty(`--${name}`, region[j]));
    copy.style.setProperty("--window-edge", `#${placementColors[i].getHexString()}`);
    const aiWindow = fallbackProcesses[i].cloneNode(true);
    aiWindow.classList.add("ai-work-window");
    copy.appendChild(aiWindow);
    screen.appendChild(copy);
    return { panel: aiWindow, steps: [...aiWindow.querySelectorAll(".ai-process-step")], output: aiWindow.querySelector(".ai-process-output"), activeStep: -1 };
  });

  function render(forceScene = false) {
    const push = seg(elapsed, AI_ZOOM_START, AI_ZOOM_END);
    aiWindows.forEach((process, i) => {
      const { panel, steps } = process;
      const start = AI_TAP_STARTS[i] + AI_WINDOW_DELAY;
      const opening = seg(elapsed, start, start + .6);
      panel.style.opacity = opening;
      panel.style.transform = `translateY(${6 * (1 - opening)}%) scale(${.87 + .13 * opening})`;
      const time = Math.max(0, elapsed - start);
      panel.style.setProperty("--process-progress", Math.min(.9, .12 + time * .095));
      const activeStep = phaseTimes[i].filter(threshold => time >= threshold).length;
      if (activeStep !== process.activeStep) {
        process.activeStep = activeStep;
        steps.forEach((step, j) => {
          step.dataset.state = j < activeStep ? "done" : j === activeStep ? "running" : "pending";
          step.querySelector("small").textContent = j < activeStep ? "완료" : j === activeStep ? "진행 중" : "대기";
        });
        process.output.textContent = steps[activeStep].dataset.output;
      }
    });
    const sceneTime = Math.min(elapsed, AI_ZOOM_END);
    if (!forceScene && sceneTime === lastSceneTime) return;
    lastSceneTime = sceneTime;
    const statusStart = AI_TAP_STARTS[0] + AI_STATUS_DELAY;
    status.style.opacity = seg(elapsed, statusStart, statusStart + .22) * (1 - push);
    setup.style.setProperty("--monitor-crop", `${49.5 - 6.65 * seg(elapsed, AI_ZOOM_END - .62, AI_ZOOM_END)}%`);
    setup.style.transform = `translate(${zoom.x * push}px, ${zoom.y * push}px) scale(${1 + (zoom.scale - 1) * push})`;
    shot.update(sceneTime);
    renderer.render(shot.scene, shot.camera);
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    setup.style.transform = "none";
    const sceneBounds = setup.getBoundingClientRect();
    const screenBounds = screen.getBoundingClientRect();
    const stageBounds = aiStage.getBoundingClientRect();
    const scale = Math.min(stageBounds.width * .94 / screenBounds.width, stageBounds.height * .9 / screenBounds.height);
    zoom = {
      scale,
      x: stageBounds.left + stageBounds.width / 2 - sceneBounds.left - scale * (screenBounds.left + screenBounds.width / 2 - sceneBounds.left),
      y: stageBounds.top + stageBounds.height / 2 - sceneBounds.top - scale * (screenBounds.top + screenBounds.height / 2 - sceneBounds.top),
    };
    renderer.setSize(width, height, false);
    shot.camera.aspect = width / height;
    shot.camera.zoom = Math.min(1.12, Math.max(.49, shot.camera.aspect * .87));
    shot.camera.updateProjectionMatrix();
    render(true);
    schedule();
  }

  function schedule() {
    if (!frame && started && visible && !document.hidden && !motion.matches && elapsed < duration) frame = requestAnimationFrame(tick);
  }

  function tick(now) {
    frame = 0;
    if (!visible || document.hidden || motion.matches) return;
    if (lastTick !== null) elapsed = Math.min(duration, elapsed + playbackRate * Math.min(.064, (now - lastTick) / 1000));
    lastTick = now;
    render();
    schedule();
  }

  function observeVisibility() {
    const top = header.offsetHeight, bottom = dock.offsetHeight;
    aiStage.style.setProperty("--ai-work-reserved", `${top + bottom + 2}px`);
    visibilityObserver?.disconnect();
    visible = false;
    visibilityObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      started ||= entry.intersectionRatio >= 1;
      updatePlayback();
    }, { rootMargin: `-${top}px 0px -${bottom}px`, threshold: [0, 1] });
    visibilityObserver.observe(aiStage);
  }

  new ResizeObserver(resize).observe(canvas);
  const bars = new ResizeObserver(observeVisibility);
  bars.observe(header);
  bars.observe(dock);
  function updatePlayback() {
    aiStage.classList.toggle("is-active", started && visible && !document.hidden && !motion.matches);
    lastTick = null;
    schedule();
  }

  document.addEventListener("visibilitychange", updatePlayback);
  motion.addEventListener("change", updatePlayback);
  setup.hidden = false;
  aiStage.classList.add("is-ready");
  resize();
}

if (aiStage && assembly) {
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    try { startAiWork(); } catch { /* Keep the static AI screenshot available without WebGL. */ }
  }, { rootMargin: "250px 0px" });
  observer.observe(aiStage);
}
if (assembly) {
  try { startAssembly(); } catch { assemblyFailed(); }
}

const canvas = box.querySelector("canvas");
const nav = document.getElementById("productNav");
const buttons = SHOTS.map(({ title }) => {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = title;
  button.setAttribute("aria-controls", box.id);
  nav.appendChild(button);
  return button;
});
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setClearColor(0, 0);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scenes = SHOTS.map(shot => build(shot.id, renderer));
scenes.forEach(shot => shot.scene.userData.theme(true));

let active = 0, elapsed = 0, seen = false, frame = 0, last = null, playing = true;

function render() {
  const shot = scenes[active];
  const progress = elapsed / SHOTS[active].dur;
  buttons[active].style.setProperty("--product-progress", motion.matches ? "0%" : `${progress * 100}%`);
  shot.update(motion.matches ? .43 : progress);
  renderer.render(shot.scene, shot.camera);
}

function select(index) {
  active = index;
  elapsed = 0;
  last = null;
  updateButtons();
  canvas.setAttribute("aria-label", `${SHOTS[index].title} 3D 모델`);
  render();
}

function tick(now) {
  frame = 0;
  if (!playing || !seen || document.hidden || motion.matches) return;
  if (last !== null) elapsed += Math.min(.08, (now - last) / 1000);
  last = now;
  if (elapsed >= SHOTS[active].dur) select((active + 1) % SHOTS.length);
  else render();
  schedule();
}

function schedule() {
  if (!frame && playing && seen && !document.hidden && !motion.matches) frame = requestAnimationFrame(tick);
}

function updateButtons() {
  buttons.forEach((button, index) => {
    const selected = index === active;
    button.setAttribute("aria-pressed", String(selected));
    if (selected && !motion.matches) {
      const action = playing ? "일시정지" : "재생 계속";
      button.setAttribute("aria-label", `${SHOTS[index].title} ${action}`);
    } else {
      button.removeAttribute("aria-label");
    }
  });
}

new ResizeObserver(() => {
  const { clientWidth: width, clientHeight: height } = box;
  if (!width || !height) return;
  renderer.setSize(width, height, false);
  for (const shot of scenes) {
    shot.camera.aspect = width / height;
    shot.camera.zoom = Math.min(.84, shot.camera.aspect * .64);
    shot.camera.updateProjectionMatrix();
  }
  render();
}).observe(box);
buttons.forEach((button, index) => button.addEventListener("click", () => {
  if (index !== active) {
    select(index);
  } else if (!motion.matches) {
    playing = !playing;
    last = null;
    updateButtons();
    schedule();
  }
}));
nav.addEventListener("keydown", event => {
  const focusedIndex = buttons.indexOf(event.target);
  if (focusedIndex < 0) return;
  if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) return;
  event.preventDefault();
  const step = event.key === "ArrowUp" || event.key === "ArrowLeft" ? -1 : 1;
  const index = (focusedIndex + step + buttons.length) % buttons.length;
  buttons[index].focus();
  select(index);
});
new IntersectionObserver(entries => {
  seen = entries.some(entry => entry.isIntersecting);
  last = null;
  schedule();
}).observe(box);
document.addEventListener("visibilitychange", () => { last = null; schedule(); });
motion.addEventListener("change", () => { last = null; updateButtons(); render(); schedule(); });
select(0);
box.classList.add("ready");
}
})();
