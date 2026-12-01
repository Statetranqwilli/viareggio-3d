var Zn = Ve.lerp,
  Ns = (s, e, t) => {
    let n = Math.min(1, Math.max(0, (t - s) / (e - s)));
    return n * n * (3 - 2 * n)
  },
  iu = class {
    constructor(e, t, n) {
      this.renderer = e, this.scene = t, this.low = n, this.hours = 19.5, this.night = 0, this.day = 1, this.sky = new Pa, this.sky.scale.setScalar(9e3), this.sky.material.fog = !1, t.add(this.sky), this.hemi = new Wo(13624319, 10521194, 1), t.add(this.hemi), this.sun = new hr(16773596, 3), this.sun.castShadow = !n;
      let i = 70;
      this.sun.shadow.mapSize.set(n ? 1024 : 4096, n ? 1024 : 4096), Object.assign(this.sun.shadow.camera, {
        left: -i,
        right: i,
        top: i,
        bottom: -i,
        near: 1,
        far: 700
      }), this.sun.shadow.camera.updateProjectionMatrix(), this.sun.shadow.bias = -6e-4, this.sun.shadow.normalBias = .35, t.add(this.sun, this.sun.target), this.sunDir = new C, t.fog = new go(12375014, 220, n ? 750 : 1700), this.cloudU = {
        uSun: {
          value: new C(0, 1, 0)
        },
        uTime: {
          value: 0
        },
        uDay: {
          value: 1
        },
        uGold: {
          value: 0
        },
        uSunCol: {
          value: new ye(1, .9, .8)
        }
      };
      let r = new gt({
        uniforms: this.cloudU,
        transparent: !0,
        depthWrite: !1,
        side: $t,
        fog: !1,
        vertexShader: "varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
        fragmentShader: `
        uniform vec3 uSun; uniform float uTime; uniform float uDay; uniform float uGold; uniform vec3 uSunCol; varying vec3 vDir;
        float h(vec3 p){ p = fract(p*0.3183099+0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
        float n(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
          return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
                     mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
        float fbm(vec3 p){ float a=0.5, s=0.0; for(int i=0;i<6;i++){ s+=a*n(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=0.5; } return s; }
        void main(){
          vec3 d = normalize(vDir);
          if (d.y < 0.0) discard;
          // piano delle nuvole proiettato sulla cupola
          vec2 uv = d.xz / (d.y + 0.12) * 1.6;
          vec3 p = vec3(uv + vec2(uTime*0.004, uTime*0.0015), uTime*0.002);
          float c = fbm(p*1.3);
          float streak = fbm(vec3(uv.x*0.6, uv.y*2.6, 3.0) + vec3(uTime*0.003,0,0));
          float dens = smoothstep(0.56, 0.72, c*0.78 + streak*0.38);
          dens *= smoothstep(0.0, 0.18, d.y);
          float lit = fbm(p*1.3 + uSun*0.18);
          float shade = clamp(0.55 + (c - lit)*2.2, 0.0, 1.0);
          float toward = pow(max(dot(d, normalize(uSun)), 0.0), 6.0);
          vec3 base = mix(vec3(0.62,0.66,0.75), vec3(1.0), shade);
          vec3 gold = mix(base, uSunCol*1.15, uGold*0.75*shade);
          vec3 col = (gold + uSunCol*toward*0.9*(1.0-dens*0.6)) * mix(0.06, 1.0, uDay);
          gl_FragColor = vec4(col * 1.9, dens * mix(0.35, 0.97, uDay));
        }`
      });
      this.clouds = new Ge(new Cs(4e3, 48, 24), r), this.clouds.renderOrder = -1, t.add(this.clouds);
      let a = 1500,
        o = new Float32Array(a * 3);
      for (let c = 0; c < a; c++) {
        let h = new C().randomDirection();
        h.y = Math.abs(h.y) * .9 + .05, h.normalize().multiplyScalar(4e3), o.set([h.x, h.y, h.z], c * 3)
      }
      let l = new dt;
      l.setAttribute("position", new yt(o, 3)), this.stars = new Ii(l, new As({
        color: 16777215,
        size: 2.2,
        sizeAttenuation: !1,
        transparent: !0,
        opacity: 0,
        fog: !1,
        depthWrite: !1
      })), t.add(this.stars), this.pmrem = new Sa(e), this.envScene = new ar, this.envSky = new Pa, this.envSky.scale.setScalar(1e3), this.envScene.add(this.envSky), this.envRT = null, this.lastEnvHours = -99, this.setTime(this.hours, !0)
    }
    setTime(e, t = !1) {
      this.hours = (e % 24 + 24) % 24;
      let n = (this.hours - 6) / 15,
        i = Math.sin(n * Math.PI) * Ve.degToRad(64),
        r = Ve.degToRad(62 + n * 236),
        a = new C(Math.sin(r) * Math.cos(i), Math.sin(i), -Math.cos(r) * Math.cos(i)).normalize();
      this.sunDir.copy(a);
      let o = a.y;
      this.day = Ns(-.08, .3, o), this.night = 1 - Ns(-.12, .06, o);
      let l = Ns(0, .08, o) * (1 - Ns(.12, .35, o)),
        c = this.sky.material.uniforms;
      for (let p of [this.sky, this.envSky]) {
        let b = p.material.uniforms;
        b.sunPosition.value.copy(a.y > -.2 ? a : new C(a.x, -.2, a.z)), b.turbidity.value = Zn(6, 1.8, this.day), b.rayleigh.value = Zn(.4, 2.4, this.day) + l * .8, b.mieCoefficient.value = .003 + l * .002, b.mieDirectionalG.value = .8
      }
      o > -.05 ? (this.sun.position.copy(a), this.sun.intensity = 3 * Ns(-.02, .15, o), this.sun.color.setRGB(1, Zn(.62, .95, Ns(0, .35, o)), Zn(.38, .88, Ns(0, .35, o)))) : (this.sun.position.set(-a.x, .6, -a.z).normalize(), this.sun.intensity = .6, this.sun.color.setRGB(.6, .7, 1)), this.hemi.intensity = Zn(.2, .32, this.day) + l * .05, this.hemi.color.setRGB(Zn(.35, .8, this.day), Zn(.42, .88, this.day), Zn(.7, 1, this.day)), this.hemi.groundColor.setRGB(Zn(.08, .6, this.day), Zn(.07, .52, this.day), Zn(.08, .42, this.day));
      let h = new ye(11125724),
        u = new ye(15250570),
        d = new ye(726310).clone().lerp(h, this.day).lerp(u, l * .35);
      this.scene.fog.color.copy(d), this.renderer.toneMappingExposure = Zn(.85, .6, this.day), this.stars.material.opacity = this.night * .9, this.cloudU && (this.cloudU.uSun.value.copy(a), this.cloudU.uDay.value = this.day, this.cloudU.uGold.value = l + (1 - Ns(0, .25, o)) * .5 * this.day, this.cloudU.uSunCol.value.copy(this.sun.color)), (t || Math.abs(this.hours - this.lastEnvHours) > .08) && this.updateEnvMap()
    }
    updateEnvMap() {
      if (location.search.includes("noenv")) return;
      this.lastEnvHours = this.hours;
      let e = this.envRT;
      this.envRT = this.pmrem.fromScene(this.envScene, 0, .1, 2e3), this.scene.environment = this.envRT.texture, this.scene.environmentIntensity = Zn(.1, .14, this.day), e && e.dispose()
    }
    follow(e) {
      let t = this.sun.position.clone().normalize(),
        n = 4,
        i = Math.round(e.x / n) * n,
        r = Math.round(e.z / n) * n;
      this.sun.target.position.set(i, 0, r), this.sun.position.set(i + t.x * 350, t.y * 350, r + t.z * 350), this.sky.position.copy(e), this.stars.position.copy(e), this.clouds && (this.clouds.position.copy(e), this.cloudU.uTime.value = performance.now() / 1e3)
    }
    label() {
      let e = this.hours,
        t = Math.floor(e),
        n = Math.floor((e - t) * 60);
      return `${String(t).padStart(2,"0")}:${String(n).padStart(2,"0")}`
    }
  };
var Da = Math.pow(2, -24),
  yl = Symbol("SKIP_GENERATION"),
  su = {
    strategy: 0,
    maxDepth: 40,
    targetLeafSize: 10,
    useSharedArrayBuffer: !1,
    setBoundingBox: !0,
    onProgress: null,
    indirect: !1,
    verbose: !0,
    range: null,
    [yl]: !1
  };

function Nt(s, e, t) {
  return t.min.x = e[s], t.min.y = e[s + 1], t.min.z = e[s + 2], t.max.x = e[s + 3], t.max.y = e[s + 4], t.max.z = e[s + 5], t
}

function Sl(s) {
  let e = -1,
    t = -1 / 0;
  for (let n = 0; n < 3; n++) {
    let i = s[n + 3] - s[n];
    i > t && (t = i, e = n)
  }
  return e
}

function dp(s, e, t) {
  for (let n = 0; n < 3; n++) {
    let i = e[s + 2 * n],
      r = e[s + 2 * n + 1],
      a = i - r,
      o = i + r;
    a < t[n] && (t[n] = a), o > t[n + 3] && (t[n + 3] = o)
  }
}

function ru(s) {
  let e = s[3] - s[0],
    t = s[4] - s[1],
    n = s[5] - s[2];
  return 2 * (e * t + t * n + n * e)
}

function pt(s, e) {
  return e[s + 15] === 65535
}

function At(s, e) {
  return e[s + 6]
}

function Pt(s, e) {
  return e[s + 14]
}

function Mt(s) {
  return s + 8
}

function _t(s, e) {
  let t = e[s + 6];
  return s + t * 8
}

function Ia(s, e) {
  return e[s + 7]
}

function au(s, e, t, n, i) {
  let r = 1 / 0,
    a = 1 / 0,
    o = 1 / 0,
    l = -1 / 0,
    c = -1 / 0,
    h = -1 / 0,
    u = 1 / 0,
    f = 1 / 0,
    d = 1 / 0,
    p = -1 / 0,
    b = -1 / 0,
    x = -1 / 0,
    m = s.offset || 0;
  for (let g = (e - m) * 6, S = (e + t - m) * 6; g < S; g += 6) {
    let v = s[g + 0],
      M = s[g + 1],
      T = v - M,
      y = v + M;
    T < r && (r = T), y > l && (l = y), v < u && (u = v), v > p && (p = v);
    let _ = s[g + 2],
      A = s[g + 3],
      w = _ - A,
      P = _ + A;
    w < a && (a = w), P > c && (c = P), _ < f && (f = _), _ > b && (b = _);
    let D = s[g + 4],
      F = s[g + 5],
      I = D - F,
      B = D + F;
    I < o && (o = I), B > h && (h = B), D < d && (d = D), D > x && (x = D)
  }
  n[0] = r, n[1] = a, n[2] = o, n[3] = l, n[4] = c, n[5] = h, i[0] = u, i[1] = f, i[2] = d, i[3] = p, i[4] = b, i[5] = x
}
var zi = 8,
  mp = 8,
  pp = new Int32Array(zi),
  ki = new Float32Array(zi * 6),
  La = new Float32Array(zi * 6),
  Ti = new Float32Array(6),
  ou = new Float32Array(6),
  Us = new Int32Array(mp),
  i1 = new Float32Array(mp * 6);

function TM(s, e, t, n) {
  for (let i = 0; i < 3; i++) {
    let r = e[s + 2 * i],
      a = e[s + 2 * i + 1],
      o = r - a,
      l = r + a;
    o < t[n + i] && (t[n + i] = o), l > t[n + i + 3] && (t[n + i + 3] = l)
  }
}

function s1(s, e) {
  let t = s[e + 3] - s[e],
    n = s[e + 4] - s[e + 1],
    i = s[e + 5] - s[e + 2];
  return 2 * (t * n + n * i + i * t)
}

function r1(s, e, t, n, i, r) {
  let a = -1,
    o = 0;
  if (r === 0) a = Sl(e), a !== -1 && (o = (e[a] + e[a + 3]) / 2);
  else if (r === 1) a = Sl(s), a !== -1 && (o = wM(t, n, i, a));
  else if (r === 2) {
    let l = ru(s),
      c = 1.25 * i,
      h = t.offset || 0,
      u = (n - h) * 6,
      f = (n + i - h) * 6;
    for (let d = 0; d < 3; d++) {
      let p = e[d],
        m = (e[d + 3] - p) / zi;
      if (i < mp) {
        for (let g = 0; g < i; g++) {
          let S = u + g * 6,
            v = t[S + 2 * d],
            M = g;
          for (; M > 0 && t[Us[M - 1] + 2 * d] > v;) Us[M] = Us[M - 1], M--;
          Us[M] = S
        }
        for (let g = 0; g < 3; g++) Ti[g] = 1 / 0, Ti[g + 3] = -1 / 0, ou[g] = 1 / 0, ou[g + 3] = -1 / 0;
        for (let g = i - 1; g >= 0; g--) dp(Us[g], t, ou), i1.set(ou, g * 6);
        for (let g = 0; g < i - 1; g++) {
          dp(Us[g], t, Ti);
          let S = t[Us[g + 1] + 2 * d];
          if (t[Us[g] + 2 * d] === S) continue;
          let v = g + 1,
            M = i - v,
            T = ru(Ti) / l,
            y = s1(i1, v * 6) / l,
            _ = 1 + 1.25 * (T * v + y * M);
          _ < c && (a = d, c = _, o = S)
        }
      } else {
        for (let v = 0; v < zi; v++) {
          pp[v] = 0;
          for (let M = 0; M < 3; M++) ki[v * 6 + M] = 1 / 0, ki[v * 6 + M + 3] = -1 / 0
        }
        for (let v = u; v < f; v += 6) {
          let y = ~~((t[v + 2 * d] - p) / m);
          y >= zi && (y = zi - 1), pp[y]++, TM(v, t, ki, y * 6)
        }
        let g = (zi - 1) * 6;
        for (let v = 0; v < 6; v++) La[g + v] = ki[g + v];
        for (let v = zi - 2; v >= 0; v--) {
          let M = v * 6,
            T = M + 6;
          for (let y = 0; y < 3; y++) La[M + y] = Math.min(ki[M + y], La[T + y]), La[M + y + 3] = Math.max(ki[M + y + 3], La[T + y + 3])
        }
        let S = 0;
        for (let v = 0; v < zi - 1; v++) {
          let M = v * 6,
            T = pp[v];
          if (T !== 0)
            for (let P = 0; P < 3; P++) S === 0 ? (Ti[P] = ki[M + P], Ti[P + 3] = ki[M + P + 3]) : (Ti[P] = Math.min(Ti[P], ki[M + P]), Ti[P + 3] = Math.max(Ti[P + 3], ki[M + P + 3]));
          S += T;
          let y = 0,
            _ = 0;
          S !== 0 && (y = ru(Ti) / l);
          let A = i - S;
          A !== 0 && (_ = s1(La, M + 6) / l);
          let w = 1 + 1.25 * (y * S + _ * A);
          w < c && (a = d, c = w, o = p + m + v * m)
        }
      }
    }
  } else typeof r == "function" ? {
    axis: a,
    pos: o
  } = r(s, e, t, n, i, t.offset) : console.warn(`BVH: Invalid build strategy value ${r} used.`);
  return {
    axis: a,
    pos: o
  }
}

function wM(s, e, t, n) {
  let i = 0,
    r = s.offset;
  for (let a = e, o = e + t; a < o; a++) i += s[(a - r) * 6 + n * 2];
  return i / t
}

function a1(s, e, t, n, i, r) {
  let a = n,
    o = n + i - 1,
    l = r.pos,
    c = r.axis * 2,
    h = t.offset || 0;
  for (;;) {
    for (; a <= o && t[(a - h) * 6 + c] < l;) a++;
    for (; a <= o && t[(o - h) * 6 + c] >= l;) o--;
    if (a < o) {
      for (let u = 0; u < e; u++) {
        let f = s[a * e + u];
        s[a * e + u] = s[o * e + u], s[o * e + u] = f
      }
      for (let u = 0; u < 6; u++) {
        let f = a - h,
          d = o - h,
          p = t[f * 6 + u];
        t[f * 6 + u] = t[d * 6 + u], t[d * 6 + u] = p
      }
      a++, o--
    } else return a
  }
}
var EM = Math.pow(2, 32),
  Fa = new Float32Array(6),
  lu = new Float32Array(6);

function AM(s, e, t, n, i, r) {
  let {
    maxDepth: a,
    verbose: o,
    targetLeafSize: l,
    _strictLeafSize: c = 1 / 0,
    strategy: h,
    onProgress: u,
    useSharedArrayBuffer: f = !1
  } = i, d = s.primitiveBuffer, p = s.primitiveBufferStride, b = f ? SharedArrayBuffer : ArrayBuffer, x = new b(32 * Math.max(1, 2 * Math.ceil(n) - 1)), m = new Float32Array(x), g = new Uint32Array(x), S = new Uint16Array(x), v = 0, M = !1;
  return au(e, t, n, Fa, lu), _(t, n, 0), x.slice(0, v * 32);

  function T(A) {
    u && u((A - r.offset) / r.count)
  }

  function y(A, w, P) {
    let D = A * 2;
    g[A + 6] = w, S[D + 14] = P, S[D + 15] = 65535, T(w + P)
  }

  function _(A, w, P) {
    let D = v++,
      F = D * 8;
    m.set(Fa, F), !M && P >= a && (M = !0, o && console.warn(`BVH: Max depth of ${a} reached when generating BVH. Consider increasing maxDepth.`));
    let I = w > c;
    if (w <= l && !I || P >= a) {
      y(F, A, w);
      return
    }
    let B = r1(Fa, lu, e, A, w, h),
      k = B.axis === -1 ? -1 : a1(d, p, e, A, w, B);
    if (B.axis === -1 || k === A || k === A + w) {
      if (!I) {
        y(F, A, w);
        return
      }
      B.axis = Math.max(0, Sl(Fa)), k = A + Math.max(1, Math.floor(w / 2))
    }
    g[F + 7] = B.axis;
    let H = k - A;
    au(e, A, H, Fa, lu), _(A, H, P + 1);
    let ne = v - D;
    if (ne > EM) throw new Error("MeshBVH: Cannot store relative child node offset greater than 32 bits.");
    g[F + 6] = ne;
    let W = w - H;
    au(e, k, W, Fa, lu), _(k, W, P + 1)
  }
}

function o1(s, e) {
  let t = s.getRootRanges(e.range),
    n = t[0],
    i = t[t.length - 1],
    r = {
      offset: n.offset,
      count: i.offset + i.count - n.offset
    },
    a = new Float32Array(6 * r.count);
  a.offset = r.offset, s.computePrimitiveBounds(r.offset, r.count, a), s._roots = t.map(o => AM(s, a, o.offset, o.count, e, r))
}
var Os = class {
  constructor(e) {
    this._getNewPrimitive = e, this._primitives = []
  }
  getPrimitive() {
    let e = this._primitives;
    return e.length === 0 ? this._getNewPrimitive() : e.pop()
  }
  releasePrimitive(e) {
    this._primitives.push(e)
  }
};
var gp = class {
    constructor() {
      this.float32Array = null, this.uint16Array = null, this.uint32Array = null;
      let e = [],
        t = null;
      this.setBuffer = n => {
        t && e.push(t), t = n, this.float32Array = new Float32Array(n), this.uint16Array = new Uint16Array(n), this.uint32Array = new Uint32Array(n)
      }, this.clearBuffer = () => {
        t = null, this.float32Array = null, this.uint16Array = null, this.uint32Array = null, e.length !== 0 && this.setBuffer(e.pop())
      }
    }
  },
  lt = new gp;
var Bs, Ua, Na = [],
  cu = new Os(() => new ot);

function l1(s, e, t, n, i, r) {
  Bs = cu.getPrimitive(), Ua = cu.getPrimitive(), Na.push(Bs, Ua), lt.setBuffer(s._roots[e]);
  let a = xp(0, s.geometry, t, n, i, r);
  lt.clearBuffer(), cu.releasePrimitive(Bs), cu.releasePrimitive(Ua), Na.pop(), Na.pop();
  let o = Na.length;
  return o > 0 && (Ua = Na[o - 1], Bs = Na[o - 2]), a
}

function xp(s, e, t, n, i = null, r = 0, a = 0) {
  let {
    float32Array: o,
    uint16Array: l,
    uint32Array: c
  } = lt, h = s * 2;
  if (pt(h, l)) {
    let f = At(s, c),
      d = Pt(h, l);
    return Nt(s, o, Bs), n(f, d, !1, a, r + s / 8, Bs)
  } else {
    let w = function(D) {
        let {
          uint16Array: F,
          uint32Array: I
        } = lt, B = D * 2;
        for (; !pt(B, F);) D = Mt(D), B = D * 2;
        return At(D, I)
      },
      P = function(D) {
        let {
          uint16Array: F,
          uint32Array: I
        } = lt, B = D * 2;
        for (; !pt(B, F);) D = _t(D, I), B = D * 2;
        return At(D, I) + Pt(B, F)
      },
      f = Mt(s),
      d = _t(s, c),
      p = f,
      b = d,
      x, m, g, S;
    if (i && (g = Bs, S = Ua, Nt(p, o, g), Nt(b, o, S), x = i(g), m = i(S), m < x)) {
      p = d, b = f;
      let D = x;
      x = m, m = D, g = S
    }
    g || (g = Bs, Nt(p, o, g));
    let v = pt(p * 2, l),
      M = t(g, v, x, a + 1, r + p / 8),
      T;
    if (M === 2) {
      let D = w(p),
        I = P(p) - D;
      T = n(D, I, !0, a + 1, r + p / 8, g)
    } else T = M && xp(p, e, t, n, i, r, a + 1);
    if (T) return !0;
    S = Ua, Nt(b, o, S);
    let y = pt(b * 2, l),
      _ = t(S, y, m, a + 1, r + b / 8),
      A;
    if (_ === 2) {
      let D = w(b),
        I = P(b) - D;
      A = n(D, I, !0, a + 1, r + b / 8, S)
    } else A = _ && xp(b, e, t, n, i, r, a + 1);
    return !!A
  }
}
var Ml = new lt.constructor,
  hu = new lt.constructor,
  ks = new Os(() => new ot),
  Oa = new ot,
  Ba = new ot,
  bp = new ot,
  yp = new ot,
  Sp = !1;

function c1(s, e, t, n) {
  if (Sp) throw new Error("MeshBVH: Recursive calls to bvhcast not supported.");
  Sp = !0;
  let i = s._roots,
    r = e._roots,
    a, o = 0,
    l = 0,
    c = new he().copy(t).invert();
  for (let h = 0, u = i.length; h < u; h++) {
    Ml.setBuffer(i[h]), l = 0;
    let f = ks.getPrimitive();
    Nt(0, Ml.float32Array, f), f.applyMatrix4(c);
    for (let d = 0, p = r.length; d < p && (hu.setBuffer(r[d]), a = wi(0, 0, t, c, n, o, l, 0, 0, f), hu.clearBuffer(), l += r[d].byteLength / 32, !a); d++);
    if (ks.releasePrimitive(f), Ml.clearBuffer(), o += i[h].byteLength / 32, a) break
  }
  return Sp = !1, a
}

function wi(s, e, t, n, i, r = 0, a = 0, o = 0, l = 0, c = null, h = !1) {
  let u, f;
  h ? (u = hu, f = Ml) : (u = Ml, f = hu);
  let d = u.float32Array,
    p = u.uint32Array,
    b = u.uint16Array,
    x = f.float32Array,
    m = f.uint32Array,
    g = f.uint16Array,
    S = s * 2,
    v = e * 2,
    M = pt(S, b),
    T = pt(v, g),
    y = !1;
  if (T && M) h ? y = i(At(e, m), Pt(e * 2, g), At(s, p), Pt(s * 2, b), l, a + e / 8, o, r + s / 8) : y = i(At(s, p), Pt(s * 2, b), At(e, m), Pt(e * 2, g), o, r + s / 8, l, a + e / 8);
  else if (T) {
    let _ = ks.getPrimitive();
    Nt(e, x, _), _.applyMatrix4(t);
    let A = Mt(s),
      w = _t(s, p);
    Nt(A, d, Oa), Nt(w, d, Ba);
    let P = _.intersectsBox(Oa),
      D = _.intersectsBox(Ba);
    y = P && wi(e, A, n, t, i, a, r, l, o + 1, _, !h) || D && wi(e, w, n, t, i, a, r, l, o + 1, _, !h), ks.releasePrimitive(_)
  } else {
    let _ = Mt(e),
      A = _t(e, m);
    Nt(_, x, bp), Nt(A, x, yp);
    let w = c.intersectsBox(bp),
      P = c.intersectsBox(yp);
    if (w && P) y = wi(s, _, t, n, i, r, a, o, l + 1, c, h) || wi(s, A, t, n, i, r, a, o, l + 1, c, h);
    else if (w)
      if (M) y = wi(s, _, t, n, i, r, a, o, l + 1, c, h);
      else {
        let D = ks.getPrimitive();
        D.copy(bp).applyMatrix4(t);
        let F = Mt(s),
          I = _t(s, p);
        Nt(F, d, Oa), Nt(I, d, Ba);
        let B = D.intersectsBox(Oa),
          k = D.intersectsBox(Ba);
        y = B && wi(_, F, n, t, i, a, r, l, o + 1, D, !h) || k && wi(_, I, n, t, i, a, r, l, o + 1, D, !h), ks.releasePrimitive(D)
      }
    else if (P)
      if (M) y = wi(s, A, t, n, i, r, a, o, l + 1, c, h);
      else {
        let D = ks.getPrimitive();
        D.copy(yp).applyMatrix4(t);
        let F = Mt(s),
          I = _t(s, p);
        Nt(F, d, Oa), Nt(I, d, Ba);
        let B = D.intersectsBox(Oa),
          k = D.intersectsBox(Ba);
        y = B && wi(A, F, n, t, i, a, r, l, o + 1, D, !h) || k && wi(A, I, n, t, i, a, r, l, o + 1, D, !h), ks.releasePrimitive(D)
      }
  }
  return y
}
var uu = new class {
  constructor() {
    let s = null,
      e = null,
      t = null,
      n = !1;
    this.root = null, this.buffer = null, this.uint32Array = null, this.uint16Array = null, this.setBVH = (r, a) => {
      if (n) throw new Error("BVHTraversalHelper: cannot call setBVH during an active traversal.");
      this.root = a, this.buffer = s = r._roots[a], this.uint16Array = t = new Uint16Array(s), this.uint32Array = e = new Uint32Array(s)
    }, this.reset = () => {
      this.root = null, this.buffer = s = null, this.uint16Array = t = null, this.uint32Array = e = null
    }, this.getRangeStart = r => {
      let a = r * 2;
      for (; !pt(a, t);) r = Mt(r), a = r * 2;
      return At(r, e)
    }, this.getRangeEnd = r => {
      let a = r * 2;
      for (; !pt(a, t);) r = _t(r, e), a = r * 2;
      return At(r, e) + Pt(a, t)
    };
    let i = (r, a, o) => {
      let l = a * 2,
        c = pt(l, t);
      if (!r(o, c, a) && !c) {
        let u = Mt(a),
          f = _t(a, e);
        i(r, u, o + 1), i(r, f, o + 1)
      }
    };
    this.traverseBuffer = r => {
      if (n) throw new Error("BVHTraversalHelper: cannot start a traversal during an active traversal.");
      n = !0;
      try {
        i(r, 0, 0)
      } finally {
        n = !1
      }
    }, this.traverse = r => {
      this.traverseBuffer((a, o, l) => {
        if (o) {
          let c = l * 2,
            h = e[l + 6],
            u = t[c + 14];
          return r(a, o, new Float32Array(s, l * 4, 6), h, u)
        } else {
          let c = Ia(l, e);
          return r(a, o, new Float32Array(s, l * 4, 6), c)
        }
      })
    }
  }
};
var h1 = "0.10.0";
var u1 = new ot,
  ka = new Float32Array(6);
typeof window < "u" && (window.__THREE_MESH_BVH__ ? console.warn("three-mesh-bvh: Multiple instances of three-mesh-bvh being imported.") : window.__THREE_MESH_BVH__ = h1);
var fu = class {
  constructor() {
    this._roots = null, this.primitiveBuffer = null, this.primitiveBufferStride = null
  }
  init(e) {
    e = {
      ...su,
      ...e
    }, o1(this, e)
  }
  getRootRanges() {
    throw new Error("BVH: getRootRanges() not implemented")
  }
  writePrimitiveBounds() {
    throw new Error("BVH: writePrimitiveBounds() not implemented")
  }
  writePrimitiveRangeBounds(e, t, n, i) {
    let r = 1 / 0,
      a = 1 / 0,
      o = 1 / 0,
      l = -1 / 0,
      c = -1 / 0,
      h = -1 / 0;
    for (let u = e, f = e + t; u < f; u++) {
      this.writePrimitiveBounds(u, ka, 0);
      let [d, p, b, x, m, g] = ka;
      d < r && (r = d), x > l && (l = x), p < a && (a = p), m > c && (c = m), b < o && (o = b), g > h && (h = g)
    }
    return n[i + 0] = r, n[i + 1] = a, n[i + 2] = o, n[i + 3] = l, n[i + 4] = c, n[i + 5] = h, n
  }
  computePrimitiveBounds(e, t, n) {
    let i = n.offset || 0;
    for (let r = e, a = e + t; r < a; r++) {
      this.writePrimitiveBounds(r, ka, 0);
      let [o, l, c, h, u, f] = ka, d = (o + h) / 2, p = (l + u) / 2, b = (c + f) / 2, x = (h - o) / 2, m = (u - l) / 2, g = (f - c) / 2, S = (r - i) * 6;
      n[S + 0] = d, n[S + 1] = x + (Math.abs(d) + x) * Da, n[S + 2] = p, n[S + 3] = m + (Math.abs(p) + m) * Da, n[S + 4] = b, n[S + 5] = g + (Math.abs(b) + g) * Da
    }
    return n
  }
  shiftPrimitiveOffsets(e) {
    let t = this._indirectBuffer;
    if (t) {
      if (t.BYTES_PER_ELEMENT === 2 && t.some(n => n + e >= 2 ** 16)) {
        let n = t.buffer.constructor;
        t = new Uint32Array(new n(4 * t.length)), t.set(this._indirectBuffer), this._indirectBuffer = t
      }
      for (let n = 0, i = t.length; n < i; n++) t[n] += e
    } else {
      let n = this._roots;
      for (let i = 0; i < n.length; i++) {
        let r = n[i],
          a = new Uint32Array(r),
          o = new Uint16Array(r),
          l = r.byteLength / 32;
        for (let c = 0; c < l; c++) {
          let h = 8 * c,
            u = 2 * h;
          pt(u, o) && (a[h + 6] += e)
        }
      }
    }
  }
  traverse(e, t = 0) {
    uu.setBVH(this, t), uu.traverse(e), uu.reset()
  }
  refit() {
    let e = this._roots;
    for (let t = 0, n = e.length; t < n; t++) {
      let i = e[t],
        r = new Uint32Array(i),
        a = new Uint16Array(i),
        o = new Float32Array(i),
        l = i.byteLength / 32;
      for (let c = l - 1; c >= 0; c--) {
        let h = c * 8,
          u = h * 2;
        if (pt(u, a)) {
          let d = At(h, r),
            p = Pt(u, a);
          this.writePrimitiveRangeBounds(d, p, ka, 0), o.set(ka, h)
        } else {
          let d = Mt(h),
            p = _t(h, r);
          for (let b = 0; b < 3; b++) {
            let x = o[d + b],
              m = o[d + b + 3],
              g = o[p + b],
              S = o[p + b + 3];
            o[h + b] = x < g ? x : g, o[h + b + 3] = m > S ? m : S
          }
        }
      }
    }
  }
  getBoundingBox(e) {
    return e.makeEmpty(), this._roots.forEach(n => {
      Nt(0, new Float32Array(n), u1), e.union(u1)
    }), e
  }
  shapecast(e) {
    let {
      boundsTraverseOrder: t,
      intersectsBounds: n,
      intersectsRange: i,
      intersectsPrimitive: r,
      scratchPrimitive: a,
      iterate: o
    } = e;
    if (i && r) {
      let u = i;
      i = (f, d, p, b, x) => u(f, d, p, b, x) ? !0 : o(f, d, this, r, p, b, a)
    } else i || (r ? i = (u, f, d, p) => o(u, f, this, r, d, p, a) : i = (u, f, d) => d);
    let l = !1,
      c = 0,
      h = this._roots;
    for (let u = 0, f = h.length; u < f; u++) {
      let d = h[u];
      if (l = l1(this, u, n, i, t, c), l) break;
      c += d.byteLength / 32
    }
    return l
  }
  bvhcast(e, t, n) {
    let {
      intersectsRanges: i
    } = n;
    return c1(this, e, t, i)
  }
};

function f1() {
  return typeof SharedArrayBuffer < "u"
}

function Mp(s) {
  return s.index ? s.index.count : s.attributes.position.count
}

function zs(s) {
  return Mp(s) / 3
}

function CM(s, e = ArrayBuffer) {
  return s > 65535 ? new Uint32Array(new e(4 * s)) : new Uint16Array(new e(2 * s))
}

function d1(s, e) {
  if (!s.index) {
    let t = s.attributes.position.count,
      n = e.useSharedArrayBuffer ? SharedArrayBuffer : ArrayBuffer,
      i = CM(t, n);
    s.setIndex(new yt(i, 1));
    for (let r = 0; r < t; r++) i[r] = r
  }
}

function PM(s, e, t) {
  let n = Mp(s) / t,
    i = e || s.drawRange,
    r = i.start / t,
    a = (i.start + i.count) / t,
    o = Math.max(0, r),
    l = Math.min(n, a) - o;
  return {
    offset: Math.floor(o),
    count: Math.floor(l)
  }
}

function DM(s, e) {
  return s.groups.map(t => ({
    offset: t.start / e,
    count: t.count / e
  }))
}

function _p(s, e, t) {
  let n = PM(s, e, t),
    i = DM(s, t);
  if (!i.length) return [n];
  let r = [],
    a = n.offset,
    o = n.offset + n.count,
    l = Mp(s) / t,
    c = [];
  for (let f of i) {
    let {
      offset: d,
      count: p
    } = f, b = d, x = isFinite(p) ? p : l - d, m = d + x;
    b < o && m > a && (c.push({
      pos: Math.max(a, b),
      isStart: !0
    }), c.push({
      pos: Math.min(o, m),
      isStart: !1
    }))
  }
  c.sort((f, d) => f.pos !== d.pos ? f.pos - d.pos : f.type === "end" ? -1 : 1);
  let h = 0,
    u = null;
  for (let f of c) {
    let d = f.pos;
    h !== 0 && d !== u && r.push({
      offset: u,
      count: d - u
    }), h += f.isStart ? 1 : -1, u = d
  }
  return r
}

function IM(s, e) {
  let t = s[s.length - 1],
    n = t.offset + t.count > 2 ** 16,
    i = s.reduce((c, h) => c + h.count, 0),
    r = n ? 4 : 2,
    a = e ? new SharedArrayBuffer(i * r) : new ArrayBuffer(i * r),
    o = n ? new Uint32Array(a) : new Uint16Array(a),
    l = 0;
  for (let c = 0; c < s.length; c++) {
    let {
      offset: h,
      count: u
    } = s[c];
    for (let f = 0; f < u; f++) o[l + f] = h + f;
    l += u
  }
  return o
}
var du = class extends fu {
  get indirect() {
    return !!this._indirectBuffer
  }
  get primitiveStride() {
    return null
  }
  get primitiveBufferStride() {
    return this.indirect ? 1 : this.primitiveStride
  }
  set primitiveBufferStride(e) {}
  get primitiveBuffer() {
    return this.indirect ? this._indirectBuffer : this.geometry.index.array
  }
  set primitiveBuffer(e) {}
  constructor(e, t = {}) {
    if (e.isBufferGeometry) {
      if (e.index && e.index.isInterleavedBufferAttribute) throw new Error("BVH: InterleavedBufferAttribute is not supported for the index attribute.")
    } else throw new Error("BVH: Only BufferGeometries are supported.");
    if (t.useSharedArrayBuffer && !f1()) throw new Error("BVH: SharedArrayBuffer is not available.");
    super(), this.geometry = e, this.resolvePrimitiveIndex = t.indirect ? n => this._indirectBuffer[n] : n => n, this.primitiveBuffer = null, this.primitiveBufferStride = null, this._indirectBuffer = null, t = {
      ...su,
      ...t
    }, t[yl] || this.init(t)
  }
  init(e) {
    let {
      geometry: t,
      primitiveStride: n
    } = this;
    if (e.indirect) {
      let i = _p(t, e.range, n),
        r = IM(i, e.useSharedArrayBuffer);
      this._indirectBuffer = r
    } else d1(t, e);
    super.init(e), !t.boundingBox && e.setBoundingBox && (t.boundingBox = this.getBoundingBox(new ot))
  }
  getRootRanges(e) {
    return this.indirect ? [{
      offset: 0,
      count: this._indirectBuffer.length
    }] : _p(this.geometry, e, this.primitiveStride)
  }
  raycastObject3D() {
    throw new Error("BVH: raycastObject3D() not implemented")
  }
};
var ei = class {
  constructor() {
    this.min = 1 / 0, this.max = -1 / 0
  }
  setFromPointsField(e, t) {
    let n = 1 / 0,
      i = -1 / 0;
    for (let r = 0, a = e.length; r < a; r++) {
      let l = e[r][t];
      n = l < n ? l : n, i = l > i ? l : i
    }
    this.min = n, this.max = i
  }
  setFromPoints(e, t) {
    let n = 1 / 0,
      i = -1 / 0;
    for (let r = 0, a = t.length; r < a; r++) {
      let o = t[r],
        l = e.dot(o);
      n = l < n ? l : n, i = l > i ? l : i
    }
    this.min = n, this.max = i
  }
  isSeparated(e) {
    return this.min > e.max || e.min > this.max
  }
};
ei.prototype.setFromBox = (function() {
  let s = new C;
  return function(t, n) {
    let i = n.min,
      r = n.max,
      a = 1 / 0,
      o = -1 / 0;
    for (let l = 0; l <= 1; l++)
      for (let c = 0; c <= 1; c++)
        for (let h = 0; h <= 1; h++) {
          s.x = i.x * l + r.x * (1 - l), s.y = i.y * c + r.y * (1 - c), s.z = i.z * h + r.z * (1 - h);
          let u = t.dot(s);
          a = Math.min(u, a), o = Math.max(u, o)
        }
    this.min = a, this.max = o
  }
})();
var LM = (function() {
    let s = new C,
      e = new C,
      t = new C;
    return function(i, r, a) {
      let o = i.start,
        l = s,
        c = r.start,
        h = e;
      t.subVectors(o, c), s.subVectors(i.end, i.start), e.subVectors(r.end, r.start);
      let u = t.dot(h),
        f = h.dot(l),
        d = h.dot(h),
        p = t.dot(l),
        x = l.dot(l) * d - f * f,
        m, g;
      x !== 0 ? m = (u * f - p * d) / x : m = 0, g = (u + m * f) / d, a.x = m, a.y = g
    }
  })(),
  _l = (function() {
    let s = new X,
      e = new C,
      t = new C;
    return function(i, r, a, o) {
      LM(i, r, s);
      let l = s.x,
        c = s.y;
      if (l >= 0 && l <= 1 && c >= 0 && c <= 1) {
        i.at(l, a), r.at(c, o);
        return
      } else if (l >= 0 && l <= 1) {
        c < 0 ? r.at(0, o) : r.at(1, o), i.closestPointToPoint(o, !0, a);
        return
      } else if (c >= 0 && c <= 1) {
        l < 0 ? i.at(0, a) : i.at(1, a), r.closestPointToPoint(a, !0, o);
        return
      } else {
        let h;
        l < 0 ? h = i.start : h = i.end;
        let u;
        c < 0 ? u = r.start : u = r.end;
        let f = e,
          d = t;
        if (i.closestPointToPoint(u, !0, e), r.closestPointToPoint(h, !0, t), f.distanceToSquared(u) <= d.distanceToSquared(h)) {
          a.copy(f), o.copy(u);
          return
        } else {
          a.copy(h), o.copy(d);
          return
        }
      }
    }
  })(),
  p1 = (function() {
    let s = new C,
      e = new C,
      t = new Ln,
      n = new On;
    return function(r, a) {
      let {
        radius: o,
        center: l
      } = r, {
        a: c,
        b: h,
        c: u
      } = a;
      if (n.start = c, n.end = h, n.closestPointToPoint(l, !0, s).distanceTo(l) <= o || (n.start = c, n.end = u, n.closestPointToPoint(l, !0, s).distanceTo(l) <= o) || (n.start = h, n.end = u, n.closestPointToPoint(l, !0, s).distanceTo(l) <= o)) return !0;
      let b = a.getPlane(t);
      if (Math.abs(b.distanceToPoint(l)) <= o) {
        let m = b.projectPoint(l, e);
        if (a.containsPoint(m)) return !0
      }
      return !1
    }
  })();
var FM = ["x", "y", "z"],
  us = 1e-15,
  m1 = us * us;

function ci(s) {
  return Math.abs(s) < us
}
var Sn = class extends bn {
  constructor(...e) {
    super(...e), this.isExtendedTriangle = !0, this.satAxes = new Array(4).fill().map(() => new C), this.satBounds = new Array(4).fill().map(() => new ei), this.points = [this.a, this.b, this.c], this.plane = new Ln, this.isDegenerateIntoSegment = !1, this.isDegenerateIntoPoint = !1, this.degenerateSegment = new On, this.needsUpdate = !0
  }
  intersectsSphere(e) {
    return p1(e, this)
  }
  update() {
    let e = this.a,
      t = this.b,
      n = this.c,
      i = this.points,
      r = this.satAxes,
      a = this.satBounds,
      o = r[0],
      l = a[0];
    this.getNormal(o), l.setFromPoints(o, i);
    let c = r[1],
      h = a[1];
    c.subVectors(e, t), h.setFromPoints(c, i);
    let u = r[2],
      f = a[2];
    u.subVectors(t, n), f.setFromPoints(u, i);
    let d = r[3],
      p = a[3];
    d.subVectors(n, e), p.setFromPoints(d, i);
    let b = c.length(),
      x = u.length(),
      m = d.length();
    this.isDegenerateIntoPoint = !1, this.isDegenerateIntoSegment = !1, b < us ? x < us || m < us ? this.isDegenerateIntoPoint = !0 : (this.isDegenerateIntoSegment = !0, this.degenerateSegment.start.copy(e), this.degenerateSegment.end.copy(n)) : x < us ? m < us ? this.isDegenerateIntoPoint = !0 : (this.isDegenerateIntoSegment = !0, this.degenerateSegment.start.copy(t), this.degenerateSegment.end.copy(e)) : m < us && (this.isDegenerateIntoSegment = !0, this.degenerateSegment.start.copy(n), this.degenerateSegment.end.copy(t)), this.plane.setFromNormalAndCoplanarPoint(o, e), this.needsUpdate = !1
  }
};
Sn.prototype.closestPointToSegment = (function() {
  let s = new C,
    e = new C,
    t = new On;
  return function(i, r = null, a = null) {
    this.needsUpdate && this.update();
    let {
      start: o,
      end: l
    } = i, c = this.points, h, u = 1 / 0, f = this.plane.distanceToPoint(o), d = this.plane.distanceToPoint(l);
    if (f * d < 0 && this.plane.intersectLine(i, s) !== null && this.containsPoint(s)) return r && r.copy(s), a && a.copy(s), 0;
    for (let p = 0; p < 3; p++) {
      let b = (p + 1) % 3;
      t.start.copy(c[p]), t.end.copy(c[b]), _l(t, i, s, e), h = s.distanceToSquared(e), h < u && (u = h, r && r.copy(s), a && a.copy(e))
    }
    return this.closestPointToPoint(o, s), h = o.distanceToSquared(s), h < u && (u = h, r && r.copy(s), a && a.copy(o)), this.closestPointToPoint(l, s), h = l.distanceToSquared(s), h < u && (u = h, r && r.copy(s), a && a.copy(l)), Math.sqrt(u)
  }
})();
Sn.prototype.intersectsTriangle = (function() {
  let s = new Sn,
    e = new ei,
    t = new ei,
    n = new C,
    i = new C,
    r = new C,
    a = new C,
    o = new On,
    l = new On,
    c = new C,
    h = new X,
    u = new X;

  function f(S, v, M, T) {
    let y = n;
    !S.isDegenerateIntoPoint && !S.isDegenerateIntoSegment ? y.copy(S.plane.normal) : y.copy(v.plane.normal);
    let _ = S.satBounds,
      A = S.satAxes;
    for (let D = 1; D < 4; D++) {
      let F = _[D],
        I = A[D];
      if (e.setFromPoints(I, v.points), F.isSeparated(e) || (a.copy(y).cross(I), e.setFromPoints(a, S.points), t.setFromPoints(a, v.points), e.isSeparated(t))) return !1
    }
    let w = v.satBounds,
      P = v.satAxes;
    for (let D = 1; D < 4; D++) {
      let F = w[D],
        I = P[D];
      if (e.setFromPoints(I, S.points), F.isSeparated(e) || (a.crossVectors(y, I), e.setFromPoints(a, S.points), t.setFromPoints(a, v.points), e.isSeparated(t))) return !1
    }
    return M && (T || console.warn("ExtendedTriangle.intersectsTriangle: Triangles are coplanar which does not support an output edge. Setting edge to 0, 0, 0."), M.start.set(0, 0, 0), M.end.set(0, 0, 0)), !0
  }

  function d(S, v, M, T, y, _, A, w, P, D, F) {
    let I = A / (A - w);
    D.x = T + (y - T) * I, F.start.subVectors(v, S).multiplyScalar(I).add(S), I = A / (A - P), D.y = T + (_ - T) * I, F.end.subVectors(M, S).multiplyScalar(I).add(S)
  }

  function p(S, v, M, T, y, _, A, w, P, D, F) {
    if (y > 0) d(S.c, S.a, S.b, T, v, M, P, A, w, D, F);
    else if (_ > 0) d(S.b, S.a, S.c, M, v, T, w, A, P, D, F);
    else if (w * P > 0 || A != 0) d(S.a, S.b, S.c, v, M, T, A, w, P, D, F);
    else if (w != 0) d(S.b, S.a, S.c, M, v, T, w, A, P, D, F);
    else if (P != 0) d(S.c, S.a, S.b, T, v, M, P, A, w, D, F);
    else return !0;
    return !1
  }

  function b(S, v, M, T) {
    let y = v.degenerateSegment,
      _ = S.plane.distanceToPoint(y.start),
      A = S.plane.distanceToPoint(y.end);
    return ci(_) ? ci(A) ? f(S, v, M, T) : (M && (M.start.copy(y.start), M.end.copy(y.start)), S.containsPoint(y.start)) : ci(A) ? (M && (M.start.copy(y.end), M.end.copy(y.end)), S.containsPoint(y.end)) : S.plane.intersectLine(y, n) != null ? (M && (M.start.copy(n), M.end.copy(n)), S.containsPoint(n)) : !1
  }

  function x(S, v, M) {
    let T = v.a;
    return ci(S.plane.distanceToPoint(T)) && S.containsPoint(T) ? (M && (M.start.copy(T), M.end.copy(T)), !0) : !1
  }

  function m(S, v, M) {
    let T = S.degenerateSegment,
      y = v.a;
    return T.closestPointToPoint(y, !0, n), y.distanceToSquared(n) < m1 ? (M && (M.start.copy(y), M.end.copy(y)), !0) : !1
  }

  function g(S, v, M, T) {
    if (S.isDegenerateIntoSegment)
      if (v.isDegenerateIntoSegment) {
        let y = S.degenerateSegment,
          _ = v.degenerateSegment,
          A = i,
          w = r;
        y.delta(A), _.delta(w);
        let P = n.subVectors(_.start, y.start),
          D = A.x * w.y - A.y * w.x;
        if (ci(D)) return !1;
        let F = (P.x * w.y - P.y * w.x) / D,
          I = -(A.x * P.y - A.y * P.x) / D;
        if (F < 0 || F > 1 || I < 0 || I > 1) return !1;
        let B = y.start.z + A.z * F,
          k = _.start.z + w.z * I;
        return ci(B - k) ? (M && (M.start.copy(y.start).addScaledVector(A, F), M.end.copy(y.start).addScaledVector(A, F)), !0) : !1
      } else return v.isDegenerateIntoPoint ? m(S, v, M) : b(v, S, M, T);
    else {
      if (S.isDegenerateIntoPoint) return v.isDegenerateIntoPoint ? v.a.distanceToSquared(S.a) < m1 ? (M && (M.start.copy(S.a), M.end.copy(S.a)), !0) : !1 : v.isDegenerateIntoSegment ? m(v, S, M) : x(v, S, M);
      if (v.isDegenerateIntoPoint) return x(S, v, M);
      if (v.isDegenerateIntoSegment) return b(S, v, M, T)
    }
  }
  return function(v, M = null, T = !1) {
    this.needsUpdate && this.update(), v.isExtendedTriangle ? v.needsUpdate && v.update() : (s.copy(v), s.update(), v = s);
    let y = g(this, v, M, T);
    if (y !== void 0) return y;
    let _ = this.plane,
      A = v.plane,
      w = A.distanceToPoint(this.a),
      P = A.distanceToPoint(this.b),
      D = A.distanceToPoint(this.c);
    ci(w) && (w = 0), ci(P) && (P = 0), ci(D) && (D = 0);
    let F = w * P,
      I = w * D;
    if (F > 0 && I > 0) return !1;
    let B = _.distanceToPoint(v.a),
      k = _.distanceToPoint(v.b),
      H = _.distanceToPoint(v.c);
    ci(B) && (B = 0), ci(k) && (k = 0), ci(H) && (H = 0);
    let ne = B * k,
      W = B * H;
    if (ne > 0 && W > 0) return !1;
    i.copy(_.normal), r.copy(A.normal);
    let J = i.cross(r),
      ee = 0,
      Te = Math.abs(J.x),
      Fe = Math.abs(J.y);
    Fe > Te && (Te = Fe, ee = 1), Math.abs(J.z) > Te && (ee = 2);
    let ae = FM[ee],
      Ee = this.a[ae],
      Ne = this.b[ae],
      be = this.c[ae],
      Ue = v.a[ae],
      Dt = v.b[ae],
      Be = v.c[ae];
    if (p(this, Ee, Ne, be, F, I, w, P, D, h, o)) return f(this, v, M, T);
    if (p(v, Ue, Dt, Be, ne, W, B, k, H, u, l)) return f(this, v, M, T);
    if (h.y < h.x) {
      let Ye = h.y;
      h.y = h.x, h.x = Ye, c.copy(o.start), o.start.copy(o.end), o.end.copy(c)
    }
    if (u.y < u.x) {
      let Ye = u.y;
      u.y = u.x, u.x = Ye, c.copy(l.start), l.start.copy(l.end), l.end.copy(c)
    }
    return h.y < u.x || u.y < h.x ? !1 : (M && (u.x > h.x ? M.start.copy(l.start) : M.start.copy(o.start), u.y < h.y ? M.end.copy(l.end) : M.end.copy(o.end)), !0)
  }
})();
Sn.prototype.distanceToPoint = (function() {
  let s = new C;
  return function(t) {
    return this.closestPointToPoint(t, s), t.distanceTo(s)
  }
})();
Sn.prototype.distanceToTriangle = (function() {
  let s = new C,
    e = new C,
    t = ["a", "b", "c"],
    n = new On,
    i = new On;
  return function(a, o = null, l = null) {
    let c = o || l ? n : null;
    if (this.intersectsTriangle(a, c, !0)) return (o || l) && (o && c.getCenter(o), l && c.getCenter(l)), 0;
    let h = 1 / 0;
    for (let u = 0; u < 3; u++) {
      let f, d = t[u],
        p = a[d];
      this.closestPointToPoint(p, s), f = p.distanceToSquared(s), f < h && (h = f, o && o.copy(s), l && l.copy(p));
      let b = this[d];
      a.closestPointToPoint(b, s), f = b.distanceToSquared(s), f < h && (h = f, o && o.copy(b), l && l.copy(s))
    }
    for (let u = 0; u < 3; u++) {
      let f = t[u],
        d = t[(u + 1) % 3];
      n.set(this[f], this[d]);
      for (let p = 0; p < 3; p++) {
        let b = t[p],
          x = t[(p + 1) % 3];
        i.set(a[b], a[x]), _l(n, i, s, e);
        let m = s.distanceToSquared(e);
        m < h && (h = m, o && o.copy(s), l && l.copy(e))
      }
    }
    return Math.sqrt(h)
  }
})();
var Qt = class {
  constructor(e, t, n) {
    this.isOrientedBox = !0, this.min = new C, this.max = new C, this.matrix = new he, this.invMatrix = new he, this.points = new Array(8).fill().map(() => new C), this.satAxes = new Array(3).fill().map(() => new C), this.satBounds = new Array(3).fill().map(() => new ei), this.alignedSatBounds = new Array(3).fill().map(() => new ei), this.needsUpdate = !1, e && this.min.copy(e), t && this.max.copy(t), n && this.matrix.copy(n)
  }
  set(e, t, n) {
    this.min.copy(e), this.max.copy(t), this.matrix.copy(n), this.needsUpdate = !0
  }
  copy(e) {
    this.min.copy(e.min), this.max.copy(e.max), this.matrix.copy(e.matrix), this.needsUpdate = !0
  }
};
Qt.prototype.update = (function() {
  return function() {
    let e = this.matrix,
      t = this.min,
      n = this.max,
      i = this.points;
    for (let c = 0; c <= 1; c++)
      for (let h = 0; h <= 1; h++)
        for (let u = 0; u <= 1; u++) {
          let f = 1 * c | 2 * h | 4 * u,
            d = i[f];
          d.x = c ? n.x : t.x, d.y = h ? n.y : t.y, d.z = u ? n.z : t.z, d.applyMatrix4(e)
        }
    let r = this.satBounds,
      a = this.satAxes,
      o = i[0];
    for (let c = 0; c < 3; c++) {
      let h = a[c],
        u = r[c],
        f = 1 << c,
        d = i[f];
      h.subVectors(o, d), u.setFromPoints(h, i)
    }
    let l = this.alignedSatBounds;
    l[0].setFromPointsField(i, "x"), l[1].setFromPointsField(i, "y"), l[2].setFromPointsField(i, "z"), this.invMatrix.copy(this.matrix).invert(), this.needsUpdate = !1
  }
})();
Qt.prototype.intersectsBox = (function() {
  let s = new ei;
  return function(t) {
    this.needsUpdate && this.update();
    let n = t.min,
      i = t.max,
      r = this.satBounds,
      a = this.satAxes,
      o = this.alignedSatBounds;
    if (s.min = n.x, s.max = i.x, o[0].isSeparated(s) || (s.min = n.y, s.max = i.y, o[1].isSeparated(s)) || (s.min = n.z, s.max = i.z, o[2].isSeparated(s))) return !1;
    for (let l = 0; l < 3; l++) {
      let c = a[l],
        h = r[l];
      if (s.setFromBox(c, t), h.isSeparated(s)) return !1
    }
    return !0
  }
})();
Qt.prototype.intersectsTriangle = (function() {
  let s = new Sn,
    e = new Array(3),
    t = new ei,
    n = new ei,
    i = new C;
  return function(a) {
    this.needsUpdate && this.update(), a.isExtendedTriangle ? a.needsUpdate && a.update() : (s.copy(a), s.update(), a = s);
    let o = this.satBounds,
      l = this.satAxes;
    e[0] = a.a, e[1] = a.b, e[2] = a.c;
    for (let f = 0; f < 3; f++) {
      let d = o[f],
        p = l[f];
      if (t.setFromPoints(p, e), d.isSeparated(t)) return !1
    }
    let c = a.satBounds,
      h = a.satAxes,
      u = this.points;
    for (let f = 0; f < 3; f++) {
      let d = c[f],
        p = h[f];
      if (t.setFromPoints(p, u), d.isSeparated(t)) return !1
    }
    for (let f = 0; f < 3; f++) {
      let d = l[f];
      for (let p = 0; p < 4; p++) {
        let b = h[p];
        if (i.crossVectors(d, b), t.setFromPoints(i, e), n.setFromPoints(i, u), t.isSeparated(n)) return !1
      }
    }
    return !0
  }
})();
Qt.prototype.closestPointToPoint = (function() {
  return function(e, t) {
    return this.needsUpdate && this.update(), t.copy(e).applyMatrix4(this.invMatrix).clamp(this.min, this.max).applyMatrix4(this.matrix), t
  }
})();
Qt.prototype.distanceToPoint = (function() {
  let s = new C;
  return function(t) {
    return this.closestPointToPoint(t, s), t.distanceTo(s)
  }
})();
Qt.prototype.distanceToBox = (function() {
  let s = ["x", "y", "z"],
    e = new Array(12).fill().map(() => new On),
    t = new Array(12).fill().map(() => new On),
    n = new C,
    i = new C;
  return function(a, o = 0, l = null, c = null) {
    if (this.needsUpdate && this.update(), this.intersectsBox(a)) return (l || c) && (a.getCenter(i), this.closestPointToPoint(i, n), a.clampPoint(n, i), l && l.copy(n), c && c.copy(i)), 0;
    let h = o * o,
      u = a.min,
      f = a.max,
      d = this.points,
      p = 1 / 0;
    for (let x = 0; x < 8; x++) {
      let m = d[x];
      i.copy(m).clamp(u, f);
      let g = m.distanceToSquared(i);
      if (g < p && (p = g, l && l.copy(m), c && c.copy(i), g < h)) return Math.sqrt(g)
    }
    let b = 0;
    for (let x = 0; x < 3; x++)
      for (let m = 0; m <= 1; m++)
        for (let g = 0; g <= 1; g++) {
          let S = (x + 1) % 3,
            v = (x + 2) % 3,
            M = m << S | g << v,
            T = 1 << x | m << S | g << v,
            y = d[M],
            _ = d[T];
          e[b].set(y, _);
          let w = s[x],
            P = s[S],
            D = s[v],
            F = t[b],
            I = F.start,
            B = F.end;
          I[w] = u[w], I[P] = m ? u[P] : f[P], I[D] = g ? u[D] : f[D], B[w] = f[w], B[P] = m ? u[P] : f[P], B[D] = g ? u[D] : f[D], b++
        }
    for (let x = 0; x <= 1; x++)
      for (let m = 0; m <= 1; m++)
        for (let g = 0; g <= 1; g++) {
          i.x = x ? f.x : u.x, i.y = m ? f.y : u.y, i.z = g ? f.z : u.z, this.closestPointToPoint(i, n);
          let S = i.distanceToSquared(n);
          if (S < p && (p = S, l && l.copy(n), c && c.copy(i), S < h)) return Math.sqrt(S)
        }
    for (let x = 0; x < 12; x++) {
      let m = e[x];
      for (let g = 0; g < 12; g++) {
        let S = t[g];
        _l(m, S, n, i);
        let v = n.distanceToSquared(i);
        if (v < p && (p = v, l && l.copy(n), c && c.copy(i), v < h)) return Math.sqrt(v)
      }
    }
    return Math.sqrt(p)
  }
})();
var Tp = class extends Os {
    constructor() {
      super(() => new Sn)
    }
  },
  kn = new Tp;
var Tl = new C,
  wp = new C;

function g1(s, e, t = {}, n = 0, i = 1 / 0) {
  let r = n * n,
    a = i * i,
    o = 1 / 0,
    l = null;
  if (s.shapecast({
      boundsTraverseOrder: h => (Tl.copy(e).clamp(h.min, h.max), Tl.distanceToSquared(e)),
      intersectsBounds: (h, u, f) => f < o && f < a,
      intersectsTriangle: (h, u) => {
        h.closestPointToPoint(e, Tl);
        let f = e.distanceToSquared(Tl);
        return f < o && (wp.copy(Tl), o = f, l = u), f < r
      }
    }), o === 1 / 0) return null;
  let c = Math.sqrt(o);
  return t.point ? t.point.copy(wp) : t.point = wp.clone(), t.distance = c, t.faceIndex = l, t
}
var pu = parseInt("187") >= 169,
  NM = parseInt("187") <= 161,
  _r = new C,
  Tr = new C,
  wr = new C,
  mu = new X,
  gu = new X,
  xu = new X,
  x1 = new C,
  v1 = new C,
  b1 = new C,
  wl = new C;

function UM(s, e, t, n, i, r, a, o) {
  let l;
  if (r === $t ? l = s.intersectTriangle(n, t, e, !0, i) : l = s.intersectTriangle(e, t, n, r !== Yt, i), l === null) return null;
  let c = s.origin.distanceTo(i);
  return c < a || c > o ? null : {
    distance: c,
    point: i.clone()
  }
}

function y1(s, e, t, n, i, r, a, o, l, c, h) {
  _r.fromBufferAttribute(e, r), Tr.fromBufferAttribute(e, a), wr.fromBufferAttribute(e, o);
  let u = UM(s, _r, Tr, wr, wl, l, c, h);
  if (u) {
    if (n) {
      mu.fromBufferAttribute(n, r), gu.fromBufferAttribute(n, a), xu.fromBufferAttribute(n, o), u.uv = new X;
      let d = bn.getInterpolation(wl, _r, Tr, wr, mu, gu, xu, u.uv);
      pu || (u.uv = d)
    }
    if (i) {
      mu.fromBufferAttribute(i, r), gu.fromBufferAttribute(i, a), xu.fromBufferAttribute(i, o), u.uv1 = new X;
      let d = bn.getInterpolation(wl, _r, Tr, wr, mu, gu, xu, u.uv1);
      pu || (u.uv1 = d), NM && (u.uv2 = u.uv1)
    }
    if (t) {
      x1.fromBufferAttribute(t, r), v1.fromBufferAttribute(t, a), b1.fromBufferAttribute(t, o), u.normal = new C;
      let d = bn.getInterpolation(wl, _r, Tr, wr, x1, v1, b1, u.normal);
      u.normal.dot(s.direction) > 0 && u.normal.multiplyScalar(-1), pu || (u.normal = d)
    }
    let f = {
      a: r,
      b: a,
      c: o,
      normal: new C,
      materialIndex: 0
    };
    if (bn.getNormal(_r, Tr, wr, f.normal), u.face = f, u.faceIndex = r, pu) {
      let d = new C;
      bn.getBarycoord(wl, _r, Tr, wr, d), u.barycoord = d
    }
  }
  return u
}

function S1(s) {
  return s && s.isMaterial ? s.side : s
}

function za(s, e, t, n, i, r, a) {
  let o = n * 3,
    l = o + 0,
    c = o + 1,
    h = o + 2,
    {
      index: u,
      groups: f
    } = s;
  s.index && (l = u.getX(l), c = u.getX(c), h = u.getX(h));
  let {
    position: d,
    normal: p,
    uv: b,
    uv1: x
  } = s.attributes;
  if (Array.isArray(e)) {
    let m = n * 3;
    for (let g = 0, S = f.length; g < S; g++) {
      let {
        start: v,
        count: M,
        materialIndex: T
      } = f[g];
      if (m >= v && m < v + M) {
        let y = S1(e[T]),
          _ = y1(t, d, p, b, x, l, c, h, y, r, a);
        if (_)
          if (_.faceIndex = n, _.face.materialIndex = T, i) i.push(_);
          else return _
      }
    }
  } else {
    let m = S1(e),
      g = y1(t, d, p, b, x, l, c, h, m, r, a);
    if (g)
      if (g.faceIndex = n, g.face.materialIndex = 0, i) i.push(g);
      else return g
  }
  return null
}

function kt(s, e, t, n) {
  let i = s.a,
    r = s.b,
    a = s.c,
    o = e,
    l = e + 1,
    c = e + 2;
  t && (o = t.getX(o), l = t.getX(l), c = t.getX(c)), i.x = n.getX(o), i.y = n.getY(o), i.z = n.getZ(o), r.x = n.getX(l), r.y = n.getY(l), r.z = n.getZ(l), a.x = n.getX(c), a.y = n.getY(c), a.z = n.getZ(c)
}

function M1(s, e, t, n, i, r, a, o) {
  let {
    geometry: l,
    _indirectBuffer: c
  } = s;
  for (let h = n, u = n + i; h < u; h++) za(l, e, t, h, r, a, o)
}

function _1(s, e, t, n, i, r, a) {
  let {
    geometry: o,
    _indirectBuffer: l
  } = s, c = 1 / 0, h = null;
  for (let u = n, f = n + i; u < f; u++) {
    let d;
    d = za(o, e, t, u, null, r, a), d && d.distance < c && (h = d, c = d.distance)
  }
  return h
}

function T1(s, e, t, n, i, r, a) {
  let {
    geometry: o
  } = t, {
    index: l
  } = o, c = o.attributes.position;
  for (let h = s, u = e + s; h < u; h++) {
    let f;
    if (f = h, kt(a, f * 3, l, c), a.needsUpdate = !0, n(a, f, i, r)) return !0
  }
  return !1
}

function w1(s, e = null) {
  e && Array.isArray(e) && (e = new Set(e));
  let t = s.geometry,
    n = t.index ? t.index.array : null,
    i = t.attributes.position,
    r, a, o, l, c = 0,
    h = s._roots;
  for (let f = 0, d = h.length; f < d; f++) r = h[f], a = new Uint32Array(r), o = new Uint16Array(r), l = new Float32Array(r), u(0, c), c += r.byteLength;

  function u(f, d, p = !1) {
    let b = f * 2;
    if (pt(b, o)) {
      let x = At(f, a),
        m = Pt(b, o),
        g = 1 / 0,
        S = 1 / 0,
        v = 1 / 0,
        M = -1 / 0,
        T = -1 / 0,
        y = -1 / 0;
      for (let _ = 3 * x, A = 3 * (x + m); _ < A; _++) {
        let w = n[_],
          P = i.getX(w),
          D = i.getY(w),
          F = i.getZ(w);
        P < g && (g = P), P > M && (M = P), D < S && (S = D), D > T && (T = D), F < v && (v = F), F > y && (y = F)
      }
      return l[f + 0] !== g || l[f + 1] !== S || l[f + 2] !== v || l[f + 3] !== M || l[f + 4] !== T || l[f + 5] !== y ? (l[f + 0] = g, l[f + 1] = S, l[f + 2] = v, l[f + 3] = M, l[f + 4] = T, l[f + 5] = y, !0) : !1
    } else {
      let x = Mt(f),
        m = _t(f, a),
        g = p,
        S = !1,
        v = !1;
      if (e) {
        if (!g) {
          let w = x / 8 + d / 32,
            P = m / 8 + d / 32;
          S = e.has(w), v = e.has(P), g = !S && !v
        }
      } else S = !0, v = !0;
      let M = g || S,
        T = g || v,
        y = !1;
      M && (y = u(x, d, g));
      let _ = !1;
      T && (_ = u(m, d, g));
      let A = y || _;
      if (A)
        for (let w = 0; w < 3; w++) {
          let P = x + w,
            D = m + w,
            F = l[P],
            I = l[P + 3],
            B = l[D],
            k = l[D + 3];
          l[f + w] = F < B ? F : B, l[f + w + 3] = I > k ? I : k
        }
      return A
    }
  }
}

function Pn(s, e, t, n, i) {
  let r, a, o, l, c, h, u = 1 / t.direction.x,
    f = 1 / t.direction.y,
    d = 1 / t.direction.z,
    p = t.origin.x,
    b = t.origin.y,
    x = t.origin.z,
    m = e[s],
    g = e[s + 3],
    S = e[s + 1],
    v = e[s + 3 + 1],
    M = e[s + 2],
    T = e[s + 3 + 2];
  return u >= 0 ? (r = (m - p) * u, a = (g - p) * u) : (r = (g - p) * u, a = (m - p) * u), f >= 0 ? (o = (S - b) * f, l = (v - b) * f) : (o = (v - b) * f, l = (S - b) * f), r > l || o > a || ((o > r || isNaN(r)) && (r = o), (l < a || isNaN(a)) && (a = l), d >= 0 ? (c = (M - x) * d, h = (T - x) * d) : (c = (T - x) * d, h = (M - x) * d), r > h || c > a) ? !1 : ((c > r || r !== r) && (r = c), (h < a || a !== a) && (a = h), r <= i && a >= n)
}

function E1(s, e, t, n, i, r, a, o) {
  let {
    geometry: l,
    _indirectBuffer: c
  } = s;
  for (let h = n, u = n + i; h < u; h++) {
    let f = c ? c[h] : h;
    za(l, e, t, f, r, a, o)
  }
}

function A1(s, e, t, n, i, r, a) {
  let {
    geometry: o,
    _indirectBuffer: l
  } = s, c = 1 / 0, h = null;
  for (let u = n, f = n + i; u < f; u++) {
    let d;
    d = za(o, e, t, l ? l[u] : u, null, r, a), d && d.distance < c && (h = d, c = d.distance)
  }
  return h
}

function R1(s, e, t, n, i, r, a) {
  let {
    geometry: o
  } = t, {
    index: l
  } = o, c = o.attributes.position;
  for (let h = s, u = e + s; h < u; h++) {
    let f;
    if (f = t.resolveTriangleIndex(h), kt(a, f * 3, l, c), a.needsUpdate = !0, n(a, f, i, r)) return !0
  }
  return !1
}

function C1(s, e, t, n, i, r, a) {
  lt.setBuffer(s._roots[e]), Pn(0, lt.float32Array, n, r, a) && Ep(0, s, t, n, i, r, a), lt.clearBuffer()
}

function Ep(s, e, t, n, i, r, a) {
  let {
    float32Array: o,
    uint16Array: l,
    uint32Array: c
  } = lt, h = s * 2;
  if (pt(h, l)) {
    let f = At(s, c),
      d = Pt(h, l);
    M1(e, t, n, f, d, i, r, a)
  } else {
    let f = Mt(s);
    Pn(f, o, n, r, a) && Ep(f, e, t, n, i, r, a);
    let d = _t(s, c);
    Pn(d, o, n, r, a) && Ep(d, e, t, n, i, r, a)
  }
}
var OM = ["x", "y", "z"];

function P1(s, e, t, n, i, r) {
  lt.setBuffer(s._roots[e]);
  let a = null;
  return Pn(0, lt.float32Array, n, i, r) && (a = Ap(0, s, t, n, i, r)), lt.clearBuffer(), a
}

function Ap(s, e, t, n, i, r) {
  let {
    float32Array: a,
    uint16Array: o,
    uint32Array: l
  } = lt, c = s * 2;
  if (pt(c, o)) {
    let u = At(s, l),
      f = Pt(c, o);
    return _1(e, t, n, u, f, i, r)
  } else {
    let u = Ia(s, l),
      f = OM[u],
      p = n.direction[f] >= 0,
      b, x;
    p ? (b = Mt(s), x = _t(s, l)) : (b = _t(s, l), x = Mt(s));
    let g = Pn(b, a, n, i, r) ? Ap(b, e, t, n, i, r) : null;
    if (g) {
      let M = g.point[f];
      if (p ? M <= a[x + u] : M >= a[x + u + 3]) return g
    }
    let v = Pn(x, a, n, i, r) ? Ap(x, e, t, n, i, r) : null;
    return g && v ? g.distance <= v.distance ? g : v : g || v || null
  }
}
var vu = new ot,
  Ha = new Sn,
  Ga = new Sn,
  El = new he,
  D1 = new Qt,
  bu = new Qt;

function I1(s, e, t, n) {
  lt.setBuffer(s._roots[e]);
  let i = Rp(0, s, t, n);
  return lt.clearBuffer(), i
}

function Rp(s, e, t, n, i = null) {
  let {
    float32Array: r,
    uint16Array: a,
    uint32Array: o
  } = lt, l = s * 2;
  if (i === null && (t.boundingBox || t.computeBoundingBox(), D1.set(t.boundingBox.min, t.boundingBox.max, n), i = D1), pt(l, a)) {
    let h = e.geometry,
      u = h.index,
      f = h.attributes.position,
      d = t.index,
      p = t.attributes.position,
      b = At(s, o),
      x = Pt(l, a);
    if (El.copy(n).invert(), t.boundsTree) return Nt(s, r, bu), bu.matrix.copy(El), bu.needsUpdate = !0, t.boundsTree.shapecast({
      intersectsBounds: g => bu.intersectsBox(g),
      intersectsTriangle: g => {
        g.a.applyMatrix4(n), g.b.applyMatrix4(n), g.c.applyMatrix4(n), g.needsUpdate = !0;
        for (let S = b * 3, v = (x + b) * 3; S < v; S += 3)
          if (kt(Ga, S, u, f), Ga.needsUpdate = !0, g.intersectsTriangle(Ga)) return !0;
        return !1
      }
    });
    {
      let m = zs(t);
      for (let g = b * 3, S = (x + b) * 3; g < S; g += 3) {
        kt(Ha, g, u, f), Ha.a.applyMatrix4(El), Ha.b.applyMatrix4(El), Ha.c.applyMatrix4(El), Ha.needsUpdate = !0;
        for (let v = 0, M = m * 3; v < M; v += 3)
          if (kt(Ga, v, d, p), Ga.needsUpdate = !0, Ha.intersectsTriangle(Ga)) return !0
      }
    }
  } else {
    let h = Mt(s),
      u = _t(s, o);
    return Nt(h, r, vu), !!(i.intersectsBox(vu) && Rp(h, e, t, n, i) || (Nt(u, r, vu), i.intersectsBox(vu) && Rp(u, e, t, n, i)))
  }
}
var yu = new he,
  Cp = new Qt,
  Al = new Qt,
  BM = new C,
  kM = new C,
  zM = new C,
  HM = new C;

function L1(s, e, t, n = {}, i = {}, r = 0, a = 1 / 0) {
  e.boundingBox || e.computeBoundingBox(), Cp.set(e.boundingBox.min, e.boundingBox.max, t), Cp.needsUpdate = !0;
  let o = s.geometry,
    l = o.attributes.position,
    c = o.index,
    h = e.attributes.position,
    u = e.index,
    f = kn.getPrimitive(),
    d = kn.getPrimitive(),
    p = BM,
    b = kM,
    x = null,
    m = null;
  i && (x = zM, m = HM);
  let g = 1 / 0,
    S = null,
    v = null;
  return yu.copy(t).invert(), Al.matrix.copy(yu), s.shapecast({
    boundsTraverseOrder: M => Cp.distanceToBox(M),
    intersectsBounds: (M, T, y) => y < g && y < a ? (T && (Al.min.copy(M.min), Al.max.copy(M.max), Al.needsUpdate = !0), !0) : !1,
    intersectsRange: (M, T) => {
      if (e.boundsTree) return e.boundsTree.shapecast({
        boundsTraverseOrder: _ => Al.distanceToBox(_),
        intersectsBounds: (_, A, w) => w < g && w < a,
        intersectsRange: (_, A) => {
          for (let w = _, P = _ + A; w < P; w++) {
            kt(d, 3 * w, u, h), d.a.applyMatrix4(t), d.b.applyMatrix4(t), d.c.applyMatrix4(t), d.needsUpdate = !0;
            for (let D = M, F = M + T; D < F; D++) {
              kt(f, 3 * D, c, l), f.needsUpdate = !0;
              let I = f.distanceToTriangle(d, p, x);
              if (I < g && (b.copy(p), m && m.copy(x), g = I, S = D, v = w), I < r) return !0
            }
          }
        }
      });
      {
        let y = zs(e);
        for (let _ = 0, A = y; _ < A; _++) {
          kt(d, 3 * _, u, h), d.a.applyMatrix4(t), d.b.applyMatrix4(t), d.c.applyMatrix4(t), d.needsUpdate = !0;
          for (let w = M, P = M + T; w < P; w++) {
            kt(f, 3 * w, c, l), f.needsUpdate = !0;
            let D = f.distanceToTriangle(d, p, x);
            if (D < g && (b.copy(p), m && m.copy(x), g = D, S = w, v = _), D < r) return !0
          }
        }
      }
    }
  }), kn.releasePrimitive(f), kn.releasePrimitive(d), g === 1 / 0 ? null : (n.point ? n.point.copy(b) : n.point = b.clone(), n.distance = g, n.faceIndex = S, i && (i.point ? i.point.copy(m) : i.point = m.clone(), i.point.applyMatrix4(yu), b.applyMatrix4(yu), i.distance = b.sub(i.point).length(), i.faceIndex = v), n)
}

function F1(s, e = null) {
  e && Array.isArray(e) && (e = new Set(e));
  let t = s.geometry,
    n = t.index ? t.index.array : null,
    i = t.attributes.position,
    r, a, o, l, c = 0,
    h = s._roots;
  for (let f = 0, d = h.length; f < d; f++) r = h[f], a = new Uint32Array(r), o = new Uint16Array(r), l = new Float32Array(r), u(0, c), c += r.byteLength;

  function u(f, d, p = !1) {
    let b = f * 2;
    if (pt(b, o)) {
      let x = At(f, a),
        m = Pt(b, o),
        g = 1 / 0,
        S = 1 / 0,
        v = 1 / 0,
        M = -1 / 0,
        T = -1 / 0,
        y = -1 / 0;
      for (let _ = x, A = x + m; _ < A; _++) {
        let w = 3 * s.resolveTriangleIndex(_);
        for (let P = 0; P < 3; P++) {
          let D = w + P;
          D = n ? n[D] : D;
          let F = i.getX(D),
            I = i.getY(D),
            B = i.getZ(D);
          F < g && (g = F), F > M && (M = F), I < S && (S = I), I > T && (T = I), B < v && (v = B), B > y && (y = B)
        }
      }
      return l[f + 0] !== g || l[f + 1] !== S || l[f + 2] !== v || l[f + 3] !== M || l[f + 4] !== T || l[f + 5] !== y ? (l[f + 0] = g, l[f + 1] = S, l[f + 2] = v, l[f + 3] = M, l[f + 4] = T, l[f + 5] = y, !0) : !1
    } else {
      let x = Mt(f),
        m = _t(f, a),
        g = p,
        S = !1,
        v = !1;
      if (e) {
        if (!g) {
          let w = x / 8 + d / 32,
            P = m / 8 + d / 32;
          S = e.has(w), v = e.has(P), g = !S && !v
        }
      } else S = !0, v = !0;
      let M = g || S,
        T = g || v,
        y = !1;
      M && (y = u(x, d, g));
      let _ = !1;
      T && (_ = u(m, d, g));
      let A = y || _;
      if (A)
        for (let w = 0; w < 3; w++) {
          let P = x + w,
            D = m + w,
            F = l[P],
            I = l[P + 3],
            B = l[D],
            k = l[D + 3];
          l[f + w] = F < B ? F : B, l[f + w + 3] = I > k ? I : k
        }
      return A
    }
  }
}

function N1(s, e, t, n, i, r, a) {
  lt.setBuffer(s._roots[e]), Pn(0, lt.float32Array, n, r, a) && Pp(0, s, t, n, i, r, a), lt.clearBuffer()
}

function Pp(s, e, t, n, i, r, a) {
  let {
    float32Array: o,
    uint16Array: l,
    uint32Array: c
  } = lt, h = s * 2;
  if (pt(h, l)) {
    let f = At(s, c),
      d = Pt(h, l);
    E1(e, t, n, f, d, i, r, a)
  } else {
    let f = Mt(s);
    Pn(f, o, n, r, a) && Pp(f, e, t, n, i, r, a);
    let d = _t(s, c);
    Pn(d, o, n, r, a) && Pp(d, e, t, n, i, r, a)
  }
}
var GM = ["x", "y", "z"];

function U1(s, e, t, n, i, r) {
  lt.setBuffer(s._roots[e]);
  let a = null;
  return Pn(0, lt.float32Array, n, i, r) && (a = Dp(0, s, t, n, i, r)), lt.clearBuffer(), a
}

function Dp(s, e, t, n, i, r) {
  let {
    float32Array: a,
    uint16Array: o,
    uint32Array: l
  } = lt, c = s * 2;
  if (pt(c, o)) {
    let u = At(s, l),
      f = Pt(c, o);
    return A1(e, t, n, u, f, i, r)
  } else {
    let u = Ia(s, l),
      f = GM[u],
      p = n.direction[f] >= 0,
      b, x;
    p ? (b = Mt(s), x = _t(s, l)) : (b = _t(s, l), x = Mt(s));
    let g = Pn(b, a, n, i, r) ? Dp(b, e, t, n, i, r) : null;
    if (g) {
      let M = g.point[f];
      if (p ? M <= a[x + u] : M >= a[x + u + 3]) return g
    }
    let v = Pn(x, a, n, i, r) ? Dp(x, e, t, n, i, r) : null;
    return g && v ? g.distance <= v.distance ? g : v : g || v || null
  }
}
var Su = new ot,
  Va = new Sn,
  Wa = new Sn,
  Rl = new he,
  O1 = new Qt,
  Mu = new Qt;

function B1(s, e, t, n) {
  lt.setBuffer(s._roots[e]);
  let i = Ip(0, s, t, n);
  return lt.clearBuffer(), i
}

function Ip(s, e, t, n, i = null) {
  let {
    float32Array: r,
    uint16Array: a,
    uint32Array: o
  } = lt, l = s * 2;
  if (i === null && (t.boundingBox || t.computeBoundingBox(), O1.set(t.boundingBox.min, t.boundingBox.max, n), i = O1), pt(l, a)) {
    let h = e.geometry,
      u = h.index,
      f = h.attributes.position,
      d = t.index,
      p = t.attributes.position,
      b = At(s, o),
      x = Pt(l, a);
    if (Rl.copy(n).invert(), t.boundsTree) return Nt(s, r, Mu), Mu.matrix.copy(Rl), Mu.needsUpdate = !0, t.boundsTree.shapecast({
      intersectsBounds: g => Mu.intersectsBox(g),
      intersectsTriangle: g => {
        g.a.applyMatrix4(n), g.b.applyMatrix4(n), g.c.applyMatrix4(n), g.needsUpdate = !0;
        for (let S = b, v = x + b; S < v; S++)
          if (kt(Wa, 3 * e.resolveTriangleIndex(S), u, f), Wa.needsUpdate = !0, g.intersectsTriangle(Wa)) return !0;
        return !1
      }
    });
    {
      let m = zs(t);
      for (let g = b, S = x + b; g < S; g++) {
        let v = e.resolveTriangleIndex(g);
        kt(Va, 3 * v, u, f), Va.a.applyMatrix4(Rl), Va.b.applyMatrix4(Rl), Va.c.applyMatrix4(Rl), Va.needsUpdate = !0;
        for (let M = 0, T = m * 3; M < T; M += 3)
          if (kt(Wa, M, d, p), Wa.needsUpdate = !0, Va.intersectsTriangle(Wa)) return !0
      }
    }
  } else {
    let h = Mt(s),
      u = _t(s, o);
    return Nt(h, r, Su), !!(i.intersectsBox(Su) && Ip(h, e, t, n, i) || (Nt(u, r, Su), i.intersectsBox(Su) && Ip(u, e, t, n, i)))
  }
}
var _u = new he,
  Lp = new Qt,
  Cl = new Qt,
  VM = new C,
  WM = new C,
  qM = new C,
  XM = new C;

function k1(s, e, t, n = {}, i = {}, r = 0, a = 1 / 0) {
  e.boundingBox || e.computeBoundingBox(), Lp.set(e.boundingBox.min, e.boundingBox.max, t), Lp.needsUpdate = !0;
  let o = s.geometry,
    l = o.attributes.position,
    c = o.index,
    h = e.attributes.position,
    u = e.index,
    f = kn.getPrimitive(),
    d = kn.getPrimitive(),
    p = VM,
    b = WM,
    x = null,
    m = null;
  i && (x = qM, m = XM);
  let g = 1 / 0,
    S = null,
    v = null;
  return _u.copy(t).invert(), Cl.matrix.copy(_u), s.shapecast({
    boundsTraverseOrder: M => Lp.distanceToBox(M),
    intersectsBounds: (M, T, y) => y < g && y < a ? (T && (Cl.min.copy(M.min), Cl.max.copy(M.max), Cl.needsUpdate = !0), !0) : !1,
    intersectsRange: (M, T) => {
      if (e.boundsTree) {
        let y = e.boundsTree;
        return y.shapecast({
          boundsTraverseOrder: _ => Cl.distanceToBox(_),
          intersectsBounds: (_, A, w) => w < g && w < a,
          intersectsRange: (_, A) => {
            for (let w = _, P = _ + A; w < P; w++) {
              let D = y.resolveTriangleIndex(w);
              kt(d, 3 * D, u, h), d.a.applyMatrix4(t), d.b.applyMatrix4(t), d.c.applyMatrix4(t), d.needsUpdate = !0;
              for (let F = M, I = M + T; F < I; F++) {
                let B = s.resolveTriangleIndex(F);
                kt(f, 3 * B, c, l), f.needsUpdate = !0;
                let k = f.distanceToTriangle(d, p, x);
                if (k < g && (b.copy(p), m && m.copy(x), g = k, S = F, v = w), k < r) return !0
              }
            }
          }
        })
      } else {
        let y = zs(e);
        for (let _ = 0, A = y; _ < A; _++) {
          kt(d, 3 * _, u, h), d.a.applyMatrix4(t), d.b.applyMatrix4(t), d.c.applyMatrix4(t), d.needsUpdate = !0;
          for (let w = M, P = M + T; w < P; w++) {
            let D = s.resolveTriangleIndex(w);
            kt(f, 3 * D, c, l), f.needsUpdate = !0;
            let F = f.distanceToTriangle(d, p, x);
            if (F < g && (b.copy(p), m && m.copy(x), g = F, S = w, v = _), F < r) return !0
          }
        }
      }
    }
  }), kn.releasePrimitive(f), kn.releasePrimitive(d), g === 1 / 0 ? null : (n.point ? n.point.copy(b) : n.point = b.clone(), n.distance = g, n.faceIndex = S, i && (i.point ? i.point.copy(m) : i.point = m.clone(), i.point.applyMatrix4(_u), b.applyMatrix4(_u), i.distance = b.sub(i.point).length(), i.faceIndex = v), n)
}

function Fp(s, e, t) {
  return s === null ? null : (s.point.applyMatrix4(e.matrixWorld), s.distance = s.point.distanceTo(t.ray.origin), s.object = e, s)
}
var Tu = new Qt,
  wu = new Pi,
  z1 = new C,
  H1 = new he,
  G1 = new C,
  Np = ["getX", "getY", "getZ"],
  Eu = class s extends du {
    static serialize(e, t = {}) {
      t = {
        cloneBuffers: !0,
        ...t
      };
      let n = e.geometry,
        i = e._roots,
        r = e._indirectBuffer,
        a = n.getIndex(),
        o = {
          version: 1,
          roots: null,
          index: null,
          indirectBuffer: null
        };
      return t.cloneBuffers ? (o.roots = i.map(l => l.slice()), o.index = a ? a.array.slice() : null, o.indirectBuffer = r ? r.slice() : null) : (o.roots = i, o.index = a ? a.array : null, o.indirectBuffer = r), o
    }
    static deserialize(e, t, n = {}) {
      n = {
        setIndex: !0,
        indirect: !!e.indirectBuffer,
        ...n
      };
      let {
        index: i,
        roots: r,
        indirectBuffer: a
      } = e;
      e.version || (console.warn("MeshBVH.deserialize: Serialization format has been changed and will be fixed up. It is recommended to regenerate any stored serialized data."), l(r));
      let o = new s(t, {
        ...n,
        [yl]: !0
      });
      if (o._roots = r, o._indirectBuffer = a || null, n.setIndex) {
        let c = t.getIndex();
        if (c === null) {
          let h = new yt(e.index, 1, !1);
          t.setIndex(h)
        } else c.array !== i && (c.array.set(i), c.needsUpdate = !0)
      }
      return o;

      function l(c) {
        for (let h = 0; h < c.length; h++) {
          let u = c[h],
            f = new Uint32Array(u),
            d = new Uint16Array(u);
          for (let p = 0, b = u.byteLength / 32; p < b; p++) {
            let x = 8 * p,
              m = 2 * x;
            pt(m, d) || (f[x + 6] = f[x + 6] / 8 - p)
          }
        }
      }
    }
    get primitiveStride() {
      return 3
    }
    get resolveTriangleIndex() {
      return this.resolvePrimitiveIndex
    }
    shiftTriangleOffsets(e) {
      return super.shiftPrimitiveOffsets(e)
    }
    writePrimitiveBounds(e, t, n) {
      let i = this.geometry,
        r = this._indirectBuffer,
        a = i.attributes.position,
        o = i.index ? i.index.array : null,
        c = (r ? r[e] : e) * 3,
        h = c + 0,
        u = c + 1,
        f = c + 2;
      o && (h = o[h], u = o[u], f = o[f]);
      for (let d = 0; d < 3; d++) {
        let p = a[Np[d]](h),
          b = a[Np[d]](u),
          x = a[Np[d]](f),
          m = p;
        b < m && (m = b), x < m && (m = x);
        let g = p;
        b > g && (g = b), x > g && (g = x), t[n + d] = m, t[n + d + 3] = g
      }
      return t
    }
    computePrimitiveBounds(e, t, n) {
      let i = this.geometry,
        r = this._indirectBuffer,
        a = i.attributes.position,
        o = i.index ? i.index.array : null,
        l = a.normalized;
      if (e < 0 || t + e - n.offset > n.length / 6) throw new Error("MeshBVH: compute triangle bounds range is invalid.");
      let c = a.array,
        h = a.offset || 0,
        u = 3;
      a.isInterleavedBufferAttribute && (u = a.data.stride);
      let f = ["getX", "getY", "getZ"],
        d = n.offset;
      for (let p = e, b = e + t; p < b; p++) {
        let m = (r ? r[p] : p) * 3,
          g = (p - d) * 6,
          S = m + 0,
          v = m + 1,
          M = m + 2;
        o && (S = o[S], v = o[v], M = o[M]), l || (S = S * u + h, v = v * u + h, M = M * u + h);
        for (let T = 0; T < 3; T++) {
          let y, _, A;
          l ? (y = a[f[T]](S), _ = a[f[T]](v), A = a[f[T]](M)) : (y = c[S + T], _ = c[v + T], A = c[M + T]);
          let w = y;
          _ < w && (w = _), A < w && (w = A);
          let P = y;
          _ > P && (P = _), A > P && (P = A);
          let D = (P - w) / 2,
            F = T * 2;
          n[g + F + 0] = w + D, n[g + F + 1] = D + (Math.abs(w) + D) * Da
        }
      }
      return n
    }
    raycastObject3D(e, t, n = []) {
      let {
        material: i
      } = e;
      if (i === void 0) return;
      H1.copy(e.matrixWorld).invert(), wu.copy(t.ray).applyMatrix4(H1), G1.setFromMatrixScale(e.matrixWorld), z1.copy(wu.direction).multiply(G1);
      let r = z1.length(),
        a = t.near / r,
        o = t.far / r;
      if (t.firstHitOnly === !0) {
        let l = this.raycastFirst(wu, i, a, o);
        l = Fp(l, e, t), l && n.push(l)
      } else {
        let l = this.raycast(wu, i, a, o);
        for (let c = 0, h = l.length; c < h; c++) {
          let u = Fp(l[c], e, t);
          u && n.push(u)
        }
      }
      return n
    }
    refit(e = null) {
      return (this.indirect ? F1 : w1)(this, e)
    }
    raycast(e, t = Bn, n = 0, i = 1 / 0) {
      let r = this._roots,
        a = [],
        o = this.indirect ? N1 : C1;
      for (let l = 0, c = r.length; l < c; l++) o(this, l, t, e, a, n, i);
      return a
    }
    raycastFirst(e, t = Bn, n = 0, i = 1 / 0) {
      let r = this._roots,
        a = null,
        o = this.indirect ? U1 : P1;
      for (let l = 0, c = r.length; l < c; l++) {
        let h = o(this, l, t, e, n, i);
        h != null && (a == null || h.distance < a.distance) && (a = h)
      }
      return a
    }
    intersectsGeometry(e, t) {
      let n = !1,
        i = this._roots,
        r = this.indirect ? B1 : I1;
      for (let a = 0, o = i.length; a < o && (n = r(this, a, e, t), !n); a++);
      return n
    }
    shapecast(e) {
      let t = kn.getPrimitive(),
        n = super.shapecast({
          ...e,
          intersectsPrimitive: e.intersectsTriangle,
          scratchPrimitive: t,
          iterate: this.indirect ? R1 : T1
        });
      return kn.releasePrimitive(t), n
    }
    bvhcast(e, t, n) {
      let {
        intersectsRanges: i,
        intersectsTriangles: r
      } = n, a = kn.getPrimitive(), o = this.geometry.index, l = this.geometry.attributes.position, c = kn.getPrimitive(), h = e.geometry.index, u = e.geometry.attributes.position;
      if (r) {
        if (!(e instanceof s)) throw new Error('MeshBVH: "intersectsTriangles" callback can only be used with another MeshBVH.');
        let f = (d, p, b, x, m, g, S, v) => {
          for (let M = b, T = b + x; M < T; M++) {
            let y = e.resolveTriangleIndex(M);
            kt(c, y * 3, h, u), c.a.applyMatrix4(t), c.b.applyMatrix4(t), c.c.applyMatrix4(t), c.needsUpdate = !0;
            for (let _ = d, A = d + p; _ < A; _++) {
              let w = this.resolveTriangleIndex(_);
              if (kt(a, w * 3, o, l), a.needsUpdate = !0, r(a, c, w, y, m, g, S, v)) return !0
            }
          }
          return !1
        };
        if (i) {
          let d = i;
          i = function(p, b, x, m, g, S, v, M) {
            return d(p, b, x, m, g, S, v, M) ? !0 : f(p, b, x, m, g, S, v, M)
          }
        } else i = f
      }
      return super.bvhcast(e, t, {
        intersectsRanges: i
      })
    }
    intersectsBox(e, t) {
      return Tu.set(e.min, e.max, t), Tu.needsUpdate = !0, this.shapecast({
        intersectsBounds: n => Tu.intersectsBox(n),
        intersectsTriangle: n => Tu.intersectsTriangle(n)
      })
    }
    intersectsSphere(e) {
      return this.shapecast({
        intersectsBounds: t => e.intersectsBox(t),
        intersectsTriangle: t => t.intersectsSphere(e)
      })
    }
    closestPointToGeometry(e, t, n = {}, i = {}, r = 0, a = 1 / 0) {
      return (this.indirect ? k1 : L1)(this, e, t, n, i, r, a)
    }
    closestPointToPoint(e, t = {}, n = 0, i = 1 / 0) {
      return g1(this, e, t, n, i)
    }
  };
var _8 = parseInt("187") >= 166,
  qa = {
    Mesh: Ge.prototype.raycast,
    Line: Di.prototype.raycast,
    LineSegments: ws.prototype.raycast,
    LineLoop: Es.prototype.raycast,
    Points: Ii.prototype.raycast,
    BatchedMesh: _o.prototype.raycast
  },
  Mn = new Ge,
  Au = [];

function V1(s, e) {
  if (this.isBatchedMesh) jM.call(this, s, e);
  else {
    let {
      geometry: t
    } = this;
    if (t.boundsTree) t.boundsTree.raycastObject3D(this, s, e);
    else {
      let n;
      if (this instanceof Ge) n = qa.Mesh;
      else if (this instanceof ws) n = qa.LineSegments;
      else if (this instanceof Es) n = qa.LineLoop;
      else if (this instanceof Di) n = qa.Line;
      else if (this instanceof Ii) n = qa.Points;
      else throw new Error("BVH: Fallback raycast function not found.");
      n.call(this, s, e)
    }
  }
}

function jM(s, e) {
  if (this.boundsTrees) {
    let t = this.boundsTrees,
      n = this._drawInfo || this._instanceInfo,
      i = this._drawRanges || this._geometryInfo,
      r = this.matrixWorld;
    Mn.material = this.material, Mn.geometry = this.geometry;
    let a = Mn.geometry.boundsTree,
      o = Mn.geometry.drawRange;
    Mn.geometry.boundingSphere === null && (Mn.geometry.boundingSphere = new Kt);
    for (let l = 0, c = n.length; l < c; l++) {
      if (!this.getVisibleAt(l)) continue;
      let h = n[l].geometryIndex;
      if (Mn.geometry.boundsTree = t[h], this.getMatrixAt(l, Mn.matrixWorld).premultiply(r), !Mn.geometry.boundsTree) {
        this.getBoundingBoxAt(h, Mn.geometry.boundingBox), this.getBoundingSphereAt(h, Mn.geometry.boundingSphere);
        let u = i[h];
        Mn.geometry.setDrawRange(u.start, u.count)
      }
      Mn.raycast(s, Au);
      for (let u = 0, f = Au.length; u < f; u++) {
        let d = Au[u];
        d.object = this, d.batchId = l, e.push(d)
      }
      Au.length = 0
    }
    Mn.geometry.boundsTree = a, Mn.geometry.drawRange = o, Mn.material = null, Mn.geometry = null
  } else qa.BatchedMesh.call(this, s, e)
}

function W1(s = {}) {
  let {
    type: e = Eu
  } = s;
  return this.boundsTree = new e(this, s), this.boundsTree
}

function q1() {
  this.boundsTree = null
}
var Ru = new Map,
  Up = new Map,
  Op = null,
  Pl = (s, e) => s * 100003 + e;

function fs(s, e, t, n) {
  let i = Math.floor(Math.min(s, t) / 16),
    r = Math.floor(Math.max(s, t) / 16),
    a = Math.floor(Math.min(e, n) / 16),
    o = Math.floor(Math.max(e, n) / 16),
    l = [s, e, t, n];
  for (let c = i; c <= r; c++)
    for (let h = a; h <= o; h++) {
      let u = Pl(c, h),
        f = Ru.get(u);
      f || Ru.set(u, f = []), f.push(l)
    }
}

function X1(s) {
  Op = s;
  for (let e of s.buildings)
    for (let t = 0; t < e.length; t++) {
      let n = e[t],
        i = e[(t + 1) % e.length];
      fs(n[0], n[1], i[0], i[1])
    }
  for (let e of s.walls)
    for (let t = 0; t < e.length - 1; t++) {
      let n = e[t],
        i = e[t + 1];
      fs(n[0], n[1], i[0], i[1])
    }
  s.buildings.forEach((e, t) => {
    let n = 1e9,
      i = 1e9,
      r = -1e9,
      a = -1e9;
    for (let o of e) n = Math.min(n, o[0]), i = Math.min(i, o[1]), r = Math.max(r, o[0]), a = Math.max(a, o[1]);
    for (let o = Math.floor(n / 16); o <= Math.floor(r / 16); o++)
      for (let l = Math.floor(i / 16); l <= Math.floor(a / 16); l++) {
        let c = Pl(o, l),
          h = Up.get(c);
        h || Up.set(c, h = []), h.push(t)
      }
  })
}

function Hs(s, e, t) {
  let n = 0;
  for (let i = 0; i < 3; i++) {
    let r = !1,
      a = Math.floor(s / 16),
      o = Math.floor(e / 16);
    for (let l = a - 1; l <= a + 1; l++)
      for (let c = o - 1; c <= o + 1; c++) {
        let h = Ru.get(Pl(l, c));
        if (h)
          for (let u of h) {
            let f = u[2] - u[0],
              d = u[3] - u[1],
              p = f * f + d * d || 1e-9,
              b = ((s - u[0]) * f + (e - u[1]) * d) / p;
            b = b < 0 ? 0 : b > 1 ? 1 : b;
            let x = u[0] + f * b,
              m = u[1] + d * b,
              g = s - x,
              S = e - m,
              v = g * g + S * S;
            if (v < t * t) {
              let M = Math.sqrt(v) || 1e-4,
                T = x + g / M * t,
                y = m + S / M * t;
              n += Math.hypot(T - s, y - e), s = T, e = y, r = !0
            }
          }
      }
    if (!r) break
  }
  return [s, e, n]
}

function j1(s, e, t) {
  let n = !1;
  for (let i = 0, r = s.length - 1; i < s.length; r = i++) {
    let a = s[i],
      o = s[r];
    a[1] > t != o[1] > t && e < (o[0] - a[0]) * (t - a[1]) / (o[1] - a[1]) + a[0] && (n = !n)
  }
  return n
}

function KM(s, e) {
  let t = Up.get(Pl(Math.floor(s / 16), Math.floor(e / 16)));
  return t ? t.some(n => j1(Op.buildings[n], s, e)) : !1
}

function YM(s, e) {
  let t = 0;
  for (let n of Op.walls) j1(n, s, e) && t++;
  return t % 2 === 1
}

function JM(s, e, t, n) {
  let i = new Set,
    r = 0,
    a = Math.hypot(t - s, n - e),
    o = Math.max(1, Math.ceil(a / (16 / 2)));
  for (let l = 0; l <= o; l++) {
    let c = s + (t - s) * l / o,
      h = e + (n - e) * l / o,
      u = Ru.get(Pl(Math.floor(c / 16), Math.floor(h / 16)));
    if (u)
      for (let f of u) {
        if (i.has(f)) continue;
        i.add(f);
        let d = (f[2] - f[0]) * (e - f[1]) - (f[3] - f[1]) * (s - f[0]),
          p = (f[2] - f[0]) * (n - f[1]) - (f[3] - f[1]) * (t - f[0]),
          b = (t - s) * (f[1] - e) - (n - e) * (f[0] - s),
          x = (t - s) * (f[3] - e) - (n - e) * (f[2] - s);
        d * p < 0 && b * x < 0 && r++
      }
  }
  return r
}

function Cu(s, e, t = 22, n = 76) {
  let i = null;
  for (let r = t; r <= n; r += 6)
    for (let a = 0; a < 24; a++) {
      let o = a / 24 * Math.PI * 2,
        l = s + Math.cos(o) * r,
        c = e + Math.sin(o) * r,
        [h, u] = Hs(l, c, 1.2);
      if (Math.hypot(h - l, u - c) > .01 || KM(l, c) || !YM(l, c)) continue;
      let f = JM(l, c, s, e) * 100 + r;
      (!i || f < i.score) && (i = {
        x: l,
        y: c,
        score: f
      })
    }
  return i
}
dt.prototype.computeBoundsTree = W1;
dt.prototype.disposeBoundsTree = q1;
Ge.prototype.raycast = V1;
var QM = (s, e, t = 0) => new C(s, t, -e),
  K1 = (s, e) => Math.abs(Math.sin(s * 12.9898 + e * 78.233) * 43758.5453) % 1,
  Pu = class {
    constructor(e, t, n, i, r) {
      this.scene = e, this.world = t, this.env = n, this.low = r, this.groundZ = t.groundZ, this.colliders = [], this.nightMats = [], this.renderer = i
    }
    setup(e) {
      let t = Math.min(8, this.renderer.capabilities.getMaxAnisotropy()),
        n = this.makeWater(),
        i = new Map;
      e.traverse(r => {
        if (!r.isMesh) return;
        let a = r.material;
        if (a.name === "water") {
          r.material = n, r.receiveShadow = !1;
          return
        }
        i.has(a) || (this.patchMaterial(a, t), i.set(a, !0));
        let o = /^(asphalt|paving|cobble|sand|grass|pine_floor|pitch|concrete|rails|paint|roof_flat)$/.test(a.name);
        r.castShadow = !o || a.name === "concrete" && !1, r.receiveShadow = !0, r.geometry.computeBoundsTree({
          maxLeafTris: 12
        }), this.colliders.push(r)
      }), e.updateMatrixWorld(!0), this.scene.add(e), this.root = e
    }
    setupMonuments(e) {
      let t = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
      e.traverse(n => {
        if (!n.isMesh) return;
        let i = n.material;
        for (let r of ["map", "normalMap", "roughnessMap"]) i[r] && (i[r].anisotropy = t);
        i.side = Yt, (i.name === "mon_vetrate" || i.name === "mon_globe") && (!i.emissiveMap && i.name === "mon_globe" && (i.emissive = new ye(1, .75, .45)), i.emissive = i.emissive || new ye(1, 1, 1), i.name === "mon_vetrate" && i.emissive.setRGB(1, 1, 1), i.userData.night = i.name === "mon_globe" ? 6 : 1.6, i.emissiveIntensity = 0, this.nightMats.push(i)), i.name === "mon_majolica" && (i.roughness = .25, i.metalness = .05), n.castShadow = !0, n.receiveShadow = !0, n.geometry.computeBoundsTree({
          maxLeafTris: 12
        }), this.colliders.push(n)
      }), e.updateMatrixWorld(!0), this.scene.add(e)
    }
    patchMaterial(e, t) {
      for (let r of ["map", "normalMap", "roughnessMap", "emissiveMap"]) e[r] && (e[r].anisotropy = t);
      e.side = e.name === "rails" || e.name === "paint" ? Yt : Bn, e.shadowSide = Yt, e.metalness = e.metalnessMap ? 1 : 0;
      let n = e.name.startsWith("shop"),
        i = e.name.startsWith("fac_");
      (e.name === "paving" || e.name === "cobble") && (e.roughness = .72), e.normalMap && e.normalScale.set(i || n ? 1.2 : .9, i || n ? 1.2 : .9), e.emissiveMap && (e.emissive = new ye(1, 1, 1), e.emissiveIntensity = 0, this.nightMats.push(e)), e.vertexColors = !0, e.onBeforeCompile = r => {
        r.fragmentShader = r.fragmentShader.replace("#include <color_fragment>", `
        #if defined( USE_COLOR_ALPHA ) || defined( USE_COLOR )
          #ifdef USE_ROUGHNESSMAP
            float tintMask = texture2D( roughnessMap, vRoughnessMapUv ).r;
          #else
            float tintMask = 0.0;
          #endif
          diffuseColor.rgb *= mix( vec3( 1.0 ), vColor.rgb, tintMask );
        #endif`), e.emissiveMap && (r.fragmentShader = r.fragmentShader.replace("#include <emissivemap_fragment>", `
          #ifdef USE_EMISSIVEMAP
            vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
            ${n?"float lit = 1.0;":`
            vec2 cell = floor( vEmissiveMapUv * vec2( 2.0, 1.0 ) );
            float hs = fract( sin( dot( cell + vColor.rg * 97.0 + vColor.b * 13.0, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
            float lit = step( 0.52, hs ) * ( 0.55 + 0.45 * fract( hs * 7.31 ) );`}
            totalEmissiveRadiance *= emissiveColor.rgb * lit;
          #endif`))
      }, e.needsUpdate = !0
    }
    makeWater() {
      let t = document.createElement("canvas");
      t.width = t.height = 256;
      let n = t.getContext("2d"),
        i = n.createImageData(256, 256),
        r = new Float32Array(256 * 256);
      for (let c = 0; c < 12; c++) {
        let h = 1 + c * 7 % 6,
          u = 1 + c * 5 % 5,
          f = c * 1.7,
          d = 1 / (c + 1.5);
        for (let p = 0; p < 256; p++)
          for (let b = 0; b < 256; b++) r[p * 256 + b] += Math.sin(2 * Math.PI * (h * b + (c % 2 ? u : -u) * p) / 256 + f) * d
      }
      for (let c = 0; c < 256; c++)
        for (let h = 0; h < 256; h++) {
          let u = r[c * 256 + (h + 1) % 256] - r[c * 256 + (h - 1 + 256) % 256],
            f = r[(c + 1) % 256 * 256 + h] - r[(c - 1 + 256) % 256 * 256 + h],
            d = new C(-u, -f, 1.1).normalize(),
            p = (c * 256 + h) * 4;
          i.data[p] = (d.x * .5 + .5) * 255, i.data[p + 1] = (d.y * .5 + .5) * 255, i.data[p + 2] = (d.z * .5 + .5) * 255, i.data[p + 3] = 255
        }
      n.putImageData(i, 0, 0);
      let a = new es(t);
      a.wrapS = a.wrapT = jn, a.repeat.set(1, 1);
      let o = a.clone();
      o.needsUpdate = !0, this.waterTex = [a, o];
      let l = new Zt({
        color: 871790,
        roughness: .06,
        metalness: 0,
        normalMap: a,
        normalScale: new X(.45, .45),
        clearcoat: 1,
        clearcoatRoughness: .08,
        clearcoatNormalMap: o,
        clearcoatNormalScale: new X(.3, .3)
      });
      return l.name = "water", this.waterMat = l, l
    }
    buildVegetation(e) {
      let t = {};
      e.scene.updateMatrixWorld(!0), e.scene.traverse(u => {
        if (!u.isMesh) return;
        let f = u;
        for (; f.parent && !/^VEG_/.test(f.name);) f = f.parent;
        let d = f.name.replace("VEG_", ""),
          p = u.material;
        /card/.test(p.name) ? (p.alphaTest = .4, p.transparent = !1, p.depthWrite = !0, p.side = Yt, p.alphaToCoverage = !1, p.envMapIntensity = .25, p.roughness = 1) : p.roughness = Math.max(p.roughness ?? .85, .8), p.metalness = 0;
        let b = u.geometry.clone();
        for (let x of Object.keys(b.attributes)) {
          let m = b.attributes[x];
          if (m.array instanceof Float32Array && !m.isInterleavedBufferAttribute) continue;
          let g = new Float32Array(m.count * m.itemSize);
          for (let S = 0; S < m.count; S++)
            for (let v = 0; v < m.itemSize; v++) g[S * m.itemSize + v] = m.getComponent ? m.getComponent(S, v) : [m.getX(S), m.getY(S), m.getZ(S), m.getW(S)][v];
          b.setAttribute(x, new yt(g, m.itemSize))
        }
        b.applyMatrix4(u.matrixWorld), (t[d] = t[d] || []).push({
          geo: b,
          mat: p,
          isTrunk: /bark|palmtrunk/.test(p.name)
        })
      }), this.vegModels = t;
      let n = [];
      for (let u of this.world.trees) n.push({
        x: u.x,
        y: u.y,
        k: u.k === "pine" ? "pino" : "leccio"
      });
      for (let u of this.world.palms || []) n.push({
        x: u.x,
        y: u.y,
        k: "palma",
        h: u.h
      });
      for (let u of this.world.oleanders || []) n.push({
        x: u.x,
        y: u.y,
        k: "oleandro",
        z: u.z,
        s: u.s
      });
      let i = new Map;
      for (let u of n) {
        let f = `${Math.floor(u.x/300)},${Math.floor(u.y/300)}`,
          d = i.get(f);
        d || i.set(f, d = []), d.push(u)
      }
      this.treeCells = [];
      let r = new he,
        a = new Ot,
        o = new C,
        l = new C,
        c = new ye,
        h = new C(0, 1, 0);
      for (let [, u] of i) {
        let f = 0,
          d = 0;
        u.forEach(b => {
          f += b.x / u.length, d += b.y / u.length
        });
        let p = [];
        for (let b of ["pino", "leccio", "palma", "oleandro"]) {
          let x = u.filter(m => m.k === b);
          if (!(!x.length || !t[b]))
            for (let m of t[b]) {
              let g = new Kn(m.geo, m.mat, x.length);
              x.forEach((S, v) => {
                let M = K1(S.x, S.y);
                a.setFromAxisAngle(h, M * 6.283);
                let T = S.z ?? this.groundZ;
                if (b === "palma") {
                  let y = S.h || 10;
                  m.isTrunk ? r.compose(l.set(S.x, T, -S.y), a, o.set(1, y, 1)) : r.compose(l.set(S.x, T + y - 1, -S.y), a, o.set(1, 1, 1))
                } else {
                  let y = b === "oleandro" ? S.s || 1 : .8 + M * .45;
                  r.compose(l.set(S.x, T, -S.y), a, o.set(y, y * (b === "pino" ? .9 + M * .25 : 1), y))
                }
                g.setMatrixAt(v, r), m.isTrunk || g.setColorAt(v, c.setRGB(.7 + M * .25, .75 + M * .25, .65 + M * .2))
              }), g.castShadow = b !== "oleandro", g.userData.cs = b !== "oleandro", g.receiveShadow = !0, g.computeBoundingSphere(), this.scene.add(g), p.push(g)
            }
        }
        this.treeCells.push({
          x: f,
          y: d,
          objs: p
        })
      }
      for (let u of n) u.k !== "oleandro" && (fs(u.x - .35, u.y, u.x + .35, u.y), fs(u.x, u.y - .35, u.x, u.y + .35));
      for (let u of this.world.props || []) fs(u.x - 1.8, u.y, u.x + 1.8, u.y), fs(u.x, u.y - .5, u.x, u.y + .5);
      this.buildFlags()
    }
    buildFlags() {
      this.flags = [];
      let e = document.createElement("canvas");
      e.width = 96, e.height = 64;
      let t = e.getContext("2d");
      ["#009246", "#f1f2f1", "#ce2b37"].forEach((i, r) => {
        t.fillStyle = i, t.fillRect(r * 32, 0, 32, 64)
      });
      let n = new es(e);
      n.colorSpace = Vt;
      for (let i of this.world.flags || []) {
        let r = new Ge(new rn(.06, .1, 13, 8), new Et({
          color: 14540253,
          metalness: .8,
          roughness: .3
        }));
        r.position.set(i.x, this.groundZ + 6.5, -i.y), r.castShadow = !0;
        let a = new Rs(2.7, 1.8, 16, 6);
        a.translate(1.35, 0, 0);
        let o = new Ge(a, new Et({
          map: n,
          side: Yt,
          roughness: .9
        }));
        o.position.set(i.x + .08, this.groundZ + 11.9, -i.y), o.castShadow = !0, o.userData.base = Float32Array.from(a.attributes.position.array), this.scene.add(r, o), this.flags.push(o), fs(i.x - .2, i.y, i.x + .2, i.y)
      }
    }
    buildUmbrellas() {
      let e = this.world.umbrellas;
      if (!e.length) return;
      let t = [
          ["#c8372e", "#f3eee4"],
          ["#2a62a8", "#f3eee4"],
          ["#2c7d4f", "#f3eee4"],
          ["#e0942a", "#f3eee4"],
          ["#1d3557", "#e9c46a"]
        ],
        n = new Ao(1.3, .5, 12, 1, !0);
      n.translate(0, 2.4, 0);
      let i = new rn(.03, .03, 2.4, 5);
      i.translate(0, 1.2, 0);
      let r = new zt(.62, .08, 1.9);
      r.translate(.95, .32, 0);
      let a = new zt(.62, .06, .7);
      a.rotateX(-.9), a.translate(.95, .55, -.85), new zt(.56, .3, 1.7).translate(.95, .15, 0);
      let l = pl([r, a].map(S => S.toNonIndexed())),
        c = t.map(([S, v]) => {
          let M = document.createElement("canvas");
          M.width = 512, M.height = 32;
          let T = M.getContext("2d");
          for (let _ = 0; _ < 12; _++) T.fillStyle = _ % 2 ? v : S, T.fillRect(_ * 512 / 12, 0, 512 / 12 + 1, 32);
          let y = new es(M);
          return y.colorSpace = Vt, new Et({
            map: y,
            side: Yt,
            roughness: .85
          })
        }),
        h = t.map(() => []);
      e.forEach(S => {
        let v = Math.floor((S[1] * .89 + S[0] * .45) / 55);
        h[(v % t.length + t.length) % t.length].push(S)
      });
      let u = new he,
        f = new C,
        d = new Ot().setFromAxisAngle(new C(0, 1, 0), Ve.degToRad(-27)),
        p = new C(1, 1, 1),
        b = new Kn(i, new Et({
          color: 15132390,
          metalness: .6,
          roughness: .4
        }), e.length),
        x = new Kn(l, new Et({
          color: 16777215,
          roughness: .8
        }), e.length),
        m = [16777215, 2777768, 13121326, 2915663].map(S => new ye(S)),
        g = 0;
      h.forEach((S, v) => {
        let M = new Kn(n, c[v], S.length);
        S.forEach((T, y) => {
          u.compose(f.set(T[0], this.groundZ + .07, -T[1]), d, p), M.setMatrixAt(y, u), b.setMatrixAt(g, u), x.setMatrixAt(g, u), x.setColorAt(g, m[v % m.length]), g++
        }), M.castShadow = !0, M.receiveShadow = !0, M.computeBoundingSphere(), this.scene.add(M)
      });
      for (let S of [b, x]) S.castShadow = !0, S.receiveShadow = !0, S.computeBoundingSphere(), this.scene.add(S)
    }
    buildLamps() {
      let e = [];
      for (let g of this.world.roads) {
        if (!["primary", "secondary", "tertiary", "residential", "trunk", "unclassified"].includes(g.t)) continue;
        let S = K1(g.p[0][0], g.p[0][1]) * 28,
          v = 1;
        for (let M = 0; M < g.p.length - 1; M++) {
          let T = g.p[M],
            y = g.p[M + 1],
            _ = Math.hypot(y[0] - T[0], y[1] - T[1]);
          if (_ < .1) continue;
          let A = (y[0] - T[0]) / _,
            w = (y[1] - T[1]) / _;
          for (; S < _;) {
            let P = g.w / 2 + .7,
              D = T[0] + A * S - w * P * v,
              F = T[1] + w * S + A * P * v;
            e.push([D, F, Math.atan2(w * v, -A * v)]), v = -v, S += 26
          }
          S -= _
        }
      }
      this.lampPts = e;
      let t = new rn(.07, .11, 7, 6);
      t.translate(0, 3.5, 0);
      let n = new rn(.05, .05, 1.6, 5);
      n.rotateZ(Math.PI / 2), n.translate(-.75, 6.9, 0);
      let i = new zt(.7, .16, .32);
      i.translate(-1.45, 6.82, 0);
      let r = new zt(.55, .04, .24);
      r.translate(-1.45, 6.72, 0);
      let a = pl([t, n, i].map(g => g.toNonIndexed())),
        o = new Kn(a, new Et({
          color: 2895925,
          roughness: .5,
          metalness: .7
        }), e.length);
      this.bulbMat = new Et({
        color: 2236962,
        emissive: 16763274,
        emissiveIntensity: 0
      });
      let l = new Kn(r, this.bulbMat, e.length),
        c = new he,
        h = new Ot,
        u = new C,
        f = new C(1, 1, 1);
      e.forEach((g, S) => {
        h.setFromAxisAngle(new C(0, 1, 0), g[2]), c.compose(u.set(g[0], this.groundZ, -g[1]), h, f), o.setMatrixAt(S, c), l.setMatrixAt(S, c), fs(g[0] - .15, g[1], g[0] + .15, g[1])
      }), o.castShadow = !0, o.computeBoundingSphere(), l.computeBoundingSphere(), this.scene.add(o, l);
      let d = document.createElement("canvas");
      d.width = d.height = 128;
      let p = d.getContext("2d"),
        b = p.createRadialGradient(64, 64, 0, 64, 64, 64);
      b.addColorStop(0, "rgba(255,200,140,1)"), b.addColorStop(1, "rgba(255,200,140,0)"), p.fillStyle = b, p.fillRect(0, 0, 128, 128), this.poolMat = new Un({
        map: new es(d),
        transparent: !0,
        blending: fr,
        depthWrite: !1,
        opacity: 0,
        fog: !0,
        polygonOffset: !0,
        polygonOffsetFactor: -4
      });
      let x = new Rs(9, 9);
      x.rotateX(-Math.PI / 2);
      let m = new Kn(x, this.poolMat, e.length);
      e.forEach((g, S) => {
        let v = Math.cos(g[2]) * -1.45,
          M = -Math.sin(g[2]) * -1.45;
        c.makeTranslation(g[0] + v, this.groundZ + .32, -g[1] + M), m.setMatrixAt(S, c)
      }), m.computeBoundingSphere(), m.renderOrder = 2, this.scene.add(m)
    }
    buildLandmarks() {
      this.markers = [];
      let e = new Bo(1.2, 0),
        t = new Et({
          color: 16761405,
          emissive: 16752640,
          emissiveIntensity: 1.2,
          roughness: .3,
          metalness: .4
        });
      this.world.landmarks.forEach((n, i) => {
        let r = new Ft,
          a = new Ge(e, t),
          o = new Ge(new ko(2.2, 2.6, 40), new Un({
            color: 16761405,
            transparent: !0,
            opacity: .7,
            side: Yt,
            depthWrite: !1
          }));
        o.rotation.x = -Math.PI / 2, o.position.y = .35;
        let l = ZM(n.name);
        r.add(a, o, l), r.position.copy(QM(n.x, n.y, this.groundZ)), this.scene.add(r), this.markers.push({
          l: n,
          grp: r,
          gem: a,
          lab: l,
          ring: o,
          idx: i
        })
      })
    }
    update(e, t, n) {
      if (this.flags)
        for (let r of this.flags) {
          let a = r.geometry.attributes.position,
            o = r.userData.base;
          for (let l = 0; l < a.count; l++) {
            let c = o[l * 3];
            a.setZ(l, Math.sin(c * 2.2 - e * 5) * .12 * c + Math.sin(c * 4 + e * 7) * .03 * c)
          }
          a.needsUpdate = !0
        }
      if (this.treeCells)
        for (let r of this.treeCells) {
          let a = Math.hypot(r.x - n.x, r.y + n.z),
            o = a < (this.low ? 420 : 650);
          for (let l of r.objs) l.visible = o, l.castShadow = l.userData.cs !== !1 && a < 260
        }
      let i = this.env.night;
      for (let r of this.nightMats) r.emissiveIntensity = i * (r.userData.night || (r.name.startsWith("shop") ? 2.2 : 1.8));
      this.bulbMat && (this.bulbMat.emissiveIntensity = i * 9, this.poolMat.opacity = i * .55), this.waterTex && (this.waterTex[0].offset.set(e * .01, e * .006), this.waterTex[1].offset.set(-e * .007, e * .011));
      for (let r of this.markers) {
        let a = r.grp.position.distanceTo(n);
        r.grp.visible = a < 650, r.gem.position.y = 9 + Math.sin(e * 2 + r.idx) * .35, r.gem.rotation.y = e * 1.2;
        let o = Ve.clamp(a / 80, .8, 6);
        r.lab.scale.set(r.lab.userData.aspect * 1.9 * o, 1.9 * o, 1), r.lab.position.y = 12 + (o - 1) * 1.4, r.ring.material.opacity = .35 + Math.sin(e * 3) * .25
      }
    }
    groundAt(e, t = 3) {
      this._ray || (this._ray = new as, this._ray.firstHitOnly = !0, this._down = new C(0, -1, 0)), this._ray.set(new C(e.x, e.y + t, e.z), this._down), this._ray.far = t + 6;
      let n = this._ray.intersectObjects(this.colliders, !1);
      return n.length ? n[0].point.y : this.groundZ
    }
  };

function ZM(s) {
  let e = document.createElement("canvas"),
    t = e.getContext("2d"),
    n = 44;
  t.font = `700 ${n}px Outfit, system-ui, sans-serif`;
  let i = Math.ceil(t.measureText(s).width) + 60;
  e.width = i, e.height = 84, t.font = `700 ${n}px Outfit, system-ui, sans-serif`, t.fillStyle = "rgba(14,36,58,0.88)", t.beginPath(), t.roundRect(0, 6, i, 72, 34), t.fill(), t.fillStyle = "#ffc23d", t.beginPath(), t.arc(34, 42, 9, 0, 7), t.fill(), t.fillStyle = "#fff", t.textBaseline = "middle", t.fillText(s, 52, 44);
  let r = new es(e);
  r.colorSpace = Vt;
  let a = new bo(new sa({
    map: r,
    depthTest: !0,
    fog: !1,
    transparent: !0
  }));
  return a.userData.aspect = i / 84, a.renderOrder = 10, a
}

function Y1(s) {
  let e = {};
  return s.traverse(t => {
    /mixamorig/i.test(t.name) && (e[t.name] = t)
  }), e
}

function Bp(s, e, t) {
  e.time = t, s.update(0)
}
var Du = null,
  Iu = 1;

function $M(s, e, t) {
  let n = Object.keys(e).filter(u => /(Left|Right)Foot$/.test(u)).map(u => e[u]),
    i = Object.values(e).find(u => /Hips$/.test(u.name));
  if (n.length < 2 || !i) return 0;
  let r = new ri(s),
    a = r.clipAction(t);
  a.play();
  let o = 60,
    l = n.map(() => []);
  for (let u = 0; u <= o; u++) {
    a.time = t.duration * u / o, r.update(0), s.updateMatrixWorld(!0);
    let f = i.getWorldPosition(new C);
    n.forEach((d, p) => {
      let b = d.getWorldPosition(new C);
      l[p].push(b.sub(f))
    })
  }
  r.stopAllAction(), r.uncacheRoot(s);
  let c = 0,
    h = 0;
  for (let u of l) {
    let f = Math.min(...u.map(d => d.y));
    for (let d = 0; d < o; d++)
      if (u[d].y < f + .04 * Iu && u[d + 1].y < f + .04 * Iu) {
        let p = u[d + 1].x - u[d].x,
          b = u[d + 1].z - u[d].z;
        c += Math.hypot(p, b) / (t.duration / o), h++
      }
  }
  return h ? c / h : 0
}

function Lu(s, e) {
  if (Du) return Du;
  let t = s.scene,
    n = e.scene,
    i = Y1(t),
    r = Y1(n),
    a = Object.keys(r).filter(_ => i[_]),
    o = new ri(t),
    l = new ri(n),
    c = _ => _.getWorldQuaternion(new Ot),
    h = s.animations.find(_ => _.name === "TPose"),
    u = e.animations.find(_ => _.name === "TPose"),
    f = {};
  for (let _ of a) f[_] = r[_].quaternion.clone();
  if (h) {
    let _ = o.clipAction(h);
    _.play(), Bp(o, _, 0)
  }
  if (u) {
    let _ = l.clipAction(u);
    _.play(), Bp(l, _, 0)
  }
  t.updateMatrixWorld(!0), n.updateMatrixWorld(!0);
  {
    let _ = Object.values(i).find(w => /Hips$/.test(w.name)).getWorldPosition(new C),
      A = Math.min(...Object.values(i).filter(w => /Foot$/.test(w.name)).map(w => w.getWorldPosition(new C).y));
    Iu = Math.max(.01, _.y - A)
  }
  let d = (_, A, w) => {
    let P = _[A].getWorldPosition(new C);
    return _[w].getWorldPosition(new C).sub(P).normalize().toArray().map(F => +F.toFixed(2))
  };
  window.__rt = {
    srcT: d(i, "mixamorigLeftArm", "mixamorigLeftForeArm"),
    tgtT: d(r, "mixamorigLeftArm", "mixamorigLeftForeArm"),
    srcTup: d(i, "mixamorigHips", "mixamorigHead"),
    tgtTup: d(r, "mixamorigHips", "mixamorigHead"),
    sTracks: h ? h.tracks.length : -1,
    tTracks: u ? u.tracks.length : -1,
    tName0: u ? u.tracks[0].name : "",
    names: a.length
  };
  let p = new C(...window.__rt.srcT).setY(0).normalize(),
    b = new C(...window.__rt.tgtT).setY(0).normalize(),
    x = new Ot().setFromUnitVectors(p, b);
  Math.abs(p.dot(b) + 1) < .001 && x.setFromAxisAngle(new C(0, 1, 0), Math.PI);
  let m = _ => x.clone().multiply(c(_)),
    g = {};
  for (let _ of a) g[_] = m(i[_]).invert().multiply(c(r[_]));
  let S = a.find(_ => /Hips$/.test(_)),
    v = [];
  (function _(A) {
    a.includes(A.name) && v.push(A.name), A.children.forEach(_)
  })(n);
  let M = {};
  for (let _ of v) {
    let A = r[_].parent;
    for (; A && !a.includes(A.name) && A !== n;) A = A.parent;
    M[_] = A && a.includes(A.name) ? A.name : null
  }
  let T = {};
  for (let _ of v) M[_] || (T[_] = r[_].parent.getWorldQuaternion(new Ot));
  o.stopAllAction(), l.stopAllAction(), o.uncacheRoot(t), l.uncacheRoot(n);
  for (let _ of a) r[_].quaternion.copy(f[_]);
  n.updateMatrixWorld(!0);
  let y = 30;
  return Du = s.animations.filter(_ => _.name !== "TPose").map(_ => {
    let A = new ri(t),
      w = A.clipAction(_);
    w.play();
    let P = Math.max(2, Math.round(_.duration * y) + 1),
      D = new Float32Array(P),
      F = {};
    for (let ne of v) F[ne] = new Float32Array(P * 4);
    let I = {};
    for (let ne = 0; ne < P; ne++) {
      let W = Math.min(_.duration, ne / y);
      D[ne] = W, Bp(A, w, W), t.updateMatrixWorld(!0);
      for (let J of v) {
        let ee = m(i[J]).multiply(g[J]);
        I[J] = ee, (M[J] ? I[M[J]] : T[J]).clone().invert().multiply(ee).toArray(F[J], ne * 4)
      }
    }
    A.stopAllAction(), A.uncacheRoot(t);
    let B = $M(t, i, _),
      k = v.map(ne => new vi(`${r[ne].name}.quaternion`, D, F[ne])),
      H = new ss(_.name, _.duration, k);
    return H.userData = {
      speed: B,
      srcHip: Iu
    }, H
  }), Du
}
var Fu = class {
  constructor(e, t, n, i) {
    this.scene = e, this.city = i, this.model = t.scene;
    let r = Lu(n, t),
      a = new ot().setFromObject(this.model),
      o = a.max.y - a.min.y;
    this.model.scale.setScalar(1.68 / o), this.model.traverse(u => {
      u.isMesh && (u.castShadow = !0, u.receiveShadow = !0, u.frustumCulled = !1, u.material && (u.material.roughness = .75, u.material.metalness = 0))
    }), this.model.rotation.y = Math.PI, this.root = new Ft, this.lean = new Ft, this.lean.add(this.model), this.root.add(this.lean), e.add(this.root), this.bones = {}, this.model.traverse(u => {
      u.isBone && (this.bones[u.name.replace(/^mixamorig:?/, "")] = u)
    }), this.mixer = new ri(this.model), this.actions = {};
    for (let u of r) {
      let f = u,
        d = this.mixer.clipAction(u);
      d.play(), d.setEffectiveWeight(0), this.actions[f.name.toLowerCase()] = d
    }
    this.weights = {
      idle: 1,
      walk: 0,
      run: 0
    }, this.model.updateMatrixWorld(!0);
    let l = Object.values(this.bones).find(u => /Hips$/.test(u.name)),
      c = l ? l.getWorldPosition(new C).y - a.min.y * (1.68 / o) : .92,
      h = (u, f) => {
        let d = r.find(b => b.name.toLowerCase() === u),
          p = d && d.userData.speed ? d.userData.speed * c / d.userData.srcHip : f;
        return p > .4 ? p : f
      };
    this.natWalk = h("walk", 1.4), this.natRun = h("run", 4.8), this.turnRate = 0, this.pos = new C, this.heading = 0, this.speed = 0, this.camYaw = 0, this.camPitch = .18, this.camDist = 4.6, this.camPos = new C, this.riding = null, this.stepPhase = 0, this._ray = new as, this._ray.firstHitOnly = !0
  }
  place(e, t, n = 0) {
    this.pos.set(e, this.city.groundZ, -t), this.heading = n, this.camYaw = n, this.camPitch = .12, this.pos.y = this.city.groundAt(this.pos, 2.5), this.camPos.set(e + Math.sin(n) * this.camDist, this.pos.y + 2.2, -t + Math.cos(n) * this.camDist)
  }
  update(e, t) {
    if (this.riding) return;
    let n = t.x,
      i = t.y,
      r = Math.min(1, Math.hypot(n, i)),
      a = this.natWalk,
      o = Math.max(this.natRun, a * 2.6),
      l = r > .05 ? (t.run ? o : a) * r : 0,
      c = l > this.speed ? this.speed < a ? 2.6 : 3.4 : 6;
    this.speed += Math.sign(l - this.speed) * Math.min(Math.abs(l - this.speed), c * e);
    let h = 0;
    if (r > .05) {
      let A = ((this.camYaw + Math.atan2(-n, i) - this.heading + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI,
        w = Ve.lerp(7, 3.2, Math.min(1, this.speed / o));
      h = Ve.clamp(A * 8, -w, w), this.heading += h * e, Math.abs(A) > 1.6 && (this.speed *= Math.exp(-3 * e))
    }
    this.turnRate = Ve.damp(this.turnRate, h, 6, e);
    let u = -Math.sin(this.heading),
      f = -Math.cos(this.heading),
      d = this.pos.x + u * this.speed * e,
      p = this.pos.z + f * this.speed * e,
      [b, x, m] = Hs(d, -p, .32);
    this.pos.x = b, this.pos.z = -x, m > .01 && (this.speed *= Math.exp(-6 * e));
    let g = this.city.groundAt(this.pos, 1.2);
    this.pos.y = Ve.damp(this.pos.y, g, 18, e), this.root.position.copy(this.pos), this.root.rotation.y = this.heading, this.lean.rotation.z = Ve.clamp(this.turnRate * this.speed * .022, -.18, .18), this.lean.rotation.x = Ve.clamp((l - this.speed) * .02, -.06, .08);
    let S = this.speed,
      v = Ve.smoothstep(S, a * 1.25, a * 2.3),
      M = Ve.smoothstep(S, .05, a * .45) * (1 - v),
      T = Math.max(0, 1 - M - v);
    this.weights = {
      idle: T,
      walk: M,
      run: v
    };
    let y = this.actions;
    y.idle && y.idle.setEffectiveWeight(T), y.walk && (y.walk.setEffectiveWeight(M), y.walk.timeScale = Ve.clamp(S / a, .55, 1.6)), y.run && (y.run.setEffectiveWeight(v), y.run.timeScale = Ve.clamp(S / o, .6, 1.35)), y.walk && y.run && M > .01 && v > .01 && (y.run.time = y.walk.time / y.walk.getClip().duration * y.run.getClip().duration), this.mixer.update(e), this.stepPhase += S * e / (S > a * 1.6 ? 1.5 : .75)
  }
  updateCamera(e, t, n) {
    let i = this.riding ? this.riding.group.position.clone().add(new C(0, 1.6, 0)) : this.pos.clone().add(new C(0, 1.55, 0)),
      r = n ?? this.camDist,
      a = Math.cos(this.camPitch),
      o = Math.sin(this.camPitch),
      l = new C(Math.sin(this.camYaw) * a, o, Math.cos(this.camYaw) * a),
      c = new C(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw)),
      h = this.riding ? 0 : .45,
      u = i.clone().addScaledVector(c, h);
    this._ray.set(u, l), this._ray.far = r + .4;
    let f = this._ray.intersectObjects(this.city.colliders, !1),
      d = r;
    f.length && (d = Math.max(.6, f[0].distance - .35));
    let p = u.clone().addScaledVector(l, d);
    p.y = Math.max(p.y, this.city.groundZ + .5), this.camPos.lerp(p, 1 - Math.exp(-(d < this.camPos.distanceTo(u) ? 30 : 10) * t)), e.position.copy(this.camPos), e.lookAt(u.x - l.x * 2, u.y - l.y * 2 + .1, u.z - l.z * 2)
  }
  seat(e) {
    let t = this.bones;
    for (let [o, l] of Object.entries(this.actions)) l.setEffectiveWeight(o === "idle" ? 1 : 0);
    if (!e) return;
    this.actions.idle && (this.actions.idle.time = 0), this.mixer.update(0);
    let n = window.__seat || {
        leg: 1,
        knee: -1,
        arm: 1
      },
      i = new C(1, 0, 0),
      r = new C(0, 0, 1),
      a = (o, l, c) => {
        t[o] && t[o].quaternion.multiply(new Ot().setFromAxisAngle(l, c))
      };
    a("LeftUpLeg", i, 1.45 * n.leg), a("RightUpLeg", i, 1.45 * n.leg), a("LeftLeg", i, 1.3 * n.knee), a("RightLeg", i, 1.3 * n.knee), a("LeftArm", i, .9 * n.arm), a("RightArm", i, .9 * n.arm), a("LeftForeArm", i, .5 * n.arm), a("RightForeArm", i, .5 * n.arm), a("Spine", i, .12)
  }
};

function e_(s, e = 24) {
  return new Oo(s.map(([t, n]) => new X(t, n)), e)
}

function t_(s = 9425860) {
  let e = new Ft,
    t = new Zt({
      color: s,
      roughness: .28,
      metalness: .1,
      clearcoat: 1,
      clearcoatRoughness: .08
    }),
    n = new Et({
      color: 14540253,
      metalness: 1,
      roughness: .18
    }),
    i = new Et({
      color: 1776413,
      roughness: .6
    }),
    r = new Et({
      color: 5913384,
      roughness: .55
    }),
    a = new Et({
      color: 1381653,
      roughness: .9
    }),
    o = new Et({
      color: 16774877,
      emissive: 16773836,
      emissiveIntensity: .2,
      roughness: .1
    }),
    l = new Et({
      color: 9047823,
      emissive: 16719888,
      emissiveIntensity: .2
    }),
    c = (g, S, v, M, T, y = 0, _ = 0, A = 0, w = 1, P = 1, D = 1) => {
      let F = new Ge(g, S);
      return F.position.set(v, M, T), F.rotation.set(y, _, A), F.scale.set(w, P, D), F.castShadow = !0, F.receiveShadow = !0, e.add(F), F
    };
  c(new Cs(.5, 28, 18), t, 0, .52, .45, 0, 0, 0, .62, .62, 1.15), c(new zt(.42, .07, .75, 2, 1, 2), t, 0, .26, -.15), c(new zt(.38, .015, .7), i, 0, .3, -.15);
  let h = new rn(.34, .3, .95, 24, 1, !0, -Math.PI * .42, Math.PI * .84);
  c(h, t, 0, .72, -.5, .18, Math.PI, 0), c(new Cs(.22, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), t, 0, .27, -.72, 0, 0, 0, .8, .8, 1.25), c(new rn(.035, .035, .55, 8), n, 0, .72, -.6, -.25), c(new zt(.62, .08, .12), t, 0, 1.03, -.53), c(new rn(.02, .02, .78, 8), i, 0, 1.04, -.5, 0, 0, Math.PI / 2), c(new rn(.075, .075, .06, 20), n, 0, 1.1, -.6, Math.PI / 2);
  let u = c(new rn(.065, .065, .02, 20), o, 0, 1.1, -.635, Math.PI / 2);
  c(e_([
    [0, 0],
    [.16, 0],
    [.18, .05],
    [.14, .09],
    [0, .1]
  ], 20), r, 0, .83, .32, 0, 0, 0, 1, 1, 2.6);
  let f = c(new zt(.12, .05, .03), l, 0, .78, 1.02),
    d = new zo(.17, .065, 12, 24),
    p = new rn(.11, .11, .08, 16),
    b = new Ft;
  b.position.set(0, .235, -.72), e.add(b);
  let x = new Ft;
  x.position.set(0, .235, .62), e.add(x);
  for (let g of [b, x]) {
    let S = new Ge(d, a);
    S.rotation.y = Math.PI / 2, S.castShadow = !0, g.add(S);
    let v = new Ge(p, n);
    v.rotation.z = Math.PI / 2, g.add(v)
  }
  let m = c(new zt(.36, .2, .04), i, 0, .1, .15);
  return e.userData = {
    front: b,
    rear: x,
    head: u,
    tail: f,
    stand: m,
    glass: o,
    red: l
  }, e
}
var Dl = class {
  constructor(e, t, n, i, r, a) {
    this.city = t, this.group = t_(a), this.group.position.set(n, t.groundZ, -i), this.group.position.y = t.groundAt(this.group.position, 20), this.yaw = r, this.speed = 0, this.steer = 0, this.lean = 0, this.group.rotation.order = "YXZ", this.group.rotation.y = r, this.group.rotation.z = .12, e.add(this.group)
  }
  get mapX() {
    return this.group.position.x
  }
  get mapY() {
    return -this.group.position.z
  }
  drive(e, t, n) {
    let i = t.run ? 19 : 14,
      r = 4.2,
      a = 9,
      o = t.y;
    o > .05 ? this.speed += r * o * e * (1 - this.speed / i) : o < -.05 ? this.speed -= (this.speed > .3 ? a : 2) * -o * e : this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), 1.6 * e), this.speed = Ve.clamp(this.speed, -3, i);
    let l = -t.x * Ve.lerp(.55, .16, Math.min(1, Math.abs(this.speed) / 16));
    this.steer = Ve.damp(this.steer, l, 6, e), this.yaw += this.speed * Math.tan(this.steer) / 1.34 * e;
    let c = this.group.position,
      h = c.x - Math.sin(this.yaw) * this.speed * e,
      u = c.z - Math.cos(this.yaw) * this.speed * e,
      [f, d, p] = Hs(h, -u, .55);
    p > .02 && (this.speed *= Math.max(0, 1 - p * 3)), c.x = f, c.z = -d;
    let b = this.city.groundAt(c, 1);
    c.y = Ve.damp(c.y, b, 14, e), this.lean = Ve.damp(this.lean, this.steer * Math.min(1, Math.abs(this.speed) / 10) * 1.1, 5, e), this.group.rotation.set(0, this.yaw, this.lean);
    let x = this.group.userData,
      m = this.speed * e / .24;
    x.front.rotation.x -= m, x.rear.rotation.x -= m, x.front.rotation.y = this.steer * 1.4, x.stand.visible = !1, x.glass.emissiveIntensity = .4 + n * 6, x.red.emissiveIntensity = .3 + n * 3 + (t.y < -.1 ? 4 : 0)
  }
  park() {
    this.speed = 0, this.steer = 0, this.lean = 0, this.group.rotation.set(0, this.yaw, .12), this.group.userData.stand.visible = !0, this.group.userData.front.rotation.y = 0, this.group.userData.glass.emissiveIntensity = .2
  }
};
var n_ = [15263974, 1908514, 10134443, 7999255, 1195118, 13222576, 4016698, 14066206, 5990256, 16777215, 9379101, 2841996],
  Nu = [{
    name: "utilitaria",
    L: 3.6,
    W: 1.62,
    body: [
      [0, .32],
      [0, .72],
      [.35, .82],
      [.95, .86],
      [1.35, 1.38],
      [2.65, 1.42],
      [3.25, .92],
      [3.6, .82],
      [3.6, .32]
    ],
    glass: [
      [1.15, .9],
      [1.45, 1.32],
      [2.6, 1.36],
      [3.08, .92]
    ],
    wheels: [.68, 2.92],
    r: .29
  }, {
    name: "berlina",
    L: 4.5,
    W: 1.8,
    body: [
      [0, .32],
      [0, .7],
      [.4, .8],
      [1.25, .86],
      [1.8, 1.38],
      [3.35, 1.4],
      [3.95, .95],
      [4.5, .86],
      [4.5, .32]
    ],
    glass: [
      [1.55, .9],
      [1.9, 1.32],
      [3.3, 1.34],
      [3.8, .95]
    ],
    wheels: [.82, 3.62],
    r: .32
  }, {
    name: "suv",
    L: 4.4,
    W: 1.85,
    body: [
      [0, .38],
      [0, .92],
      [.4, 1.02],
      [1.05, 1.08],
      [1.5, 1.66],
      [4.15, 1.68],
      [4.35, 1.1],
      [4.4, .38]
    ],
    glass: [
      [1.3, 1.12],
      [1.62, 1.6],
      [4.05, 1.62],
      [4.22, 1.12]
    ],
    wheels: [.85, 3.55],
    r: .36
  }, {
    name: "furgone",
    L: 5,
    W: 1.95,
    body: [
      [0, .38],
      [0, 1],
      [.3, 1.12],
      [.9, 1.3],
      [1.3, 2.15],
      [5, 2.2],
      [5, .38]
    ],
    glass: [
      [1, 1.32],
      [1.36, 2.05],
      [1.9, 2.07],
      [1.9, 1.32]
    ],
    wheels: [.9, 4.1],
    r: .36
  }];

function J1(s, e, t = .06) {
  let n = new la(s.map(([r, a]) => new X(r, a))),
    i = new Uo(n, {
      depth: e - t * 2,
      bevelEnabled: !0,
      bevelThickness: t,
      bevelSize: t,
      bevelSegments: 3,
      curveSegments: 4
    });
  return i.translate(0, 0, -(e - t * 2) / 2), i
}

function i_(s) {
  let e = J1(s.body, s.W, .08),
    t = s.glass.reduce((c, h) => [c[0] + h[0] / s.glass.length, c[1] + h[1] / s.glass.length], [0, 0]),
    n = J1(s.glass.map(([c, h]) => [t[0] + (c - t[0]) * 1.04, t[1] + (h - t[1]) * 1.06]), s.W + .03, .03),
    i = {
      body: [e],
      glass: [n],
      dark: [],
      light: [],
      tail: []
    },
    r = [];
  for (let c of s.wheels)
    for (let h of [-1, 1]) r.push([c, h * (s.W / 2 - .12)]);
  for (let [c, h] of r) {
    let u = new rn(s.r + .06, s.r + .06, .24, 16, 1, !1, 0, Math.PI);
    u.rotateX(Math.PI / 2), u.rotateZ(Math.PI), u.translate(c, s.r, h * 1.001), i.dark.push(u)
  }
  let a = new zt(.12, .2, s.W - .1);
  a.translate(.02, .42, 0), i.dark.push(a);
  let o = a.clone();
  o.translate(s.L - .04, 0, 0), i.dark.push(o);
  for (let c of [-1, 1]) {
    let h = new zt(.06, .12, .32);
    h.translate(-.01, s.name === "furgone" ? .85 : .7, c * (s.W / 2 - .3)), i.light.push(h);
    let u = new zt(.06, .14, .3);
    u.translate(s.L + .01, s.name === "furgone" ? 1 : .76, c * (s.W / 2 - .25)), i.tail.push(u)
  }
  let l = {};
  for (let c in i)
    if (i[c].length) {
      let h = pl(i[c].map(u => u.index ? u.toNonIndexed() : u));
      h.translate(-s.L / 2, 0, 0), h.rotateY(-Math.PI / 2), l[c] = h
    } return l.wheels = r.map(([c, h]) => ({
    x: h,
    z: c - s.L / 2,
    front: c < s.L / 2
  })), l
}
var Uu = class {
  constructor(e, t, n, i, r) {
    this.scene = e, this.city = n, this.env = i, this.max = r ? 18 : 42, this.buildGraph(t.roads), this.geos = Nu.map(i_), this.glassMat = new Et({
      color: 1120288,
      roughness: .05,
      metalness: .6
    }), this.darkMat = new Et({
      color: 1579291,
      roughness: .7
    }), this.lightMat = new Et({
      color: 16118504,
      emissive: 16774102,
      emissiveIntensity: .2
    }), this.tailMat = new Et({
      color: 7998219,
      emissive: 16718346,
      emissiveIntensity: .2
    }), this.bodyMats = n_.map(a => new Zt({
      color: a,
      roughness: .32,
      metalness: .35,
      clearcoat: 1,
      clearcoatRoughness: .06
    })), this.cars = [], this.tmp = new C, this.wheelGeo = new rn(.32, .32, .22, 20), this.wheelGeo.rotateZ(Math.PI / 2), this.rimGeo = new rn(.2, .2, .12, 12), this.rimGeo.rotateZ(Math.PI / 2), this.tyreMat = new Et({
      color: 1315860,
      roughness: .9
    }), this.rimMat = new Et({
      color: 12106946,
      metalness: .9,
      roughness: .3
    })
  }
  buildGraph(e) {
    let t = r => `${Math.round(r[0]*2)},${Math.round(r[1]*2)}`,
      n = new Map;
    for (let r of e) r.p.forEach((a, o) => {
      let l = t(a);
      n.set(l, (n.get(l) || 0) + (o === 0 || o === r.p.length - 1 ? 2 : 1))
    });
    this.nodes = new Map, this.edges = [];
    let i = r => {
      let a = t(r),
        o = this.nodes.get(a);
      return o || this.nodes.set(a, o = {
        p: r,
        out: []
      }), o
    };
    for (let r of e) {
      let a = [r.p[0]];
      for (let o = 1; o < r.p.length; o++)
        if (a.push(r.p[o]), o === r.p.length - 1 || n.get(t(r.p[o])) >= 2) {
          if (a.length >= 2) {
            let l = {
              pts: a,
              w: r.w,
              a: i(a[0]),
              b: i(a[a.length - 1]),
              cum: [0]
            };
            for (let c = 1; c < a.length; c++) l.cum.push(l.cum[c - 1] + Math.hypot(a[c][0] - a[c - 1][0], a[c][1] - a[c - 1][1]));
            l.len = l.cum[l.cum.length - 1], l.len > 2 && (this.edges.push(l), l.a.out.push(l), l.b.out.push(l))
          }
          a = [r.p[o]]
        }
    }
  }
  sample(e, t, n, i) {
    let r = n > 0 ? t : e.len - t,
      a = 1;
    for (; a < e.cum.length - 1 && e.cum[a] < r;) a++;
    let o = e.pts[a - 1],
      l = e.pts[a],
      c = e.cum[a] - e.cum[a - 1] || 1,
      h = (r - e.cum[a - 1]) / c,
      u = (l[0] - o[0]) / c,
      f = (l[1] - o[1]) / c;
    n < 0 && (u = -u, f = -f);
    let d = Math.min(e.w / 4, 1.8);
    return i.x = o[0] + (l[0] - o[0]) * h + f * d, i.y = o[1] + (l[1] - o[1]) * h - u * d, i.dx = u, i.dy = f, i
  }
  spawn(e, t) {
    for (let n = 0; n < 30; n++) {
      let i = this.edges[Math.random() * this.edges.length | 0],
        r = i.pts[i.pts.length / 2 | 0],
        a = Math.hypot(r[0] - e, r[1] - t);
      if (a < 90 || a > 380) continue;
      let o = Math.random() * Nu.length | 0,
        l = Nu[o === 3 && Math.random() < .6 ? 0 : o],
        c = this.geos[Nu.indexOf(l)],
        h = new Ft,
        u = new Ge(c.body, this.bodyMats[Math.random() * this.bodyMats.length | 0]),
        f = new Ge(c.glass, this.glassMat),
        d = new Ge(c.dark, this.darkMat),
        p = new Ge(c.light, this.lightMat),
        b = new Ge(c.tail, this.tailMat);
      for (let S of [u, f, d]) S.castShadow = !0, S.receiveShadow = !0;
      let x = new Ft;
      x.add(u, f, d, p, b), h.add(x);
      let m = c.wheels.map(S => {
        let v = new Ft;
        v.position.set(S.x, l.r, S.z);
        let M = new Ge(this.wheelGeo, this.tyreMat);
        M.scale.setScalar(l.r / .32), M.castShadow = !0;
        let T = new Ge(this.rimGeo, this.rimMat);
        T.scale.setScalar(l.r / .32), T.position.x = S.x > 0 ? .06 : -.06;
        let y = new Ft;
        return y.add(M, T), v.add(y), h.add(v), {
          pivot: v,
          spin: y,
          front: S.front,
          r: l.r
        }
      });
      this.scene.add(h);
      let g = {
        grp: h,
        bodyG: x,
        wheels: m,
        e: i,
        dir: Math.random() < .5 ? 1 : -1,
        s: Math.random() * i.len,
        v: 0,
        vmax: 8 + Math.random() * 5,
        len: l.L,
        yaw: 0,
        steer: 0,
        pitch: 0,
        roll: 0,
        p: {},
        next: null
      };
      this.sample(g.e, g.s, g.dir, g.p), g.x = g.p.x, g.y = g.p.y, g.yaw = Math.atan2(-g.p.dx, g.p.dy), this.cars.push(g);
      return
    }
  }
  nextOf(e) {
    if (e.next && e.next.from === e.e) return e.next;
    let t = e.dir > 0 ? e.e.b : e.e.a,
      n = t.out.filter(l => l !== e.e);
    n.length || (n = [e.e]);
    let i = this.sample(e.e, e.e.len - .5, e.dir, {}),
      r = n.map(l => {
        let c = l.a === t ? 1 : -1,
          h = this.sample(l, Math.min(6, l.len), c, {});
        return {
          e: l,
          d: c,
          w: 1.2 + (i.dx * h.dx + i.dy * h.dy)
        }
      }),
      a = Math.random() * r.reduce((l, c) => l + c.w, 0),
      o = r[0];
    for (let l of r)
      if (a -= l.w, a <= 0) {
        o = l;
        break
      } return e.next = {
      from: e.e,
      e: o.e,
      dir: o.d,
      node: t
    }, e.next
  }
  ahead(e, t, n) {
    let i = e.s + t;
    if (i <= e.e.len) return this.sample(e.e, i, e.dir, n);
    let r = this.nextOf(e);
    return this.sample(r.e, Math.min(r.e.len, i - e.e.len), r.dir, n)
  }
  update(e, t, n, i) {
    for (; this.cars.length < this.max;) this.spawn(t, n);
    let r = this.env.night;
    this.lightMat.emissiveIntensity = .3 + r * 7, this.tailMat.emissiveIntensity = .3 + r * 3;
    let a = {},
      o = {};
    for (let l = this.cars.length - 1; l >= 0; l--) {
      let c = this.cars[l];
      if (Math.hypot(c.x - t, c.y - n) > 460) {
        this.scene.remove(c.grp), this.cars.splice(l, 1);
        continue
      }
      let h = -Math.sin(c.yaw),
        u = Math.cos(c.yaw),
        f = c.vmax;
      this.ahead(c, 16, o);
      let d = o.dx * h + o.dy * u;
      f = Math.min(f, Ve.lerp(4, c.vmax, Ve.smoothstep(d, .3, .97)));
      let p = (A, w, P, D) => {
        let F = A - c.x,
          I = w - c.y,
          B = F * h + I * u,
          k = Math.abs(F * u - I * h);
        B > 0 && B < 18 && k < D && (f = Math.min(f, Math.max(0, (B - P) * .9)))
      };
      for (let A of i) p(A.x, A.y, 4.5, 2);
      for (let A of this.cars) A !== c && p(A.x, A.y, A.len / 2 + c.len / 2 + 1.5, 1.6);
      let b = c.e.len - c.s;
      if (b < 12) {
        let A = c.dir > 0 ? c.e.b : c.e.a;
        for (let w of this.cars) {
          if (w === c || w.e === c.e || (w.dir > 0 ? w.e.b : w.e.a) !== A) continue;
          let D = w.e.len - w.s;
          D < b - .5 && D < 12 && (f = Math.min(f, Math.max(0, (b - 7) * .8)))
        }
      }
      let x = c.v;
      c.v += Ve.clamp(f - c.v, -6.5 * e, 2.2 * e), c.v = Math.max(0, c.v);
      let m = (c.v - x) / Math.max(e, .001);
      for (c.s += c.v * e; c.s > c.e.len;) {
        let A = this.nextOf(c);
        c.s -= c.e.len, c.e = A.e, c.dir = A.dir, c.next = null
      }
      this.ahead(c, Math.max(3.5, c.v * .7), a);
      let S = Math.atan2(-(a.x - c.x), a.y - c.y) - c.yaw;
      S = ((S + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
      let v = Ve.clamp(S * 1.6, -.6, .6);
      c.steer = Ve.damp(c.steer, v, 6, e);
      let M = c.len * .62;
      c.yaw += c.v * Math.tan(c.steer) / M * e, c.x += -Math.sin(c.yaw) * c.v * e, c.y += Math.cos(c.yaw) * c.v * e, this.sample(c.e, c.s, c.dir, c.p);
      let T = c.p.x - c.x,
        y = c.p.y - c.y;
      Math.hypot(T, y) > 2.5 && (c.x += T * .2, c.y += y * .2), c.grp.position.set(c.x, this.city.groundZ - .15, -c.y), c.grp.rotation.y = c.yaw, c.pitch = Ve.damp(c.pitch, Ve.clamp(-m * .006, -.035, .03), 4, e), c.roll = Ve.damp(c.roll, Ve.clamp(c.v * c.v * Math.tan(c.steer) / M * .004, -.04, .04), 4, e), c.bodyG.rotation.set(c.pitch, 0, c.roll);
      for (let A of c.wheels) A.spin.rotation.x -= c.v * e / A.r, A.pivot.rotation.y = A.front ? c.steer : 0;
      c.p.x = c.x, c.p.y = c.y, c.p.dx = h, c.p.dy = u
    }
  }
  pushOut(e, t, n) {
    for (let i of this.cars) {
      let r = e - i.p.x,
        a = t - i.p.y,
        o = r * i.p.dx + a * i.p.dy,
        l = r * i.p.dy - a * i.p.dx,
        c = i.len / 2 + n,
        h = 1 + n;
      if (Math.abs(o) < c && Math.abs(l) < h) {
        let u = c - Math.abs(o),
          f = h - Math.abs(l);
        if (f < u) {
          let d = Math.sign(l) * f;
          e += i.p.dy * d, t += -i.p.dx * d
        } else {
          let d = Math.sign(o) * u;
          e += i.p.dx * d, t += i.p.dy * d
        }
      }
    }
    return [e, t]
  }
};
var Ou = class {
  constructor(e, t, n, i, r, a) {
    this.scene = e, this.city = n, this.max = a ? 8 : 22, this.base = i.scene;
    let o = new ot().setFromObject(this.base);
    this.scale = 1.66 / (o.max.y - o.min.y), this.walkClip = Lu(r, i).find(l => l.name.toLowerCase() === "walk"), this.paths = [];
    for (let l of t.walks) this.paths.push(l);
    for (let l of t.roads) {
      if (!["residential", "tertiary", "secondary", "living_street"].includes(l.t)) continue;
      let c = l.w / 2 + 1.3;
      for (let h of [1, -1]) {
        let u = [];
        for (let f = 0; f < l.p.length; f++) {
          let d = l.p[Math.max(0, f - 1)],
            p = l.p[Math.min(l.p.length - 1, f + 1)],
            b = Math.hypot(p[0] - d[0], p[1] - d[1]) || 1,
            x = -(p[1] - d[1]) / b,
            m = (p[0] - d[0]) / b;
          u.push([l.p[f][0] + x * c * h, l.p[f][1] + m * c * h])
        }
        this.paths.push(u)
      }
    }
    for (let l of this.paths) {
      l.cum = [0];
      for (let c = 1; c < l.length; c++) l.cum.push(l.cum[c - 1] + Math.hypot(l[c][0] - l[c - 1][0], l[c][1] - l[c - 1][1]));
      l.len = l.cum[l.cum.length - 1]
    }
    this.paths = this.paths.filter(l => l.len > 15), this.peds = [], this.tints = [16777215, 14214399, 16769744, 15138784, 15786239, 16774348].map(l => new ye(l))
  }
  at(e, t, n) {
    let i = 1;
    for (; i < e.cum.length - 1 && e.cum[i] < t;) i++;
    let r = e[i - 1],
      a = e[i],
      o = e.cum[i] - e.cum[i - 1] || 1,
      l = (t - e.cum[i - 1]) / o;
    return n.x = r[0] + (a[0] - r[0]) * l, n.y = r[1] + (a[1] - r[1]) * l, n.dx = (a[0] - r[0]) / o, n.dy = (a[1] - r[1]) / o, n
  }
  spawn(e, t) {
    for (let n = 0; n < 40; n++) {
      let i = this.paths[Math.random() * this.paths.length | 0],
        r = Math.random() * i.len,
        a = this.at(i, r, {}),
        o = Math.hypot(a.x - e, a.y - t);
      if (o < 25 || o > 140) continue;
      let l = Vh(this.base);
      l.scale.setScalar(this.scale);
      let c = this.tints[Math.random() * this.tints.length | 0];
      l.traverse(b => {
        b.isMesh && (b.castShadow = !0, b.frustumCulled = !1, b.material = b.material.clone(), b.material.color.copy(c), b.material.roughness = .8)
      });
      let h = new Ft;
      l.rotation.y = Math.PI, h.add(l), this.scene.add(h);
      let u = new ri(l),
        f = u.clipAction(this.walkClip);
      f.play(), f.time = Math.random() * this.walkClip.duration;
      let d = this.walkClip.userData.speed ? this.walkClip.userData.speed * (.92 * this.scale * 0 + .92) / this.walkClip.userData.srcHip : 1.4,
        p = 1.1 + Math.random() * .35;
      f.timeScale = p / (d > .4 ? d : 1.4), this.peds.push({
        g: h,
        mixer: u,
        p: i,
        s: r,
        dir: Math.random() < .5 ? 1 : -1,
        v: p,
        q: a,
        yaw: 0
      });
      return
    }
  }
  update(e, t, n, i) {
    for (; this.peds.length < this.max;) this.spawn(t, n);
    for (let r = this.peds.length - 1; r >= 0; r--) {
      let a = this.peds[r];
      if (Math.hypot(a.q.x - t, a.q.y - n) > 170) {
        this.scene.remove(a.g), a.mixer.stopAllAction(), this.peds.splice(r, 1);
        continue
      }
      let o = t - a.q.x,
        l = n - a.q.y,
        c = (o * a.q.dx + l * a.q.dy) * a.dir,
        h = c > 0 && c < 1.6 && Math.abs(o * a.q.dy - l * a.q.dx) < .7,
        u = h ? 0 : a.v;
      a.s += u * e * a.dir, (a.s < 0 || a.s > a.p.len) && (a.dir = -a.dir, a.s = Ve.clamp(a.s, 0, a.p.len)), this.at(a.p, a.s, a.q);
      let d = Math.atan2(-a.q.dx * a.dir, a.q.dy * a.dir) - a.yaw;
      d = ((d + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI, a.yaw += d * (1 - Math.exp(-6 * e)), a.g.position.set(a.q.x, this.city.groundZ + .03, -a.q.y), a.g.rotation.y = a.yaw;
      let p = Math.hypot(o, l);
      (p < 80 || (r + (performance.now() / 100 | 0)) % 4 === 0) && a.mixer.update(h ? 0 : e * (p < 80 ? 1 : 4))
    }
  }
};
var Bu = class {
  constructor() {
    this.ctx = null, this.muted = !1
  }
  start() {
    if (this.ctx) return;
    let e = window.AudioContext || window.webkitAudioContext;
    if (!e) return;
    let t = this.ctx = new e;
    this.master = t.createGain(), this.master.gain.value = .8, this.master.connect(t.destination);
    let n = (d, p) => {
        let b = t.createBuffer(1, t.sampleRate * d, t.sampleRate),
          x = b.getChannelData(0),
          m = 0;
        for (let S = 0; S < x.length; S++) {
          let v = Math.random() * 2 - 1;
          p ? (m = (m + .02 * v) / 1.02, x[S] = m * 3.5) : x[S] = v
        }
        let g = t.createBufferSource();
        return g.buffer = b, g.loop = !0, g
      },
      i = n(4, !0),
      r = t.createBiquadFilter();
    r.type = "lowpass", r.frequency.value = 700, this.seaGain = t.createGain(), this.seaGain.gain.value = 0;
    let a = t.createGain();
    a.gain.value = .6;
    let o = t.createOscillator();
    o.frequency.value = .11;
    let l = t.createGain();
    l.gain.value = .4, o.connect(l), l.connect(a.gain), o.start(), i.connect(r), r.connect(a), a.connect(this.seaGain), this.seaGain.connect(this.master), i.start();
    let c = n(3, !0),
      h = t.createBiquadFilter();
    h.type = "lowpass", h.frequency.value = 260, this.cityGain = t.createGain(), this.cityGain.gain.value = .12, c.connect(h), h.connect(this.cityGain), this.cityGain.connect(this.master), c.start(), this.eng = t.createOscillator(), this.eng.type = "sawtooth", this.eng.frequency.value = 40, this.eng2 = t.createOscillator(), this.eng2.type = "square", this.eng2.frequency.value = 80;
    let u = t.createBiquadFilter();
    u.type = "lowpass", u.frequency.value = 900, u.Q.value = 3, this.engF = u, this.engGain = t.createGain(), this.engGain.gain.value = 0;
    let f = t.createGain();
    f.gain.value = .3, this.eng.connect(u), this.eng2.connect(f), f.connect(u), u.connect(this.engGain), this.engGain.connect(this.master), this.eng.start(), this.eng2.start(), this.noiseBuf = n(1, !1).buffer, this.nextGull = 0, this.lastStep = 0
  }
  toggle() {
    return this.muted = !this.muted, this.master && (this.master.gain.value = this.muted ? 0 : .8), this.muted
  }
  gull() {
    let e = this.ctx,
      t = e.currentTime;
    for (let n = 0; n < 2 + (Math.random() * 3 | 0); n++) {
      let i = e.createOscillator(),
        r = e.createGain(),
        a = t + n * .28;
      i.type = "triangle", i.frequency.setValueAtTime(1500 + Math.random() * 300, a), i.frequency.exponentialRampToValueAtTime(820, a + .22), r.gain.setValueAtTime(0, a), r.gain.linearRampToValueAtTime(.05, a + .03), r.gain.exponentialRampToValueAtTime(.001, a + .25), i.connect(r), r.connect(this.master), i.start(a), i.stop(a + .3)
    }
  }
  step(e) {
    let t = this.ctx,
      n = t.createBufferSource(),
      i = t.createBiquadFilter(),
      r = t.createGain(),
      a = t.currentTime;
    n.buffer = this.noiseBuf, i.type = "bandpass", i.frequency.value = 900 + Math.random() * 400, i.Q.value = 1.2, r.gain.setValueAtTime(e, a), r.gain.exponentialRampToValueAtTime(.001, a + .08), n.connect(i), i.connect(r), r.connect(this.master), n.start(a, Math.random() * .5, .1)
  }
  update(e, {
    seaDist: t,
    riding: n,
    speed: i,
    walking: r,
    stepPhase: a,
    night: o
  }) {
    if (!this.ctx || this.muted) return;
    let l = this.ctx.currentTime,
      c = Math.max(0, 1 - t / 260);
    this.seaGain.gain.setTargetAtTime(.05 + c * .55, l, .5), this.cityGain.gain.setTargetAtTime((1 - c) * .12 * (1 - o * .5), l, .5), c > .3 && l > this.nextGull && o < .5 && (this.gull(), this.nextGull = l + 4 + Math.random() * 9);
    let h = 38 + Math.abs(i) * 5.5;
    this.eng.frequency.setTargetAtTime(h, l, .05), this.eng2.frequency.setTargetAtTime(h * 2.02, l, .05), this.engF.frequency.setTargetAtTime(500 + Math.abs(i) * 60, l, .1), this.engGain.gain.setTargetAtTime(n ? .07 + Math.min(.08, Math.abs(i) * .006) : 0, l, .15), r && Math.floor(a) !== this.lastStep && (this.lastStep = Math.floor(a), this.step(.08))
  }
};
var nt = s => document.getElementById(s),
  Wu = matchMedia("(pointer: coarse)").matches || "ontouchstart" in window,
  Wp = new URLSearchParams(location.search),
  Ar = Wu || Wp.has("low"),
  Il = Object.assign({
    city: "viareggio.glb",
    char: "michelle.glb",
    anims: "anims.glb",
    monuments: "monuments.glb",
    veg: "vegetation.glb"
  }, window.ASSETS || {});
document.body.classList.toggle("touch", Wu);
var ms = nt("c"),
  Ei = new zh({
    canvas: ms,
    antialias: !1,
    powerPreference: "high-performance"
  });
Ei.setPixelRatio(Math.min(devicePixelRatio, Ar ? 1.3 : 1.5));
Ei.setSize(innerWidth, innerHeight);
Ei.toneMapping = Wp.has("agx") ? mr : pr;
Ei.shadowMap.enabled = !Ar;
Ei.shadowMap.type = Jc;
var Hi = new ar,
  Rr = new an(62, innerWidth / innerHeight, .25, 9e3),
  zn = new iu(Ei, Hi, Ar),
  ds = null,
  Er = null,
  kp = null,
  Vu = null;
!Ar && !Wp.has("nopost") && (ds = new Kh(Ei), kp = new nu(Hi, Rr, innerWidth, innerHeight), Object.assign(kp.configuration, {
  aoRadius: 2.2,
  distanceFalloff: 1,
  intensity: 2.2,
  halfRes: !0,
  gammaCorrection: !1,
  aoSamples: 12,
  denoiseSamples: 8,
  denoiseRadius: 12
}), ds.addPass(kp), Er = new Ea(new X(innerWidth, innerHeight), .25, .5, .9), ds.addPass(Er), ds.addPass(new Yh), Vu = new wa({
  uniforms: {
    tDiffuse: {
      value: null
    },
    uWarm: {
      value: .5
    },
    uVig: {
      value: .32
    }
  },
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uWarm; uniform float uVig; varying vec2 vUv;
      void main(){
        vec3 c = texture2D(tDiffuse, vUv).rgb;
        float l = dot(c, vec3(0.299,0.587,0.114));
        c = mix(vec3(l), c, 1.16);                                  // saturazione
        c = (c - 0.5) * 1.07 + 0.5;                                 // contrasto
        vec3 warmH = vec3(1.05, 0.99, 0.9), coolS = vec3(0.93, 0.98, 1.06);
        c *= mix(mix(vec3(1.0), coolS, uWarm*0.6), mix(vec3(1.0), warmH, uWarm), smoothstep(0.15, 0.75, l));
        vec2 q = vUv - 0.5; c *= 1.0 - uVig * dot(q, q) * 1.6;
        gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
      }`
}), ds.addPass(Vu));
var qp = {},
  $1 = () => {
    let s = Object.values(qp);
    nt("bar").style.width = Math.round(s.reduce((e, t) => e + t, 0) / 6 * 100) + "%"
  },
  ex = new Wh;
ex.setMeshoptDecoder(zg);
var Ll = (s, e) => new Promise((t, n) => ex.load(s, t, i => {
    i.total && (qp[e] = i.loaded / i.total, $1())
  }, n)),
  s_ = async s => {
    let t = await (await fetch(s)).json();
    return qp.json = 1, $1(), t
  }, fn, un, Xe, Fl, tx, Nl = [], Ke = null, Xp = new Bu;
Promise.all([Ll(Il.city, "city"), Ll(Il.char, "char"), Ll(Il.anims, "anims"), s_("world.json"), Ll(Il.monuments, "mon"), Ll(Il.veg, "veg")]).then(([s, e, t, n, i, r]) => {
  fn = n, X1(fn), un = new Pu(Hi, fn, zn, Ei, Ar), un.setup(s.scene), un.setupMonuments(i.scene), un.buildVegetation(r), un.buildUmbrellas(), un.buildLamps(), un.buildLandmarks(), Xe = new Fu(Hi, e, t, un);
  let a = fn.landmarks.find(f => f.name.includes("Margherita")) || fn.landmarks[0],
    o = Cu(a.x, a.y, 18, 60) || {
      x: a.x,
      y: a.y - 20
    },
    l = Math.atan2(-(a.x - o.x), a.y - o.y);
  Xe.place(o.x, o.y, l);
  let c = o.x + Math.cos(l) * 2.2,
    h = o.y + Math.sin(l) * 2.2;
  Nl.push(new Dl(Hi, un, ...Hs(c, h, .8).slice(0, 2), l + .5, 9425860));
  let u = [13121326, 15853256, 2777768, 9425860, 15254855, 1907997];
  fn.landmarks.forEach((f, d) => {
    if (d % 2) return;
    let p = Cu(f.x, f.y, 10, 40);
    p && Nl.push(new Dl(Hi, un, p.x, p.y, Math.random() * 6.28, u[d % u.length]))
  }), Fl = new Uu(Hi, fn, un, zn, Ar), tx = new Ou(Hi, fn, un, e, t, Ar), l_(), h_(), nt("loading").classList.add("done"), nt("start").hidden = !1
}).catch(s => {
  nt("loadmsg").textContent = "Errore nel caricamento: " + s.message, console.error(s)
});
var hi = {},
  Xa = !1,
  Ws = !1,
  jp = 0,
  xn = {
    id: null,
    ox: 0,
    oy: 0,
    dx: 0,
    dy: 0
  },
  ui = {
    id: null
  },
  zu = !1;

function qu() {
  if (!Wu) try {
    let s = ms.requestPointerLock();
    s && s.catch && s.catch(() => {})
  } catch {}
}
nt("go").addEventListener("click", () => {
  Xa = !0, nt("start").hidden = !0, document.body.classList.add("playing"), Xp.start(), qu()
});
ms.addEventListener("click", () => {
  !Xa || Ws || document.pointerLockElement || qu()
});
document.addEventListener("pointerlockchange", () => document.body.classList.toggle("locked", !!document.pointerLockElement));
var Kp = !1,
  Gp = 0,
  Vp = 0;
ms.addEventListener("mousedown", s => {
  Kp = !0, Gp = s.clientX, Vp = s.clientY
});
addEventListener("mouseup", () => {
  Kp = !1
});
document.addEventListener("mousemove", s => {
  if (!Xe) return;
  let e = 0,
    t = 0;
  document.pointerLockElement === ms ? (e = s.movementX, t = s.movementY) : Kp && (e = s.clientX - Gp, t = s.clientY - Vp, Gp = s.clientX, Vp = s.clientY), (e || t) && (Xe.camYaw -= e * .0025, Xe.camPitch = Ve.clamp(Xe.camPitch + t * .0022, -.35, 1.2), jp = performance.now())
});
addEventListener("wheel", s => {
  Xe && (Xe.camDist = Ve.clamp(Xe.camDist + Math.sign(s.deltaY) * .6, 2.2, 12))
});
addEventListener("keydown", s => {
  hi[s.code] = !0, Xa && (s.code === "KeyE" && ps && !Ws ? Jp(ps.l) : s.code === "KeyF" ? Xu() : s.code === "Escape" && Ws ? sx() : s.code === "KeyM" ? ju() : s.code === "KeyT" && Yp())
});
addEventListener("keyup", s => {
  hi[s.code] = !1
});
var nx = nt("knob"),
  Hu = nt("joy");
ms.addEventListener("touchstart", s => {
  for (let e of s.changedTouches) e.clientX < innerWidth * .45 && xn.id === null ? (xn.id = e.identifier, xn.ox = e.clientX, xn.oy = e.clientY, xn.dx = xn.dy = 0, Hu.style.left = e.clientX + "px", Hu.style.top = e.clientY + "px", Hu.classList.add("on")) : ui.id === null && Object.assign(ui, {
    id: e.identifier,
    x: e.clientX,
    y: e.clientY,
    t0: performance.now(),
    sx: e.clientX,
    sy: e.clientY
  });
  s.preventDefault()
}, {
  passive: !1
});
ms.addEventListener("touchmove", s => {
  for (let e of s.changedTouches)
    if (e.identifier === xn.id) {
      let t = e.clientX - xn.ox,
        n = e.clientY - xn.oy,
        i = Math.hypot(t, n),
        r = 55;
      i > r && (t *= r / i, n *= r / i), xn.dx = t / r, xn.dy = n / r, nx.style.transform = `translate(${t}px,${n}px)`
    } else e.identifier === ui.id && Xe && (Xe.camYaw -= (e.clientX - ui.x) * .006, Xe.camPitch = Ve.clamp(Xe.camPitch + (e.clientY - ui.y) * .005, -.35, 1.2), ui.x = e.clientX, ui.y = e.clientY, jp = performance.now());
  s.preventDefault()
}, {
  passive: !1
});
var ix = s => {
  for (let e of s.changedTouches) e.identifier === xn.id && (xn.id = null, xn.dx = xn.dy = 0, nx.style.transform = "", Hu.classList.remove("on")), e.identifier === ui.id && (performance.now() - ui.t0 < 250 && Math.hypot(e.clientX - ui.sx, e.clientY - ui.sy) < 10 && r_(e.clientX, e.clientY), ui.id = null)
};
ms.addEventListener("touchend", ix);
ms.addEventListener("touchcancel", ix);
nt("runbtn").addEventListener("click", () => {
  zu = !zu, nt("runbtn").classList.toggle("on", zu)
});
nt("actbtn").addEventListener("click", () => {
  Gs || Ke ? Xu() : ps && Jp(ps.l)
});
nt("timebtn").addEventListener("click", Yp);
nt("soundbtn").addEventListener("click", () => {
  let s = Xp.toggle();
  nt("soundbtn").textContent = s ? "Audio: no" : "Audio: s\xEC"
});
var Q1 = new as;

function r_(s, e) {
  if (!un) return;
  Q1.setFromCamera(new X(s / innerWidth * 2 - 1, -e / innerHeight * 2 + 1), Rr);
  let t = un.markers.flatMap(i => [i.gem, i.lab]),
    n = Q1.intersectObjects(t, !1);
  if (n.length) {
    let i = un.markers.find(r => r.gem === n[0].object || r.lab === n[0].object);
    i && Jp(i.l)
  }
}

function a_() {
  let s = 0,
    e = 0;
  return (hi.KeyW || hi.ArrowUp) && (e += 1), (hi.KeyS || hi.ArrowDown) && (e -= 1), (hi.KeyA || hi.ArrowLeft) && (s -= 1), (hi.KeyD || hi.ArrowRight) && (s += 1), xn.id !== null && (s += xn.dx, e -= xn.dy), {
    x: Ve.clamp(s, -1, 1),
    y: Ve.clamp(e, -1, 1),
    run: !!(hi.ShiftLeft || hi.ShiftRight || zu)
  }
}
var Gs = null,
  ps = null;

function Xu() {
  if (Ke) {
    let s = Ke;
    s.park();
    let e = s.mapX - Math.cos(s.yaw) * .9,
      t = s.mapY - Math.sin(s.yaw) * .9,
      [n, i] = Hs(e, t, .35);
    Xe.riding = null, Xe.seat(!1), Xe.place(n, i, s.yaw), Xe.camYaw = s.yaw, Ke = null;
    return
  }
  Gs && (Ke = Gs, Xe.riding = Ke, Xe.seat(!0), Xe.camYaw = Ke.yaw)
}
var zp = [
    [10, "Mattina"],
    [14, "Pomeriggio"],
    [19.6, "Tramonto"],
    [21.4, "Sera"],
    [23.5, "Notte"]
  ],
  ku = 2;

function Yp() {
  ku = (ku + 1) % zp.length, zn.setTime(zp[ku][0], !0), o_(`${zp[ku][1]} \xB7 ${zn.label()}`)
}
var Gu = 0;

function o_(s) {
  let e = nt("toast");
  e.textContent = s, e.hidden = !1, Gu = 2.2
}

function Jp(s) {
  Ws = !0, nt("itit").textContent = s.name, nt("iyear").textContent = s.year || "", nt("iyear").hidden = !s.year, nt("itext").textContent = s.text;
  let e = fn.geo,
    t = e.lat0 + s.y / e.ky,
    n = e.lon0 + s.x / e.kx;
  nt("isv").href = `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${t.toFixed(6)},${n.toFixed(6)}`, nt("info").hidden = !1, document.pointerLockElement && document.exitPointerLock()
}

function sx() {
  nt("info").hidden = !0, Ws = !1, qu()
}
nt("iclose").addEventListener("click", sx);
var Vs, Gi;

function l_() {
  let [s, e, t, n] = fn.bbox, i = 1400;
  Gi = i / Math.max(t - s, n - e), Vs = document.createElement("canvas"), Vs.width = Vs.height = i;
  let r = Vs.getContext("2d");
  r.fillStyle = "#3f86b8", r.fillRect(0, 0, i, i);
  let a = (l, c) => [(l - s) * Gi, (n - c) * Gi],
    o = l => {
      r.beginPath(), l.forEach((c, h) => {
        let [u, f] = a(c[0], c[1]);
        h ? r.lineTo(u, f) : r.moveTo(u, f)
      }), r.closePath()
    };
  r.fillStyle = "#ece4d0";
  for (let l of fn.walls) o(l), r.fill("evenodd");
  r.strokeStyle = "#ffffff", r.lineCap = "round";
  for (let l of fn.roads) r.lineWidth = Math.max(1.5, l.w * Gi), r.beginPath(), l.p.forEach((c, h) => {
    let [u, f] = a(c[0], c[1]);
    h ? r.lineTo(u, f) : r.moveTo(u, f)
  }), r.stroke();
  r.fillStyle = "#d4927a";
  for (let l of fn.buildings) o(l), r.fill();
  r.fillStyle = "#4f8a45";
  for (let l of fn.trees) {
    let [c, h] = a(l.x, l.y);
    r.fillRect(c - 1, h - 1, 2.2, 2.2)
  }
}

function c_() {
  let s = nt("mini"),
    e = s.getContext("2d"),
    t = document.body.classList.contains("mapopen"),
    n = s.clientWidth * devicePixelRatio,
    i = s.clientHeight * devicePixelRatio;
  (s.width !== n || s.height !== i) && (s.width = n, s.height = i);
  let [r, , , a] = fn.bbox, o = Ke ? {
    x: Ke.mapX,
    y: Ke.mapY
  } : {
    x: Xe.pos.x,
    y: -Xe.pos.z
  }, l = (o.x - r) * Gi, c = (a - o.y) * Gi;
  e.save(), e.clearRect(0, 0, n, i);
  let h;
  if (t) {
    let d = Math.min(n, i) / Vs.width;
    e.translate((n - Vs.width * d) / 2, (i - Vs.height * d) / 2), e.scale(d, d), h = 1 / d
  } else {
    let d = 1.8 * devicePixelRatio;
    e.translate(n / 2, i / 2), e.scale(d, d), e.translate(-l, -c), h = 1 / d
  }
  e.drawImage(Vs, 0, 0);
  for (let d of un.markers) {
    let p = (d.l.x - r) * Gi,
      b = (a - d.l.y) * Gi;
    e.fillStyle = "#ffc23d", e.strokeStyle = "#5a3a00", e.lineWidth = 2 * h, e.beginPath(), e.arc(p, b, 6 * h * devicePixelRatio, 0, 7), e.fill(), e.stroke()
  }
  e.fillStyle = "#8fd3c4";
  for (let d of Nl)
    if (d !== Ke) {
      let p = (d.mapX - r) * Gi,
        b = (a - d.mapY) * Gi;
      e.fillRect(p - 3 * h, b - 3 * h, 6 * h, 6 * h)
    } let u = Ke ? Ke.yaw : Xe.heading;
  e.translate(l, c), e.rotate(-u);
  let f = 9 * h * devicePixelRatio;
  e.fillStyle = "#e8322b", e.strokeStyle = "#fff", e.lineWidth = 2 * h * devicePixelRatio, e.beginPath(), e.moveTo(0, -f * 1.3), e.lineTo(f * .8, f), e.lineTo(0, f * .45), e.lineTo(-f * .8, f), e.closePath(), e.fill(), e.stroke(), e.restore()
}

function ju(s) {
  let e = s ?? !document.body.classList.contains("mapopen");
  document.body.classList.toggle("mapopen", e), nt("tp").hidden = !e, e && document.pointerLockElement && document.exitPointerLock(), !e && !Ws && qu()
}
nt("mapbtn").addEventListener("click", () => ju());
nt("mapclose").addEventListener("click", () => ju(!1));
var Z1 = s => String(s).replace(/[&<>"']/g, e => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
})[e]);

function h_() {
  nt("tplist").innerHTML = fn.landmarks.map((s, e) => `<button data-i="${e}"><span>${Z1(s.name)}</span>${s.year?`<small>${Z1(s.year)}</small>`:""}</button>`).join(""), nt("tplist").addEventListener("click", s => {
    let e = s.target.closest("button");
    if (!e) return;
    let t = fn.landmarks[+e.dataset.i];
    Ke && Xu();
    let n = Cu(t.x, t.y);
    n && Xe.place(n.x, n.y, Math.atan2(-(t.x - n.x), t.y - n.y)), ju(!1)
  })
}

function u_(s, e) {
  let t = 1e9,
    n = fn.coast;
  if (!n) return 500;
  for (let i = 0; i < n.length; i += 2) {
    let r = Math.hypot(n[i] - s, n[i + 1] - e);
    r < t && (t = r)
  }
  return t
}
var Hp = new ur,
  f_ = 0;

function rx() {
  requestAnimationFrame(rx), Hp.update();
  let s = Math.min(.05, Hp.getDelta()),
    e = Hp.getElapsed();
  if (fn && Xe) {
    let t = Xa && !Ws ? a_() : {
      x: 0,
      y: 0,
      run: !1
    };
    zn.setTime(zn.hours + s / 240);
    let n;
    if (Ke) {
      Ke.drive(s, t, zn.night);
      let [a, o] = Fl.pushOut(Ke.mapX, Ke.mapY, .7);
      Math.hypot(a - Ke.mapX, o - Ke.mapY) > .01 && (Ke.speed *= .5, Ke.group.position.x = a, Ke.group.position.z = -o);
      let l = new C(0, .02, .22).applyEuler(Ke.group.rotation).add(Ke.group.position);
      if (Xe.root.position.copy(l), Xe.root.rotation.set(0, Ke.yaw, Ke.lean), Xe.pos.copy(Ke.group.position), performance.now() - jp > 1500 && Math.abs(Ke.speed) > 1) {
        let c = Ke.yaw - Xe.camYaw;
        c = ((c + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI, Xe.camYaw += c * (1 - Math.exp(-2.5 * s))
      }
      n = {
        x: Ke.mapX,
        y: Ke.mapY
      }
    } else {
      Xe.update(s, t);
      let [a, o] = Fl.pushOut(Xe.pos.x, -Xe.pos.z, .35);
      Xe.pos.x = a, Xe.pos.z = -o, Xe.root.position.x = a, Xe.root.position.z = -o, n = {
        x: Xe.pos.x,
        y: -Xe.pos.z
      }
    }
    if (Xe.updateCamera(Rr, s, Ke ? Math.max(5.2, Xe.camDist) : void 0), zn.follow(Xe.pos), un.update(e, s, Xe.pos), Fl.update(s, n.x, n.y, [n]), tx.update(s, n.x, n.y), Gs = null, !Ke)
      for (let a of Nl) Math.hypot(a.mapX - n.x, a.mapY - n.y) < 2.6 && (Gs = a);
    ps = null;
    let i = 28;
    for (let a of un.markers) {
      let o = Math.hypot(a.l.x - n.x, a.l.y - n.y);
      o < i && (i = o, ps = a)
    }
    let r = Ke ? ["F", "Scendi dalla Vespa"] : Gs ? ["F", "Sali sulla Vespa"] : ps ? ["E", ps.l.name] : null;
    nt("interact").hidden = !(r && Xa && !Ws), r && (nt("ikey").textContent = r[0], nt("iname").textContent = r[1]), nt("actbtn").hidden = !(Wu && Xa && (Ke || Gs || ps)), nt("actbtn").textContent = Ke ? "Scendi" : Gs ? "Vespa" : "Storia", nt("clock").textContent = zn.label(), nt("speed").hidden = !Ke, Ke && (nt("speed").textContent = `${Math.round(Math.abs(Ke.speed)*3.6)} km/h`), Gu > 0 && (Gu -= s, Gu <= 0 && (nt("toast").hidden = !0)), Xp.update(s, {
      seaDist: u_(n.x, n.y),
      riding: !!Ke,
      speed: Ke ? Ke.speed : 0,
      walking: !Ke && Xe.speed > .5,
      stepPhase: Xe.stepPhase,
      night: zn.night
    }), Vu && (Vu.uniforms.uWarm.value = .25 + zn.day * .35), Er && (Er.enabled = zn.night > .25, Er.strength = .12 + zn.night * .5, Er.threshold = Ve.lerp(9, .95, zn.night), Er.radius = .45), (f_++ & 1) === 0 && c_()
  }
  ds ? ds.render() : Ei.render(Hi, Rr)
}
rx();
addEventListener("resize", () => {
  Rr.aspect = innerWidth / innerHeight, Rr.updateProjectionMatrix(), Ei.setSize(innerWidth, innerHeight), ds && ds.setSize(innerWidth, innerHeight)
});
window.__v = {
  get city() {
    return un
  },
  renderer: Ei,
  scene: Hi,
  camera: Rr,
  get player() {
    return Xe
  },
  env: zn,
  toggleVespa: Xu,
  get vespas() {
    return Nl
  },
  cycleTime: Yp,
  get traffic() {
    return Fl
  }
};