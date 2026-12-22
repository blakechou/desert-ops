'use strict';
// ======================================================================
//  寫實角色:Blender 以 CC0 人體底模雕塑、布料模擬並烘焙的殭屍與倖存者。
//  載入失敗時 buildActorModel 會退回程式產生的舊模型。
// ======================================================================
const CAST = {
  V: 2, names: ['m1', 'f1', 'm2', 'f2', 'riot', 'leaper', 'bloater', 'spitter', 'screamer', 'shocker', 'brute', 'mutant', 's0', 's1', 's2', 's3'],
  data: {}, mats: {}, job: null, corpses: null,
  // 一般感染者:八種服裝輪流套在四個體型上
  common: ['m1', 'm2', 'f1', 'f2', 'm2', 'f1', 'm1', 'f2'],
  // 一次最多三個角色,失敗會再試 (手機網路或伺服器忙線時不會少載)
  load() {
    if (this.job) return this.job;
    const q = this.names.slice(), work = async () => {
      for (let n; (n = q.shift());) for (let k = 0; k < 4; k++) {
        try { await this.one(n); break; } catch (e) { if (k === 3) console.warn('角色載入失敗', n, e); else await new Promise(r => setTimeout(r, 300 << k)); }
      }
    };
    return this.job = Promise.all([work(), work(), work()]);
  },
  async one(n) {
    const base = 'assets/cast/' + n, q = '?v=' + this.V;
    const img = k => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = base + '_' + k + '.webp' + q; });
    const [buf, color, normal, mask] = await Promise.all([fetch(base + '.bin' + q).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }), img('c'), img('n'), img('m')]);
    const L = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, L))), at = 4 + L;
    const T = { i2: Int16Array, u2: Uint16Array, i1: Int8Array, u1: Uint8Array }, g = r => new T[r[2]](buf, at + r[0], r[1]);
    const geo = d => {
      const o = new THREE.BufferGeometry(), F = (r, k) => Float32Array.from(g(r), x => x * k);
      o.setAttribute('position', new THREE.BufferAttribute(F(d.p, 1 / 12000), 3));
      o.setAttribute('normal', new THREE.BufferAttribute(F(d.nr, 1 / 127), 3));
      o.setAttribute('uv', new THREE.BufferAttribute(F(d.uv, 1 / 65535), 2));
      o.setIndex(new THREE.BufferAttribute(Uint16Array.from(g(d.i)), 1));
      return o;
    };
    const head = geo(h.head), body = geo(h.body), n4 = h.body.n * 4, si = new Uint8Array(n4), sw = new Float32Array(n4), b = g(h.body.b), w = g(h.body.w);
    head.morphTargetsRelative = true;
    head.morphAttributes.position = [h.head.jo, h.head.sn].map(r => new THREE.BufferAttribute(Float32Array.from(g(r), x => x / 20000), 3));
    for (let i = 0; i < h.body.n; i++) { si[i * 4] = b[i * 2]; si[i * 4 + 1] = b[i * 2 + 1]; const s = w[i * 2] + w[i * 2 + 1] || 1; sw[i * 4] = w[i * 2] / s; sw[i * 4 + 1] = w[i * 2 + 1] / s; }
    body.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); body.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    body.setAttribute('color', new THREE.BufferAttribute(new Float32Array(h.body.n * 3).fill(1), 3));   // 斷肢碎塊沿用同一組欄位
    const tex = (im, srgb) => { const t = new THREE.Texture(im); if (srgb) t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; t.needsUpdate = true; return t; };
    this.data[n] = { head, body, map: tex(color, 1), normal: tex(normal), mask: tex(mask) };
  },
  nameOf(team, si) {
    const sk = SKINS[team] && SKINS[team][si]; if (!sk) return null;
    if (sk.zkind) {
      if (sk.zmut) return 'mutant'; if (sk.zvar === 'riot') return 'riot';
      if (sk.zkind !== 'common') return sk.zkind;
      return this.common[ZK.common.skins.indexOf(si) & 7];
    }
    return team === 'CT' && si < 4 ? 's' + si : null;
  },
  mat(n, sk, o) {
    const D = this.data[n], lin = c => new THREE.Color(c[0], c[1], c[2]).convertSRGBToLinear();
    const tint = c => { const t = lin(c).multiplyScalar(1.75); t.r += .05; t.g += .05; t.b += .052; const m = Math.max(t.r, t.g, t.b); if (m > .42) t.multiplyScalar((.42 + (m - .42) * .3) / m); return t; };
    const m = std({ map: D.map, normalMap: D.normal, normalScale: new THREE.Vector2(1, 1), roughness: 1, envMapIntensity: .55 });
    Object.assign(m, o);
    const z = !!(sk && sk.zkind), sh = z ? tint(sk.shirt.color) : new THREE.Color(1, 1, 1), pa = z ? tint(sk.pants.color) : new THREE.Color(1, 1, 1);
    const eye = z ? new THREE.Color(sk.eye || 0x8a8a78).convertSRGBToLinear().multiplyScalar(sk.eye ? 1.5 : .35) : new THREE.Color(0, 0, 0);
    const U = { uMask: { value: D.mask }, uShirt: { value: sh }, uPants: { value: pa }, uEye: { value: eye } };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform sampler2D uMask; uniform vec3 uShirt, uPants, uEye;`)
        .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 castM = texture2D(uMask, vUv).rgb; float castE = smoothstep(.45, .8, min(castM.r, castM.g)); castM.rg = smoothstep(0.0, .45, castM.rg);
        diffuseColor.rgb *= mix(mix(mix(vec3(1.0), uShirt, castM.r), uPants, castM.g), vec3(1.0), castE);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.92, .26, castM.b);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += uEye * castE * dot(diffuseColor.rgb, vec3(1.2));')
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { float nv = saturate(dot(normal, normalize(vViewPosition)));
          reflectedLight.indirectDiffuse *= 1.25; reflectedLight.indirectDiffuse += diffuseColor.rgb * pow(1.0 - nv, 2.8) * vec3(.22, .24, .28); }`);
    };
    m.customProgramCacheKey = () => 'cast1' + (m.skinning ? 's' : '') + (m.morphTargets ? 'm' : '');
    m.clone = () => this.mat(n, sk, Object.assign({}, o, { skinning: false }));   // three 的 clone 不會帶走著色器修改
    return m;
  },
  get(team, si) {
    const n = this.nameOf(team, si), D = n && this.data[n]; if (!D) return null;
    const k = team + si, sk = SKINS[team][si];
    if (!this.mats[k]) this.mats[k] = { skin: this.mat(n, sk, { skinning: true }), head: this.mat(n, sk, { morphTargets: true }) };
    return { name: n, body: D.body, headGeo: D.head, skinM: this.mats[k].skin, headM: this.mats[k].head };
  },
  bodies() {
    if (this.corpses) return this.corpses;
    const T = SKINS.T, z = i => T[ZK.common.skins[i]], V = (x, y, z) => new THREE.Vector3(x, y, z), R = [];
    const arm = (sk, s, x, y, zz) => solveArm(sk.armM['u' + s], sk.armM['f' + s], V(s * .205, 0, 0), V(x, y, zz), s);
    const P = {
      back: (sk, r) => { r.rotation.x = Math.PI / 2; sk.legs.L.thigh.rotation.set(.12, 0, -.16); sk.legs.R.thigh.rotation.set(.45, 0, .34); sk.legs.R.knee.rotation.x = -.8; sk.head.rotation.set(-.12, .7, .15); arm(sk, 1, .62, .12, .02); arm(sk, -1, -.34, -.40, .03); },
      belly: (sk, r) => { r.rotation.x = -Math.PI / 2; sk.legs.L.thigh.rotation.set(0, 0, -.12); sk.legs.R.thigh.rotation.set(.35, 0, .4); sk.legs.R.knee.rotation.x = -.7; sk.head.rotation.set(.05, -1.0, .1); arm(sk, 1, .38, .50, -.05); arm(sk, -1, -.52, -.10, -.02); },
      side: (sk, r) => { r.rotation.set(Math.PI / 2, 0, 0); sk.spine.rotation.set(-.15, .35, .22); sk.legs.L.thigh.rotation.set(.7, 0, -.2); sk.legs.L.knee.rotation.x = -1.3; sk.legs.R.thigh.rotation.set(.3, 0, .1); sk.legs.R.knee.rotation.x = -.5; sk.head.rotation.set(-.3, -.6, -.2); arm(sk, 1, .30, -.35, -.22); arm(sk, -1, -.55, .22, .02); }
    };
    for (const [n, pose, sk] of [['m2', 'back', z(4)], ['f1', 'belly', z(2)], ['s0', 'back', SKINS.CT[0]], ['m1', 'side', z(0)], ['s3', 'belly', SKINS.CT[3]]]) {
      const g = this.corpse(n, P[pose]); if (g) R.push({ geo: g, mat: this.mat(n, sk, {}) });
    }
    return this.corpses = R;
  },
  // 地上的屍體:把蒙皮模型擺成倒地姿勢後烤成靜態網格 (供 Dread 以 InstancedMesh 使用)
  corpse(kind, pose) {
    const D = this.data[kind]; if (!D) return null;
    const root = new THREE.Group(), sk = buildSkeleton(root); root.updateMatrixWorld(true);
    const S = new THREE.Skeleton(sk.order), body = new THREE.SkinnedMesh(D.body, new THREE.MeshBasicMaterial()); root.add(body); body.bind(S);
    pose(sk, root); root.updateMatrixWorld(true); S.update();
    const v = new THREE.Vector3(), nB = D.body.attributes.position.count, nH = D.head.attributes.position.count, P = new Float32Array((nB + nH) * 3), uv = new Float32Array((nB + nH) * 2);
    for (let i = 0; i < nB; i++) { v.fromBufferAttribute(D.body.attributes.position, i); body.boneTransform(i, v); v.applyMatrix4(body.matrixWorld).toArray(P, i * 3); }
    const jaw = D.head.morphAttributes.position[0];
    for (let i = 0; i < nH; i++) { v.fromBufferAttribute(D.head.attributes.position, i); v.x += jaw.getX(i) * .5; v.y += jaw.getY(i) * .5; v.z += jaw.getZ(i) * .5; v.applyMatrix4(sk.head.matrixWorld).toArray(P, (nB + i) * 3); }
    uv.set(D.body.attributes.uv.array); uv.set(D.head.attributes.uv.array, nB * 2);
    let lo = 1e9; for (let i = 1; i < P.length; i += 3) lo = Math.min(lo, P[i]); for (let i = 1; i < P.length; i += 3) P[i] -= lo;
    const g = new THREE.BufferGeometry(), a = Array.from(D.body.index.array), b = D.head.index.array; for (let i = 0; i < b.length; i++) a.push(b[i] + nB);
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(a); g.computeVertexNormals(); g.computeBoundingSphere();
    return g;
  }
};
CAST.load();
