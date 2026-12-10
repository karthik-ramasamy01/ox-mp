// 3D scroll story: Oxford at dusk → a house gets painted → through the door → a room → a mural.
// Everything is built from code (no models or photos). Three.js is loaded on demand.
(async () => {
  const root = document.documentElement;
  const section = document.querySelector(".story");
  if (!section || !root.classList.contains("has-story")) return;

  const fail = () => {
    root.classList.remove("has-story", "in-story");
    window.ScrollTrigger && ScrollTrigger.refresh();
  };

  let THREE;
  try {
    THREE = await import("https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js");
  } catch (e) { fail(); return; }
  if (!window.gsap || !window.ScrollTrigger) { fail(); return; }

  const canvas = section.querySelector(".story__gl");
  const mobile = matchMedia("(max-width: 760px)").matches;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  } catch (e) { fail(); return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !mobile;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const HORIZON = new THREE.Color("#E3A06A");
  scene.fog = new THREE.Fog(HORIZON, 90, 380);
  const camera = new THREE.PerspectiveCamera(mobile ? 62 : 50, 1, 0.1, 900);

  const C = {
    stone: "#CDB892", stoneDark: "#A8936C", ink: "#1E2A2B", brick: "#B5553C", ochre: "#D9A441",
    meadow: "#6F8B5E", cherwell: "#3D6A84", white: "#F6F2EA", render: "#9C978E", plaster: "#CFA996",
    slate: "#3C4447", wood: "#9A7450", street: "#5E5A52",
  };

  /* ── materials ─────────────────────────────────────────────────── */
  const std = (color, roughness = 0.9, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });

  // A wall that gets painted from the top down, with drips leading the edge.
  // mode 0 = the whole surface ends up painted; mode 1 = only drips (paint running down from above).
  const painted = [];
  function paintMat({ base, paint, top, bottom, mode = 0, dripLen = 3, roughness = 0.88 }) {
    const m = std(base, roughness);
    const u = {
      uProg: { value: 0 }, uPaint: { value: new THREE.Color(paint) },
      uTop: { value: top }, uBottom: { value: bottom }, uMode: { value: mode }, uDrip: { value: dripLen },
    };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = "varying vec3 vPW;\n" + sh.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvPW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = `varying vec3 vPW;
        uniform float uProg, uTop, uBottom, uMode, uDrip; uniform vec3 uPaint;
        float h1(float x) { return fract(sin(x * 127.1) * 43758.5453); }
        ` + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
        float k = (vPW.x + vPW.z) * 3.0;
        float taper = smoothstep(0.5, 0.15, abs(fract(k) - 0.5));
        float dripRaw = pow(h1(floor(k)), 3.0);
        float drip = dripRaw * taper;
        float wet;
        float level;
        if (uMode < 0.5) {
          float front = uTop - uProg * (uTop - uBottom + 2.0);
          float live = smoothstep(0.0, 0.08, uProg) * (1.0 - smoothstep(0.88, 1.0, uProg));
          level = front - drip * 1.8 * live;
          wet = smoothstep(level - 0.03, level + 0.03, vPW.y);
        } else {
          level = uTop - drip * uDrip * uProg;
          wet = step(level, vPW.y) * step(vPW.y, uTop + 0.01) * step(0.2, dripRaw * taper);
        }
        vec3 col = mix(diffuseColor.rgb, uPaint, wet);
        // a darker wet band right at the leading edge
        col *= 1.0 - 0.22 * wet * (1.0 - smoothstep(0.0, 0.3, vPW.y - level)) * step(uProg, 0.995);
        diffuseColor.rgb = col;`);
    };
    m.userData.u = u;
    painted.push(m);
    return m;
  }

  /* ── sky ───────────────────────────────────────────────────────── */
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(500, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        top: { value: new THREE.Color("#1B2440") }, mid: { value: new THREE.Color("#7A5A78") },
        horizon: { value: HORIZON }, sunDir: { value: new THREE.Vector3(0.25, 0.06, -1).normalize() },
      },
      vertexShader: "varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
      fragmentShader: `varying vec3 vD; uniform vec3 top, mid, horizon, sunDir;
        void main(){
          float y = clamp(vD.y, -0.2, 1.0);
          vec3 c = mix(horizon, mid, smoothstep(0.0, 0.18, y));
          c = mix(c, top, smoothstep(0.18, 0.6, y));
          float s = max(dot(normalize(vD), sunDir), 0.0);
          c += vec3(1.0, 0.75, 0.45) * (pow(s, 400.0) * 1.4 + pow(s, 12.0) * 0.35);
          gl_FragColor = vec4(c, 1.0);
        }`,
    }),
  );
  scene.add(sky);

  /* ── lights ────────────────────────────────────────────────────── */
  scene.add(new THREE.HemisphereLight("#F5C9A0", "#3A3542", 0.9));
  const sun = new THREE.DirectionalLight("#FFB27A", 2.4);
  sun.position.set(55, 38, 45);
  sun.target.position.set(0, 0, 0);
  sun.castShadow = !mobile;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -20, near: 10, far: 220 });
  scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight("#9DB4D8", 0.9);
  fill.position.set(-30, 20, 40);
  scene.add(fill);

  /* ── ground & street ───────────────────────────────────────────── */
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), std(C.street, 1));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const path = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.06, 14), std("#B9AE98", 0.95));
  path.position.set(0, 0.03, 12);
  path.receiveShadow = true;
  scene.add(path);

  /* ── Oxford skyline ────────────────────────────────────────────── */
  const sky0 = new THREE.Group();
  sky0.position.set(0, 0, -115);
  scene.add(sky0);
  const stoneM = std(C.stone, 0.85), stoneD = std(C.stoneDark, 0.9);
  const shadowAll = (g) => g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });

  // Radcliffe Camera: podium, 16-sided drum with columns, the dome (to be dipped), lantern
  const rad = new THREE.Group();
  sky0.add(rad);
  const podium = new THREE.Mesh(new THREE.CylinderGeometry(11, 11.5, 4, 16), stoneD);
  podium.position.y = 2;
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 11, 16),
    paintMat({ base: C.stone, paint: C.brick, top: 15, bottom: 15, mode: 1, dripLen: 7 }));
  drum.position.y = 9.5;
  rad.add(podium, drum);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 9, 8), stoneM);
    col.position.set(Math.cos(a) * 9.5, 9, Math.sin(a) * 9.5);
    rad.add(col);
  }
  const cornice = new THREE.Mesh(new THREE.CylinderGeometry(10.2, 10.2, 1, 16), stoneM);
  cornice.position.y = 15;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(8.6, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2),
    paintMat({ base: "#8E8A80", paint: C.brick, top: 24.2, bottom: 15.4, roughness: 0.55 }));
  dome.position.y = 15.5;
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, 3, 12), stoneM);
  lantern.position.y = 25.5;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(1.5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), std(C.slate, 0.6));
  cap.position.y = 27;
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.25, 2.4, 6), std("#C9A25B", 0.4, { metalness: 0.6 }));
  fin.position.y = 29.5;
  rad.add(cornice, dome, lantern, cap, fin);
  rad.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });

  // ── stylised university landmarks around the Radcliffe Camera ──
  let tomPaint, magPaint, maryPaint, soulsPaint, shelPaint, bridgePaint;
  const stoneL = std("#DCCBA6", 0.85);
  const leadM = std("#77736B", 0.5, { metalness: 0.25 });
  const goldM = std("#C9A25B", 0.35, { metalness: 0.7 });
  const darkM = std("#2A2F33", 0.6);
  const roofM = std(C.slate, 0.7);
  const at = (mesh, x, y, z, parent) => { mesh.position.set(x, y, z); parent.add(mesh); return mesh; };
  const boxM = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const cyl = (rt, rb, h, seg, m) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  const landmark = (x, z) => { const g = new THREE.Group(); g.position.set(x, 0, z); sky0.add(g); return g; };
  const corners = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  // ogee (onion-shaped) cap — Tom Tower and the Sheldonian cupola
  function ogee(r, h, seg, m) {
    const pts = [[r, 0], [r * 1.05, h * 0.12], [r, h * 0.3], [r * 0.7, h * 0.55], [r * 0.32, h * 0.76], [r * 0.14, h * 0.88], [0.04, h]]
      .map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.Mesh(new THREE.LatheGeometry(pts, seg), m);
  }
  function pinnacle(parent, x, y, z, h = 2.4, r = 0.32, m = stoneD) {
    at(boxM(r * 2, h * 0.45, r * 2, m), x, y + h * 0.225, z, parent);
    at(new THREE.Mesh(new THREE.ConeGeometry(r * 1.1, h * 0.6, 4), m), x, y + h * 0.75, z, parent).rotation.y = Math.PI / 4;
  }
  function crenellate(parent, w, d, y, m, ox = 0, oz = 0, step = 1.6) {
    for (let x = -w / 2 + 0.5; x <= w / 2 - 0.3; x += step) {
      at(boxM(0.8, 0.8, 0.5, m), ox + x, y + 0.4, oz + d / 2 - 0.25, parent);
      at(boxM(0.8, 0.8, 0.5, m), ox + x, y + 0.4, oz - d / 2 + 0.25, parent);
    }
    for (let z = -d / 2 + 0.5; z <= d / 2 - 0.3; z += step) {
      at(boxM(0.5, 0.8, 0.8, m), ox + w / 2 - 0.25, y + 0.4, oz + z, parent);
      at(boxM(0.5, 0.8, 0.8, m), ox - w / 2 + 0.25, y + 0.4, oz + z, parent);
    }
  }
  // a window/opening on one face of a square tower (face: 0 = +z, 1 = +x, 2 = -z, 3 = -x)
  function opening(parent, half, face, along, y, w, h) {
    const ry = (face * Math.PI) / 2;
    const m = at(boxM(w, h, 0.14, darkM), Math.sin(ry) * half + Math.cos(ry) * along, y, Math.cos(ry) * half - Math.sin(ry) * along, parent);
    m.rotation.y = ry;
  }

  // Tom Tower, Christ Church — Wren's octagonal belfry and ogee cupola over the gate
  {
    const g = landmark(-48, 22);
    tomPaint = paintMat({ base: "#77736B", paint: C.ochre, top: 29.2, bottom: 17, roughness: 0.5 });
    at(boxM(36, 9, 7, stoneM), 0, 4.5, 0, g);
    crenellate(g, 36, 7, 9, stoneM);
    at(boxM(9, 15, 9, stoneL), 0, 7.5, 1.2, g);
    at(boxM(3.4, 5.2, 0.2, darkM), 0, 2.6, 5.75, g);
    for (const sx of [-1, 1]) {
      at(cyl(1.1, 1.1, 17, 8, stoneL), sx * 4.6, 8.5, 5.6, g);
      at(ogee(1.25, 2.6, 8, tomPaint), sx * 4.6, 17, 5.6, g);
    }
    at(cyl(3.9, 4.2, 6.5, 8, stoneL), 0, 18.25, 1.2, g);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const o = at(boxM(1, 3.6, 0.2, darkM), Math.sin(a) * 3.95, 18.4, 1.2 + Math.cos(a) * 3.95, g);
      o.rotation.y = a;
    }
    at(ogee(4.25, 7.5, 8, tomPaint), 0, 21.5, 1.2, g);
    at(cyl(0.5, 0.6, 1.2, 8, stoneL), 0, 29.4, 1.2, g);
    at(new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), goldM), 0, 30.3, 1.2, g);
    shadowAll(g);
  }

  // Magdalen Tower — tall Perpendicular bell tower with a crown of pinnacles
  {
    const g = landmark(74, 16);
    const H = 34;
    magPaint = paintMat({ base: "#DCCBA6", paint: "#D4A5A0", top: 41.5, bottom: 0, roughness: 0.85 });
    at(boxM(8, H, 8, magPaint), 0, H / 2, 0, g);
    for (const y of [9, 18, 26]) at(boxM(8.5, 0.5, 8.5, stoneM), 0, y, 0, g);
    for (let f = 0; f < 4; f++) for (const s of [-1.6, 1.6]) opening(g, 4.02, f, s, 30, 1.1, 5.4);
    crenellate(g, 8, 8, H, magPaint, 0, 0, 1.4);
    for (const [x, z] of corners) {
      at(cyl(0.7, 0.7, H + 1.5, 8, magPaint), x * 3.9, (H + 1.5) / 2, z * 3.9, g);
      pinnacle(g, x * 3.9, H + 1.5, z * 3.9, 5.5, 0.55, magPaint);
    }
    for (const [x, z] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) pinnacle(g, x * 3.9, H + 0.8, z * 3.9, 3.2, 0.35, magPaint);
    at(boxM(20, 8, 7, stoneM), -14, 4, 2, g);
    crenellate(g, 20, 7, 8, stoneM, -14, 2);
    shadowAll(g);
  }

  // University Church of St Mary the Virgin — a spire rising out of clustered pinnacles
  {
    const g = landmark(16, 16);
    at(boxM(7, 20, 7, stoneM), 0, 10, 0, g);
    at(boxM(7.8, 0.6, 7.8, stoneD), 0, 20, 0, g);
    for (let f = 0; f < 4; f++) opening(g, 3.52, f, 0, 16, 1.4, 4.2);
    for (const [x, z] of corners) {
      pinnacle(g, x * 3.1, 20.3, z * 3.1, 7.5, 0.55);
      pinnacle(g, x * 2.1, 20.3, z * 3.3, 4.5, 0.3);
      pinnacle(g, x * 3.3, 20.3, z * 2.1, 4.5, 0.3);
    }
    maryPaint = paintMat({ base: C.stone, paint: C.meadow, top: 44.4, bottom: 20.3, roughness: 0.8 });
    at(new THREE.Mesh(new THREE.ConeGeometry(2.7, 24, 8), maryPaint), 0, 32.3, 0, g);
    at(boxM(22, 11, 9, stoneD), 15, 5.5, 0, g);
    crenellate(g, 22, 9, 11, stoneD, 15, 0);
    shadowAll(g);
  }

  // All Souls — Hawksmoor's slender twin towers over the quad
  {
    const g = landmark(40, -10);
    soulsPaint = paintMat({ base: "#DCCBA6", paint: C.cherwell, top: 28.2, bottom: 0, roughness: 0.85 });
    at(boxM(28, 8, 6, stoneM), 0, 4, -4, g);
    crenellate(g, 28, 6, 8, stoneM, 0, -4);
    for (const sx of [-1, 1]) {
      const x = sx * 4.2;
      at(boxM(3.4, 15, 3.4, soulsPaint), x, 7.5, 0, g);
      at(boxM(2.8, 5, 2.8, soulsPaint), x, 17.5, 0, g);
      for (const [px, pz] of corners) pinnacle(g, x + px * 1.5, 15, pz * 1.5, 2.8, 0.25, soulsPaint);
      at(boxM(2, 3.5, 2, soulsPaint), x, 21.75, 0, g);
      for (const [px, pz] of corners) pinnacle(g, x + px * 1.1, 20, pz * 1.1, 2.2, 0.2, soulsPaint);
      pinnacle(g, x, 23.5, 0, 4.5, 0.5, soulsPaint);
    }
    shadowAll(g);
  }

  // Sheldonian Theatre — Wren's D-shaped theatre with its octagonal cupola
  {
    const g = landmark(-8, -40);
    const H = 11;
    shelPaint = paintMat({ base: "#77736B", paint: "#B9C7C4", top: H + 10, bottom: H, roughness: 0.5 });
    at(boxM(18, H, 10, stoneL), 0, H / 2, 4, g);
    at(new THREE.Mesh(new THREE.CylinderGeometry(9, 9, H, 28, 1, false, Math.PI / 2, Math.PI), stoneL), 0, H / 2, -1, g);
    for (const x of [-6, -2, 2, 6]) at(boxM(1.3, 3, 0.12, darkM), x, 6, 9.07, g);
    const roofDome = at(new THREE.Mesh(new THREE.SphereGeometry(10.5, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), shelPaint), 0, H, 1.5, g);
    roofDome.scale.set(1, 0.32, 1.05);
    at(cyl(2.3, 2.3, 3.2, 8, stoneL), 0, H + 3.3 + 1.6, 1.5, g);
    at(ogee(2.6, 3.4, 8, shelPaint), 0, H + 6.5, 1.5, g);
    at(new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), goldM), 0, H + 10.1, 1.5, g);
    shadowAll(g);
  }

  // Bridge of Sighs, Hertford College — a covered bridge on an arch between two blocks
  {
    const g = landmark(-32, -18);
    bridgePaint = paintMat({ base: "#DCCBA6", paint: "#C08A68", top: 10.6, bottom: 2, roughness: 0.85 });
    for (const sx of [-1, 1]) {
      at(boxM(12, 13, 8, stoneM), sx * 10, 6.5, 0, g);
      const r = at(new THREE.Mesh(roofGeo(12.4, 8.6, 3), roofM), sx * 10, 13, 0, g);
      r.castShadow = true;
    }
    at(boxM(8.2, 3.6, 4.2, bridgePaint), 0, 8.2, 0, g);
    at(boxM(8.8, 0.5, 4.6, bridgePaint), 0, 10.2, 0, g);
    for (const z of [2.1, -2.1]) at(new THREE.Mesh(new THREE.TorusGeometry(3.9, 0.45, 8, 24, Math.PI), bridgePaint), 0, 2.5, z, g);
    for (const sx of [-1, 1]) at(boxM(1.4, 2.6, 4.2, bridgePaint), sx * 3.4, 5.1, 0, g);
    for (const x of [-2.5, 0, 2.5]) at(boxM(1.5, 2, 0.12, darkM), x, 8.3, 2.13, g);
    shadowAll(g);
  }

  // Christ Church Cathedral's short spire, and a few more in the distance
  function spire(x, z, h, w = 3) {
    const g = landmark(x, z);
    at(boxM(w, h, w, stoneM), 0, h / 2, 0, g);
    at(new THREE.Mesh(new THREE.ConeGeometry(w * 0.72, h * 0.9, 4), stoneD), 0, h * 1.45, 0, g).rotation.y = Math.PI / 4;
    for (const [px, pz] of corners) pinnacle(g, (px * w) / 2, h, (pz * w) / 2, 2, 0.22);
  }
  spire(-36, 4, 13, 4); spire(-20, -72, 22); spire(52, -70, 18); spire(-96, -30, 14); spire(102, -28, 15);

  // college ranges: the Bodleian, Brasenose and others, with lit windows
  const windowGeo = new THREE.PlaneGeometry(0.9, 1.4);
  const windowMat = new THREE.MeshBasicMaterial({ color: "#FFC97A", fog: true });
  const winSpots = [];
  function block(x, z, w, h, d, ry = 0) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), Math.random() > 0.5 ? stoneM : stoneD);
    b.position.set(x, h / 2, z);
    b.rotation.y = ry;
    b.castShadow = b.receiveShadow = true;
    sky0.add(b);
    for (let i = -w / 2 + 0.6; i < w / 2; i += 1.6) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, d + 0.1), b.material);
      m.position.set(i, h / 2 + 0.4, 0);
      b.add(m);
    }
    for (let i = 0; i < Math.floor(w / 2.4); i++) {
      for (let j = 0; j < Math.floor(h / 3.2); j++) {
        if (Math.random() < 0.45) winSpots.push([b, -w / 2 + 1.4 + i * 2.4, -h / 2 + 2 + j * 3.2, d / 2 + 0.02]);
      }
    }
  }
  block(0, -24, 34, 12, 8); block(-22, 6, 14, 10, 14); block(60, -34, 24, 9, 8); block(-60, -40, 22, 8, 7);
  block(8, -64, 34, 10, 8); block(-82, 6, 18, 7, 7, 0.3); block(98, 0, 20, 8, 7, -0.3);
  const wins = new THREE.InstancedMesh(windowGeo, windowMat, winSpots.length);
  const tmp = new THREE.Object3D();
  sky0.updateMatrixWorld(true);
  winSpots.forEach(([b, x, y, z], i) => {
    tmp.position.set(x, y, z);
    tmp.rotation.set(0, 0, 0);
    tmp.updateMatrix();
    tmp.matrix.premultiply(b.matrix);
    wins.setMatrixAt(i, tmp.matrix);
  });
  sky0.add(wins);

  /* ── the street of houses ──────────────────────────────────────── */
  function roofGeo(w, d, h) {
    const s = new THREE.Shape();
    s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(0, h); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false });
    g.translate(0, 0, -w / 2);
    g.rotateY(Math.PI / 2);
    return g;
  }
  const terraceCols = ["#D4A5A0", "#A3AE8E", "#E9DFC9", "#B9C7C4", "#C08A68", "#E3CFA4"];
  const slateM = std(C.slate, 0.7);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const w = 7 + (i % 3), h = 7 + ((i * 7) % 3);
      const z = 2 - i * 9.5;
      const x = side * (17 + (i % 2) * 1.5);
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, 8), std(terraceCols[(i + (side > 0 ? 3 : 0)) % terraceCols.length], 0.9));
      body.position.y = h / 2;
      const roof = new THREE.Mesh(roofGeo(8.4, w + 0.6, 2.6), slateM);
      roof.position.y = h;
      roof.rotation.y = Math.PI / 2;
      g.add(body, roof);
      for (let k = 0; k < 2; k++) {
        const win = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.5), Math.random() > 0.4 ? windowMat : std("#2B3436", 0.3));
        win.position.set(-side * (w / 2 + 0.02), 2 + k * 3, (k ? 1.5 : -1.5));
        win.rotation.y = -side * Math.PI / 2;
        g.add(win);
      }
      g.position.set(x, 0, z);
      g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
      scene.add(g);
    }
  }
  // street lamps
  const lampLights = [];
  for (const [x, z] of [[-6, 16], [6, 8], [-6, -6], [6, -20], [-6, -34]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 4.2, 6), std(C.ink, 0.5));
    post.position.set(x, 2.1, z);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), new THREE.MeshBasicMaterial({ color: "#FFD9A0" }));
    bulb.position.set(x, 4.3, z);
    scene.add(post, bulb);
    lampLights.push(bulb);
  }

  /* ── the house we paint ────────────────────────────────────────── */
  const house = new THREE.Group();
  scene.add(house);
  const W = 10, D = 10, H = 7, T = 0.3, DW = 1.8, DH = 2.5;
  const ext = paintMat({ base: C.render, paint: C.ochre, top: H + 0.2, bottom: 0 });
  const box = (w, h, d, x, y, z, m) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z);
    b.castShadow = b.receiveShadow = true;
    house.add(b);
    return b;
  };
  // front wall, with a doorway to fly through
  box((W - DW) / 2, H, T, -(W + DW) / 4, H / 2, D / 2, ext);
  box((W - DW) / 2, H, T, (W + DW) / 4, H / 2, D / 2, ext);
  box(DW, H - DH, T, 0, DH + (H - DH) / 2, D / 2, ext);
  box(W, H, T, 0, H / 2, -D / 2, ext);
  box(T, H, D, -W / 2, H / 2, 0, ext);
  box(T, H, D, W / 2, H / 2, 0, ext);
  const roof = new THREE.Mesh(roofGeo(W + 0.8, D + 0.8, 3.4), slateM);
  roof.position.y = H;
  roof.castShadow = true;
  house.add(roof);
  const chim = box(1.1, 2.6, 1.1, 3, H + 2.6, -1.5, std(C.brick, 0.9));
  chim.castShadow = true;

  const trimM = std(C.white, 0.5);
  const glassM = new THREE.MeshStandardMaterial({ color: "#2B3A40", roughness: 0.15, metalness: 0.3, emissive: "#FFB561", emissiveIntensity: 0 });
  for (const [x, y] of [[-3, 1.5], [3, 1.5], [-3, 4.8], [0, 4.8], [3, 4.8]]) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.9, 0.12), trimM);
    f.position.set(x, y, D / 2 + 0.18);
    const g = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.6), glassM);
    g.position.set(x, y, D / 2 + 0.25);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 0.35), trimM);
    sill.position.set(x, y - 1.0, D / 2 + 0.25);
    house.add(f, g, sill);
  }
  // door: swings open as we approach
  const doorM = paintMat({ base: "#7D776E", paint: C.cherwell, top: DH, bottom: 0, roughness: 0.4 });
  const hinge = new THREE.Group();
  hinge.position.set(-DW / 2, 0, D / 2 - 0.05);
  const door = new THREE.Mesh(new THREE.BoxGeometry(DW, DH, 0.1), doorM);
  door.position.set(DW / 2, DH / 2, 0);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), std("#C9A25B", 0.3, { metalness: 0.8 }));
  knob.position.set(DW - 0.2, DH / 2, 0.08);
  hinge.add(door, knob);
  house.add(hinge);
  const fanlight = new THREE.Mesh(new THREE.CircleGeometry(0.9, 24, 0, Math.PI), trimM);
  fanlight.position.set(0, DH + 0.02, D / 2 + 0.17);
  house.add(fanlight);

  /* ── the room inside ───────────────────────────────────────────── */
  const I = 4.82;
  const inner = paintMat({ base: C.plaster, paint: C.meadow, top: H - 0.3, bottom: 0.15 });
  const plane = (w, h, x, y, z, ry, m) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    p.position.set(x, y, z);
    p.rotation.y = ry;
    p.receiveShadow = true;
    house.add(p);
    return p;
  };
  plane(2 * I, H - 0.3, 0, (H - 0.3) / 2, -I, 0, inner);
  plane(2 * I, H - 0.3, -I, (H - 0.3) / 2, 0, Math.PI / 2, inner);
  plane(2 * I, H - 0.3, I, (H - 0.3) / 2, 0, -Math.PI / 2, inner);
  // interior of the front wall (around the doorway)
  plane(I - DW / 2, H - 0.3, -(I + DW / 2) / 2, (H - 0.3) / 2, I, Math.PI, inner);
  plane(I - DW / 2, H - 0.3, (I + DW / 2) / 2, (H - 0.3) / 2, I, Math.PI, inner);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2 * I, 2 * I), std(C.wood, 0.7));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.02;
  floor.receiveShadow = true;
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(2 * I, 2 * I), std(C.white, 0.95));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = H - 0.3;
  house.add(floor, ceil);
  // skirting
  for (const [w, x, z, ry] of [[2 * I, 0, -I + 0.03, 0], [2 * I, -I + 0.03, 0, Math.PI / 2], [2 * I, I - 0.03, 0, -Math.PI / 2]]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, 0.04), trimM);
    s.position.set(x, 0.13, z);
    s.rotation.y = ry;
    house.add(s);
  }
  // back window glowing with the dusk outside
  const bwf = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.8, 0.1), trimM);
  bwf.position.set(1.8, 3, -I + 0.05);
  const bwg = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.5), new THREE.MeshBasicMaterial({ color: "#F0A774" }));
  bwg.position.set(1.8, 3, -I + 0.11);
  house.add(bwf, bwg);
  // sofa, rug, lamp
  const sofaM = std("#2F3D3E", 0.9);
  const sofa = new THREE.Group();
  const sb = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.9, 0.5), sofaM); sb.position.set(0, 0.85, -0.45);
  const ss = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.45, 1.2), sofaM); ss.position.set(0, 0.45, 0);
  const a1 = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.75, 1.3), sofaM); a1.position.set(-1.6, 0.6, -0.05);
  const a2 = a1.clone(); a2.position.x = 1.6;
  const cush = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.18), std(C.ochre, 0.9)); cush.position.set(-0.9, 0.95, -0.2); cush.rotation.z = 0.15;
  sofa.add(sb, ss, a1, a2, cush);
  sofa.position.set(-1.2, 0, -3.7);
  sofa.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  house.add(sofa);
  const rug = new THREE.Mesh(new THREE.CircleGeometry(1.8, 40), std(C.brick, 1));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(-0.6, 0.03, -1.6);
  house.add(rug);
  const lampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.8, 6), std(C.ink, 0.5));
  lampPost.position.set(2.2, 0.9, -3.9);
  const shadeM = new THREE.MeshStandardMaterial({ color: "#F5E3C0", emissive: "#FFC27A", emissiveIntensity: 0.0, roughness: 0.8 });
  const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.4, 0.45, 16, 1, true), shadeM);
  lampShade.position.set(2.2, 1.9, -3.9);
  house.add(lampPost, lampShade);
  const roomLight = new THREE.PointLight("#FFC48A", 0, 16, 1.6);
  roomLight.position.set(0, 4.8, -0.5);
  const lampLight = new THREE.PointLight("#FFB16A", 0, 7, 2);
  lampLight.position.set(2.2, 1.8, -3.8);
  house.add(roomLight, lampLight);

  // a mural on the left wall, revealed brush stroke by brush stroke
  const muralCanvas = document.createElement("canvas");
  muralCanvas.width = 1024; muralCanvas.height = 576;
  (function drawMural(g) {
    const w = 1024, h = 576;
    const skyG = g.createLinearGradient(0, 0, 0, h);
    skyG.addColorStop(0, "#E7B65A"); skyG.addColorStop(0.6, "#D47B4F"); skyG.addColorStop(1, "#B5553C");
    g.fillStyle = skyG; g.fillRect(0, 0, w, h);
    g.fillStyle = "#F6E7C1"; g.beginPath(); g.arc(720, 230, 95, 0, Math.PI * 2); g.fill();
    const hill = (col, pts) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, h); pts.forEach(([x, y]) => g.lineTo(x, y)); g.lineTo(w, h); g.fill(); };
    hill("#3D6A84", [[0, 380], [180, 330], [380, 360], [600, 310], [820, 350], [1024, 320]]);
    // skyline silhouette
    g.fillStyle = "#1E2A2B";
    g.fillRect(380, 300, 200, 70);
    g.beginPath(); g.arc(480, 300, 62, Math.PI, 0); g.fill();
    g.fillRect(470, 214, 20, 26); g.fillRect(478, 196, 4, 20);
    for (let i = 0; i < 8; i++) { g.fillStyle = "#D47B4F"; g.fillRect(392 + i * 24, 312, 7, 44); }
    g.fillStyle = "#1E2A2B";
    for (const [x, hh] of [[250, 150], [300, 110], [660, 170], [730, 120], [180, 90], [820, 100]]) {
      g.fillRect(x, 370 - hh * 0.45, 26, hh * 0.45 + 10);
      g.beginPath(); g.moveTo(x - 4, 370 - hh * 0.45); g.lineTo(x + 13, 370 - hh); g.lineTo(x + 30, 370 - hh * 0.45); g.fill();
    }
    g.fillRect(0, 360, w, 30);
    hill("#6F8B5E", [[0, 430], [220, 400], [460, 440], [700, 395], [1024, 430]]);
    hill("#4F6A42", [[0, 500], [300, 470], [620, 505], [880, 470], [1024, 490]]);
    g.strokeStyle = "#1E2A2B"; g.lineWidth = 5; g.lineCap = "round";
    for (const [x, y, s] of [[260, 120, 18], [300, 150, 13], [900, 110, 16], [860, 150, 11]]) {
      g.beginPath(); g.moveTo(x - s, y - s * 0.5); g.quadraticCurveTo(x - s * 0.4, y - s * 0.6, x, y); g.quadraticCurveTo(x + s * 0.4, y - s * 0.6, x + s, y - s * 0.5); g.stroke();
    }
  })(muralCanvas.getContext("2d"));
  const muralTex = new THREE.CanvasTexture(muralCanvas);
  muralTex.colorSpace = THREE.SRGBColorSpace;
  muralTex.anisotropy = 4;
  const muralU = { uProg: { value: 0 }, uWall: { value: new THREE.Color(C.meadow) } };
  const muralM = new THREE.MeshStandardMaterial({ map: muralTex, roughness: 0.9 });
  muralM.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, muralU);
    sh.fragmentShader = "uniform float uProg; uniform vec3 uWall;\nfloat hm(float x){return fract(sin(x*91.7)*43758.5453);}\n" +
      sh.fragmentShader.replace("#include <map_fragment>", `
        vec4 texelColor = texture2D(map, vMapUv);
        float band = floor(vMapUv.y * 9.0);
        float off = hm(band) * 0.35 + hm(floor(vMapUv.x * 140.0) + band * 17.0) * 0.05
                  + sin(vMapUv.y * 60.0 + band) * 0.012;
        float m = step(vMapUv.x * 0.8 + off, uProg * 1.3);
        diffuseColor.rgb = mix(uWall, texelColor.rgb, m);`);
  };
  const mural = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 3.6), muralM);
  mural.position.set(-I + 0.02, 3.3, 0.3);
  mural.rotation.y = Math.PI / 2;
  mural.receiveShadow = true;
  house.add(mural);

  /* ── paint flecks drifting in the air ──────────────────────────── */
  const FN = mobile ? 260 : 600;
  const fpos = new Float32Array(FN * 3), fcol = new Float32Array(FN * 3);
  const palette = [C.brick, C.ochre, C.meadow, C.cherwell, "#B9C7C4", "#F6E7C1"].map((c) => new THREE.Color(c));
  for (let i = 0; i < FN; i++) {
    fpos[i * 3] = (Math.random() - 0.5) * 140;
    fpos[i * 3 + 1] = Math.random() * 40;
    fpos[i * 3 + 2] = 40 - Math.random() * 180;
    const c = palette[i % palette.length];
    fcol.set([c.r, c.g, c.b], i * 3);
  }
  const fgeo = new THREE.BufferGeometry();
  fgeo.setAttribute("position", new THREE.BufferAttribute(fpos, 3));
  fgeo.setAttribute("color", new THREE.BufferAttribute(fcol, 3));
  const flecks = new THREE.Points(fgeo, new THREE.PointsMaterial({ size: 0.35, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false }));
  scene.add(flecks);

  /* ── camera route ──────────────────────────────────────────────── */
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const keys = [
    [0.000, V(0, 34, 100),      V(0, 15, -115)],
    [0.070, V(-92, 30, -38),    V(-18, 12, -112)],
    [0.130, V(-16, 32, -50),    V(4, 14, -118)],
    [0.190, V(64, 27, -46),     V(46, 15, -104)],
    [0.300, V(12, 6.5, 28),     V(0, 3.6, 0)],
    [0.429, V(-9, 4, 19),       V(0, 3.2, 0)],
    [0.521, V(0, 1.75, 11),     V(0, 1.6, 0)],
    [0.586, V(0, 1.7, 4.2),     V(0, 1.8, -5)],
    [0.650, V(0.4, 1.8, 2.4),   V(-0.5, 2.6, -5)],
    [0.761, V(1.2, 1.8, 1.8),   V(-2, 2.8, -5)],
    [0.834, V(2.2, 2.0, 1.4),   V(-5, 3.2, 0.2)],
    [1.000, V(2.9, 2.1, 1.6),   V(-5, 3.3, 0.3)],
  ];
  const ease = (u) => u * u * (3 - 2 * u);
  const camPos = V(0, 0, 0), camTarget = V(0, 0, 0);
  function route(p) {
    let i = 0;
    while (i < keys.length - 2 && p > keys[i + 1][0]) i++;
    const [t0, p0, l0] = keys[i], [t1, p1, l1] = keys[i + 1];
    const u = ease(THREE.MathUtils.clamp((p - t0) / (t1 - t0), 0, 1));
    camPos.lerpVectors(p0, p1, u);
    camTarget.lerpVectors(l0, l1, u);
  }
  const range = (p, a, b) => THREE.MathUtils.clamp((p - a) / (b - a), 0, 1);

  /* ── overlays, chapter dots, header colour ─────────────────────── */
  const chapters = [...section.querySelectorAll(".story__ch")].map((el) => ({ el, from: +el.dataset.from, to: +el.dataset.to }));
  const dots = [...section.querySelectorAll(".story__dots li")];
  function overlays(p) {
    for (const c of chapters) {
      const fadeIn = c.from === 0 ? 1 : range(p, c.from, c.from + 0.04);
      const fadeOut = 1 - range(p, c.to - 0.04, c.to);
      const o = Math.min(fadeIn, fadeOut);
      c.el.style.opacity = o.toFixed(3);
      c.el.style.transform = `translate3d(0, ${((1 - fadeIn) * 40 - (1 - fadeOut) * 40).toFixed(1)}px, 0)`;
      c.el.style.visibility = o < 0.01 ? "hidden" : "visible";
    }
    let active = 0;
    dots.forEach((d, i) => { if (p >= +d.dataset.at - 0.02) active = i; });
    dots.forEach((d, i) => d.classList.toggle("is-on", i === active));
  }

  /* ── landmark labels that follow the buildings during the flyover ── */
  const marks = [
    ["Radcliffe Camera", "James Gibbs · 1749", 0, 31, 0, "Merton Brick", C.brick, dome.material],
    ["Tom Tower", "Christopher Wren · 1682", -48, 31.5, 23.2, "Christ Church Ochre", C.ochre, tomPaint],
    ["University Church", "Spire c. 1320", 16, 45.5, 16, "Port Meadow", C.meadow, maryPaint],
    ["All Souls", "Hawksmoor’s twin towers", 40, 29, -10, "Cherwell", C.cherwell, soulsPaint],
    ["Sheldonian Theatre", "Christopher Wren · 1669", -8, 22.5, -38.5, "Isis Mist", "#B9C7C4", shelPaint],
    ["Bridge of Sighs", "Hertford College · 1914", -32, 12.5, -18, "Headington Clay", "#C08A68", bridgePaint],
    ["Magdalen Tower", "Completed 1509", 74, 41.5, 16, "Magdalen Rose", "#D4A5A0", magPaint],
  ];
  const labelBox = section.querySelector(".story__labels");
  const labels = marks.map(([name, sub, x, y, z, paintName, hex, mat]) => {
    const el = document.createElement("div");
    el.className = "lm";
    el.innerHTML = `<div class="lm__card"><span class="lm__name">${name}</span><span class="lm__sub">${sub}</span>` +
      `<span class="lm__paint"><b style="background:${hex}"></b>${paintName}</span></div><i></i>`;
    labelBox.appendChild(el);
    return { el, mat, pos: new THREE.Vector3(x, y, z).add(sky0.position) };
  });
  const proj = new THREE.Vector3(), toMark = new THREE.Vector3();
  // hide a label when its building is behind another one
  const ray = new THREE.Raycaster();
  const occluders = [];
  sky0.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) occluders.push(o); });
  let labelTick = 0;
  function placeLabels(p) {
    const vis = range(p, 0.075, 0.1) * (1 - range(p, 0.215, 0.245));
    labelBox.style.opacity = vis.toFixed(3);
    if (vis <= 0) return;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const checkHidden = labelTick++ % 4 === 0;
    for (const l of labels) {
      if (checkHidden) {
        toMark.subVectors(l.pos, camera.position);
        const dist = toMark.length();
        ray.set(camera.position, toMark.normalize());
        ray.far = dist - 2.5;
        l.hidden = ray.intersectObjects(occluders, false).length > 0;
      }
      proj.copy(l.pos).project(camera);
      const on = !l.hidden && proj.z < 1 && Math.abs(proj.x) < 0.9 && proj.y < 1.25 && proj.y > -0.6;
      l.el.classList.toggle("is-on", on);
      l.el.classList.toggle("is-painted", l.mat.userData.u.uProg.value > 0.3);
      // keep the card below the header even when the tip of the building is off the top
      const y = Math.max(((1 - proj.y) / 2) * h, 150);
      l.x = Math.min(Math.max(((proj.x + 1) / 2) * w, 90), w - 90);
      l.y = y;
      l.on = on;
    }
    // nudge labels apart so their cards never sit on top of each other
    const shown = labels.filter((l) => l.on).sort((a, b) => a.y - b.y);
    for (let i = 0; i < shown.length; i++) {
      for (let j = 0; j < i; j++) {
        const a = shown[j], b = shown[i];
        if (Math.abs(a.x - b.x) < 190 && Math.abs(a.y - b.y) < 70) b.y = a.y + 70;
      }
    }
    for (const l of labels) l.el.style.transform = `translate3d(${l.x.toFixed(1)}px, ${l.y.toFixed(1)}px, 0)`;
  }

  /* ── scroll + render loop ──────────────────────────────────────── */
  let target = 0, prog = 0, visible = true;
  ScrollTrigger.create({
    trigger: section, start: "top top", end: "bottom bottom",
    onUpdate: (s) => { target = s.progress; },
  });
  // header goes light-on-dark only while the story fills the screen behind it
  const headerMode = () => root.classList.toggle("in-story", section.getBoundingClientRect().bottom > 80);
  addEventListener("scroll", headerMode, { passive: true });
  headerMode();
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(section);

  let mx = 0, my = 0;
  addEventListener("pointermove", (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });
  const look = V(0, 0, 0);

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * renderer.getPixelRatio())) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
  }

  const clock = new THREE.Clock();
  function frame() {
    requestAnimationFrame(frame);
    if (!visible) return;
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    prog += (target - prog) * Math.min(1, dt * 4.5);
    resize();

    route(prog);
    const inside = range(prog, 0.54, 0.595);
    const sway = 1 - inside * 0.8;
    camera.position.copy(camPos).add(look.set(mx * 1.6 * sway, -my * 0.8 * sway, 0));
    camera.lookAt(camTarget);

    // paint progress for each part of the story
    tomPaint.userData.u.uProg.value = range(prog, 0.06, 0.11);
    bridgePaint.userData.u.uProg.value = range(prog, 0.08, 0.125);
    shelPaint.userData.u.uProg.value = range(prog, 0.095, 0.14);
    dome.material.userData.u.uProg.value = range(prog, 0.10, 0.15);
    drum.material.userData.u.uProg.value = range(prog, 0.14, 0.19);
    maryPaint.userData.u.uProg.value = range(prog, 0.12, 0.17);
    soulsPaint.userData.u.uProg.value = range(prog, 0.14, 0.19);
    magPaint.userData.u.uProg.value = range(prog, 0.165, 0.215);
    ext.userData.u.uProg.value = range(prog, 0.29, 0.43);
    doorM.userData.u.uProg.value = range(prog, 0.38, 0.475);
    inner.userData.u.uProg.value = range(prog, 0.613, 0.742);
    muralU.uProg.value = range(prog, 0.807, 0.945);
    hinge.rotation.y = range(prog, 0.466, 0.54) * 1.45;

    const lit = range(prog, 0.447, 0.586);
    roomLight.intensity = 6 + lit * 34;
    lampLight.intensity = range(prog, 0.632, 0.724) * 6;
    shadeM.emissiveIntensity = range(prog, 0.632, 0.724) * 1.2;
    glassM.emissiveIntensity = lit * 0.9;

    // flecks drift and twinkle
    flecks.rotation.y = t * 0.01;
    flecks.position.y = Math.sin(t * 0.3) * 0.6;
    lampLights.forEach((b, i) => b.scale.setScalar(1 + Math.sin(t * 2 + i) * 0.04));

    overlays(prog);
    placeLabels(prog);
    renderer.render(scene, camera);
  }
  resize();
  frame();
  section.classList.add("is-ready");
})();
