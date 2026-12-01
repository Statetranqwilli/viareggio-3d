/* Viareggio 3D — miglioramenti grafici
 * Si aggancia alla scena esposta da main.js (window.__v) e gira a ogni frame tramite window.__gfx.
 *  1. Mare: acqua più chiara vicino a riva, schiuma delle onde sulla battigia
 *  2. Spiaggia: sabbia bagnata sulla battigia, file di cabine colorate per ogni bagno, torrette dei bagnini
 *  3. Verde: alberi e palme che ondeggiano al vento
 *  4. Strade: panchine e cestini lungo i viali di palme
 *  5. Edifici: comignoli, antenne e condizionatori sui tetti
 *  6. Luce: bagliore del sole al tramonto, colori più caldi nell'ora d'oro
 */
(function () {
  'use strict';

  var started = false;
  function boot(direct) {
    if (started || /[?&]nogfx/.test(location.search)) return;   // ?nogfx per confrontare con la versione di prima
    var V = window.__v;
    if (!V || !V.T || !V.city || !V.world || !V.city.root || !V.city.markers) { if (!direct) setTimeout(boot, 200); return; }
    started = true;
    try { init(V); } catch (err) { console.error('[graphics] init fallita', err); }
    prepareShaders(V);
  }
  // main.js la chiama appena la città è pronta, PRIMA del primo disegno: così gli shader si compilano una volta sola
  window.__gfxInit = function () { if (!/late/.test(location.search)) boot(true); };

  /* compila tutti gli shader in background (senza bloccare la GPU) prima di mostrare la città */
  function prepareShaders(V) {
    var r = V.renderer, go = document.getElementById('go');
    if (!r.compileAsync || /nobatch/.test(location.search)) return;
    window.__hold = true;
    var label = go && go.textContent;
    if (go) { go.disabled = true; go.textContent = 'Preparo la grafica…'; }
    var done = false, finish = function () {
      if (done) return; done = true; window.__hold = false;
      if (go) { go.disabled = false; go.textContent = label; }
    };
    // un materiale diverso = uno shader: li compiliamo a gruppi di 3 con una pausa, così la GPU non si blocca
    var objs = [], seen = new Set();
    V.scene.traverseVisible(function (o) {
      if (!(o.isMesh || o.isPoints || o.isSprite || o.isLine) || !o.material) return;
      var k = (Array.isArray(o.material) ? o.material : [o.material]).map(function (m) { return m.type + (m.customProgramCacheKey ? m.customProgramCacheKey() : '') + m.uuid; }).join();
      if (!seen.has(k)) { seen.add(k); objs.push(o); }
    });
    var wait = function (ms) { return new Promise(function (res) { setTimeout(res, ms); }); };
    (async function () {
      try {
        var dbg = /dbgc/.test(location.search), B = dbg ? 1 : 3;
        for (var i = 0; i < objs.length; i += B) {
          for (var j = i; j < Math.min(i + B, objs.length); j++) {
            if (dbg) console.info('[compile]', j, objs[j].material.name || objs[j].material.type, objs[j].name || '');
            await r.compileAsync(objs[j], V.camera, V.scene);
            if (dbg && r.getContext().isContextLost()) { console.info('[compile] PERSO dopo', objs[j].material.name); return; }
          }
          if (go) go.textContent = 'Preparo la grafica… ' + Math.round((i + 3) / objs.length * 100) + '%';
          await wait(40);
        }
      } catch (e) { console.warn('[graphics] compilazione', e); }
      console.info('[graphics] shader pronti:', objs.length, 'materiali');
      finish();
    })();
    setTimeout(finish, 90000);
  }

  function init(V) {
    var T = V.T, city = V.city, world = V.world, scene = V.scene, low = V.low;
    var G = world.groundZ;
    var uTime = { value: 0 };
    var tasks = [];          // lavoro a pezzi, eseguito un po' per frame
    var hash = function (x, y) { return Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1; };
    var P = function (x, y, z) { return new T.Vector3(x, z, -y); };   // mappa (x,y) -> three (x,z,-y)

    /* ---------- utilità geometriche sulla mappa ---------- */
    var CELL = 16, bGrid = new Map(), rGrid = new Map();
    var key = function (i, j) { return i * 100003 + j; };
    world.buildings.forEach(function (poly, idx) {
      var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (var k = 0; k < poly.length; k++) { var p = poly[k]; if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
      for (var i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++)
        for (var j = Math.floor(y0 / CELL); j <= Math.floor(y1 / CELL); j++) {
          var c = bGrid.get(key(i, j)); if (!c) bGrid.set(key(i, j), c = []); c.push(idx);
        }
    });
    world.roads.forEach(function (r) {
      for (var k = 0; k < r.p.length - 1; k++) {
        var a = r.p[k], b = r.p[k + 1], seg = [a[0], a[1], b[0], b[1], r.w / 2];
        for (var i = Math.floor(Math.min(a[0], b[0]) / CELL) - 1; i <= Math.floor(Math.max(a[0], b[0]) / CELL) + 1; i++)
          for (var j = Math.floor(Math.min(a[1], b[1]) / CELL) - 1; j <= Math.floor(Math.max(a[1], b[1]) / CELL) + 1; j++) {
            var c = rGrid.get(key(i, j)); if (!c) rGrid.set(key(i, j), c = []); c.push(seg);
          }
      }
    });
    function inPoly(poly, x, y) {
      var ins = false;
      for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        var a = poly[i], b = poly[j];
        if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) ins = !ins;
      }
      return ins;
    }
    function segDist(x, y, s) {
      var dx = s[2] - s[0], dy = s[3] - s[1], L = dx * dx + dy * dy || 1e-9;
      var t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (y - s[1]) * dy) / L));
      return Math.hypot(x - (s[0] + dx * t), y - (s[1] + dy * t));
    }
    function inBuilding(x, y, margin) {
      margin = margin || 0;
      for (var i = Math.floor((x - margin) / CELL); i <= Math.floor((x + margin) / CELL); i++)
        for (var j = Math.floor((y - margin) / CELL); j <= Math.floor((y + margin) / CELL); j++) {
          var c = bGrid.get(key(i, j)); if (!c) continue;
          for (var k = 0; k < c.length; k++) {
            var poly = world.buildings[c[k]];
            if (inPoly(poly, x, y)) return true;
            if (margin) for (var m = 0; m < poly.length; m++) {
              var a = poly[m], b = poly[(m + 1) % poly.length];
              if (segDist(x, y, [a[0], a[1], b[0], b[1]]) < margin) return true;
            }
          }
        }
      return false;
    }
    function onRoad(x, y, margin) {
      var c = rGrid.get(key(Math.floor(x / CELL), Math.floor(y / CELL)));
      if (!c) return false;
      for (var k = 0; k < c.length; k++) if (segDist(x, y, c[k]) < c[k][4] + margin) return true;
      return false;
    }
    function free(x, y, m) { return !inBuilding(x, y, m) && !onRoad(x, y, m); }
    function wrapCompile(mat, fn, tag) {
      var prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey;
      mat.onBeforeCompile = function (sh, r) { if (prev) prev.call(this, sh, r); fn(sh); };
      mat.customProgramCacheKey = function () { return (prevKey ? prevKey.call(this) : '') + '|' + tag; };
      mat.needsUpdate = true;
    }
    function instanced(geo, mat, n, shadow) {
      var m = new T.InstancedMesh(geo, mat, n);
      m.count = 0; m.frustumCulled = false; m.castShadow = !!shadow; m.receiveShadow = true;
      scene.add(m); return m;
    }
    var _m = new T.Matrix4(), _q = new T.Quaternion(), _s = new T.Vector3(1, 1, 1), UP = new T.Vector3(0, 1, 0);
    function put(im, x, y, z, yaw, sx, sy, sz) {
      if (im.count >= im.instanceMatrix.count) return -1;
      _q.setFromAxisAngle(UP, yaw || 0); _s.set(sx || 1, sy || sx || 1, sz || sx || 1);
      _m.compose(P(x, y, z), _q, _s); im.setMatrixAt(im.count, _m);
      im.instanceMatrix.needsUpdate = true; return im.count++;
    }
    function merge(list) { return T.mergeGeometries(list.map(function (g) { return g.index ? g.toNonIndexed() : g; })); }
    function box(w, h, d, x, y, z) { var g = new T.BoxGeometry(w, h, d); g.translate(x || 0, y || 0, z || 0); return g; }

    /* ---------- 1. mappa della battigia (distanza dalla costa) ---------- */
    var bb = world.bbox, SH = 1024;
    var shoreCanvas = document.createElement('canvas'); shoreCanvas.width = shoreCanvas.height = SH;
    (function drawShore() {
      var ctx = shoreCanvas.getContext('2d', { willReadFrequently: true });   // canvas su CPU: niente lavoro per la GPU
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, SH, SH);
      var sx = SH / (bb[2] - bb[0]), sy = SH / (bb[3] - bb[1]);
      var toPx = function (x, y) { return [(x - bb[0]) * sx, (bb[3] - y) * sy]; };
      var c = world.coast, pts = [];
      for (var i = 0; i < c.length; i += 2) pts.push([c[i], c[i + 1]]);
      // ombrelloni: un tratto di costa "è spiaggia" se ce n'è qualcuno vicino
      var uGrid = new Map();
      world.umbrellas.forEach(function (u) { uGrid.set(key(Math.floor(u[0] / 60), Math.floor(u[1] / 60)), 1); });
      var nearBeach = function (x, y) {
        for (var i = -2; i <= 2; i++) for (var j = -2; j <= 2; j++) if (uGrid.has(key(Math.floor(x / 60) + i, Math.floor(y / 60) + j))) return true;
        return false;
      };
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = ctx.lineJoin = 'round';
      var widths = [52, 38, 26, 16, 9, 4].map(function (w) { return w * SH / 2048 * 1.3; });
      for (var w = 0; w < widths.length; w++) {
        ctx.lineWidth = widths[w];
        for (var k = 0; k < pts.length - 1; k++) {
          var a = pts[k], b = pts[k + 1];
          if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 60) continue;   // salto tra tratti diversi
          var beach = nearBeach((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
          ctx.strokeStyle = beach ? 'rgba(43,43,0,1)' : 'rgba(43,0,0,1)';  // R = costa, G = spiaggia
          var A = toPx(a[0], a[1]), B = toPx(b[0], b[1]);
          ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke();
        }
      }
    })();
    var shoreTex = new T.CanvasTexture(shoreCanvas);
    shoreTex.flipY = false; shoreTex.needsUpdate = true;
    var shoreU = { value: shoreTex };
    var shoreBox = { value: [bb[0], bb[1], bb[2] - bb[0], bb[3] - bb[1]] };
    var SHORE_GLSL = [
      'uniform sampler2D uShore; uniform vec4 uShoreBox; uniform float uGfxTime; varying vec3 vGfxW;',
      'vec2 gfxShoreUV(){ return vec2((vGfxW.x - uShoreBox.x) / uShoreBox.z, (uShoreBox.y + uShoreBox.w + vGfxW.z) / uShoreBox.w); }',
      'float gfxH(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }',
      'float gfxN(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(gfxH(i),gfxH(i+vec2(1,0)),f.x), mix(gfxH(i+vec2(0,1)),gfxH(i+vec2(1,1)),f.x), f.y); }'
    ].join('\n');
    function addWorldPos(sh) {
      sh.uniforms.uShore = shoreU; sh.uniforms.uShoreBox = shoreBox; sh.uniforms.uGfxTime = uTime;
      sh.vertexShader = 'varying vec3 vGfxW;\n' + sh.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\n  { vec4 gw = vec4(transformed, 1.0);\n  #ifdef USE_INSTANCING\n  gw = instanceMatrix * gw;\n  #endif\n  vGfxW = (modelMatrix * gw).xyz; }');
      sh.fragmentShader = SHORE_GLSL + '\n' + sh.fragmentShader;
    }

    /* mare: tinta turchese sul basso fondale + schiuma delle onde */
    if (city.waterMat && !/nowater/.test(location.search)) wrapCompile(city.waterMat, function (sh) {
      addWorldPos(sh);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <roughnessmap_fragment>', [
          'vec2 sT = texture2D(uShore, gfxShoreUV()).rg;',
          'float shallow = smoothstep(0.12, 0.85, sT.r);',
          'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.06, 0.36, 0.36), shallow * 0.75);',
          'float nz = gfxN(vGfxW.xz * 0.18 + vec2(uGfxTime * 0.05, 0.0)) * 0.7 + gfxN(vGfxW.xz * 0.9) * 0.3;',
          'float bands = sin(sT.r * 22.0 - uGfxTime * 1.3 + nz * 3.0);',
          'float foam = smoothstep(0.72, 0.98, bands) * smoothstep(0.35, 0.8, sT.r) * (0.55 + nz * 0.6);',
          'foam += smoothstep(0.86, 0.97, sT.r) * smoothstep(0.35, 0.65, nz + 0.25 * sin(uGfxTime * 0.9 + vGfxW.x * 0.05));',
          'foam = clamp(foam * sT.g * 1.6, 0.0, 1.0);',
          'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.95, 0.95), foam);',
          '#include <roughnessmap_fragment>',
          'roughnessFactor = mix(roughnessFactor, 0.75, foam);'
        ].join('\n'));
    }, 'gfx-water');

    /* sabbia bagnata sulla battigia */
    var sandMats = new Set();
    city.root.traverse(function (o) { if (o.isMesh && o.material && o.material.name === 'sand') sandMats.add(o.material); });
    if (!/nosand/.test(location.search)) sandMats.forEach(function (m) {
      wrapCompile(m, function (sh) {
        addWorldPos(sh);
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <roughnessmap_fragment>', [
            'vec2 sT = texture2D(uShore, gfxShoreUV()).rg;',
            'float wave = 0.03 * sin(uGfxTime * 0.5 + vGfxW.x * 0.02 + vGfxW.z * 0.03);',
            'float wet = smoothstep(0.80 + wave, 0.95 + wave, sT.r) * step(0.2, sT.g);',
            'diffuseColor.rgb *= mix(1.0, 0.62, wet);',
            '#include <roughnessmap_fragment>',
            'roughnessFactor = mix(roughnessFactor, 0.35, wet);'
          ].join('\n'));
      }, 'gfx-sand');
    });

    /* ---------- 3. vento su alberi e palme ---------- */
    var vegMats = new Set();
    var models = city.vegModels || {};
    Object.keys(models).forEach(function (k) { models[k].forEach(function (e) { vegMats.add(e.mat); }); });
    if (!/nowind/.test(location.search)) vegMats.forEach(function (m) {
      var leafy = /card|leaf|leaves|frond|foglie|palmleaf/i.test(m.name) || m.alphaTest > 0;
      var trunk = /bark|palmtrunk/i.test(m.name);
      if (trunk) return;
      wrapCompile(m, function (sh) {
        sh.uniforms.uGfxTime = uTime;
        sh.vertexShader = 'uniform float uGfxTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', [
          '#include <begin_vertex>',
          '{',
          '  vec2 ip = vec2(0.0);',
          '  #ifdef USE_INSTANCING',
          '  ip = vec2(instanceMatrix[3].x, instanceMatrix[3].z);',
          '  #endif',
          '  float ph = uGfxTime * 1.05 + ip.x * 0.045 + ip.y * 0.06;',
          '  float hh = max(position.y, 0.0);',
          '  float amp = 0.0022 * hh * hh * (0.75 + 0.25 * sin(uGfxTime * 0.31 + ip.x * 0.01));',
          '  transformed.x += sin(ph) * amp;',
          '  transformed.z += cos(ph * 0.83) * amp * 0.55;',
          leafy ? '  transformed += vec3(sin(uGfxTime * 3.1 + position.x * 2.3 + position.z), sin(uGfxTime * 2.3 + position.z * 1.9) * 0.6, cos(uGfxTime * 2.7 + position.y * 2.0)) * 0.035 * smoothstep(0.0, 1.5, hh);' : '',
          '}'
        ].join('\n'));
      }, 'gfx-wind' + (leafy ? 'L' : ''));
    });

    /* ---------- 2. cabine e torrette dei bagnini ---------- */
    var AX = [0.45, 0.89], BX = [0.89, -0.45];                // lungo costa / verso terra
    var YAW = -27 * Math.PI / 180;
    var palette = [['#c8372e', '#f3eee4'], ['#2a62a8', '#f3eee4'], ['#2c7d4f', '#f3eee4'], ['#e0942a', '#f3eee4'], ['#1d3557', '#e9c46a']];
    if (!/nobeach/.test(location.search)) (function buildBeach() {
      var bands = new Map();
      world.umbrellas.forEach(function (u) {
        var s = u[0] * AX[0] + u[1] * AX[1], t = u[0] * BX[0] + u[1] * BX[1];
        var v = Math.floor((u[1] * 0.89 + u[0] * 0.45) / 55);
        var b = bands.get(v); if (!b) bands.set(v, b = { v: v, s0: 1e9, s1: -1e9, t0: 1e9, t1: -1e9, n: 0 });
        b.s0 = Math.min(b.s0, s); b.s1 = Math.max(b.s1, s); b.t0 = Math.min(b.t0, t); b.t1 = Math.max(b.t1, t); b.n++;
      });
      var cabGeo = merge([box(1.45, 2.25, 1.5, 0, 1.125, 0), box(1.7, 0.12, 1.75, 0, 2.31, 0)]);
      var cabMats = palette.map(function (pc) {
        var c = document.createElement('canvas'); c.width = 128; c.height = 64;
        var g = c.getContext('2d');
        for (var i = 0; i < 8; i++) { g.fillStyle = i % 2 ? pc[1] : pc[0]; g.fillRect(i * 16, 0, 16, 64); }
        g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(52, 18, 24, 40);           // porta
        var tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace;
        return new T.MeshStandardMaterial({ map: tx, roughness: 0.8 });
      });
      var nCab = 0; bands.forEach(function (b) { nCab += Math.ceil((b.s1 - b.s0) / 1.7) + 2; });
      var cabs = cabMats.map(function (m) { return instanced(cabGeo, m, Math.max(1, nCab), !low); });

      var tw = [];
      [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]].forEach(function (p) { tw.push(box(0.1, 2.4, 0.1, p[0], 1.2, p[1])); });
      tw.push(box(1.5, 0.1, 1.5, 0, 2.4, 0), box(0.7, 0.5, 0.08, 0, 2.7, 0.35), box(0.7, 0.08, 0.5, 0, 2.85, 0.1));
      var towerWood = instanced(merge(tw), new T.MeshStandardMaterial({ color: 0xf2f0ea, roughness: 0.7 }), bands.size, !low);
      var flagGeo = merge([box(0.05, 1.8, 0.05, 0.7, 3.3, -0.7), box(0.7, 0.45, 0.02, 1.05, 3.95, -0.7)]);
      var towerFlag = instanced(flagGeo, new T.MeshStandardMaterial({ color: 0xd8312a, roughness: 0.8 }), bands.size, !low);

      bands.forEach(function (b) {
        if (b.n < 6) return;
        var ci = ((b.v % palette.length) + palette.length) % palette.length;
        var t = b.t1 + 4.5;
        for (var s = b.s0 + 1; s <= b.s1 - 1; s += 1.7) {
          var x = s * AX[0] + t * BX[0], y = s * AX[1] + t * BX[1];
          if (!free(x, y, 1.2)) continue;
          put(cabs[ci], x, y, G, YAW);
          V.addCollider(x - 0.75, y, x + 0.75, y); V.addCollider(x, y - 0.75, x, y + 0.75);
        }
        var sm = (b.s0 + b.s1) / 2, tt = b.t0 - 5;
        var tx = sm * AX[0] + tt * BX[0], ty = sm * AX[1] + tt * BX[1];
        if (free(tx, ty, 0.5)) {
          put(towerWood, tx, ty, G, YAW + Math.PI / 2); put(towerFlag, tx, ty, G, YAW + Math.PI / 2);
          V.addCollider(tx - 0.8, ty, tx + 0.8, ty);
        }
      });
    })();

    /* ---------- 4. panchine e cestini lungo i viali di palme ---------- */
    if (!/nofurn/.test(location.search)) (function buildStreetFurniture() {
      var palms = world.palms || [];
      var benchGeo = merge([
        box(1.8, 0.07, 0.46, 0, 0.45, 0), box(1.8, 0.36, 0.05, 0, 0.74, -0.22),
        box(0.07, 0.45, 0.46, -0.8, 0.225, 0), box(0.07, 0.45, 0.46, 0.8, 0.225, 0)
      ]);
      var walks = world.walks || [], walkLen = 0;
      walks.forEach(function (wk) { for (var k = 0; k < wk.length - 1; k++) walkLen += Math.hypot(wk[k + 1][0] - wk[k][0], wk[k + 1][1] - wk[k][1]); });
      var cap = palms.length + Math.ceil(walkLen / 30) + 10;
      var benches = instanced(benchGeo, new T.MeshStandardMaterial({ color: 0x2f5a3a, roughness: 0.6, metalness: 0.2 }), cap, true);
      var binGeo = new T.CylinderGeometry(0.24, 0.22, 0.85, 10); binGeo.translate(0, 0.425, 0);
      var bins = instanced(binGeo, new T.MeshStandardMaterial({ color: 0x24402d, roughness: 0.5, metalness: 0.4 }), cap, true);
      // lungo i percorsi pedonali: una panchina ogni ~32 m, a lati alterni, rivolta verso il percorso
      walks.forEach(function (wk) {
        var side = 1, d = 8 + hash(wk[0][0], wk[0][1]) * 20;
        for (var k = 0; k < wk.length - 1; k++) {
          var a = wk[k], b = wk[k + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (L < 0.1) continue;
          var dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L;
          while (d < L) {
            var off = 1.9, nx = -dy * side, ny = dx * side;
            var x = a[0] + dx * d + nx * off, y = a[1] + dy * d + ny * off;
            if (free(x, y, 0.9)) {
              put(benches, x, y, G, Math.atan2(-nx, ny));           // schienale lontano dal percorso
              V.addCollider(x - dx * 0.9, y - dy * 0.9, x + dx * 0.9, y + dy * 0.9);
              if (hash(x, y) < 0.35) {
                var bx = x + dx * 1.5, by = y + dy * 1.5;
                if (free(bx, by, 0.4)) { put(bins, bx, by, G, 0); V.addCollider(bx - 0.2, by, bx + 0.2, by); }
              }
            }
            side = -side; d += 32;
          }
          d -= L;
        }
      });
      var used = new Set();
      palms.forEach(function (p, i) {
        var best = -1, bd = 26;
        palms.forEach(function (q, j) { if (j !== i) { var d = Math.hypot(q.x - p.x, q.y - p.y); if (d > 5 && d < bd) { bd = d; best = j; } } });
        if (best < 0) return;
        var pair = Math.min(i, best) + ':' + Math.max(i, best);
        if (used.has(pair)) return; used.add(pair);
        var q = palms[best], dx = (q.x - p.x) / bd, dy = (q.y - p.y) / bd;
        var nx = -dy, ny = dx;
        if (nx * -0.89 + ny * 0.45 < 0) { nx = -nx; ny = -ny; }       // la panchina guarda verso il mare
        var mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
        if (!free(mx, my, 1.0)) return;
        put(benches, mx, my, G, Math.atan2(nx, -ny));
        V.addCollider(mx - dx * 0.9, my - dy * 0.9, mx + dx * 0.9, my + dy * 0.9);
        if (hash(p.x, p.y) < 0.4) {
          var bx = mx + dx * 1.6, by = my + dy * 1.6;
          if (free(bx, by, 0.4)) { put(bins, bx, by, G, 0); V.addCollider(bx - 0.2, by, bx + 0.2, by); }
        }
      });
    })();

    /* ---------- 5. tetti: comignoli, antenne, condizionatori ---------- */
    if (!/noroof/.test(location.search)) (function buildRooftops() {
      // gli oggetti sono divisi in celle di 300 m: si disegnano solo quelle vicine al giocatore
      var GEO = {
        chim: merge([box(0.55, 1.4, 0.55, 0, 0.7, 0), box(0.75, 0.12, 0.75, 0, 1.46, 0)]),
        ant: merge([box(0.04, 2.6, 0.04, 0, 1.3, 0), box(1.4, 0.03, 0.03, 0, 2.3, 0), box(1.0, 0.03, 0.03, 0, 2.0, 0), box(0.7, 0.03, 0.03, 0, 1.7, 0)]),
        ac: merge([box(0.9, 0.6, 0.4, 0, 0.3, 0), box(0.5, 0.5, 0.02, -0.1, 0.32, 0.21)])
      };
      var MAT = {
        chim: new T.MeshStandardMaterial({ color: 0xa65a3d, roughness: 0.9 }),
        ant: new T.MeshStandardMaterial({ color: 0x8c9095, roughness: 0.4, metalness: 0.8 }),
        ac: new T.MeshStandardMaterial({ color: 0xdedcd6, roughness: 0.6 })
      };
      var SHADOW = { chim: true, ant: false, ac: true };
      var RC = 300, rcells = new Map(), cap = new Map();
      city.roofCells = []; city.roofShadow = SHADOW;
      var rkey = function (x, y) { return Math.floor(x / RC) + ':' + Math.floor(y / RC); };
      function rput(type, x, y, z, yaw, sx, sy) {
        var k = rkey(x, y), c = rcells.get(k);
        if (!c) { c = { x: (Math.floor(x / RC) + 0.5) * RC, y: (Math.floor(y / RC) + 0.5) * RC, m: {} }; rcells.set(k, c); city.roofCells.push(c); }
        var im = c.m[type];
        if (!im) { im = instanced(GEO[type], MAT[type], cap.get(k) || 1, false); im.visible = false; im.userData.t = type; c.m[type] = im; }
        put(im, x, y, z, yaw, sx, sy);
      }

      var ray = new T.Raycaster(); ray.firstHitOnly = true;
      var DOWN = new T.Vector3(0, -1, 0), O = new T.Vector3();
      var colliders = city.colliders;
      var start = world.landmarks.find(function (l) { return /Margherita/.test(l.name); }) || world.landmarks[0];
      var list = world.buildings.map(function (poly, i) {
        var cx = 0, cy = 0, A = 0;
        for (var k = 0; k < poly.length; k++) { var a = poly[k], b = poly[(k + 1) % poly.length]; A += a[0] * b[1] - b[0] * a[1]; cx += a[0]; cy += a[1]; }
        cx /= poly.length; cy /= poly.length;
        return { i: i, cx: cx, cy: cy, area: Math.abs(A) / 2, d: Math.hypot(cx - start.x, cy - start.y) };
      }).filter(function (b) { return b.area > (low ? 150 : 60) && b.area < 2500; });
      list.sort(function (a, b) { return a.d - b.d; });
      list.forEach(function (b) { var k = rkey(b.cx, b.cy); cap.set(k, (cap.get(k) || 0) + (low ? 1 : 3)); });

      function roofAt(x, y) {
        O.set(x, 150, -y); ray.set(O, DOWN); ray.far = 152;
        var h = ray.intersectObjects(colliders, false)[0];
        if (!h || h.point.y < G + 2.8 || !h.face) return null;
        var nm = h.object.material && h.object.material.name || '';
        if (/^(asphalt|paving|cobble|sand|grass|pine_floor|pitch|rails|paint)$/.test(nm)) return null;
        if (h.face.normal.y < 0.5) return null;
        return { y: h.point.y, flat: h.face.normal.y > 0.97 };
      }
      function samplePoint(poly, b, seed) {
        var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        for (var k = 0; k < poly.length; k++) { var p = poly[k]; x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
        for (var tries = 0; tries < 6; tries++) {
          var u = hash(seed + tries * 3.1, b.cx), w = hash(b.cy, seed + tries * 7.7);
          var x = b.cx + (x0 + (x1 - x0) * (0.2 + 0.6 * u) - b.cx) * 0.8, y = b.cy + (y0 + (y1 - y0) * (0.2 + 0.6 * w) - b.cy) * 0.8;
          if (inPoly(poly, x, y)) return [x, y];
        }
        return inPoly(poly, b.cx, b.cy) ? [b.cx, b.cy] : null;
      }
      var idx = 0;
      tasks.push(function (budgetEnd) {
        while (idx < list.length && performance.now() < budgetEnd) {
          var b = list[idx++], poly = world.buildings[b.i];
          var n = 1 + (b.area > 220 ? 1 : 0) + (b.area > 700 ? 1 : 0);
          if (low) n = 1;
          for (var k = 0; k < n; k++) {
            var pt = samplePoint(poly, b, k * 13.7 + 1);
            if (!pt) continue;
            var r = roofAt(pt[0], pt[1]);
            if (!r) continue;
            var h = hash(pt[0] * 1.3, pt[1] * 0.7), yaw = hash(pt[1], pt[0]) * 6.283;
            if (r.flat) {
              if (h < 0.55) rput('ac', pt[0], pt[1], r.y, yaw);
              else if (h < 0.8) rput('ant', pt[0], pt[1], r.y, yaw);
              else rput('chim', pt[0], pt[1], r.y - 0.1, yaw, 1, 0.8);
            } else {
              if (h < 0.7) rput('chim', pt[0], pt[1], r.y - 0.35, yaw, 1, 0.9 + h * 0.4);
              else rput('ant', pt[0], pt[1], r.y - 0.1, yaw);
            }
          }
        }
        return idx >= list.length;   // finito
      });
    })();

    /* ---------- 7. facciate: piano terra con portoni e zoccolo (texture fatte in Blender) ---------- */
    if (!/nopt/.test(location.search)) (function groundFloors() {
      var types = ['fac_persiane', 'fac_balcone', 'fac_liberty', 'fac_moderno'];
      var aniso = Math.min(8, V.renderer.capabilities.getMaxAnisotropy());
      function tex(url, srgb) {
        return new Promise(function (ok, ko) {
          var img = new Image();
          img.onload = function () {
            var t = new T.CanvasTexture(img);
            t.flipY = false; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = aniso;
            if (srgb) t.colorSpace = T.SRGBColorSpace;
            t.needsUpdate = true; ok(t);
          };
          img.onerror = function () { ko(new Error('texture mancante: ' + url)); };
          img.src = url;
        });
      }
      var mats = {};
      city.root.traverse(function (o) { if (o.isMesh && o.material && types.indexOf(o.material.name) >= 0) mats[o.material.name] = o.material; });
      types.forEach(function (name) {
        var m = mats[name]; if (!m) return;
        var base = 'models/' + name + '_pt_';
        Promise.all([tex(base + 'col.webp', true), tex(base + 'nrm.webp'), tex(base + 'orm.webp'), tex(base + 'emi.webp', true)]).then(function (t) {
          wrapCompile(m, function (sh) {
            addWorldPos(sh);
            sh.uniforms.uPtMap = { value: t[0] }; sh.uniforms.uPtNrm = { value: t[1] };
            sh.uniforms.uPtOrm = { value: t[2] }; sh.uniforms.uPtEmi = { value: t[3] };
            var fs = 'uniform sampler2D uPtMap; uniform sampler2D uPtNrm; uniform sampler2D uPtOrm; uniform sampler2D uPtEmi;\n' + sh.fragmentShader;
            // primo piano = V tra 0 e 1 (in glTF) e sotto i 4 m: i palazzi con negozio partono a 4.17 m e restano esclusi
            fs = fs.replace('#include <map_fragment>', [
              'float gfPT = 0.0;',
              '#ifdef USE_MAP',
              '  gfPT = step(0.0, vMapUv.y) * step(vGfxW.y, 4.0);',
              '  diffuseColor *= mix(texture2D(map, vMapUv), texture2D(uPtMap, vMapUv), gfPT);',
              '#endif'].join('\n'));
            fs = fs.replace('float tintMask = texture2D( roughnessMap, vRoughnessMapUv ).r;',
              'float tintMask = mix(texture2D( roughnessMap, vRoughnessMapUv ), texture2D( uPtOrm, vRoughnessMapUv ), gfPT).r;');
            fs = fs.replace('#include <roughnessmap_fragment>', [
              'float roughnessFactor = roughness;',
              '#ifdef USE_ROUGHNESSMAP',
              '  roughnessFactor *= mix(texture2D(roughnessMap, vRoughnessMapUv), texture2D(uPtOrm, vRoughnessMapUv), gfPT).g;',
              '#endif'].join('\n'));
            fs = fs.replace('#include <metalnessmap_fragment>', [
              'float metalnessFactor = metalness;',
              '#ifdef USE_METALNESSMAP',
              '  metalnessFactor *= mix(texture2D(metalnessMap, vMetalnessMapUv), texture2D(uPtOrm, vMetalnessMapUv), gfPT).b;',
              '#endif'].join('\n'));
            fs = fs.replace('#include <normal_fragment_maps>', [
              '#if defined( USE_NORMALMAP_TANGENTSPACE )',
              '  vec3 mapN = mix(texture2D(normalMap, vNormalMapUv).xyz, texture2D(uPtNrm, vNormalMapUv).xyz, gfPT) * 2.0 - 1.0;',
              '  mapN.xy *= normalScale;',
              '  normal = normalize( tbn * mapN );',
              '#endif'].join('\n'));
            fs = fs.replace('vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );',
              'vec4 emissiveColor = mix(texture2D( emissiveMap, vEmissiveMapUv ), texture2D( uPtEmi, vEmissiveMapUv ), gfPT);');
            sh.fragmentShader = fs;
          }, 'gfx-pt');
        }).catch(function (e) { console.warn('[graphics] piano terra non applicato per', name, e); });
      });
    })();

    /* ---------- 8. cornicioni lungo il bordo alto dei muri ---------- */
    if (!low && !/nocor/.test(location.search)) (function buildCornices() {
      // profilo (sporgenza, quota rispetto al bordo del tetto)
      var PR = [[0.0, -0.30], [0.30, -0.09], [0.30, 0.07], [0.0, 0.07]];
      var EXT = 0.30, CELL_C = 150;
      var cells = new Map();
      var A = new T.Vector3(), B = new T.Vector3(), Cv = new T.Vector3(), e1 = new T.Vector3(), e2 = new T.Vector3(), nn = new T.Vector3();
      function cellFor(x, z) {
        var k = Math.floor(x / CELL_C) + ':' + Math.floor(z / CELL_C);
        var c = cells.get(k); if (!c) cells.set(k, c = { p: [], n: [] }); return c;
      }
      function strip(a, b, n, top) {
        var dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz); if (L < 2.5) return;
        dx /= L; dz /= L;
        var ax = a.x - dx * EXT, az = a.z - dz * EXT, bx = b.x + dx * EXT, bz = b.z + dz * EXT;
        var c = cellFor((ax + bx) / 2, (az + bz) / 2);
        for (var k = 0; k < PR.length - 1; k++) {
          var o0 = PR[k][0], y0 = top + PR[k][1], o1 = PR[k + 1][0], y1 = top + PR[k + 1][1];
          var doff = o1 - o0, dy = y1 - y0, nl = Math.hypot(doff, dy) || 1;
          var fx = n.x * dy / nl, fy = -doff / nl, fz = n.z * dy / nl;        // normale del profilo verso l'esterno
          var p = [ax + n.x * o0, y0, az + n.z * o0, bx + n.x * o0, y0, bz + n.z * o0, bx + n.x * o1, y1, bz + n.z * o1, ax + n.x * o1, y1, az + n.z * o1];
          // ordine dei vertici coerente con la normale
          var ux = p[3] - p[0], uy = p[4] - p[1], uz = p[5] - p[2], vx = p[9] - p[0], vy = p[10] - p[1], vz = p[11] - p[2];
          var cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
          var tri = (cx * fx + cy * fy + cz * fz) >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
          for (var t = 0; t < 6; t++) { var q = tri[t] * 3; c.p.push(p[q], p[q + 1], p[q + 2]); c.n.push(fx, fy, fz); }
        }
      }
      var seen = new Set();
      city.root.traverse(function (o) {
        if (!o.isMesh || !o.material || !/^fac_/.test(o.material.name)) return;
        var g = o.geometry, pa = g.attributes.position, ix = g.index, M = o.matrixWorld;
        var nt = ix ? ix.count / 3 : pa.count / 3;
        for (var t = 0; t < nt; t++) {
          var i0 = ix ? ix.getX(t * 3) : t * 3, i1 = ix ? ix.getX(t * 3 + 1) : t * 3 + 1, i2 = ix ? ix.getX(t * 3 + 2) : t * 3 + 2;
          A.fromBufferAttribute(pa, i0).applyMatrix4(M); B.fromBufferAttribute(pa, i1).applyMatrix4(M); Cv.fromBufferAttribute(pa, i2).applyMatrix4(M);
          var ymax = Math.max(A.y, B.y, Cv.y), ymin = Math.min(A.y, B.y, Cv.y);
          if (ymax - ymin < 3.0) continue;
          e1.subVectors(B, A); e2.subVectors(Cv, A); nn.crossVectors(e1, e2);
          if (nn.lengthSq() < 1e-8) continue; nn.normalize();
          if (Math.abs(nn.y) > 0.2) continue;
          var vs = [A, B, Cv], top = vs.filter(function (v) { return Math.abs(v.y - ymax) < 0.03; });
          if (top.length !== 2) continue;
          var k1 = Math.round(top[0].x * 10) + ',' + Math.round(top[0].z * 10), k2 = Math.round(top[1].x * 10) + ',' + Math.round(top[1].z * 10);
          var key = k1 < k2 ? k1 + '|' + k2 : k2 + '|' + k1;
          if (seen.has(key)) continue; seen.add(key);
          nn.y = 0; nn.normalize();
          strip(top[0].clone(), top[1].clone(), nn.clone(), ymax);
        }
      });
      var mat = new T.MeshStandardMaterial({ color: 0xddd3c2, roughness: 0.85 });
      var meshes = [], tris = 0;
      cells.forEach(function (c) {
        if (!c.p.length) return;
        var g = new T.BufferGeometry();
        g.setAttribute('position', new T.BufferAttribute(new Float32Array(c.p), 3));
        g.setAttribute('normal', new T.BufferAttribute(new Float32Array(c.n), 3));
        g.computeBoundingSphere();
        var m = new T.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true;
        m.userData.c = g.boundingSphere.center.clone(); m.visible = false;
        scene.add(m); meshes.push(m); tris += c.p.length / 9;
      });
      city.cornices = meshes;
      console.info('[graphics] cornicioni:', seen.size, 'muri,', Math.round(tris / 1000), 'mila triangoli');
    })();

    /* ---------- 6. luce: ora d'oro e bagliore del sole ---------- */
    var post = V.post || {};
    if (!/noshfix/.test(location.search) && V.env.sun.shadow && V.env.sun.shadow.mapSize.x > 2048) {        // 4096 -> 2048: troppa memoria per i Mac da 8 GB
      V.env.sun.shadow.mapSize.set(2048, 2048);
      if (V.env.sun.shadow.map) { V.env.sun.shadow.map.dispose(); V.env.sun.shadow.map = null; }
    }
    var smooth = function (a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

    /* ---------- 10. sole vero di Viareggio ----------
     * posizione astronomica del sole a 43.87°N 10.25°E, 20 luglio, ora legale (UTC+2):
     * alba ~5:50, culmine ~13:25 (67°), tramonto ~20:49 sul mare a ovest-nordovest.
     * Sostituisce env.setTime() originale (arco inventato 6-21) e ne rifà le curve di luce. */
    var LAT = 43.87 * Math.PI / 180, LON = 10.25, DOY = 201, TZ = 2;
    var DECL = 23.44 * Math.PI / 180 * Math.sin(2 * Math.PI * (284 + DOY) / 365);
    var EOT = (function () { var B = 2 * Math.PI * (DOY - 81) / 364; return 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B); })();
    function sunDirAt(h, out) {
      var solar = h - TZ + LON / 15 + EOT / 60, H = (solar - 12) * 15 * Math.PI / 180;
      var sa = Math.sin(LAT) * Math.sin(DECL) + Math.cos(LAT) * Math.cos(DECL) * Math.cos(H);
      var alt = Math.asin(Math.max(-1, Math.min(1, sa)));
      var az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(LAT) - Math.tan(DECL) * Math.cos(LAT)) + Math.PI;   // da nord, in senso orario
      return out.set(Math.sin(az) * Math.cos(alt), Math.sin(alt), -Math.cos(az) * Math.cos(alt));             // x = est, z = -nord
    }
    // ora d'oro: forte con il sole sotto ~12°, sfuma fino a ~25°
    function goldOf(o) { return smooth(-0.03, 0.05, o) * (1 - smooth(0.12, 0.42, o)); }
    var lerp = function (a, b, t) { return a + (b - a) * t; };
    (function patchSun() {
      var env = V.env, tmp = new T.Vector3(), cH = new T.Color(11125724), cG = new T.Color(15250570), cN = new T.Color(726310);
      env.setTime = function (e, force) {
        this.hours = (e % 24 + 24) % 24;
        var a = sunDirAt(this.hours, tmp).normalize();
        this.sunDir.copy(a);
        var o = a.y;
        this.day = smooth(-0.06, 0.5, o);
        this.night = 1 - smooth(-0.14, 0.03, o);
        var l = goldOf(o);
        for (var sky of [this.sky, this.envSky]) {
          var b = sky.material.uniforms;
          b.sunPosition.value.copy(a.y > -0.2 ? a : new T.Vector3(a.x, -0.2, a.z));
          b.turbidity.value = lerp(6, 2.4, this.day) + l * 1.2;
          b.rayleigh.value = lerp(0.5, 1.8, this.day) + l * 1.0;
          b.mieCoefficient.value = 0.0025 + l * 0.0015;
          b.mieDirectionalG.value = 0.82;
        }
        if (o > -0.05) {
          this.sun.position.copy(a);
          this.sun.intensity = 3.2 * smooth(-0.02, 0.22, o);
          this.sun.color.setRGB(1, lerp(0.52, 0.96, smooth(0.0, 0.42, o)), lerp(0.28, 0.9, smooth(0.0, 0.48, o)));
        } else {                                                     // luna: luce fredda e debole dalla parte opposta
          this.sun.position.set(-a.x, 0.6, -a.z).normalize(); this.sun.intensity = 0.55; this.sun.color.setRGB(0.6, 0.7, 1);
        }
        this.hemi.intensity = lerp(0.18, 0.32, this.day) + l * 0.04;
        this.hemi.color.setRGB(lerp(0.35, 0.8, this.day), lerp(0.42, 0.88, this.day), lerp(0.7, 1, this.day));
        this.hemi.groundColor.setRGB(lerp(0.08, 0.6, this.day), lerp(0.07, 0.52, this.day), lerp(0.08, 0.42, this.day));
        this.scene.fog.color.copy(cN).lerp(cH, this.day).lerp(cG, l * 0.3);
        this.renderer.toneMappingExposure = lerp(0.85, 0.6, this.day);
        this.stars.material.opacity = this.night * 0.9;
        if (this.cloudU) {
          this.cloudU.uSun.value.copy(a); this.cloudU.uDay.value = this.day;
          this.cloudU.uGold.value = l + (1 - smooth(0, 0.25, o)) * 0.5 * this.day;
          this.cloudU.uSunCol.value.copy(this.sun.color);
        }
        if (force || Math.abs(this.hours - this.lastEnvHours) > 0.08) this.updateEnvMap();
      };
      env.setTime(env.hours, true);
    })();

    /* ---------- 9. luce e colori realistici ----------
     * - tone mapping AgX (resa "fotografica" delle alte luci) al posto di ACES
     * - più luce dal cielo (environment) e meno luce piatta "emisferica"
     * - foschia esponenziale come l'aria vera, più densa al tramonto
     * - correzione colore più sobria (meno saturazione e vignettatura)
     * - il mare riflette il cielo
     * In locale: ?tm=neutral | ?tm=aces per confrontare, ?light=old per la luce di prima. */
    var Q = location.search;
    var realLight = !/light=old/.test(Q);
    var TM = /tm=neutral/.test(Q) ? 7 : /tm=aces/.test(Q) ? 4 : 6;           // 6 = AgX, 7 = Neutral, 4 = ACES
    var EXPO = TM === 4 ? 1.0 : 1.7;                                          // ACES in three divide già per 0.6
    var fogX = null;
    if (realLight) {
      if (!/xtm/.test(Q)) V.renderer.toneMapping = TM;
      if (scene.fog && !/xfog/.test(Q)) {
        fogX = { isFogExp2: true, isFog: false, name: '', color: scene.fog.color.clone(), density: low ? 0.001 : 0.00055 };
        scene.fog = fogX;
      }
      if (post.grade) {
        var gm = post.grade.material;
        gm.fragmentShader = gm.fragmentShader
          .replace('c = mix(vec3(l), c, 1.16);', 'c = mix(vec3(l), c, 1.05);')
          .replace('c = (c - 0.5) * 1.07 + 0.5;', 'c = (c - 0.5) * 1.08 + 0.5;');
        gm.needsUpdate = true;
        post.grade.uniforms.uVig.value = 0.2;
      }
      if (city.waterMat && scene.environment && !/xwater/.test(Q)) city.waterMat.envMap = scene.environment;
      if (post.ao && !/xao/.test(Q)) Object.assign(post.ao.configuration, { aoRadius: 2.6, intensity: 1.8, distanceFalloff: 1.2 });
      if (city.waterMat) {
        city.waterMat.color.setHex(0x0b4256);
      }
    }
    function realLightFrame(gold) {
      if (!realLight) return;
      var env = V.env, day = env.day, night = env.night;
      // env.setTime() reimposta questi valori a ogni frame: qui li correggiamo in modo assoluto
      env.hemi.intensity *= 0.8 + gold * 0.15;
      if (!/xenv/.test(Q)) scene.environmentIntensity = (0.1 + 0.04 * day) * 3.0 + gold * 0.08 + night * 0.06;
      V.renderer.toneMappingExposure *= EXPO * (1 - gold * 0.12);
      if (fogX) fogX.density = (low ? 0.001 : 0.00055) * (1 + gold * 0.5 - night * 0.3);
      var wm = city.waterMat;
      if (wm && !/xwater/.test(Q) && scene.environment && wm.envMap !== scene.environment) wm.envMap = scene.environment;
      if (wm && wm.envMap) wm.envMapIntensity = scene.environmentIntensity * 2.2;   // il cielo del Sky è molto intenso: va scalato come il resto
    }

    window.__gfx = function (dt, elapsed) {
      uTime.value = elapsed;
      if (city.cornices && V.player && !/corhide/.test(location.search)) {                       // cornicioni: solo quelli entro ~450 m
        var pp = V.player.pos;
        for (var ci = 0; ci < city.cornices.length; ci++) {
          var cm = city.cornices[ci], cc = cm.userData.c, dd = Math.hypot(cc.x - pp.x, cc.z - pp.z);
          cm.visible = dd < 450; cm.castShadow = dd < 160;
          if (dd > 650 && cm.userData.gpu) { cm.geometry.dispose(); cm.userData.gpu = false; }   // libera la memoria grafica
          else if (cm.visible) cm.userData.gpu = true;
        }
      }
      if (city.roofCells && V.player) {
        var rp = V.player.pos;
        for (var ri = 0; ri < city.roofCells.length; ri++) {
          var rc = city.roofCells[ri], rd = Math.hypot(rc.x - rp.x, rc.y + rp.z);
          for (var rt in rc.m) { var rm = rc.m[rt]; rm.visible = rd < 520 && rm.count > 0; rm.castShadow = !low && city.roofShadow[rt] && rd < 200; }
        }
      }
      // lavoro a pezzi: max 4 ms per frame
      if (tasks.length) { var end = performance.now() + 4; if (tasks[0](end)) tasks.shift(); }
      var env = V.env, sy = env.sunDir ? env.sunDir.y : 0.5;
      var gold = goldOf(sy);
      if (post.grade) post.grade.uniforms.uWarm.value = realLight ? 0.15 + env.day * 0.2 + gold * 0.35 : 0.25 + env.day * 0.35 + gold * 0.4;
      realLightFrame(gold);
      if (post.bloom && !/nobloom/.test(location.search)) {
        var night = env.night;
        var on = night > 0.25;                       // bagliore solo di notte (lampioni, finestre)
        post.bloom.enabled = on;
        if (on) {
          post.bloom.strength = Math.max(0.12 + night * 0.5, gold * 0.12);
          post.bloom.threshold = night > 0.25 ? 9 + (0.95 - 9) * night : 4.0;
          post.bloom.radius = night > 0.25 ? 0.45 : 0.6;
        }
      }
    };
    console.info('[graphics] attivo');
  }

  boot();
})();
