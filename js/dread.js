'use strict';
// ======================================================================
//  屍潮恐怖片場：只加視覺佈景，不加入碰撞，也不改導航網格。
// ======================================================================
const Dread = (() => {
  let root = null, clock = 0;
  let lights = [], lightSources = [];
  let fireMat = null, fogMat = null, flyMat = null, driftMat = null;
  let tubeMat = null, flameMat = null;
  let doorZones = [];
  const ownGeos = new Set(), ownMats = new Set(), ownTexs = new Set();
  const nearI = new Int32Array(3), nearD = new Float32Array(3);
  const dummy = new THREE.Object3D(), q0 = new THREE.Quaternion();
  const DOWN = new THREE.Vector3(0, -1, 0);
  const PLUS_Z = new THREE.Vector3(0, 0, 1);
  const BLOOD_Z = 0.018, relicMats = {};
  const NO_LEAF = new Set(['metro', 'aquarium', 'ferry', 'shenting', 'yunding', 'lieche']);   // 室內、海底、雪地不會有落葉

  function geo(g) { ownGeos.add(g); return g; }
  function mat(m) { ownMats.add(m); return m; }
  function tex(t) { ownTexs.add(t); return t; }
  function add(o) { root.add(o); return o; }
  function srgbTexture(c) {
    const t = tex(canvasTex(c, { srgb: true, repeat: false }));
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    return t;
  }
  function linearTexture(c) {
    const t = tex(canvasTex(c, { repeat: false }));
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    return t;
  }

  // FNV-1a + mulberry32；地圖與章節相同時，每個玩家得到完全相同的擺設。
  function seeded(label) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < label.length; i++) { h ^= label.charCodeAt(i); h = Math.imul(h, 16777619); }
    return () => { h = (h + 0x6d2b79f5) | 0; let t = h; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const range = (rng, a, b) => a + (b - a) * rng();
  function shuffleSeeded(a, rng) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)), v = a[i]; a[i] = a[j]; a[j] = v; }
    return a;
  }
  function count(base, touch) { return Math.max(1, Math.round(base * (touch ? 0.4 : 1))); }
  function farFromGoals(x, z, r = 1.6) {
    const rr = r * r;
    for (let i = 0; i < ZM.pts.length; i++) { const p = ZM.pts[i], dx = x - p.x, dz = z - p.z; if (dx * dx + dz * dz < rr) return false; }
    return true;
  }
  function nearDoor(x, z, r = 1.45) {
    const rr = r * r, R = ZM.room, D = R && R.door;
    if (D && (x - D.x) ** 2 + (z - D.z) ** 2 < rr) return true;
    const def = typeof MAPDEFS !== 'undefined' && MAPDEFS[CUR_MAP], ed = def && def.zmExitDoor;
    if (ed && (x - ed.x) ** 2 + (z - ed.z) ** 2 < rr) return true;
    for (let i = 0; i < doorZones.length; i++) {
      const b = doorZones[i];
      const px = Math.max(b.min.x, Math.min(x, b.max.x)), pz = Math.max(b.min.z, Math.min(z, b.max.z));
      if ((x - px) ** 2 + (z - pz) ** 2 < rr) return true;
    }
    return false;
  }
  // 只取導航網格的可走側；向下確認地面，水平射線確認不是牆內或門縫。
  function groundAtSafe(x, z, clearance = 0.42) {
    if (!farFromGoals(x, z, 1.72) || nearDoor(x, z, 1.15)) return null;
    const y = topGround(x, z), o = new THREE.Vector3(x, y + 2.1, z), hit = rayWorld(o, DOWN, 4.2);
    if (!hit || !hit.n || hit.n.y < 0.72) return null;
    const gy = o.y - hit.t;
    if (Math.abs(gy - y) > 0.24) return null;
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    o.y = gy + 0.68;
    for (let i = 0; i < 4; i++) {
      const d = new THREE.Vector3(dirs[i][0], 0, dirs[i][1]), h = rayWorld(o, d, clearance);
      if (h && h.t < clearance) return null;
    }
    return gy;
  }
  function candidates(rng) {
    const out = [], nodes = NAV && NAV.nodes || [];
    const stride = Math.max(2, Math.ceil(nodes.length / 950));
    for (let i = 0; i < nodes.length; i += stride) {
      const n = nodes[i];
      if (!n || !n.n || n.n.length < 2) continue;
      const y = groundAtSafe(n.x, n.z, 0.5);
      if (y == null || Math.abs(y - n.y) > 0.5) continue;
      out.push({ x: n.x, y, z: n.z });
    }
    shuffleSeeded(out, rng);
    return out;
  }
  function takeSpaced(pool, n, rng, spacing = 2.2, used = []) {
    const out = [], rr = spacing * spacing;
    for (let i = 0; i < pool.length && out.length < n; i++) {
      const p = pool[i]; let ok = true;
      for (let j = 0; j < used.length; j++) { const dx = p.x - used[j].x, dz = p.z - used[j].z; if (dx * dx + dz * dz < rr) { ok = false; break; } }
      if (!ok) continue;
      const x = p.x + range(rng, -0.48, 0.48), z = p.z + range(rng, -0.48, 0.48), y = groundAtSafe(x, z, 0.36);
      if (y == null) continue;
      const q = { x, y, z, yaw: rng() * Math.PI * 2 }; out.push(q); used.push(q);
    }
    return out;
  }
  function planePlacement(p, sx, sy, yaw, lift = BLOOD_Z) {
    return { x: p.x, y: p.y + lift, z: p.z, sx, sy, sz: 1, rx: -Math.PI / 2, ry: yaw || 0, rz: 0 };
  }
  function wallPlacements(pool, n, rng, minH, maxH) {
    const out = [];
    for (let i = 0; i < pool.length && out.length < n; i++) {
      const p = pool[i], a0 = rng() * Math.PI * 2;
      for (let k = 0; k < 5; k++) {
        const a = a0 + k * 1.256637, d = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
        const o = new THREE.Vector3(p.x, p.y + range(rng, minH, maxH), p.z), h = rayWorld(o, d, 5.5);
        if (!h || !h.n || Math.abs(h.n.y) > 0.25 || h.t < 0.65) continue;
        const x = o.x + d.x * h.t, y = o.y, z = o.z + d.z * h.t;
        if (!farFromGoals(x, z, 1.7) || nearDoor(x, z, 1.35) || (MAPDEFS[CUR_MAP] && MAPDEFS[CUR_MAP].noWallDecal && MAPDEFS[CUR_MAP].noWallDecal(x, z))) continue;
        const qq = new THREE.Quaternion().setFromUnitVectors(PLUS_Z, h.n);
        q0.setFromAxisAngle(h.n, range(rng, -0.35, 0.35)); qq.premultiply(q0);
        out.push({ x: x + h.n.x * 0.018, y: y + h.n.y * 0.018, z: z + h.n.z * 0.018, q: qq, sx: 1, sy: 1, sz: 1 });
        break;
      }
    }
    return out;
  }

  function applyPlacement(o, p) {
    o.position.set(p.x, p.y, p.z);
    if (p.q) o.quaternion.copy(p.q); else o.rotation.set(p.rx || 0, p.ry || 0, p.rz || 0, 'YXZ');   // 先平躺再轉向,貼地物件才不會立起來
    o.scale.set(p.sx == null ? 1 : p.sx, p.sy == null ? 1 : p.sy, p.sz == null ? 1 : p.sz);
    o.updateMatrix();
  }
  // 大量小物件分段批次，避免單一 instance buffer 過大，同時維持極低 draw call。
  function instances(g, m, list, chunk = 192, colorFn = null, external = false) {
    if (!external) geo(g);
    const by = new Map(), cell = 80; for (const p of list) { const k = list.length < 12 || list.length * g.attributes.position.count < 6000 ? '' : cullKey(p.x, p.z, cell); if (!by.has(k)) by.set(k, []); by.get(k).push(p); }   // 依位置分批,鏡頭外的整批略過
    for (const list of by.values()) for (let off = 0; off < list.length; off += chunk) {
      const num = Math.min(chunk, list.length - off), im = new THREE.InstancedMesh(g, m, num), ms = [];
      for (let i = 0; i < num; i++) {
        const p = list[off + i]; applyPlacement(dummy, p); im.setMatrixAt(i, dummy.matrix); ms.push(dummy.matrix.clone());
        if (colorFn) im.setColorAt(i, colorFn(p, off + i));
      }
      im.instanceMatrix.needsUpdate = true; { const [s, dim] = cullSphere(g, ms); im.geometry = external ? cullGeo(g, s) : geo(cullGeo(g, s));   // 外部模型的頂點資料是共用的,不能在這裡釋放
        cullAdd(im, s, cullFar(dim)); } im.castShadow = !m.transparent; im.receiveShadow = true; add(im);
    }
  }

  function bloodTexture(kind, rng) {
    if (typeof GORETEX !== 'undefined' && GORETEX.ready) { const gore = GI[kind]; return { gore, map: { gore } }; }
    const S = 256, c = makeCanvas(S, S), g = c.getContext('2d'), r = makeCanvas(S, S), gr = r.getContext('2d');
    g.clearRect(0, 0, S, S); gr.fillStyle = '#ffffff'; gr.fillRect(0, 0, S, S);
    function blob(ctx, cx, cy, rad, fill, rough) {
      ctx.fillStyle = fill; ctx.beginPath();
      for (let i = 0; i <= 72; i++) {
        const a = i / 72 * Math.PI * 2, wobble = 0.72 + 0.19 * Math.sin(a * 3 + rough) + 0.11 * Math.sin(a * 7 - rough * 2) + range(rng, -0.055, 0.055);
        const x = cx + Math.cos(a) * rad * wobble, y = cy + Math.sin(a) * rad * wobble * (kind === 'smear' ? 0.28 : 0.82);
        if (!i) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath(); ctx.fill();
    }
    if (kind === 'foot') {
      for (let side = -1; side <= 1; side += 2) {
        g.save(); g.translate(128 + side * 42, 126); g.rotate(side * -0.12); g.fillStyle = 'rgba(72,3,2,.94)';
        g.beginPath(); g.ellipse(0, 5, 20, 48, 0, 0, Math.PI * 2); g.fill();
        g.globalCompositeOperation = 'destination-out'; for (let y = -25; y < 38; y += 14) g.fillRect(-18, y, 36, 5); g.restore();
      }
    } else if (kind === 'hand') {
      g.strokeStyle = 'rgba(82,2,2,.92)'; g.lineCap = 'round';
      for (let i = 0; i < 5; i++) { g.lineWidth = 13 - i * 0.6; g.beginPath(); g.moveTo(98 + i * 15, 139); g.lineTo(82 + i * 21, 49 + Math.abs(i - 2) * 13); g.stroke(); }
      g.fillStyle = 'rgba(76,2,2,.96)'; g.beginPath(); g.ellipse(128, 151, 55, 44, -0.12, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(61,2,1,.7)'; g.fillRect(104, 160, 48, 85);
    } else if (kind === 'spray') {
      for (let i = 0; i < 95; i++) { const a = range(rng, -1.05, 1.05), d = Math.pow(rng(), 0.45) * 116, rr = range(rng, 1.1, 6.5) * (1 - d / 170); g.fillStyle = `rgba(${70 + (rng() * 28 | 0)},2,2,${range(rng, .45, .95)})`; g.beginPath(); g.arc(56 + Math.cos(a) * d, 128 + Math.sin(a) * d, rr, 0, Math.PI * 2); g.fill(); }
    } else {
      blob(g, 128, 128, kind === 'smear' ? 111 : 104, kind === 'dry' ? 'rgba(61,15,7,.94)' : 'rgba(91,2,2,.94)', 3.1);
      g.globalCompositeOperation = 'source-atop';
      const gl = g.createRadialGradient(104, 88, 3, 128, 128, 115); gl.addColorStop(0, 'rgba(196,28,18,.62)'); gl.addColorStop(.42, 'rgba(112,3,3,.42)'); gl.addColorStop(1, 'rgba(30,2,1,.7)'); g.fillStyle = gl; g.fillRect(0, 0, S, S); g.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 26; i++) { const a = rng() * Math.PI * 2, d = range(rng, 88, 126), rr = range(rng, 1.2, 5); g.fillStyle = 'rgba(72,2,2,.75)'; g.beginPath(); g.arc(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, rr, 0, Math.PI * 2); g.fill(); }
    }
    if (kind !== 'foot' && kind !== 'hand' && kind !== 'spray') {
      gr.clearRect(0, 0, S, S); blob(gr, 128, 128, kind === 'smear' ? 111 : 104, kind === 'dry' ? '#d8d8d8' : '#383838', 3.1);
    }
    return { map: srgbTexture(c), rough: linearTexture(r) };
  }
  const GI = { wet: 0, dry: 1, smear: 2, spray: 3, hand: 5, foot: 6 };
  function bloodMaterial(set, roughness) {
    if (set.gore != null) return GORETEX.mat(set.gore);
    return mat(std({ map: set.map, roughnessMap: set.rough, roughness, metalness: 0.03, envMapIntensity: 1.25, transparent: true, alphaTest: 0.025, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -3 }));
  }
  function flatBloodMaterial(map, roughness) {
    if (map && map.gore != null) return GORETEX.mat(map.gore);
    return mat(std({ map, roughness, transparent: true, alphaTest: 0.035, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5 }));
  }

  function addBlood(pool, rng, touch) {
    const plane = new THREE.PlaneGeometry(1, 1), used = [];
    const wet = bloodTexture('wet', rng), dry = bloodTexture('dry', rng), smear = bloodTexture('smear', rng);
    const foot = bloodTexture('foot', rng), spray = bloodTexture('spray', rng), hand = bloodTexture('hand', rng);
    const wetP = takeSpaced(pool, count(18, touch), rng, 4.2, used).map(p => planePlacement(p, range(rng, 2.2, 5.2), range(rng, 1.7, 4.2), p.yaw));
    const dryP = takeSpaced(pool, count(13, touch), rng, 3.4, used).map(p => planePlacement(p, range(rng, 1.4, 3.8), range(rng, 1.2, 3.2), p.yaw));
    instances(plane, bloodMaterial(wet, 0.34), wetP); instances(plane.clone(), bloodMaterial(dry, 0.86), dryP);

    const smears = [], steps = [];
    for (let s = 0; s + 1 < ZM.pts.length; s++) {
      const A = ZM.pts[s], B = ZM.pts[s + 1], path = typeof findPath === 'function' ? findPath(A.x, A.z, B.x, B.z, A.y, B.y) : null;
      if (!path || path.length < 4) continue;
      const mid = Math.max(1, Math.min(path.length - 2, Math.floor(path.length * range(rng, .28, .72))));
      for (let j = -1; j <= 1 && smears.length < count(18, touch); j++) {
        const k = Math.max(0, Math.min(path.length - 1, mid + j)), p = path[k], p2 = path[Math.min(path.length - 1, k + 1)], y = groundAtSafe(p.x, p.z, .25);
        if (y == null) continue; const yaw = Math.atan2(p2.x - p.x, p2.z - p.z);
        smears.push(planePlacement({ x: p.x, y, z: p.z }, range(rng, .45, .8), range(rng, 1.8, 3.6), yaw, BLOOD_Z + .003));
      }
      for (let j = 0; j < 8 && steps.length < count(78, touch); j++) {
        const k = Math.min(path.length - 1, Math.floor((j + 1) / 9 * path.length)), p = path[k], p2 = path[Math.min(path.length - 1, k + 1)], yaw = Math.atan2(p2.x - p.x, p2.z - p.z), side = j & 1 ? .18 : -.18;
        const x = p.x + Math.cos(yaw) * side, z = p.z - Math.sin(yaw) * side, y = groundAtSafe(x, z, .22);
        if (y != null) steps.push(planePlacement({ x, y, z }, .42, .58, yaw, BLOOD_Z + .006));
      }
    }
    instances(plane.clone(), bloodMaterial(smear, .48), smears);
    instances(plane.clone(), flatBloodMaterial(foot.map, .63), steps);
    const wallsA = wallPlacements(pool, count(16, touch), rng, .65, 2.25), wallsB = wallPlacements(pool.slice().reverse(), count(10, touch), rng, .75, 1.85);
    for (let i = 0; i < wallsA.length; i++) { wallsA[i].sx = range(rng, .8, 1.8); wallsA[i].sy = range(rng, .65, 1.55); }
    for (let i = 0; i < wallsB.length; i++) { wallsB[i].sx = range(rng, .45, .8); wallsB[i].sy = range(rng, .55, .9); }
    instances(plane.clone(), flatBloodMaterial(spray.map, .72), wallsA);
    instances(plane.clone(), flatBloodMaterial(hand.map, .69), wallsB);
  }

  function loftTube(path, sides, color, oval = 1) {
    const pos = [], uv = [], col = [], idx = [], tangent = new THREE.Vector3(), b1 = new THREE.Vector3(), b2 = new THREE.Vector3(), ref = new THREE.Vector3();
    for (let i = 0; i < path.length; i++) {
      const p = path[i], a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)];
      tangent.set(b.x - a.x, b.y - a.y, b.z - a.z).normalize(); ref.set(Math.abs(tangent.y) < .9 ? 0 : 1, Math.abs(tangent.y) < .9 ? 1 : 0, 0);
      b1.crossVectors(tangent, ref).normalize(); b2.crossVectors(tangent, b1).normalize();
      for (let j = 0; j < sides; j++) {
        const a0 = j / sides * Math.PI * 2, cs = Math.cos(a0), sn = Math.sin(a0), rr = p.r;
        pos.push(p.x + b1.x * cs * rr + b2.x * sn * rr * oval, p.y + b1.y * cs * rr + b2.y * sn * rr * oval, p.z + b1.z * cs * rr + b2.z * sn * rr * oval);
        uv.push(j / sides, i / (path.length - 1)); col.push(color[0], color[1], color[2]);
      }
    }
    for (let i = 0; i + 1 < path.length; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + (j + 1) % sides, c = a + sides, d = b + sides; idx.push(a, c, b, b, c, d); }
    const first = pos.length / 3; pos.push(path[0].x, path[0].y, path[0].z); uv.push(.5, 0); col.push(...color);
    const last = pos.length / 3; const pe = path[path.length - 1]; pos.push(pe.x, pe.y, pe.z); uv.push(.5, 1); col.push(...color);
    for (let j = 0; j < sides; j++) { idx.push(first, (j + 1) % sides, j); const a = (path.length - 1) * sides + j, b = (path.length - 1) * sides + (j + 1) % sides; idx.push(last, a, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  function merge(parts) { const g = mergeGeos(parts); for (let i = 0; i < parts.length; i++) parts[i].dispose(); return g; }
  function corpseGeometry(slumped, soldier) {
    const skin = [.48, .25, .18], shirt = [.18, .22, .2], pants = [.11, .12, .13], dark = [.055, .045, .04];
    const parts = [];
    if (!slumped) {
      parts.push(loftTube([{x:0,y:.17,z:-.18,r:.31},{x:0,y:.22,z:.1,r:.39},{x:0,y:.25,z:.54,r:.34},{x:0,y:.2,z:.78,r:.22}], 10, shirt, .7));
      parts.push(loftTube([{x:0,y:.2,z:.78,r:.19},{x:.01,y:.23,z:.95,r:.23},{x:-.02,y:.2,z:1.13,r:.15}], 10, skin, .9));
      parts.push(loftTube([{x:-.21,y:.18,z:-.18,r:.22},{x:-.24,y:.14,z:-.55,r:.18},{x:-.32,y:.11,z:-.96,r:.115}], 9, pants, .72));
      parts.push(loftTube([{x:.21,y:.18,z:-.18,r:.22},{x:.32,y:.13,z:-.55,r:.18},{x:.22,y:.1,z:-.98,r:.115}], 9, pants, .72));
      parts.push(loftTube([{x:-.29,y:.21,z:.51,r:.14},{x:-.55,y:.13,z:.19,r:.12},{x:-.72,y:.08,z:-.12,r:.085}], 8, shirt, .78));
      parts.push(loftTube([{x:.29,y:.21,z:.51,r:.14},{x:.57,y:.2,z:.27,r:.12},{x:.71,y:.09,z:.02,r:.085}], 8, shirt, .78));
    } else {
      parts.push(loftTube([{x:0,y:.22,z:-.1,r:.32},{x:0,y:.43,z:.12,r:.38},{x:0,y:.68,z:.37,r:.33},{x:0,y:.82,z:.51,r:.22}], 10, shirt, .72));
      parts.push(loftTube([{x:0,y:.82,z:.51,r:.19},{x:-.02,y:1.01,z:.58,r:.22},{x:-.06,y:1.12,z:.68,r:.14}], 10, skin, .9));
      parts.push(loftTube([{x:-.18,y:.22,z:-.1,r:.22},{x:-.25,y:.13,z:-.48,r:.17},{x:-.38,y:.1,z:-.83,r:.11}], 9, pants, .72));
      parts.push(loftTube([{x:.18,y:.22,z:-.1,r:.22},{x:.32,y:.12,z:-.44,r:.17},{x:.48,y:.09,z:-.72,r:.11}], 9, pants, .72));
      parts.push(loftTube([{x:-.28,y:.68,z:.36,r:.13},{x:-.49,y:.42,z:.22,r:.11},{x:-.58,y:.17,z:.02,r:.08}], 8, shirt, .75));
      parts.push(loftTube([{x:.28,y:.68,z:.36,r:.13},{x:.47,y:.39,z:.16,r:.11},{x:.55,y:.16,z:-.05,r:.08}], 8, shirt, .75));
    }
    parts.push(loftTube([{x:-.31,y:.08,z:-.96,r:.12},{x:-.32,y:.07,z:-1.13,r:.13},{x:-.34,y:.055,z:-1.27,r:.07}], 8, dark, .55));
    parts.push(loftTube([{x:.22,y:.07,z:-.98,r:.12},{x:.23,y:.06,z:-1.15,r:.13},{x:.26,y:.05,z:-1.29,r:.07}], 8, dark, .55));
    if (soldier && !slumped) parts.push(loftTube([{x:0,y:.21,z:.94,r:.235},{x:-.01,y:.24,z:1.04,r:.245},{x:-.025,y:.21,z:1.13,r:.17}], 10, [.12,.15,.1], .82));
    return merge(parts);
  }
  function sheetGeometry() {
    const nx = 12, nz = 18, pos = [], uv = [], col = [], idx = [];
    for (let z = 0; z <= nz; z++) for (let x = 0; x <= nx; x++) {
      const u = x / nx, v = z / nz, xx = (u - .5) * 1.15, zz = (v - .5) * 2.45;
      const torso = Math.exp(-(xx * xx * 6 + (zz - .25) * (zz - .25) * 2.2)) * .42, legs = Math.exp(-(xx * xx * 12 + (zz + .58) * (zz + .58) * 3.2)) * .24;
      const y = .035 + torso + legs + Math.sin(u * 19 + v * 9) * .018 * (1 - Math.abs(u - .5));
      pos.push(xx, y, zz); uv.push(u, v); const stain = Math.exp(-((u-.62)**2+(v-.42)**2)*55); col.push(1, 1-stain*.55, 1-stain*.58);
    }
    for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) { const a = z*(nx+1)+x,b=a+1,c=a+nx+1,d=c+1; idx.push(a,c,b,b,c,d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.setAttribute('color',new THREE.Float32BufferAttribute(col,3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  function bagGeometry() {
    const path = [];
    for (let i = 0; i < 13; i++) { const v = i / 12, z = (v-.5)*2.25, bulge = Math.sin(Math.PI*v); path.push({x:0,y:.2 + .06*bulge,z,r:.09 + .43*Math.pow(bulge,.55)}); }
    return loftTube(path, 12, [.055,.06,.055], .5);
  }
  function remainsGeometry() {
    const p = [], bone = [.66,.59,.48], meat = [.38,.035,.025];
    for (let i = 0; i < 7; i++) {
      const z = -.2 + i*.09, path = [];
      for (let k = 0; k < 7; k++) { const t = k/6, a = -1.25 + t*2.5; path.push({x:Math.sin(a)*(.38+i*.012),y:.11+Math.cos(a)*.13,z,r:.018}); }
      p.push(loftTube(path, 6, bone, .8));
    }
    p.push(loftTube([{x:0,y:.09,z:-.34,r:.045},{x:.02,y:.1,z:.03,r:.055},{x:-.02,y:.1,z:.38,r:.04}],7,bone,.8));
    p.push(loftTube([{x:-.28,y:.08,z:-.24,r:.12},{x:.05,y:.11,z:-.06,r:.16},{x:.3,y:.08,z:.2,r:.1}],9,meat,.65));
    p.push(loftTube([{x:-.2,y:.07,z:.28,r:.055},{x:.06,y:.1,z:.45,r:.07},{x:.34,y:.07,z:.38,r:.045}],7,meat,.75));
    return merge(p);
  }
  function addCorpses(pool, rng, touch) {
    const used = [], bodyN = count(16, touch), bodyP = takeSpaced(pool, bodyN, rng, 5.5, used);
    const bodyMat = mat(std({ color: 0xffffff, vertexColors: true, roughness: .88, envMapIntensity: .45 }));
    let external = null;
    if (typeof window.dreadCorpse === 'function') {
      try { const v = window.dreadCorpse(rng); if (v && v.geo && v.mat && v.geo.attributes && v.geo.attributes.position && v.geo.attributes.normal && v.geo.attributes.uv) external = v; } catch (e) { console.warn('Dread：外部屍體模型載入失敗，改用內建模型。', e); }
    }
    for (let i = 0; i < bodyP.length; i++) { bodyP[i].sx = bodyP[i].sy = bodyP[i].sz = range(rng,.9,1.08); bodyP[i].ry = bodyP[i].yaw; }
    let kinds = typeof CAST !== 'undefined' ? CAST.bodies() : [];
    const anc = ancOn();
    if (anc && kinds.length > 3) kinds = [['m2', 0, 'relic'], ['f1', 1, 'relic'], ['m1', 3, 'relic2']].map(([n, i, k]) => ({ geo: kinds[i].geo, mat: relicMats[k + n] || (relicMats[k + n] = CAST.mat(n, SKINS.T[FIT.idx[k]], {})) }));   // 古城裡只有古代的死者
    if (CUR_MAP === 'lieche' && kinds.length > 3) kinds = [['m2', 0, 'dune2'], ['f1', 1, 'duneF'], ['m1', 3, 'dune']].map(([n, i, k]) => ({ geo: kinds[i].geo, mat: relicMats[k + n] || (relicMats[k + n] = CAST.mat(n, SKINS.T[FIT.idx[k]], {})) }));   // 列車上只有沙蘭港的居民
    if (kinds.length) {
      const n = Math.min(bodyP.length, touch ? 5 : 12);   // 寫實屍體面數較高,數量少一點
      bodyP.length = n;
      kinds.forEach((K, k) => { const L = bodyP.filter((p, i) => i % kinds.length === k); if (L.length) instances(K.geo, K.mat, L, 96, null, true); });
    } else if (external) instances(external.geo, external.mat, bodyP, 96, null, true);
    else {
      const slumpN = Math.min(bodyP.length, count(4, touch)), soldierN = Math.min(bodyP.length - slumpN, count(5, touch));
      const civilians = bodyP.slice(0, bodyP.length - slumpN - soldierN), soldiers = bodyP.slice(civilians.length, bodyP.length - slumpN), slumped = bodyP.slice(bodyP.length - slumpN);
      instances(corpseGeometry(false, false), bodyMat, civilians, 96, p => new THREE.Color(range(rng,.7,1),range(rng,.72,.94),range(rng,.68,.9)));
      instances(corpseGeometry(false, true), bodyMat, soldiers, 96, p => new THREE.Color(range(rng,.55,.72),range(rng,.62,.76),range(rng,.48,.64)));
      instances(corpseGeometry(true, false), bodyMat, slumped, 96, p => new THREE.Color(range(rng,.65,.9),range(rng,.68,.88),range(rng,.62,.82)));
    }
    const sheetP = takeSpaced(pool, count(6, touch), rng, 5, used), bagP = [], bagN = count(12, touch), remP = takeSpaced(pool, count(9, touch), rng, 4, used);
    // 檢查點旁保持 1.6 m 任務淨空，再往外排成臨時停屍列。
    for (let pi=0;pi<ZM.pts.length&&bagP.length<bagN;pi++) {
      const P=ZM.pts[pi]; if(P.kind!=='cp')continue; const yaw=rng()*Math.PI*2,c=Math.cos(yaw),s=Math.sin(yaw);
      for(let row=0;row<2&&bagP.length<bagN;row++)for(let col=-2;col<=2&&bagP.length<bagN;col++){
        const along=col*1.05,away=2.45+row*.92,x=P.x+c*away-s*along,z=P.z+s*away+c*along,y=groundAtSafe(x,z,.28);
        if(y==null)continue; const q={x,y,z,yaw:yaw+Math.PI/2};bagP.push(q);used.push(q);
      }
    }
    if(bagP.length<bagN){const more=takeSpaced(pool,bagN-bagP.length,rng,2.1,used);for(let i=0;i<more.length;i++)bagP.push(more[i]);}
    for (let i=0;i<sheetP.length;i++){sheetP[i].ry=sheetP[i].yaw;sheetP[i].sx=sheetP[i].sz=range(rng,.9,1.12);sheetP[i].sy=1;}
    for (let i=0;i<bagP.length;i++){bagP[i].ry=bagP[i].yaw;bagP[i].sx=bagP[i].sz=range(rng,.9,1.08);bagP[i].sy=1;}
    for (let i=0;i<remP.length;i++){remP[i].ry=remP[i].yaw;remP[i].sx=remP[i].sy=remP[i].sz=range(rng,.8,1.25);}
    const sheetM = mat(std({color:0xb9b2a4,vertexColors:true,roughness:.96,side:THREE.DoubleSide}));
    const bagM = mat(std({color:0xf0f6ee,vertexColors:true,roughness:.78}));
    instances(sheetGeometry(),sheetM,sheetP); if (!anc) instances(bagGeometry(),bagM,bagP); else bagP.length = 0; instances(remainsGeometry(),bodyMat,remP);
    return bodyP.concat(sheetP, bagP, remP);
  }

  function paperTexture(rng, notice) {
    const c=makeCanvas(notice?384:192,notice?256:256),g=c.getContext('2d'); g.fillStyle=notice?'#d7c46f':'#c7c0ae';g.fillRect(0,0,c.width,c.height);
    g.fillStyle=notice?'#211d17':'#4b463e';g.textAlign='center';g.font=`900 ${notice?42:24}px sans-serif`;
    g.fillText(notice?'生 化 危 險':'緊急撤離通知',c.width/2,notice?65:42);
    if(notice){g.fillStyle='#8d241d';g.beginPath();g.arc(c.width/2,142,49,0,Math.PI*2);g.fill();g.fillStyle='#d7c46f';g.font='900 70px sans-serif';g.fillText('☣',c.width/2,166);g.fillStyle='#211d17';g.font='900 28px sans-serif';g.fillText('隔離區・禁止進入',c.width/2,230);}
    else {g.textAlign='left';for(let i=0;i<16;i++)g.fillRect(18,65+i*11,90+rng()*70,3);g.fillStyle='#7b211a';g.fillRect(14,220,164,18);}
    for(let i=0;i<500;i++){g.fillStyle=rng()<.5?'#2b241210':'#fff3c010';g.fillRect(rng()*c.width,rng()*c.height,range(rng,1,4),range(rng,1,5));}
    return srgbTexture(c);
  }
  function bentPlane(w=1,h=1) { const g=new THREE.PlaneGeometry(w,h,3,3),p=g.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,Math.sin(i*4.7)*.018);g.computeVertexNormals();return g; }
  function chairGeometry(){const a=[];const box=(x,y,z,sx,sy,sz)=>{const g=new THREE.BoxGeometry(sx,sy,sz);g.translate(x,y,z);a.push(g);};box(0,.45,0,.43,.035,.42);for(const y of[.62,.74,.86])box(0,y,.20,.40,.07,.025);for(const x of[-.19,.19])box(x,.7,.2,.035,.52,.035);for(const x of[-.18,.18])for(const z of[-.18,.18])box(x,.22,z,.035,.45,.035);return merge(a);}
  function poleGeometry(){const a=[],c=new THREE.CylinderGeometry(.022,.028,2.5,7);a.push(c);for(let i=0;i<3;i++){const l=new THREE.CylinderGeometry(.013,.013,.9,5);l.translate(0,.45,0);l.rotateZ(.75);l.rotateY(i*2.094);l.translate(Math.cos(i*2.094)*.31*2-.0,-1.25,-Math.sin(i*2.094)*.31*2);a.push(l);}return merge(a);}
  function trolleyGeometry(){const a=[];const bar=(x,y,z,sx,sy,sz)=>{const g=new THREE.BoxGeometry(sx,sy,sz);g.translate(x,y,z);a.push(g);};bar(0,.55,0,1.05,.05,.55);bar(0,.3,-.28,1.05,.05,.05);bar(0,.8,.28,1.05,.05,.05);for(const x of[-.5,.5]){bar(x,.55,0,.05,.55,.55);bar(x,.12,-.25,.05,.2,.05);}return merge(a);}
  function glassGeometry(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-.45,0,0,.5,0,0,-.16,.02,.56],3));g.setAttribute('normal',new THREE.Float32BufferAttribute([0,1,0,0,1,0,0,1,0],3));g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,.3,1],2));return g;}
  function debrisPlaces(pool,n,rng,s=.3){const out=[];for(let i=0;i<n;i++){const p=pool[(i*17+Math.floor(rng()*pool.length))%pool.length];if(!p)break;const x=p.x+range(rng,-1.2,1.2),z=p.z+range(rng,-1.2,1.2),y=groundAtSafe(x,z,.2);if(y==null)continue;out.push({x,y:y+.025,z,ry:rng()*Math.PI*2,sx:s*range(rng,.65,1.35),sy:s*range(rng,.65,1.35),sz:s*range(rng,.65,1.35)});}return out;}
  function addCables(pool,rng,touch){
    const lines=[], sites=wallPlacements(pool,count(13,touch),rng,2.2,3.4);
    for(let i=0;i<sites.length;i++){const a=sites[i],len=range(rng,1.8,5.2),dx=range(rng,-len,len),dz=range(rng,-len,len);for(let k=0;k<10;k++){const t=k/9,t2=(k+1)/9;lines.push(a.x+dx*t,a.y-.8*Math.sin(Math.PI*t),a.z+dz*t,a.x+dx*t2,a.y-.8*Math.sin(Math.PI*t2),a.z+dz*t2);}}
    const g=geo(new THREE.BufferGeometry());g.setAttribute('position',new THREE.Float32BufferAttribute(lines,3));const m=mat(new THREE.LineBasicMaterial({color:0x100d0b,transparent:true,opacity:.9}));add(new THREE.LineSegments(g,m));
  }
  function addDebris(pool,rng,touch){
    if (ancOn()) {   // 古城:碎石、碎陶片,沒有現代垃圾
      instances(new THREE.DodecahedronGeometry(1,0),mat(std({color:0x8a7a5e,roughness:.98,flatShading:true})),debrisPlaces(pool,count(170,touch),rng,.13));
      instances(glassGeometry(),mat(std({color:0x8a5a38,roughness:.9,side:THREE.DoubleSide})),debrisPlaces(pool,count(120,touch),rng,.3)); return;
    }
    if (CUR_MAP === 'lieche') {   // 列車:只有散落的紙張、碎玻璃、彈殼
      instances(bentPlane(),mat(std({map:paperTexture(rng,false),color:0xc7c0ae,roughness:.96,side:THREE.DoubleSide})),debrisPlaces(pool,count(60,touch),rng,.3).map(p=>Object.assign(p,{rx:-Math.PI/2})));
      instances(glassGeometry(),mat(std({color:0x78939b,metalness:.18,roughness:.08,transparent:true,opacity:.45,side:THREE.DoubleSide,depthWrite:false})),debrisPlaces(pool,count(120,touch),rng,.26));
      instances(new THREE.CylinderGeometry(.03,.03,.16,6),mat(std({color:0xb48a38,metalness:.82,roughness:.31})),debrisPlaces(pool,count(90,touch),rng,1)); return;
    }
    const paperM=mat(std({map:paperTexture(rng,false),color:0xc7c0ae,roughness:.96,side:THREE.DoubleSide}));
    const noticeM=mat(std({map:paperTexture(rng,true),roughness:.86,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3}));
    instances(bentPlane(),paperM,debrisPlaces(pool,count(92,touch),rng,.42).map(p=>Object.assign(p,{rx:-Math.PI/2,sy:range(rng,.65,1.4)})));
    const notices=wallPlacements(pool,count(18,touch),rng,1.1,2.5);for(let i=0;i<notices.length;i++){notices[i].sx=range(rng,.65,1.05);notices[i].sy=range(rng,.45,.75);}instances(new THREE.PlaneGeometry(1,1),noticeM,notices);
    const rubbleM=mat(std({color:0x5d5851,roughness:.98,flatShading:true}));instances(new THREE.DodecahedronGeometry(1,0),rubbleM,debrisPlaces(pool,count(130,touch),rng,.12));
    const glassM=mat(std({color:0x78939b,metalness:.18,roughness:.08,transparent:true,opacity:.45,side:THREE.DoubleSide,depthWrite:false}));instances(glassGeometry(),glassM,debrisPlaces(pool,count(105,touch),rng,.32));
    const casingM=mat(std({color:0xb48a38,metalness:.82,roughness:.31}));instances(new THREE.CylinderGeometry(.03,.03,.16,6),casingM,debrisPlaces(pool,count(150,touch),rng,1));
    const suitM=mat(std({color:0x332a25,roughness:.82}));const suit=debrisPlaces(pool,count(16,touch),rng,1);for(let i=0;i<suit.length;i++){suit[i].sx=.65;suit[i].sy=.22;suit[i].sz=.48;suit[i].y+=.12;}instances(new THREE.BoxGeometry(1,1,1,2,2,2),suitM,suit);
    const chairM=mat(std({color:0x3d342c,roughness:.9}));const chairs=debrisPlaces(pool,count(18,touch),rng,1);for(let i=0;i<chairs.length;i++){chairs[i].sx=chairs[i].sy=chairs[i].sz=range(rng,.8,1.05);chairs[i].rz=rng()<.7?Math.PI/2:0;}instances(chairGeometry(),chairM,chairs);
    const trolleyM=mat(std({color:0x55595a,metalness:.7,roughness:.5}));instances(trolleyGeometry(),trolleyM,debrisPlaces(pool,count(5,touch),rng,1));
    const bagM=mat(std({color:0x1c1f1e,roughness:.34,envMapIntensity:1.1}));const bags=debrisPlaces(pool,count(30,touch),rng,1);for(let i=0;i<bags.length;i++){bags[i].sx=range(rng,.45,.7);bags[i].sy=range(rng,.55,.9);bags[i].sz=range(rng,.45,.7);}instances(trashBag(),bagM,bags);
    const tapeC=makeCanvas(256,32),tg=tapeC.getContext('2d');tg.fillStyle='#d1a72c';tg.fillRect(0,0,256,32);tg.fillStyle='#1c1811';for(let x=-30;x<270;x+=38){tg.beginPath();tg.moveTo(x,32);tg.lineTo(x+18,0);tg.lineTo(x+34,0);tg.lineTo(x+16,32);tg.fill();}const tapeM=mat(std({map:srgbTexture(tapeC),side:THREE.DoubleSide,roughness:.8}));
    const tapes=wallPlacements(pool,count(15,touch),rng,.6,1.5);for(let i=0;i<tapes.length;i++){tapes[i].sx=range(rng,1.8,4);tapes[i].sy=.14;}instances(new THREE.PlaneGeometry(1,1),tapeM,tapes);
    if(!NO_LEAF.has(CUR_MAP)){const leafM=mat(std({color:0x49351e,roughness:1,side:THREE.DoubleSide}));const leaves=debrisPlaces(pool,count(110,touch),rng,.17);for(let i=0;i<leaves.length;i++){leaves[i].rx=-Math.PI/2;leaves[i].sx*=2.1;leaves[i].sy*=.65;}instances(bentPlane(),leafM,leaves);}
    addCables(pool,rng,touch);
  }

  function firePoints(rng,touch){
    const pos=[],seed=[],size=[];
    for(let i=0;i<lightSources.length;i++)if(lightSources[i].fire){const s=lightSources[i];for(let k=0;k<count(28,touch);k++){pos.push(s.x+range(rng,-.32,.32),s.y+range(rng,.08,.42),s.z+range(rng,-.32,.32));seed.push(rng());size.push(range(rng,.012,.034));}}
    const g=geo(new THREE.BufferGeometry());g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('seed',new THREE.Float32BufferAttribute(seed,1));g.setAttribute('size',new THREE.Float32BufferAttribute(size,1));
    fireMat=mat(new THREE.ShaderMaterial({uniforms:{time:{value:0},uH:{value:innerHeight*renderer.getPixelRatio()}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,vertexShader:`uniform float time,uH;attribute float seed,size;varying float a;varying float hot;void main(){float q=fract(seed+time*(.42+seed*.55));vec3 p=position;p.y+=q*2.5;p.x+=sin(time*2.1+seed*31.)*.42*q;p.z+=cos(time*1.7+seed*47.)*.14*q;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=size*(1.-q*.6)*projectionMatrix[1][1]*uH*.5/max(.6,-mv.z);a=(1.-q)*(.55+.45*sin(seed*97.)*sin(seed*97.));hot=q;}`,fragmentShader:`varying float a;varying float hot;void main(){vec2 p=gl_PointCoord-.5;float d=dot(p,p);if(d>.25)discard;float f=smoothstep(.25,0.,d);vec3 c=mix(vec3(1.,.48,.12),vec3(.75,.07,.01),smoothstep(0.,.6,hot));gl_FragColor=vec4(c*5.,f*a);}` }));
    add(new THREE.Points(g,fireMat));
  }
  function atmospherePoints(corpses,pool,rng,touch){
    const flyPos=[],flySeed=[];for(let i=0;i<count(75,touch);i++){const p=corpses[i%Math.max(1,corpses.length)]||pool[i%pool.length];if(!p)break;flyPos.push(p.x,p.y+range(rng,.25,1.25),p.z);flySeed.push(rng());}
    let g=geo(new THREE.BufferGeometry());g.setAttribute('position',new THREE.Float32BufferAttribute(flyPos,3));g.setAttribute('seed',new THREE.Float32BufferAttribute(flySeed,1));
    flyMat=mat(new THREE.ShaderMaterial({uniforms:{time:{value:0}},transparent:true,depthWrite:false,vertexShader:`uniform float time;attribute float seed;varying float a;void main(){vec3 p=position;float t=time*(2.1+seed*2.3)+seed*83.;p.x+=sin(t)*(.18+seed*.42);p.z+=cos(t*1.37)*(.16+seed*.34);p.y+=sin(t*2.3)*.12;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(22./max(1.,-mv.z),1.,3.2);a=smoothstep(38.,4.,-mv.z);}`,fragmentShader:`varying float a;void main(){vec2 p=gl_PointCoord-.5;if(dot(p,p)>.22)discard;gl_FragColor=vec4(.025,.02,.012,a*.9);}` }));add(new THREE.Points(g,flyMat));
    const fogP=takeSpaced(pool,count(20,touch),rng,7,[]);for(let i=0;i<fogP.length;i++){fogP[i].y+=.05;fogP[i].sx=range(rng,4,9);fogP[i].sy=range(rng,2.5,5);fogP[i].sz=1;fogP[i].rx=-Math.PI/2;}
    fogMat=mat(new THREE.ShaderMaterial({uniforms:{time:{value:0}},transparent:true,depthWrite:false,side:THREE.DoubleSide,vertexShader:`uniform float time;varying vec2 vUv;varying float vFade;void main(){vUv=uv;vec4 wp=instanceMatrix*vec4(position,1.);float ph=instanceMatrix[3].x*.17+instanceMatrix[3].z*.11;wp.x+=sin(time*.13+ph)*.7;wp.z+=cos(time*.1+ph)*.55;vFade=.42+.16*sin(time*.18+ph);gl_Position=projectionMatrix*viewMatrix*wp;}`,fragmentShader:`varying vec2 vUv;varying float vFade;void main(){vec2 p=vUv-.5;float a=smoothstep(.5,.08,length(p));gl_FragColor=vec4(.18,.21,.22,a*vFade*.26);}` }));instances(new THREE.PlaneGeometry(1,1),fogMat,fogP);
    const driftP=debrisPlaces(pool,count(18,touch),rng,1);for(let i=0;i<driftP.length;i++){driftP[i].y+=range(rng,.3,1.2);driftP[i].sx=.28;driftP[i].sy=.38;driftP[i].sz=1;}
    driftMat=mat(new THREE.ShaderMaterial({uniforms:{time:{value:0}},transparent:true,depthWrite:false,side:THREE.DoubleSide,vertexShader:`uniform float time;varying vec2 vUv;void main(){vUv=uv;vec4 wp=instanceMatrix*vec4(position,1.);float ph=instanceMatrix[3].x*.31+instanceMatrix[3].z*.23;wp.x+=sin(time*.52+ph)*.8;wp.y+=.25+.22*sin(time*.8+ph);wp.z+=cos(time*.39+ph)*.55;gl_Position=projectionMatrix*viewMatrix*wp;}`,fragmentShader:`varying vec2 vUv;void main(){float e=smoothstep(.02,.08,min(min(vUv.x,vUv.y),min(1.-vUv.x,1.-vUv.y)));gl_FragColor=vec4(.56,.53,.45,e*.72);}` }));instances(new THREE.PlaneGeometry(1,1),driftMat,driftP);
  }
  // 綁口的垃圾袋:底部攤平、表面有往袋口收的皺褶
  function trashBag(){
    const nu=26,nv=16,pos=[],uv=[],idx=[];
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
      const u=i/nu*Math.PI*2,v=j/nv,top=Math.max(0,(v-.72)/.28);let r=v<.72?.46*Math.pow(Math.sin(Math.min(1,v/.72*.62+.16)*Math.PI),.6):.46*Math.pow(Math.sin(.78*Math.PI),.6)*Math.pow(1-top,1.5)+.035+.05*Math.max(0,top-.8)*5;
      r*=1+(.035+.12*top)*Math.sin(u*9+v*5)+.05*Math.sin(u*3+v*7)+.03*Math.sin(u*14-v*13);
      const y=v<.72?.62*Math.pow(v/.72,1.15):.62+.2*top; pos.push(Math.cos(u)*r,y+.02*Math.sin(u*5+v*11)*(v>.1&&top<.8?1:0),Math.sin(u)*r);uv.push(i/nu,v);
    }
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*(nu+1)+i,b=a+1,c=a+nu+1,d=c+1;idx.push(a,c,b,b,c,d);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
  }
  function drumGeometry(){
    const pts=[[.0,-.42],[.285,-.42],[.297,-.43],[.297,-.40],[.285,-.39],[.285,-.17],[.298,-.155],[.298,-.135],[.285,-.12],[.285,.12],[.298,.135],[.298,.155],[.285,.17],[.285,.41],[.300,.42],[.300,.44],[.276,.44],[.272,.40],[.265,.05],[.0,.05]].map(p=>new THREE.Vector2(p[0],p[1]));
    return new THREE.LatheGeometry(pts,26);
  }
  function bowlGeometry(){   // 石座火盆
    const pts=[[.0,-.45],[.24,-.45],[.24,-.38],[.12,-.32],[.09,-.05],[.13,.04],[.3,.12],[.38,.28],[.36,.3],[.27,.17],[.0,.14]].map(p=>new THREE.Vector2(p[0],p[1]));
    return new THREE.LatheGeometry(pts,18);
  }
  function flameGeometry(){
    const a=[];for(let i=0;i<3;i++){const g=new THREE.PlaneGeometry(.78,1.35);g.translate(0,.44,0);g.rotateY(i*Math.PI/3);a.push(g);}return merge(a);
  }
  function flameShader(){
    return new THREE.ShaderMaterial({uniforms:{time:{value:0}},transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
      vertexShader:`varying vec2 vUv;varying float ph;varying float vF;void main(){vUv=uv;vec4 w=instanceMatrix*vec4(position,1.);ph=instanceMatrix[3].x*1.7+instanceMatrix[3].z*2.3;vec4 mv=viewMatrix*w;vec3 nn=normalize((viewMatrix*instanceMatrix*vec4(normal,0.)).xyz);vF=abs(dot(nn,normalize(mv.xyz)));gl_Position=projectionMatrix*mv;}`,
      fragmentShader:`uniform float time;varying vec2 vUv;varying float ph;varying float vF;
        float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        void main(){vec2 p=vUv;float t=time*1.7+ph;float w=n(vec2(p.x*3.+ph,p.y*2.6-t*1.5))*.6+n(vec2(p.x*7.,p.y*6.-t*2.9))*.4;
          float x=abs(p.x-.5+(w-.5)*.34*p.y)*2.;float s=1.-smoothstep(.10,.92,x*(.72+p.y*1.0)+p.y*.5+(w-.5)*.95);s*=smoothstep(0.,.10,p.y)*(1.-smoothstep(.6,1.,p.y));
          vec3 c=mix(vec3(.85,.10,.01),vec3(1.6,.62,.12),smoothstep(.15,.7,s));c=mix(c,vec3(2.,1.25,.5),smoothstep(.7,1.,s));gl_FragColor=vec4(c*s*(.35+.65*vF),1.);}`});
  }
  function addLights(pool,rng,touch){
    const src=takeSpaced(pool,count(10,touch),rng,9,[]);lightSources=[];
    const tubes=[],barrels=[],flames=[],anc=ancOn();
    for(let i=0;i<src.length;i++){const p=src[i],fire=anc||i%3===0,phase=rng()*Math.PI*2,s={x:p.x,y:p.y+(fire?.9:2.55),z:p.z,fire,phase};lightSources.push(s);if(fire){barrels.push({x:p.x,y:p.y+.45,z:p.z,ry:p.yaw,sx:1,sy:1,sz:1});flames.push({x:p.x,y:p.y+.72,z:p.z,ry:p.yaw,sx:.72,sy:.95,sz:.72});}else tubes.push({x:p.x,y:p.y+2.52,z:p.z,ry:p.yaw,sx:range(rng,.7,1.35),sy:1,sz:1});}
    const dark=mat(std({color:0x252321,metalness:.62,roughness:.62}));tubeMat=mat(std({color:0xffd7a0,emissive:0xffb04a,emissiveIntensity:2.2,roughness:.3}));flameMat=mat(flameShader());
    instances(new THREE.BoxGeometry(1.25,.09,.09),tubeMat,tubes);instances(anc?bowlGeometry():drumGeometry(),mat(std({color:anc?0x7a6a50:0x4a2e22,metalness:anc?0:.55,roughness:anc?.95:.72,side:THREE.DoubleSide})),barrels);instances(flameGeometry(),flameMat,flames);
    const poles=tubes.map(p=>({x:p.x,y:p.y-1.27,z:p.z,ry:p.ry,sx:1,sy:1,sz:1}));instances(poleGeometry(),dark,poles);
    lights=[];for(let i=0;i<3;i++){const l=new THREE.PointLight(i===2?0xff5528:0xff9a52,0,16,2);l.position.set(0,-100,0);add(l);lights.push(l);}
    firePoints(rng,touch);
  }

  function build() {
    clear();
    if (typeof isZm !== 'function' || !isZm() || typeof ZM === 'undefined' || !ZM.pts || !ZM.pts.length || typeof NAV === 'undefined' || !NAV.nodes || !NAV.nodes.length) return;
    root = new THREE.Group(); root.name = 'Dread'; scene.add(root); clock = 0;
    doorZones=[];
    for(let i=0;i<boxes.length;i++){const b=boxes[i],w=b.max.x-b.min.x,d=b.max.z-b.min.z,h=b.max.y-b.min.y;if(h>=1.65&&Math.min(w,d)<=.46&&Math.max(w,d)<=5.2)doorZones.push(b);}
    const touch = !!window.IS_TOUCH || (typeof TOUCH !== 'undefined' && !!TOUCH.on);
    const rng = seeded(String(CUR_MAP || game.map || 'map') + '|' + String(ZM.ch || game.zmCh || '1') + '|DREAD');
    const pool = CUR_MAP === 'lieche' ? candidates(rng).filter(p => p.y < 1.6 && Math.abs(p.z) < 2.1) : candidates(rng); if (!pool.length) { clear(); return; }
    addBlood(pool,rng,touch);
    const corpses = addCorpses(pool,rng,touch);
    addDebris(pool,rng,touch);
    addLights(CUR_MAP === 'lieche' ? [] : pool,rng,touch);   // 列車有自己的燈
    atmospherePoints(corpses,pool,rng,touch);
  }

  function tick(dt) {
    if (!root) return;
    if (!(dt > 0)) dt = 0; else if (dt > .1) dt = .1; clock += dt;
    if (fireMat) { fireMat.uniforms.time.value = clock; fireMat.uniforms.uH.value = innerHeight * renderer.getPixelRatio(); }
    if (fogMat) fogMat.uniforms.time.value = clock;
    if (flyMat) flyMat.uniforms.time.value = clock;
    if (driftMat) driftMat.uniforms.time.value = clock;
    const flick = .82 + .13*Math.sin(clock*8.7) + .05*Math.sin(clock*23.1);
    if (tubeMat) tubeMat.emissiveIntensity = 1.65 + flick*.75;
    if (flameMat) flameMat.uniforms.time.value = clock;
    nearI[0]=nearI[1]=nearI[2]=-1;nearD[0]=nearD[1]=nearD[2]=1e30;
    const cx=camera.position.x,cy=camera.position.y,cz=camera.position.z;
    for(let i=0;i<lightSources.length;i++){
      const s=lightSources[i],dx=s.x-cx,dy=s.y-cy,dz=s.z-cz,d=dx*dx+dy*dy+dz*dz;
      if(d<nearD[0]){nearD[2]=nearD[1];nearI[2]=nearI[1];nearD[1]=nearD[0];nearI[1]=nearI[0];nearD[0]=d;nearI[0]=i;}
      else if(d<nearD[1]){nearD[2]=nearD[1];nearI[2]=nearI[1];nearD[1]=d;nearI[1]=i;}
      else if(d<nearD[2]){nearD[2]=d;nearI[2]=i;}
    }
    for(let k=0;k<3;k++){
      const l=lights[k],i=nearI[k];
      if(i<0){l.intensity=0;l.position.set(cx,-100,cz);continue;}
      const s=lightSources[i],f=.74+.18*Math.sin(clock*(s.fire?15.7:8.9)+s.phase)+.08*Math.sin(clock*31.3+s.phase*2.3);
      l.position.set(s.x,s.y,s.z);l.color.setHex(s.fire?0xff6428:0xffa45f);l.distance=s.fire?15:13;l.intensity=(s.fire?2.8:1.8)*Math.max(.18,f);
    }
  }

  function clear() {
    if (root) {
      // r128 的 instanceMatrix 是物件自己的 GPU buffer，需另外送出 dispose 事件。
      root.traverse(o => { if (o.isInstancedMesh && typeof o.dispose === 'function') o.dispose(); });
      if (root.parent) root.parent.remove(root);
    }
    ownGeos.forEach(g => g.dispose()); ownMats.forEach(m => m.dispose()); ownTexs.forEach(t => t.dispose());
    ownGeos.clear(); ownMats.clear(); ownTexs.clear();
    root=null;lights=[];lightSources=[];doorZones=[];fireMat=fogMat=flyMat=driftMat=tubeMat=flameMat=null;clock=0;
  }
  return { build, tick, clear };
})();
window.Dread = Dread;
