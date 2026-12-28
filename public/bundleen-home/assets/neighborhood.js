/**
 * @license
 * Copyright 2010-2026 Three.js Authors
 * SPDX-License-Identifier: MIT
 */ const Yt = "srgb",
  yr = "srgb-linear",
  Tr = "linear",
  ot = "srgb";
const Is = "300 es";
function _o(i) {
  for (let e = i.length - 1; e >= 0; --e) if (i[e] >= 65535) return !0;
  return !1;
}
function ki(i) {
  return document.createElementNS("http://www.w3.org/1999/xhtml", i);
}
function xo() {
  const i = ki("canvas");
  return ((i.style.display = "block"), i);
}
const Us = {};
function Fs(...i) {
  const e = "THREE." + i.shift();
  console.log(e, ...i);
}
function Ua(i) {
  const e = i[0];
  if (typeof e == "string" && e.startsWith("TSL:")) {
    const t = i[1];
    t && t.isStackTrace
      ? (i[0] += " " + t.getLocation())
      : (i[1] =
          'Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.');
  }
  return i;
}
function Fe(...i) {
  i = Ua(i);
  const e = "THREE." + i.shift();
  {
    const t = i[0];
    t && t.isStackTrace ? console.warn(t.getError(e)) : console.warn(e, ...i);
  }
}
function st(...i) {
  i = Ua(i);
  const e = "THREE." + i.shift();
  {
    const t = i[0];
    t && t.isStackTrace ? console.error(t.getError(e)) : console.error(e, ...i);
  }
}
function Sr(...i) {
  const e = i.join(" ");
  e in Us || ((Us[e] = !0), Fe(...i));
}
function vo(i, e, t) {
  return new Promise(function (n, r) {
    function s() {
      switch (i.clientWaitSync(e, i.SYNC_FLUSH_COMMANDS_BIT, 0)) {
        case i.WAIT_FAILED:
          r();
          break;
        case i.TIMEOUT_EXPIRED:
          setTimeout(s, t);
          break;
        default:
          n();
      }
    }
    setTimeout(s, t);
  });
}
const Mo = { 0: 0, 2: 6, 4: 4, 3: 5, 1: 1, 6: 2, 7: 7, 5: 3 };
class qn {
  addEventListener(e, t) {
    this._listeners === void 0 && (this._listeners = {});
    const n = this._listeners;
    (n[e] === void 0 && (n[e] = []), n[e].indexOf(t) === -1 && n[e].push(t));
  }
  hasEventListener(e, t) {
    const n = this._listeners;
    return n === void 0 ? !1 : n[e] !== void 0 && n[e].indexOf(t) !== -1;
  }
  removeEventListener(e, t) {
    const n = this._listeners;
    if (n === void 0) return;
    const r = n[e];
    if (r !== void 0) {
      const s = r.indexOf(t);
      s !== -1 && r.splice(s, 1);
    }
  }
  dispatchEvent(e) {
    const t = this._listeners;
    if (t === void 0) return;
    const n = t[e.type];
    if (n !== void 0) {
      e.target = this;
      const r = n.slice(0);
      for (let s = 0, a = r.length; s < a; s++) r[s].call(this, e);
      e.target = null;
    }
  }
}
const Ft = [
  "00",
  "01",
  "02",
  "03",
  "04",
  "05",
  "06",
  "07",
  "08",
  "09",
  "0a",
  "0b",
  "0c",
  "0d",
  "0e",
  "0f",
  "10",
  "11",
  "12",
  "13",
  "14",
  "15",
  "16",
  "17",
  "18",
  "19",
  "1a",
  "1b",
  "1c",
  "1d",
  "1e",
  "1f",
  "20",
  "21",
  "22",
  "23",
  "24",
  "25",
  "26",
  "27",
  "28",
  "29",
  "2a",
  "2b",
  "2c",
  "2d",
  "2e",
  "2f",
  "30",
  "31",
  "32",
  "33",
  "34",
  "35",
  "36",
  "37",
  "38",
  "39",
  "3a",
  "3b",
  "3c",
  "3d",
  "3e",
  "3f",
  "40",
  "41",
  "42",
  "43",
  "44",
  "45",
  "46",
  "47",
  "48",
  "49",
  "4a",
  "4b",
  "4c",
  "4d",
  "4e",
  "4f",
  "50",
  "51",
  "52",
  "53",
  "54",
  "55",
  "56",
  "57",
  "58",
  "59",
  "5a",
  "5b",
  "5c",
  "5d",
  "5e",
  "5f",
  "60",
  "61",
  "62",
  "63",
  "64",
  "65",
  "66",
  "67",
  "68",
  "69",
  "6a",
  "6b",
  "6c",
  "6d",
  "6e",
  "6f",
  "70",
  "71",
  "72",
  "73",
  "74",
  "75",
  "76",
  "77",
  "78",
  "79",
  "7a",
  "7b",
  "7c",
  "7d",
  "7e",
  "7f",
  "80",
  "81",
  "82",
  "83",
  "84",
  "85",
  "86",
  "87",
  "88",
  "89",
  "8a",
  "8b",
  "8c",
  "8d",
  "8e",
  "8f",
  "90",
  "91",
  "92",
  "93",
  "94",
  "95",
  "96",
  "97",
  "98",
  "99",
  "9a",
  "9b",
  "9c",
  "9d",
  "9e",
  "9f",
  "a0",
  "a1",
  "a2",
  "a3",
  "a4",
  "a5",
  "a6",
  "a7",
  "a8",
  "a9",
  "aa",
  "ab",
  "ac",
  "ad",
  "ae",
  "af",
  "b0",
  "b1",
  "b2",
  "b3",
  "b4",
  "b5",
  "b6",
  "b7",
  "b8",
  "b9",
  "ba",
  "bb",
  "bc",
  "bd",
  "be",
  "bf",
  "c0",
  "c1",
  "c2",
  "c3",
  "c4",
  "c5",
  "c6",
  "c7",
  "c8",
  "c9",
  "ca",
  "cb",
  "cc",
  "cd",
  "ce",
  "cf",
  "d0",
  "d1",
  "d2",
  "d3",
  "d4",
  "d5",
  "d6",
  "d7",
  "d8",
  "d9",
  "da",
  "db",
  "dc",
  "dd",
  "de",
  "df",
  "e0",
  "e1",
  "e2",
  "e3",
  "e4",
  "e5",
  "e6",
  "e7",
  "e8",
  "e9",
  "ea",
  "eb",
  "ec",
  "ed",
  "ee",
  "ef",
  "f0",
  "f1",
  "f2",
  "f3",
  "f4",
  "f5",
  "f6",
  "f7",
  "f8",
  "f9",
  "fa",
  "fb",
  "fc",
  "fd",
  "fe",
  "ff",
];
let Os = 1234567;
const Gi = Math.PI / 180,
  Wi = 180 / Math.PI;
function Mi() {
  const i = (Math.random() * 4294967295) | 0,
    e = (Math.random() * 4294967295) | 0,
    t = (Math.random() * 4294967295) | 0,
    n = (Math.random() * 4294967295) | 0;
  return (
    Ft[i & 255] +
    Ft[(i >> 8) & 255] +
    Ft[(i >> 16) & 255] +
    Ft[(i >> 24) & 255] +
    "-" +
    Ft[e & 255] +
    Ft[(e >> 8) & 255] +
    "-" +
    Ft[((e >> 16) & 15) | 64] +
    Ft[(e >> 24) & 255] +
    "-" +
    Ft[(t & 63) | 128] +
    Ft[(t >> 8) & 255] +
    "-" +
    Ft[(t >> 16) & 255] +
    Ft[(t >> 24) & 255] +
    Ft[n & 255] +
    Ft[(n >> 8) & 255] +
    Ft[(n >> 16) & 255] +
    Ft[(n >> 24) & 255]
  ).toLowerCase();
}
function Je(i, e, t) {
  return Math.max(e, Math.min(t, i));
}
function us(i, e) {
  return ((i % e) + e) % e;
}
function So(i, e, t, n, r) {
  return n + ((i - e) * (r - n)) / (t - e);
}
function Eo(i, e, t) {
  return i !== e ? (t - i) / (e - i) : 0;
}
function zi(i, e, t) {
  return (1 - t) * i + t * e;
}
function yo(i, e, t, n) {
  return zi(i, e, 1 - Math.exp(-t * n));
}
function To(i, e = 1) {
  return e - Math.abs(us(i, e * 2) - e);
}
function Ao(i, e, t) {
  return i <= e
    ? 0
    : i >= t
      ? 1
      : ((i = (i - e) / (t - e)), i * i * (3 - 2 * i));
}
function bo(i, e, t) {
  return i <= e
    ? 0
    : i >= t
      ? 1
      : ((i = (i - e) / (t - e)), i * i * i * (i * (i * 6 - 15) + 10));
}
function Ro(i, e) {
  return i + Math.floor(Math.random() * (e - i + 1));
}
function wo(i, e) {
  return i + Math.random() * (e - i);
}
function Co(i) {
  return i * (0.5 - Math.random());
}
function Po(i) {
  i !== void 0 && (Os = i);
  let e = (Os += 1831565813);
  return (
    (e = Math.imul(e ^ (e >>> 15), e | 1)),
    (e ^= e + Math.imul(e ^ (e >>> 7), e | 61)),
    ((e ^ (e >>> 14)) >>> 0) / 4294967296
  );
}
function Lo(i) {
  return i * Gi;
}
function Do(i) {
  return i * Wi;
}
function No(i) {
  return i > 0 && Number.isInteger(i) && 2 ** Math.round(Math.log2(i)) === i;
}
function Io(i) {
  return Math.pow(2, Math.ceil(Math.log(i) / Math.LN2));
}
function Fa(i) {
  return Math.pow(2, Math.floor(Math.log(i) / Math.LN2));
}
function Uo(i, e, t, n, r) {
  const s = Math.cos,
    a = Math.sin,
    o = s(t / 2),
    c = a(t / 2),
    l = s((e + n) / 2),
    u = a((e + n) / 2),
    d = s((e - n) / 2),
    h = a((e - n) / 2),
    f = s((n - e) / 2),
    _ = a((n - e) / 2);
  switch (r) {
    case "XYX":
      i.set(o * u, c * d, c * h, o * l);
      break;
    case "YZY":
      i.set(c * h, o * u, c * d, o * l);
      break;
    case "ZXZ":
      i.set(c * d, c * h, o * u, o * l);
      break;
    case "XZX":
      i.set(o * u, c * _, c * f, o * l);
      break;
    case "YXY":
      i.set(c * f, o * u, c * _, o * l);
      break;
    case "ZYZ":
      i.set(c * _, c * f, o * u, o * l);
      break;
    default:
      Fe(
        "MathUtils: .setQuaternionFromProperEuler() encountered an unknown order: " +
          r,
      );
  }
}
function hs(i) {
  switch (i.constructor) {
    case Uint32Array:
      return 4294967295;
    case Uint16Array:
      return 65535;
    case Uint8Array:
    case Uint8ClampedArray:
      return 255;
    case Int32Array:
      return 2147483647;
    case Int16Array:
      return 32767;
    case Int8Array:
      return 127;
    default:
      return;
  }
}
function Oa(i, e) {
  if (e.constructor === Float32Array) return i;
  const t = hs(e);
  if (t === void 0) throw new Error("THREE.MathUtils: Invalid component type.");
  return Math.max(i / t, -1);
}
function Ba(i, e) {
  if (e.constructor === Float32Array) return i;
  const t = hs(e);
  if (t === void 0) throw new Error("THREE.MathUtils: Invalid component type.");
  return Math.round(i * t);
}
const Nt = {
    DEG2RAD: Gi,
    RAD2DEG: Wi,
    generateUUID: Mi,
    clamp: Je,
    euclideanModulo: us,
    mapLinear: So,
    inverseLerp: Eo,
    lerp: zi,
    damp: yo,
    pingpong: To,
    smoothstep: Ao,
    smootherstep: bo,
    randInt: Ro,
    randFloat: wo,
    randFloatSpread: Co,
    seededRandom: Po,
    degToRad: Lo,
    radToDeg: Do,
    isPowerOfTwo: No,
    ceilPowerOfTwo: Io,
    floorPowerOfTwo: Fa,
    setQuaternionFromProperEuler: Uo,
    normalize: Ba,
    denormalize: Oa,
  },
  Rs = class Rs {
    constructor(e = 0, t = 0) {
      ((this.x = e), (this.y = t));
    }
    get width() {
      return this.x;
    }
    set width(e) {
      this.x = e;
    }
    get height() {
      return this.y;
    }
    set height(e) {
      this.y = e;
    }
    set(e, t) {
      return ((this.x = e), (this.y = t), this);
    }
    setScalar(e) {
      return ((this.x = e), (this.y = e), this);
    }
    setX(e) {
      return ((this.x = e), this);
    }
    setY(e) {
      return ((this.y = e), this);
    }
    setComponent(e, t) {
      switch (e) {
        case 0:
          this.x = t;
          break;
        case 1:
          this.y = t;
          break;
        default:
          throw new Error("THREE.Vector2: index is out of range: " + e);
      }
      return this;
    }
    getComponent(e) {
      switch (e) {
        case 0:
          return this.x;
        case 1:
          return this.y;
        default:
          throw new Error("THREE.Vector2: index is out of range: " + e);
      }
    }
    clone() {
      return new this.constructor(this.x, this.y);
    }
    copy(e) {
      return ((this.x = e.x), (this.y = e.y), this);
    }
    add(e) {
      return ((this.x += e.x), (this.y += e.y), this);
    }
    addScalar(e) {
      return ((this.x += e), (this.y += e), this);
    }
    addVectors(e, t) {
      return ((this.x = e.x + t.x), (this.y = e.y + t.y), this);
    }
    addScaledVector(e, t) {
      return ((this.x += e.x * t), (this.y += e.y * t), this);
    }
    sub(e) {
      return ((this.x -= e.x), (this.y -= e.y), this);
    }
    subScalar(e) {
      return ((this.x -= e), (this.y -= e), this);
    }
    subVectors(e, t) {
      return ((this.x = e.x - t.x), (this.y = e.y - t.y), this);
    }
    multiply(e) {
      return ((this.x *= e.x), (this.y *= e.y), this);
    }
    multiplyScalar(e) {
      return ((this.x *= e), (this.y *= e), this);
    }
    divide(e) {
      return ((this.x /= e.x), (this.y /= e.y), this);
    }
    divideScalar(e) {
      return this.multiplyScalar(1 / e);
    }
    applyMatrix3(e) {
      const t = this.x,
        n = this.y,
        r = e.elements;
      return (
        (this.x = r[0] * t + r[3] * n + r[6]),
        (this.y = r[1] * t + r[4] * n + r[7]),
        this
      );
    }
    min(e) {
      return (
        (this.x = Math.min(this.x, e.x)),
        (this.y = Math.min(this.y, e.y)),
        this
      );
    }
    max(e) {
      return (
        (this.x = Math.max(this.x, e.x)),
        (this.y = Math.max(this.y, e.y)),
        this
      );
    }
    clamp(e, t) {
      return (
        (this.x = Je(this.x, e.x, t.x)),
        (this.y = Je(this.y, e.y, t.y)),
        this
      );
    }
    clampScalar(e, t) {
      return ((this.x = Je(this.x, e, t)), (this.y = Je(this.y, e, t)), this);
    }
    clampLength(e, t) {
      const n = this.length();
      return this.divideScalar(n || 1).multiplyScalar(Je(n, e, t));
    }
    floor() {
      return (
        (this.x = Math.floor(this.x)),
        (this.y = Math.floor(this.y)),
        this
      );
    }
    ceil() {
      return ((this.x = Math.ceil(this.x)), (this.y = Math.ceil(this.y)), this);
    }
    round() {
      return (
        (this.x = Math.round(this.x)),
        (this.y = Math.round(this.y)),
        this
      );
    }
    roundToZero() {
      return (
        (this.x = Math.trunc(this.x)),
        (this.y = Math.trunc(this.y)),
        this
      );
    }
    negate() {
      return ((this.x = -this.x), (this.y = -this.y), this);
    }
    dot(e) {
      return this.x * e.x + this.y * e.y;
    }
    cross(e) {
      return this.x * e.y - this.y * e.x;
    }
    lengthSq() {
      return this.x * this.x + this.y * this.y;
    }
    length() {
      return Math.sqrt(this.x * this.x + this.y * this.y);
    }
    manhattanLength() {
      return Math.abs(this.x) + Math.abs(this.y);
    }
    normalize() {
      return this.divideScalar(this.length() || 1);
    }
    angle() {
      return Math.atan2(-this.y, -this.x) + Math.PI;
    }
    angleTo(e) {
      const t = Math.sqrt(this.lengthSq() * e.lengthSq());
      if (t === 0) return Math.PI / 2;
      const n = this.dot(e) / t;
      return Math.acos(Je(n, -1, 1));
    }
    distanceTo(e) {
      return Math.sqrt(this.distanceToSquared(e));
    }
    distanceToSquared(e) {
      const t = this.x - e.x,
        n = this.y - e.y;
      return t * t + n * n;
    }
    manhattanDistanceTo(e) {
      return Math.abs(this.x - e.x) + Math.abs(this.y - e.y);
    }
    setLength(e) {
      return this.normalize().multiplyScalar(e);
    }
    lerp(e, t) {
      return (
        (this.x += (e.x - this.x) * t),
        (this.y += (e.y - this.y) * t),
        this
      );
    }
    lerpVectors(e, t, n) {
      return (
        (this.x = e.x + (t.x - e.x) * n),
        (this.y = e.y + (t.y - e.y) * n),
        this
      );
    }
    equals(e) {
      return e.x === this.x && e.y === this.y;
    }
    fromArray(e, t = 0) {
      return ((this.x = e[t]), (this.y = e[t + 1]), this);
    }
    toArray(e = [], t = 0) {
      return ((e[t] = this.x), (e[t + 1] = this.y), e);
    }
    fromBufferAttribute(e, t) {
      return ((this.x = e.getX(t)), (this.y = e.getY(t)), this);
    }
    rotateAround(e, t) {
      const n = Math.cos(t),
        r = Math.sin(t),
        s = this.x - e.x,
        a = this.y - e.y;
      return (
        (this.x = s * n - a * r + e.x),
        (this.y = s * r + a * n + e.y),
        this
      );
    }
    random() {
      return ((this.x = Math.random()), (this.y = Math.random()), this);
    }
    *[Symbol.iterator]() {
      (yield this.x, yield this.y);
    }
  };
Rs.prototype.isVector2 = !0;
let Pe = Rs;
class Si {
  constructor(e = 0, t = 0, n = 0, r = 1) {
    ((this.isQuaternion = !0),
      (this._x = e),
      (this._y = t),
      (this._z = n),
      (this._w = r));
  }
  static slerpFlat(e, t, n, r, s, a, o) {
    let c = n[r + 0],
      l = n[r + 1],
      u = n[r + 2],
      d = n[r + 3],
      h = s[a + 0],
      f = s[a + 1],
      _ = s[a + 2],
      T = s[a + 3];
    if (d !== T || c !== h || l !== f || u !== _) {
      let m = c * h + l * f + u * _ + d * T;
      m < 0 && ((h = -h), (f = -f), (_ = -_), (T = -T), (m = -m));
      let p = 1 - o;
      if (m < 0.9995) {
        const S = Math.acos(m),
          b = Math.sin(S);
        ((p = Math.sin(p * S) / b),
          (o = Math.sin(o * S) / b),
          (c = c * p + h * o),
          (l = l * p + f * o),
          (u = u * p + _ * o),
          (d = d * p + T * o));
      } else {
        ((c = c * p + h * o),
          (l = l * p + f * o),
          (u = u * p + _ * o),
          (d = d * p + T * o));
        const S = 1 / Math.sqrt(c * c + l * l + u * u + d * d);
        ((c *= S), (l *= S), (u *= S), (d *= S));
      }
    }
    ((e[t] = c), (e[t + 1] = l), (e[t + 2] = u), (e[t + 3] = d));
  }
  static multiplyQuaternionsFlat(e, t, n, r, s, a) {
    const o = n[r],
      c = n[r + 1],
      l = n[r + 2],
      u = n[r + 3],
      d = s[a],
      h = s[a + 1],
      f = s[a + 2],
      _ = s[a + 3];
    return (
      (e[t] = o * _ + u * d + c * f - l * h),
      (e[t + 1] = c * _ + u * h + l * d - o * f),
      (e[t + 2] = l * _ + u * f + o * h - c * d),
      (e[t + 3] = u * _ - o * d - c * h - l * f),
      e
    );
  }
  get x() {
    return this._x;
  }
  set x(e) {
    ((this._x = e), this._onChangeCallback());
  }
  get y() {
    return this._y;
  }
  set y(e) {
    ((this._y = e), this._onChangeCallback());
  }
  get z() {
    return this._z;
  }
  set z(e) {
    ((this._z = e), this._onChangeCallback());
  }
  get w() {
    return this._w;
  }
  set w(e) {
    ((this._w = e), this._onChangeCallback());
  }
  set(e, t, n, r) {
    return (
      (this._x = e),
      (this._y = t),
      (this._z = n),
      (this._w = r),
      this._onChangeCallback(),
      this
    );
  }
  clone() {
    return new this.constructor(this._x, this._y, this._z, this._w);
  }
  copy(e) {
    return (
      (this._x = e.x),
      (this._y = e.y),
      (this._z = e.z),
      (this._w = e.w),
      this._onChangeCallback(),
      this
    );
  }
  setFromEuler(e, t = !0) {
    const n = e._x,
      r = e._y,
      s = e._z,
      a = e._order,
      o = Math.cos,
      c = Math.sin,
      l = o(n / 2),
      u = o(r / 2),
      d = o(s / 2),
      h = c(n / 2),
      f = c(r / 2),
      _ = c(s / 2);
    switch (a) {
      case "XYZ":
        ((this._x = h * u * d + l * f * _),
          (this._y = l * f * d - h * u * _),
          (this._z = l * u * _ + h * f * d),
          (this._w = l * u * d - h * f * _));
        break;
      case "YXZ":
        ((this._x = h * u * d + l * f * _),
          (this._y = l * f * d - h * u * _),
          (this._z = l * u * _ - h * f * d),
          (this._w = l * u * d + h * f * _));
        break;
      case "ZXY":
        ((this._x = h * u * d - l * f * _),
          (this._y = l * f * d + h * u * _),
          (this._z = l * u * _ + h * f * d),
          (this._w = l * u * d - h * f * _));
        break;
      case "ZYX":
        ((this._x = h * u * d - l * f * _),
          (this._y = l * f * d + h * u * _),
          (this._z = l * u * _ - h * f * d),
          (this._w = l * u * d + h * f * _));
        break;
      case "YZX":
        ((this._x = h * u * d + l * f * _),
          (this._y = l * f * d + h * u * _),
          (this._z = l * u * _ - h * f * d),
          (this._w = l * u * d - h * f * _));
        break;
      case "XZY":
        ((this._x = h * u * d - l * f * _),
          (this._y = l * f * d - h * u * _),
          (this._z = l * u * _ + h * f * d),
          (this._w = l * u * d + h * f * _));
        break;
      default:
        Fe("Quaternion: .setFromEuler() encountered an unknown order: " + a);
    }
    return (t === !0 && this._onChangeCallback(), this);
  }
  setFromAxisAngle(e, t) {
    const n = t / 2,
      r = Math.sin(n);
    return (
      (this._x = e.x * r),
      (this._y = e.y * r),
      (this._z = e.z * r),
      (this._w = Math.cos(n)),
      this._onChangeCallback(),
      this
    );
  }
  setFromRotationMatrix(e) {
    const t = e.elements,
      n = t[0],
      r = t[4],
      s = t[8],
      a = t[1],
      o = t[5],
      c = t[9],
      l = t[2],
      u = t[6],
      d = t[10],
      h = n + o + d;
    if (h > 0) {
      const f = 0.5 / Math.sqrt(h + 1);
      ((this._w = 0.25 / f),
        (this._x = (u - c) * f),
        (this._y = (s - l) * f),
        (this._z = (a - r) * f));
    } else if (n > o && n > d) {
      const f = 2 * Math.sqrt(1 + n - o - d);
      ((this._w = (u - c) / f),
        (this._x = 0.25 * f),
        (this._y = (r + a) / f),
        (this._z = (s + l) / f));
    } else if (o > d) {
      const f = 2 * Math.sqrt(1 + o - n - d);
      ((this._w = (s - l) / f),
        (this._x = (r + a) / f),
        (this._y = 0.25 * f),
        (this._z = (c + u) / f));
    } else {
      const f = 2 * Math.sqrt(1 + d - n - o);
      ((this._w = (a - r) / f),
        (this._x = (s + l) / f),
        (this._y = (c + u) / f),
        (this._z = 0.25 * f));
    }
    return (this._onChangeCallback(), this);
  }
  setFromUnitVectors(e, t) {
    let n = e.dot(t) + 1;
    return (
      n < 1e-8
        ? ((n = 0),
          Math.abs(e.x) > Math.abs(e.z)
            ? ((this._x = -e.y), (this._y = e.x), (this._z = 0), (this._w = n))
            : ((this._x = 0), (this._y = -e.z), (this._z = e.y), (this._w = n)))
        : ((this._x = e.y * t.z - e.z * t.y),
          (this._y = e.z * t.x - e.x * t.z),
          (this._z = e.x * t.y - e.y * t.x),
          (this._w = n)),
      this.normalize()
    );
  }
  angleTo(e) {
    return 2 * Math.acos(Math.abs(Je(this.dot(e), -1, 1)));
  }
  rotateTowards(e, t) {
    const n = this.angleTo(e);
    if (n === 0) return this;
    const r = Math.min(1, t / n);
    return (this.slerp(e, r), this);
  }
  identity() {
    return this.set(0, 0, 0, 1);
  }
  invert() {
    return this.conjugate();
  }
  conjugate() {
    return (
      (this._x *= -1),
      (this._y *= -1),
      (this._z *= -1),
      this._onChangeCallback(),
      this
    );
  }
  dot(e) {
    return this._x * e._x + this._y * e._y + this._z * e._z + this._w * e._w;
  }
  lengthSq() {
    return (
      this._x * this._x +
      this._y * this._y +
      this._z * this._z +
      this._w * this._w
    );
  }
  length() {
    return Math.sqrt(
      this._x * this._x +
        this._y * this._y +
        this._z * this._z +
        this._w * this._w,
    );
  }
  normalize() {
    let e = this.length();
    return (
      e === 0
        ? ((this._x = 0), (this._y = 0), (this._z = 0), (this._w = 1))
        : ((e = 1 / e),
          (this._x = this._x * e),
          (this._y = this._y * e),
          (this._z = this._z * e),
          (this._w = this._w * e)),
      this._onChangeCallback(),
      this
    );
  }
  multiply(e) {
    return this.multiplyQuaternions(this, e);
  }
  premultiply(e) {
    return this.multiplyQuaternions(e, this);
  }
  multiplyQuaternions(e, t) {
    const n = e._x,
      r = e._y,
      s = e._z,
      a = e._w,
      o = t._x,
      c = t._y,
      l = t._z,
      u = t._w;
    return (
      (this._x = n * u + a * o + r * l - s * c),
      (this._y = r * u + a * c + s * o - n * l),
      (this._z = s * u + a * l + n * c - r * o),
      (this._w = a * u - n * o - r * c - s * l),
      this._onChangeCallback(),
      this
    );
  }
  slerp(e, t) {
    let n = e._x,
      r = e._y,
      s = e._z,
      a = e._w,
      o = this.dot(e);
    o < 0 && ((n = -n), (r = -r), (s = -s), (a = -a), (o = -o));
    let c = 1 - t;
    if (o < 0.9995) {
      const l = Math.acos(o),
        u = Math.sin(l);
      ((c = Math.sin(c * l) / u),
        (t = Math.sin(t * l) / u),
        (this._x = this._x * c + n * t),
        (this._y = this._y * c + r * t),
        (this._z = this._z * c + s * t),
        (this._w = this._w * c + a * t),
        this._onChangeCallback());
    } else
      ((this._x = this._x * c + n * t),
        (this._y = this._y * c + r * t),
        (this._z = this._z * c + s * t),
        (this._w = this._w * c + a * t),
        this.normalize());
    return this;
  }
  slerpQuaternions(e, t, n) {
    return this.copy(e).slerp(t, n);
  }
  random() {
    const e = 2 * Math.PI * Math.random(),
      t = 2 * Math.PI * Math.random(),
      n = Math.random(),
      r = Math.sqrt(1 - n),
      s = Math.sqrt(n);
    return this.set(
      r * Math.sin(e),
      r * Math.cos(e),
      s * Math.sin(t),
      s * Math.cos(t),
    );
  }
  equals(e) {
    return (
      e._x === this._x &&
      e._y === this._y &&
      e._z === this._z &&
      e._w === this._w
    );
  }
  fromArray(e, t = 0) {
    return (
      (this._x = e[t]),
      (this._y = e[t + 1]),
      (this._z = e[t + 2]),
      (this._w = e[t + 3]),
      this._onChangeCallback(),
      this
    );
  }
  toArray(e = [], t = 0) {
    return (
      (e[t] = this._x),
      (e[t + 1] = this._y),
      (e[t + 2] = this._z),
      (e[t + 3] = this._w),
      e
    );
  }
  fromBufferAttribute(e, t) {
    return (
      (this._x = e.getX(t)),
      (this._y = e.getY(t)),
      (this._z = e.getZ(t)),
      (this._w = e.getW(t)),
      this._onChangeCallback(),
      this
    );
  }
  toJSON() {
    return this.toArray();
  }
  _onChange(e) {
    return ((this._onChangeCallback = e), this);
  }
  _onChangeCallback() {}
  *[Symbol.iterator]() {
    (yield this._x, yield this._y, yield this._z, yield this._w);
  }
}
const ws = class ws {
  constructor(e = 0, t = 0, n = 0) {
    ((this.x = e), (this.y = t), (this.z = n));
  }
  set(e, t, n) {
    return (
      n === void 0 && (n = this.z),
      (this.x = e),
      (this.y = t),
      (this.z = n),
      this
    );
  }
  setScalar(e) {
    return ((this.x = e), (this.y = e), (this.z = e), this);
  }
  setX(e) {
    return ((this.x = e), this);
  }
  setY(e) {
    return ((this.y = e), this);
  }
  setZ(e) {
    return ((this.z = e), this);
  }
  setComponent(e, t) {
    switch (e) {
      case 0:
        this.x = t;
        break;
      case 1:
        this.y = t;
        break;
      case 2:
        this.z = t;
        break;
      default:
        throw new Error("THREE.Vector3: index is out of range: " + e);
    }
    return this;
  }
  getComponent(e) {
    switch (e) {
      case 0:
        return this.x;
      case 1:
        return this.y;
      case 2:
        return this.z;
      default:
        throw new Error("THREE.Vector3: index is out of range: " + e);
    }
  }
  clone() {
    return new this.constructor(this.x, this.y, this.z);
  }
  copy(e) {
    return ((this.x = e.x), (this.y = e.y), (this.z = e.z), this);
  }
  add(e) {
    return ((this.x += e.x), (this.y += e.y), (this.z += e.z), this);
  }
  addScalar(e) {
    return ((this.x += e), (this.y += e), (this.z += e), this);
  }
  addVectors(e, t) {
    return (
      (this.x = e.x + t.x),
      (this.y = e.y + t.y),
      (this.z = e.z + t.z),
      this
    );
  }
  addScaledVector(e, t) {
    return (
      (this.x += e.x * t),
      (this.y += e.y * t),
      (this.z += e.z * t),
      this
    );
  }
  sub(e) {
    return ((this.x -= e.x), (this.y -= e.y), (this.z -= e.z), this);
  }
  subScalar(e) {
    return ((this.x -= e), (this.y -= e), (this.z -= e), this);
  }
  subVectors(e, t) {
    return (
      (this.x = e.x - t.x),
      (this.y = e.y - t.y),
      (this.z = e.z - t.z),
      this
    );
  }
  multiply(e) {
    return ((this.x *= e.x), (this.y *= e.y), (this.z *= e.z), this);
  }
  multiplyScalar(e) {
    return ((this.x *= e), (this.y *= e), (this.z *= e), this);
  }
  multiplyVectors(e, t) {
    return (
      (this.x = e.x * t.x),
      (this.y = e.y * t.y),
      (this.z = e.z * t.z),
      this
    );
  }
  applyEuler(e) {
    return this.applyQuaternion(Bs.setFromEuler(e));
  }
  applyAxisAngle(e, t) {
    return this.applyQuaternion(Bs.setFromAxisAngle(e, t));
  }
  applyMatrix3(e) {
    const t = this.x,
      n = this.y,
      r = this.z,
      s = e.elements;
    return (
      (this.x = s[0] * t + s[3] * n + s[6] * r),
      (this.y = s[1] * t + s[4] * n + s[7] * r),
      (this.z = s[2] * t + s[5] * n + s[8] * r),
      this
    );
  }
  applyNormalMatrix(e) {
    return this.applyMatrix3(e).normalize();
  }
  applyMatrix4(e) {
    const t = this.x,
      n = this.y,
      r = this.z,
      s = e.elements,
      a = 1 / (s[3] * t + s[7] * n + s[11] * r + s[15]);
    return (
      (this.x = (s[0] * t + s[4] * n + s[8] * r + s[12]) * a),
      (this.y = (s[1] * t + s[5] * n + s[9] * r + s[13]) * a),
      (this.z = (s[2] * t + s[6] * n + s[10] * r + s[14]) * a),
      this
    );
  }
  applyQuaternion(e) {
    const t = this.x,
      n = this.y,
      r = this.z,
      s = e.x,
      a = e.y,
      o = e.z,
      c = e.w,
      l = 2 * (a * r - o * n),
      u = 2 * (o * t - s * r),
      d = 2 * (s * n - a * t);
    return (
      (this.x = t + c * l + a * d - o * u),
      (this.y = n + c * u + o * l - s * d),
      (this.z = r + c * d + s * u - a * l),
      this
    );
  }
  project(e) {
    return this.applyMatrix4(e.matrixWorldInverse).applyMatrix4(
      e.projectionMatrix,
    );
  }
  unproject(e) {
    return this.applyMatrix4(e.projectionMatrixInverse).applyMatrix4(
      e.matrixWorld,
    );
  }
  transformDirection(e) {
    const t = this.x,
      n = this.y,
      r = this.z,
      s = e.elements;
    return (
      (this.x = s[0] * t + s[4] * n + s[8] * r),
      (this.y = s[1] * t + s[5] * n + s[9] * r),
      (this.z = s[2] * t + s[6] * n + s[10] * r),
      this.normalize()
    );
  }
  divide(e) {
    return ((this.x /= e.x), (this.y /= e.y), (this.z /= e.z), this);
  }
  divideScalar(e) {
    return this.multiplyScalar(1 / e);
  }
  min(e) {
    return (
      (this.x = Math.min(this.x, e.x)),
      (this.y = Math.min(this.y, e.y)),
      (this.z = Math.min(this.z, e.z)),
      this
    );
  }
  max(e) {
    return (
      (this.x = Math.max(this.x, e.x)),
      (this.y = Math.max(this.y, e.y)),
      (this.z = Math.max(this.z, e.z)),
      this
    );
  }
  clamp(e, t) {
    return (
      (this.x = Je(this.x, e.x, t.x)),
      (this.y = Je(this.y, e.y, t.y)),
      (this.z = Je(this.z, e.z, t.z)),
      this
    );
  }
  clampScalar(e, t) {
    return (
      (this.x = Je(this.x, e, t)),
      (this.y = Je(this.y, e, t)),
      (this.z = Je(this.z, e, t)),
      this
    );
  }
  clampLength(e, t) {
    const n = this.length();
    return this.divideScalar(n || 1).multiplyScalar(Je(n, e, t));
  }
  floor() {
    return (
      (this.x = Math.floor(this.x)),
      (this.y = Math.floor(this.y)),
      (this.z = Math.floor(this.z)),
      this
    );
  }
  ceil() {
    return (
      (this.x = Math.ceil(this.x)),
      (this.y = Math.ceil(this.y)),
      (this.z = Math.ceil(this.z)),
      this
    );
  }
  round() {
    return (
      (this.x = Math.round(this.x)),
      (this.y = Math.round(this.y)),
      (this.z = Math.round(this.z)),
      this
    );
  }
  roundToZero() {
    return (
      (this.x = Math.trunc(this.x)),
      (this.y = Math.trunc(this.y)),
      (this.z = Math.trunc(this.z)),
      this
    );
  }
  negate() {
    return ((this.x = -this.x), (this.y = -this.y), (this.z = -this.z), this);
  }
  dot(e) {
    return this.x * e.x + this.y * e.y + this.z * e.z;
  }
  lengthSq() {
    return this.x * this.x + this.y * this.y + this.z * this.z;
  }
  length() {
    return Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z);
  }
  manhattanLength() {
    return Math.abs(this.x) + Math.abs(this.y) + Math.abs(this.z);
  }
  normalize() {
    return this.divideScalar(this.length() || 1);
  }
  setLength(e) {
    return this.normalize().multiplyScalar(e);
  }
  lerp(e, t) {
    return (
      (this.x += (e.x - this.x) * t),
      (this.y += (e.y - this.y) * t),
      (this.z += (e.z - this.z) * t),
      this
    );
  }
  lerpVectors(e, t, n) {
    return (
      (this.x = e.x + (t.x - e.x) * n),
      (this.y = e.y + (t.y - e.y) * n),
      (this.z = e.z + (t.z - e.z) * n),
      this
    );
  }
  cross(e) {
    return this.crossVectors(this, e);
  }
  crossVectors(e, t) {
    const n = e.x,
      r = e.y,
      s = e.z,
      a = t.x,
      o = t.y,
      c = t.z;
    return (
      (this.x = r * c - s * o),
      (this.y = s * a - n * c),
      (this.z = n * o - r * a),
      this
    );
  }
  projectOnVector(e) {
    const t = e.lengthSq();
    if (t === 0) return this.set(0, 0, 0);
    const n = e.dot(this) / t;
    return this.copy(e).multiplyScalar(n);
  }
  projectOnPlane(e) {
    return (Dr.copy(this).projectOnVector(e), this.sub(Dr));
  }
  reflect(e) {
    return this.sub(Dr.copy(e).multiplyScalar(2 * this.dot(e)));
  }
  angleTo(e) {
    const t = Math.sqrt(this.lengthSq() * e.lengthSq());
    if (t === 0) return Math.PI / 2;
    const n = this.dot(e) / t;
    return Math.acos(Je(n, -1, 1));
  }
  distanceTo(e) {
    return Math.sqrt(this.distanceToSquared(e));
  }
  distanceToSquared(e) {
    const t = this.x - e.x,
      n = this.y - e.y,
      r = this.z - e.z;
    return t * t + n * n + r * r;
  }
  manhattanDistanceTo(e) {
    return (
      Math.abs(this.x - e.x) + Math.abs(this.y - e.y) + Math.abs(this.z - e.z)
    );
  }
  setFromSpherical(e) {
    return this.setFromSphericalCoords(e.radius, e.phi, e.theta);
  }
  setFromSphericalCoords(e, t, n) {
    const r = Math.sin(t) * e;
    return (
      (this.x = r * Math.sin(n)),
      (this.y = Math.cos(t) * e),
      (this.z = r * Math.cos(n)),
      this
    );
  }
  setFromCylindrical(e) {
    return this.setFromCylindricalCoords(e.radius, e.theta, e.y);
  }
  setFromCylindricalCoords(e, t, n) {
    return (
      (this.x = e * Math.sin(t)),
      (this.y = n),
      (this.z = e * Math.cos(t)),
      this
    );
  }
  setFromMatrixPosition(e) {
    const t = e.elements;
    return ((this.x = t[12]), (this.y = t[13]), (this.z = t[14]), this);
  }
  setFromMatrixScale(e) {
    const t = this.setFromMatrixColumn(e, 0).length(),
      n = this.setFromMatrixColumn(e, 1).length(),
      r = this.setFromMatrixColumn(e, 2).length();
    return ((this.x = t), (this.y = n), (this.z = r), this);
  }
  setFromMatrixColumn(e, t) {
    return this.fromArray(e.elements, t * 4);
  }
  setFromMatrix3Column(e, t) {
    return this.fromArray(e.elements, t * 3);
  }
  setFromEuler(e) {
    return ((this.x = e._x), (this.y = e._y), (this.z = e._z), this);
  }
  setFromColor(e) {
    return ((this.x = e.r), (this.y = e.g), (this.z = e.b), this);
  }
  equals(e) {
    return e.x === this.x && e.y === this.y && e.z === this.z;
  }
  fromArray(e, t = 0) {
    return ((this.x = e[t]), (this.y = e[t + 1]), (this.z = e[t + 2]), this);
  }
  toArray(e = [], t = 0) {
    return ((e[t] = this.x), (e[t + 1] = this.y), (e[t + 2] = this.z), e);
  }
  fromBufferAttribute(e, t) {
    return (
      (this.x = e.getX(t)),
      (this.y = e.getY(t)),
      (this.z = e.getZ(t)),
      this
    );
  }
  random() {
    return (
      (this.x = Math.random()),
      (this.y = Math.random()),
      (this.z = Math.random()),
      this
    );
  }
  randomDirection() {
    const e = Math.random() * Math.PI * 2,
      t = Math.random() * 2 - 1,
      n = Math.sqrt(1 - t * t);
    return (
      (this.x = n * Math.cos(e)),
      (this.y = t),
      (this.z = n * Math.sin(e)),
      this
    );
  }
  *[Symbol.iterator]() {
    (yield this.x, yield this.y, yield this.z);
  }
};
ws.prototype.isVector3 = !0;
let O = ws;
const Dr = new O(),
  Bs = new Si(),
  Cs = class Cs {
    constructor(e, t, n, r, s, a, o, c, l) {
      ((this.elements = [1, 0, 0, 0, 1, 0, 0, 0, 1]),
        e !== void 0 && this.set(e, t, n, r, s, a, o, c, l));
    }
    set(e, t, n, r, s, a, o, c, l) {
      const u = this.elements;
      return (
        (u[0] = e),
        (u[1] = r),
        (u[2] = o),
        (u[3] = t),
        (u[4] = s),
        (u[5] = c),
        (u[6] = n),
        (u[7] = a),
        (u[8] = l),
        this
      );
    }
    identity() {
      return (this.set(1, 0, 0, 0, 1, 0, 0, 0, 1), this);
    }
    copy(e) {
      const t = this.elements,
        n = e.elements;
      return (
        (t[0] = n[0]),
        (t[1] = n[1]),
        (t[2] = n[2]),
        (t[3] = n[3]),
        (t[4] = n[4]),
        (t[5] = n[5]),
        (t[6] = n[6]),
        (t[7] = n[7]),
        (t[8] = n[8]),
        this
      );
    }
    extractBasis(e, t, n) {
      return (
        e.setFromMatrix3Column(this, 0),
        t.setFromMatrix3Column(this, 1),
        n.setFromMatrix3Column(this, 2),
        this
      );
    }
    setFromMatrix4(e) {
      const t = e.elements;
      return (
        this.set(t[0], t[4], t[8], t[1], t[5], t[9], t[2], t[6], t[10]),
        this
      );
    }
    multiply(e) {
      return this.multiplyMatrices(this, e);
    }
    premultiply(e) {
      return this.multiplyMatrices(e, this);
    }
    multiplyMatrices(e, t) {
      const n = e.elements,
        r = t.elements,
        s = this.elements,
        a = n[0],
        o = n[3],
        c = n[6],
        l = n[1],
        u = n[4],
        d = n[7],
        h = n[2],
        f = n[5],
        _ = n[8],
        T = r[0],
        m = r[3],
        p = r[6],
        S = r[1],
        b = r[4],
        M = r[7],
        C = r[2],
        R = r[5],
        g = r[8];
      return (
        (s[0] = a * T + o * S + c * C),
        (s[3] = a * m + o * b + c * R),
        (s[6] = a * p + o * M + c * g),
        (s[1] = l * T + u * S + d * C),
        (s[4] = l * m + u * b + d * R),
        (s[7] = l * p + u * M + d * g),
        (s[2] = h * T + f * S + _ * C),
        (s[5] = h * m + f * b + _ * R),
        (s[8] = h * p + f * M + _ * g),
        this
      );
    }
    multiplyScalar(e) {
      const t = this.elements;
      return (
        (t[0] *= e),
        (t[3] *= e),
        (t[6] *= e),
        (t[1] *= e),
        (t[4] *= e),
        (t[7] *= e),
        (t[2] *= e),
        (t[5] *= e),
        (t[8] *= e),
        this
      );
    }
    determinant() {
      const e = this.elements,
        t = e[0],
        n = e[1],
        r = e[2],
        s = e[3],
        a = e[4],
        o = e[5],
        c = e[6],
        l = e[7],
        u = e[8];
      return (
        t * a * u - t * o * l - n * s * u + n * o * c + r * s * l - r * a * c
      );
    }
    invert() {
      const e = this.elements,
        t = e[0],
        n = e[1],
        r = e[2],
        s = e[3],
        a = e[4],
        o = e[5],
        c = e[6],
        l = e[7],
        u = e[8],
        d = u * a - o * l,
        h = o * c - u * s,
        f = l * s - a * c,
        _ = t * d + n * h + r * f;
      if (_ === 0) return this.set(0, 0, 0, 0, 0, 0, 0, 0, 0);
      const T = 1 / _;
      return (
        (e[0] = d * T),
        (e[1] = (r * l - u * n) * T),
        (e[2] = (o * n - r * a) * T),
        (e[3] = h * T),
        (e[4] = (u * t - r * c) * T),
        (e[5] = (r * s - o * t) * T),
        (e[6] = f * T),
        (e[7] = (n * c - l * t) * T),
        (e[8] = (a * t - n * s) * T),
        this
      );
    }
    transpose() {
      let e;
      const t = this.elements;
      return (
        (e = t[1]),
        (t[1] = t[3]),
        (t[3] = e),
        (e = t[2]),
        (t[2] = t[6]),
        (t[6] = e),
        (e = t[5]),
        (t[5] = t[7]),
        (t[7] = e),
        this
      );
    }
    getNormalMatrix(e) {
      return this.setFromMatrix4(e).invert().transpose();
    }
    transposeIntoArray(e) {
      const t = this.elements;
      return (
        (e[0] = t[0]),
        (e[1] = t[3]),
        (e[2] = t[6]),
        (e[3] = t[1]),
        (e[4] = t[4]),
        (e[5] = t[7]),
        (e[6] = t[2]),
        (e[7] = t[5]),
        (e[8] = t[8]),
        this
      );
    }
    setUvTransform(e, t, n, r, s, a, o) {
      const c = Math.cos(s),
        l = Math.sin(s);
      return (
        this.set(
          n * c,
          n * l,
          -n * (c * a + l * o) + a + e,
          -r * l,
          r * c,
          -r * (-l * a + c * o) + o + t,
          0,
          0,
          1,
        ),
        this
      );
    }
    scale(e, t) {
      return (
        Sr("Matrix3: .scale() is deprecated. Use .makeScale() instead."),
        this.premultiply(Nr.makeScale(e, t)),
        this
      );
    }
    rotate(e) {
      return (
        Sr("Matrix3: .rotate() is deprecated. Use .makeRotation() instead."),
        this.premultiply(Nr.makeRotation(-e)),
        this
      );
    }
    translate(e, t) {
      return (
        Sr(
          "Matrix3: .translate() is deprecated. Use .makeTranslation() instead.",
        ),
        this.premultiply(Nr.makeTranslation(e, t)),
        this
      );
    }
    makeTranslation(e, t) {
      return (
        e.isVector2
          ? this.set(1, 0, e.x, 0, 1, e.y, 0, 0, 1)
          : this.set(1, 0, e, 0, 1, t, 0, 0, 1),
        this
      );
    }
    makeRotation(e) {
      const t = Math.cos(e),
        n = Math.sin(e);
      return (this.set(t, -n, 0, n, t, 0, 0, 0, 1), this);
    }
    makeScale(e, t) {
      return (this.set(e, 0, 0, 0, t, 0, 0, 0, 1), this);
    }
    equals(e) {
      const t = this.elements,
        n = e.elements;
      for (let r = 0; r < 9; r++) if (t[r] !== n[r]) return !1;
      return !0;
    }
    fromArray(e, t = 0) {
      for (let n = 0; n < 9; n++) this.elements[n] = e[n + t];
      return this;
    }
    toArray(e = [], t = 0) {
      const n = this.elements;
      return (
        (e[t] = n[0]),
        (e[t + 1] = n[1]),
        (e[t + 2] = n[2]),
        (e[t + 3] = n[3]),
        (e[t + 4] = n[4]),
        (e[t + 5] = n[5]),
        (e[t + 6] = n[6]),
        (e[t + 7] = n[7]),
        (e[t + 8] = n[8]),
        e
      );
    }
    clone() {
      return new this.constructor().fromArray(this.elements);
    }
  };
Cs.prototype.isMatrix3 = !0;
let ze = Cs;
const Nr = new ze(),
  Gs = new ze().set(
    0.4123908,
    0.3575843,
    0.1804808,
    0.212639,
    0.7151687,
    0.0721923,
    0.0193308,
    0.1191948,
    0.9505322,
  ),
  zs = new ze().set(
    3.2409699,
    -1.5373832,
    -0.4986108,
    -0.9692436,
    1.8759675,
    0.0415551,
    0.0556301,
    -0.203977,
    1.0569715,
  );
function Fo() {
  const i = {
      enabled: !0,
      workingColorSpace: yr,
      spaces: {},
      convert: function (r, s, a) {
        return (
          this.enabled === !1 ||
            s === a ||
            !s ||
            !a ||
            (this.spaces[s].transfer === ot &&
              ((r.r = An(r.r)), (r.g = An(r.g)), (r.b = An(r.b))),
            this.spaces[s].primaries !== this.spaces[a].primaries &&
              (r.applyMatrix3(this.spaces[s].toXYZ),
              r.applyMatrix3(this.spaces[a].fromXYZ)),
            this.spaces[a].transfer === ot &&
              ((r.r = _i(r.r)), (r.g = _i(r.g)), (r.b = _i(r.b)))),
          r
        );
      },
      workingToColorSpace: function (r, s) {
        return this.convert(r, this.workingColorSpace, s);
      },
      colorSpaceToWorking: function (r, s) {
        return this.convert(r, s, this.workingColorSpace);
      },
      getPrimaries: function (r) {
        return this.spaces[r].primaries;
      },
      getTransfer: function (r) {
        return r === "" ? Tr : this.spaces[r].transfer;
      },
      getToneMappingMode: function (r) {
        return (
          this.spaces[r].outputColorSpaceConfig.toneMappingMode || "standard"
        );
      },
      getLuminanceCoefficients: function (r, s = this.workingColorSpace) {
        return r.fromArray(this.spaces[s].luminanceCoefficients);
      },
      define: function (r) {
        Object.assign(this.spaces, r);
      },
      _getMatrix: function (r, s, a) {
        return r.copy(this.spaces[a].fromXYZ).multiply(this.spaces[s].toXYZ);
      },
      _getDrawingBufferColorSpace: function (r) {
        return this.spaces[r].outputColorSpaceConfig.drawingBufferColorSpace;
      },
      _getUnpackColorSpace: function (r = this.workingColorSpace) {
        return this.spaces[r].workingColorSpaceConfig.unpackColorSpace;
      },
    },
    e = [0.64, 0.33, 0.3, 0.6, 0.15, 0.06],
    t = [0.2126, 0.7152, 0.0722],
    n = [0.3127, 0.329];
  return (
    i.define({
      [yr]: {
        primaries: e,
        whitePoint: n,
        transfer: Tr,
        toXYZ: Gs,
        fromXYZ: zs,
        luminanceCoefficients: t,
        workingColorSpaceConfig: { unpackColorSpace: Yt },
        outputColorSpaceConfig: { drawingBufferColorSpace: Yt },
      },
      [Yt]: {
        primaries: e,
        whitePoint: n,
        transfer: ot,
        toXYZ: Gs,
        fromXYZ: zs,
        luminanceCoefficients: t,
        outputColorSpaceConfig: { drawingBufferColorSpace: Yt },
      },
    }),
    i
  );
}
const je = Fo();
function An(i) {
  return i < 0.04045
    ? i * 0.0773993808
    : Math.pow(i * 0.9478672986 + 0.0521327014, 2.4);
}
function _i(i) {
  return i < 0.0031308 ? i * 12.92 : 1.055 * Math.pow(i, 0.41666) - 0.055;
}
let ni;
class Oo {
  static getDataURL(e, t = "image/png") {
    if (/^data:/i.test(e.src) || typeof HTMLCanvasElement > "u") return e.src;
    let n;
    if (e instanceof HTMLCanvasElement) n = e;
    else {
      (ni === void 0 && (ni = ki("canvas")),
        (ni.width = e.width),
        (ni.height = e.height));
      const r = ni.getContext("2d");
      (e instanceof ImageData
        ? r.putImageData(e, 0, 0)
        : r.drawImage(e, 0, 0, e.width, e.height),
        (n = ni));
    }
    return n.toDataURL(t);
  }
  static sRGBToLinear(e) {
    if (
      (typeof HTMLImageElement < "u" && e instanceof HTMLImageElement) ||
      (typeof HTMLCanvasElement < "u" && e instanceof HTMLCanvasElement) ||
      (typeof ImageBitmap < "u" && e instanceof ImageBitmap)
    ) {
      const t = ki("canvas");
      ((t.width = e.width), (t.height = e.height));
      const n = t.getContext("2d");
      n.drawImage(e, 0, 0, e.width, e.height);
      const r = n.getImageData(0, 0, e.width, e.height),
        s = r.data;
      for (let a = 0; a < s.length; a++) s[a] = An(s[a] / 255) * 255;
      return (n.putImageData(r, 0, 0), t);
    } else if (e.data) {
      const t = e.data.slice(0);
      for (let n = 0; n < t.length; n++)
        t instanceof Uint8Array || t instanceof Uint8ClampedArray
          ? (t[n] = Math.floor(An(t[n] / 255) * 255))
          : (t[n] = An(t[n]));
      return { data: t, width: e.width, height: e.height };
    } else
      return (
        Fe(
          "ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied.",
        ),
        e
      );
  }
}
let Bo = 0;
class fs {
  constructor(e = null) {
    ((this.isTextureSource = !0),
      Object.defineProperty(this, "id", { value: Bo++ }),
      (this.uuid = Mi()),
      (this.data = e),
      (this.dataReady = !0),
      (this.version = 0));
  }
  getSize(e) {
    const t = this.data;
    return (
      typeof HTMLVideoElement < "u" && t instanceof HTMLVideoElement
        ? e.set(t.videoWidth, t.videoHeight, 0)
        : typeof VideoFrame < "u" && t instanceof VideoFrame
          ? e.set(t.displayWidth, t.displayHeight, 0)
          : t !== null
            ? e.set(t.width || 0, t.height || 0, t.depth || 0)
            : e.set(0, 0, 0),
      e
    );
  }
  set needsUpdate(e) {
    e === !0 && this.version++;
  }
  toJSON(e) {
    const t = e === void 0 || typeof e == "string";
    if (!t && e.images[this.uuid] !== void 0) return e.images[this.uuid];
    const n = { uuid: this.uuid, url: "" },
      r = this.data;
    if (r !== null) {
      let s;
      if (Array.isArray(r)) {
        s = [];
        for (let a = 0, o = r.length; a < o; a++)
          r[a].isDataTexture ? s.push(Ir(r[a].image)) : s.push(Ir(r[a]));
      } else s = Ir(r);
      n.url = s;
    }
    return (t || (e.images[this.uuid] = n), n);
  }
}
function Ir(i) {
  return (typeof HTMLImageElement < "u" && i instanceof HTMLImageElement) ||
    (typeof HTMLCanvasElement < "u" && i instanceof HTMLCanvasElement) ||
    (typeof ImageBitmap < "u" && i instanceof ImageBitmap)
    ? Oo.getDataURL(i)
    : i.data
      ? {
          data: Array.from(i.data),
          width: i.width,
          height: i.height,
          type: i.data.constructor.name,
        }
      : (Fe("Texture: Unable to serialize Texture."), {});
}
let Go = 0;
const Ur = new O();
class Ut extends qn {
  constructor(
    e = Ut.DEFAULT_IMAGE,
    t = Ut.DEFAULT_MAPPING,
    n = 1001,
    r = 1001,
    s = 1006,
    a = 1008,
    o = 1023,
    c = 1009,
    l = Ut.DEFAULT_ANISOTROPY,
    u = "",
  ) {
    (super(),
      (this.isTexture = !0),
      Object.defineProperty(this, "id", { value: Go++ }),
      (this.uuid = Mi()),
      (this.name = ""),
      (this.source = new fs(e)),
      (this.mipmaps = []),
      (this.mapping = t),
      (this.channel = 0),
      (this.wrapS = n),
      (this.wrapT = r),
      (this.magFilter = s),
      (this.minFilter = a),
      (this.anisotropy = l),
      (this.format = o),
      (this.internalFormat = null),
      (this.type = c),
      (this.offset = new Pe(0, 0)),
      (this.repeat = new Pe(1, 1)),
      (this.center = new Pe(0, 0)),
      (this.rotation = 0),
      (this.matrixAutoUpdate = !0),
      (this.matrix = new ze()),
      (this.generateMipmaps = !0),
      (this.mipmapsAutoUpdate = !0),
      (this.premultiplyAlpha = !1),
      (this.flipY = !0),
      (this.unpackAlignment = 4),
      (this.colorSpace = u),
      (this.userData = {}),
      (this.updateRanges = []),
      (this.version = 0),
      (this.onUpdate = null),
      (this.renderTarget = null),
      (this.isRenderTargetTexture = !1),
      (this.isArrayTexture = !!(e && e.depth && e.depth > 1)),
      (this.pmremVersion = 0),
      (this.isPMREMTexture = !1),
      (this.normalized = !1));
  }
  get width() {
    return this.source.getSize(Ur).x;
  }
  get height() {
    return this.source.getSize(Ur).y;
  }
  get depth() {
    return this.source.getSize(Ur).z;
  }
  get image() {
    return this.source.data;
  }
  set image(e) {
    this.source.data = e;
  }
  updateMatrix() {
    this.matrix.setUvTransform(
      this.offset.x,
      this.offset.y,
      this.repeat.x,
      this.repeat.y,
      this.rotation,
      this.center.x,
      this.center.y,
    );
  }
  addUpdateRange(e, t) {
    this.updateRanges.push({ start: e, count: t });
  }
  clearUpdateRanges() {
    this.updateRanges.length = 0;
  }
  clone() {
    return new this.constructor().copy(this);
  }
  copy(e) {
    return (
      (this.name = e.name),
      (this.source = e.source),
      (this.mipmaps = e.mipmaps.slice(0)),
      (this.mapping = e.mapping),
      (this.channel = e.channel),
      (this.wrapS = e.wrapS),
      (this.wrapT = e.wrapT),
      (this.magFilter = e.magFilter),
      (this.minFilter = e.minFilter),
      (this.anisotropy = e.anisotropy),
      (this.format = e.format),
      (this.internalFormat = e.internalFormat),
      (this.type = e.type),
      (this.normalized = e.normalized),
      this.offset.copy(e.offset),
      this.repeat.copy(e.repeat),
      this.center.copy(e.center),
      (this.rotation = e.rotation),
      (this.matrixAutoUpdate = e.matrixAutoUpdate),
      this.matrix.copy(e.matrix),
      (this.generateMipmaps = e.generateMipmaps),
      (this.mipmapsAutoUpdate = e.mipmapsAutoUpdate),
      (this.premultiplyAlpha = e.premultiplyAlpha),
      (this.flipY = e.flipY),
      (this.unpackAlignment = e.unpackAlignment),
      (this.colorSpace = e.colorSpace),
      (this.renderTarget = e.renderTarget),
      (this.isRenderTargetTexture = e.isRenderTargetTexture),
      (this.isPMREMTexture = e.isPMREMTexture),
      (this.isArrayTexture = e.isArrayTexture),
      (this.userData = JSON.parse(JSON.stringify(e.userData))),
      (this.needsUpdate = !0),
      this
    );
  }
  setValues(e) {
    for (const t in e) {
      const n = e[t];
      if (n === void 0) {
        Fe(`Texture.setValues(): parameter '${t}' has value of undefined.`);
        continue;
      }
      const r = this[t];
      if (r === void 0) {
        Fe(`Texture.setValues(): property '${t}' does not exist.`);
        continue;
      }
      (r && n && r.isVector2 && n.isVector2) ||
      (r && n && r.isVector3 && n.isVector3) ||
      (r && n && r.isMatrix3 && n.isMatrix3)
        ? r.copy(n)
        : (this[t] = n);
    }
  }
  toJSON(e) {
    const t = e === void 0 || typeof e == "string";
    if (!t && e.textures[this.uuid] !== void 0) return e.textures[this.uuid];
    const n = {
      metadata: { version: 4.7, type: "Texture", generator: "Texture.toJSON" },
      uuid: this.uuid,
      name: this.name,
      image: this.source.toJSON(e).uuid,
      mapping: this.mapping,
      channel: this.channel,
      repeat: [this.repeat.x, this.repeat.y],
      offset: [this.offset.x, this.offset.y],
      center: [this.center.x, this.center.y],
      rotation: this.rotation,
      wrap: [this.wrapS, this.wrapT],
      format: this.format,
      internalFormat: this.internalFormat,
      type: this.type,
      normalized: this.normalized,
      colorSpace: this.colorSpace,
      minFilter: this.minFilter,
      magFilter: this.magFilter,
      anisotropy: this.anisotropy,
      flipY: this.flipY,
      generateMipmaps: this.generateMipmaps,
      mipmapsAutoUpdate: this.mipmapsAutoUpdate,
      premultiplyAlpha: this.premultiplyAlpha,
      unpackAlignment: this.unpackAlignment,
    };
    return (
      Object.keys(this.userData).length > 0 && (n.userData = this.userData),
      t || (e.textures[this.uuid] = n),
      n
    );
  }
  dispose() {
    this.dispatchEvent({ type: "dispose" });
  }
  transformUv(e) {
    if (this.mapping !== 300) return e;
    if ((e.applyMatrix3(this.matrix), e.x < 0 || e.x > 1))
      switch (this.wrapS) {
        case 1e3:
          e.x = e.x - Math.floor(e.x);
          break;
        case 1001:
          e.x = e.x < 0 ? 0 : 1;
          break;
        case 1002:
          Math.abs(Math.floor(e.x) % 2) === 1
            ? (e.x = Math.ceil(e.x) - e.x)
            : (e.x = e.x - Math.floor(e.x));
          break;
      }
    if (e.y < 0 || e.y > 1)
      switch (this.wrapT) {
        case 1e3:
          e.y = e.y - Math.floor(e.y);
          break;
        case 1001:
          e.y = e.y < 0 ? 0 : 1;
          break;
        case 1002:
          Math.abs(Math.floor(e.y) % 2) === 1
            ? (e.y = Math.ceil(e.y) - e.y)
            : (e.y = e.y - Math.floor(e.y));
          break;
      }
    return (this.flipY && (e.y = 1 - e.y), e);
  }
  set needsUpdate(e) {
    e === !0 && (this.version++, (this.source.needsUpdate = !0));
  }
  set needsPMREMUpdate(e) {
    e === !0 && this.pmremVersion++;
  }
}
Ut.DEFAULT_IMAGE = null;
Ut.DEFAULT_MAPPING = 300;
Ut.DEFAULT_ANISOTROPY = 1;
const Ps = class Ps {
  constructor(e = 0, t = 0, n = 0, r = 1) {
    ((this.x = e), (this.y = t), (this.z = n), (this.w = r));
  }
  get width() {
    return this.z;
  }
  set width(e) {
    this.z = e;
  }
  get height() {
    return this.w;
  }
  set height(e) {
    this.w = e;
  }
  set(e, t, n, r) {
    return ((this.x = e), (this.y = t), (this.z = n), (this.w = r), this);
  }
  setScalar(e) {
    return ((this.x = e), (this.y = e), (this.z = e), (this.w = e), this);
  }
  setX(e) {
    return ((this.x = e), this);
  }
  setY(e) {
    return ((this.y = e), this);
  }
  setZ(e) {
    return ((this.z = e), this);
  }
  setW(e) {
    return ((this.w = e), this);
  }
  setComponent(e, t) {
    switch (e) {
      case 0:
        this.x = t;
        break;
      case 1:
        this.y = t;
        break;
      case 2:
        this.z = t;
        break;
      case 3:
        this.w = t;
        break;
      default:
        throw new Error("THREE.Vector4: index is out of range: " + e);
    }
    return this;
  }
  getComponent(e) {
    switch (e) {
      case 0:
        return this.x;
      case 1:
        return this.y;
      case 2:
        return this.z;
      case 3:
        return this.w;
      default:
        throw new Error("THREE.Vector4: index is out of range: " + e);
    }
  }
  clone() {
    return new this.constructor(this.x, this.y, this.z, this.w);
  }
  copy(e) {
    return (
      (this.x = e.x),
      (this.y = e.y),
      (this.z = e.z),
      (this.w = e.w !== void 0 ? e.w : 1),
      this
    );
  }
  add(e) {
    return (
      (this.x += e.x),
      (this.y += e.y),
      (this.z += e.z),
      (this.w += e.w),
      this
    );
  }
  addScalar(e) {
    return ((this.x += e), (this.y += e), (this.z += e), (this.w += e), this);
  }
  addVectors(e, t) {
    return (
      (this.x = e.x + t.x),
      (this.y = e.y + t.y),
      (this.z = e.z + t.z),
      (this.w = e.w + t.w),
      this
    );
  }
  addScaledVector(e, t) {
    return (
      (this.x += e.x * t),
      (this.y += e.y * t),
      (this.z += e.z * t),
      (this.w += e.w * t),
      this
    );
  }
  sub(e) {
    return (
      (this.x -= e.x),
      (this.y -= e.y),
      (this.z -= e.z),
      (this.w -= e.w),
      this
    );
  }
  subScalar(e) {
    return ((this.x -= e), (this.y -= e), (this.z -= e), (this.w -= e), this);
  }
  subVectors(e, t) {
    return (
      (this.x = e.x - t.x),
      (this.y = e.y - t.y),
      (this.z = e.z - t.z),
      (this.w = e.w - t.w),
      this
    );
  }
  multiply(e) {
    return (
      (this.x *= e.x),
      (this.y *= e.y),
      (this.z *= e.z),
      (this.w *= e.w),
      this
    );
  }
  multiplyScalar(e) {
    return ((this.x *= e), (this.y *= e), (this.z *= e), (this.w *= e), this);
  }
  applyMatrix4(e) {
    const t = this.x,
      n = this.y,
      r = this.z,
      s = this.w,
      a = e.elements;
    return (
      (this.x = a[0] * t + a[4] * n + a[8] * r + a[12] * s),
      (this.y = a[1] * t + a[5] * n + a[9] * r + a[13] * s),
      (this.z = a[2] * t + a[6] * n + a[10] * r + a[14] * s),
      (this.w = a[3] * t + a[7] * n + a[11] * r + a[15] * s),
      this
    );
  }
  divide(e) {
    return (
      (this.x /= e.x),
      (this.y /= e.y),
      (this.z /= e.z),
      (this.w /= e.w),
      this
    );
  }
  divideScalar(e) {
    return this.multiplyScalar(1 / e);
  }
  setAxisAngleFromQuaternion(e) {
    this.w = 2 * Math.acos(e.w);
    const t = Math.sqrt(1 - e.w * e.w);
    return (
      t < 1e-4
        ? ((this.x = 1), (this.y = 0), (this.z = 0))
        : ((this.x = e.x / t), (this.y = e.y / t), (this.z = e.z / t)),
      this
    );
  }
  setAxisAngleFromRotationMatrix(e) {
    let t, n, r, s;
    const c = e.elements,
      l = c[0],
      u = c[4],
      d = c[8],
      h = c[1],
      f = c[5],
      _ = c[9],
      T = c[2],
      m = c[6],
      p = c[10];
    if (
      Math.abs(u - h) < 0.01 &&
      Math.abs(d - T) < 0.01 &&
      Math.abs(_ - m) < 0.01
    ) {
      if (
        Math.abs(u + h) < 0.1 &&
        Math.abs(d + T) < 0.1 &&
        Math.abs(_ + m) < 0.1 &&
        Math.abs(l + f + p - 3) < 0.1
      )
        return (this.set(1, 0, 0, 0), this);
      t = Math.PI;
      const b = (l + 1) / 2,
        M = (f + 1) / 2,
        C = (p + 1) / 2,
        R = (u + h) / 4,
        g = (d + T) / 4,
        y = (_ + m) / 4;
      return (
        b > M && b > C
          ? b < 0.01
            ? ((n = 0), (r = 0.707106781), (s = 0.707106781))
            : ((n = Math.sqrt(b)), (r = R / n), (s = g / n))
          : M > C
            ? M < 0.01
              ? ((n = 0.707106781), (r = 0), (s = 0.707106781))
              : ((r = Math.sqrt(M)), (n = R / r), (s = y / r))
            : C < 0.01
              ? ((n = 0.707106781), (r = 0.707106781), (s = 0))
              : ((s = Math.sqrt(C)), (n = g / s), (r = y / s)),
        this.set(n, r, s, t),
        this
      );
    }
    let S = Math.sqrt(
      (m - _) * (m - _) + (d - T) * (d - T) + (h - u) * (h - u),
    );
    return (
      Math.abs(S) < 0.001 && (S = 1),
      (this.x = (m - _) / S),
      (this.y = (d - T) / S),
      (this.z = (h - u) / S),
      (this.w = Math.acos((l + f + p - 1) / 2)),
      this
    );
  }
  setFromMatrixPosition(e) {
    const t = e.elements;
    return (
      (this.x = t[12]),
      (this.y = t[13]),
      (this.z = t[14]),
      (this.w = t[15]),
      this
    );
  }
  min(e) {
    return (
      (this.x = Math.min(this.x, e.x)),
      (this.y = Math.min(this.y, e.y)),
      (this.z = Math.min(this.z, e.z)),
      (this.w = Math.min(this.w, e.w)),
      this
    );
  }
  max(e) {
    return (
      (this.x = Math.max(this.x, e.x)),
      (this.y = Math.max(this.y, e.y)),
      (this.z = Math.max(this.z, e.z)),
      (this.w = Math.max(this.w, e.w)),
      this
    );
  }
  clamp(e, t) {
    return (
      (this.x = Je(this.x, e.x, t.x)),
      (this.y = Je(this.y, e.y, t.y)),
      (this.z = Je(this.z, e.z, t.z)),
      (this.w = Je(this.w, e.w, t.w)),
      this
    );
  }
  clampScalar(e, t) {
    return (
      (this.x = Je(this.x, e, t)),
      (this.y = Je(this.y, e, t)),
      (this.z = Je(this.z, e, t)),
      (this.w = Je(this.w, e, t)),
      this
    );
  }
  clampLength(e, t) {
    const n = this.length();
    return this.divideScalar(n || 1).multiplyScalar(Je(n, e, t));
  }
  floor() {
    return (
      (this.x = Math.floor(this.x)),
      (this.y = Math.floor(this.y)),
      (this.z = Math.floor(this.z)),
      (this.w = Math.floor(this.w)),
      this
    );
  }
  ceil() {
    return (
      (this.x = Math.ceil(this.x)),
      (this.y = Math.ceil(this.y)),
      (this.z = Math.ceil(this.z)),
      (this.w = Math.ceil(this.w)),
      this
    );
  }
  round() {
    return (
      (this.x = Math.round(this.x)),
      (this.y = Math.round(this.y)),
      (this.z = Math.round(this.z)),
      (this.w = Math.round(this.w)),
      this
    );
  }
  roundToZero() {
    return (
      (this.x = Math.trunc(this.x)),
      (this.y = Math.trunc(this.y)),
      (this.z = Math.trunc(this.z)),
      (this.w = Math.trunc(this.w)),
      this
    );
  }
  negate() {
    return (
      (this.x = -this.x),
      (this.y = -this.y),
      (this.z = -this.z),
      (this.w = -this.w),
      this
    );
  }
  dot(e) {
    return this.x * e.x + this.y * e.y + this.z * e.z + this.w * e.w;
  }
  lengthSq() {
    return (
      this.x * this.x + this.y * this.y + this.z * this.z + this.w * this.w
    );
  }
  length() {
    return Math.sqrt(
      this.x * this.x + this.y * this.y + this.z * this.z + this.w * this.w,
    );
  }
  manhattanLength() {
    return (
      Math.abs(this.x) + Math.abs(this.y) + Math.abs(this.z) + Math.abs(this.w)
    );
  }
  normalize() {
    return this.divideScalar(this.length() || 1);
  }
  setLength(e) {
    return this.normalize().multiplyScalar(e);
  }
  lerp(e, t) {
    return (
      (this.x += (e.x - this.x) * t),
      (this.y += (e.y - this.y) * t),
      (this.z += (e.z - this.z) * t),
      (this.w += (e.w - this.w) * t),
      this
    );
  }
  lerpVectors(e, t, n) {
    return (
      (this.x = e.x + (t.x - e.x) * n),
      (this.y = e.y + (t.y - e.y) * n),
      (this.z = e.z + (t.z - e.z) * n),
      (this.w = e.w + (t.w - e.w) * n),
      this
    );
  }
  equals(e) {
    return e.x === this.x && e.y === this.y && e.z === this.z && e.w === this.w;
  }
  fromArray(e, t = 0) {
    return (
      (this.x = e[t]),
      (this.y = e[t + 1]),
      (this.z = e[t + 2]),
      (this.w = e[t + 3]),
      this
    );
  }
  toArray(e = [], t = 0) {
    return (
      (e[t] = this.x),
      (e[t + 1] = this.y),
      (e[t + 2] = this.z),
      (e[t + 3] = this.w),
      e
    );
  }
  fromBufferAttribute(e, t) {
    return (
      (this.x = e.getX(t)),
      (this.y = e.getY(t)),
      (this.z = e.getZ(t)),
      (this.w = e.getW(t)),
      this
    );
  }
  random() {
    return (
      (this.x = Math.random()),
      (this.y = Math.random()),
      (this.z = Math.random()),
      (this.w = Math.random()),
      this
    );
  }
  *[Symbol.iterator]() {
    (yield this.x, yield this.y, yield this.z, yield this.w);
  }
};
Ps.prototype.isVector4 = !0;
let pt = Ps;
class zo extends qn {
  constructor(e = 1, t = 1, n = {}) {
    (super(),
      (n = Object.assign(
        {
          generateMipmaps: !1,
          internalFormat: null,
          minFilter: 1006,
          depthBuffer: !0,
          stencilBuffer: !1,
          resolveColorBuffer: !0,
          resolveDepthBuffer: !0,
          resolveStencilBuffer: !0,
          storeMultisampledColorBuffer: !0,
          storeMultisampledDepthBuffer: !0,
          storeMultisampledStencilBuffer: !0,
          depthTexture: null,
          samples: 0,
          count: 1,
          depth: 1,
          multiview: !1,
          useArrayDepthTexture: !1,
        },
        n,
      )),
      (this.isRenderTarget = !0),
      (this.width = e),
      (this.height = t),
      (this.depth = n.depth),
      (this.scissor = new pt(0, 0, e, t)),
      (this.scissorTest = !1),
      (this.viewport = new pt(0, 0, e, t)),
      (this.textures = []));
    const r = n.count;
    for (let s = 0; s < r; s++)
      ((this.textures[s] = new Ut({ width: e, height: t, depth: n.depth })),
        (this.textures[s].isRenderTargetTexture = !0),
        (this.textures[s].renderTarget = this));
    (this._setTextureOptions(n),
      (this.depthBuffer = n.depthBuffer),
      (this.stencilBuffer = n.stencilBuffer),
      (this.resolveColorBuffer = n.resolveColorBuffer),
      (this.resolveDepthBuffer = n.resolveDepthBuffer),
      (this.resolveStencilBuffer = n.resolveStencilBuffer),
      (this.storeMultisampledColorBuffer = n.storeMultisampledColorBuffer),
      (this.storeMultisampledDepthBuffer = n.storeMultisampledDepthBuffer),
      (this.storeMultisampledStencilBuffer = n.storeMultisampledStencilBuffer),
      (this._depthTexture = null),
      (this.depthTexture = n.depthTexture),
      (this.samples = n.samples),
      (this.multiview = n.multiview),
      (this.useArrayDepthTexture = n.useArrayDepthTexture));
  }
  _setTextureOptions(e = {}) {
    const t = {
      minFilter: 1006,
      generateMipmaps: !1,
      flipY: !1,
      internalFormat: null,
    };
    (e.mapping !== void 0 && (t.mapping = e.mapping),
      e.wrapS !== void 0 && (t.wrapS = e.wrapS),
      e.wrapT !== void 0 && (t.wrapT = e.wrapT),
      e.wrapR !== void 0 && (t.wrapR = e.wrapR),
      e.magFilter !== void 0 && (t.magFilter = e.magFilter),
      e.minFilter !== void 0 && (t.minFilter = e.minFilter),
      e.format !== void 0 && (t.format = e.format),
      e.type !== void 0 && (t.type = e.type),
      e.anisotropy !== void 0 && (t.anisotropy = e.anisotropy),
      e.colorSpace !== void 0 && (t.colorSpace = e.colorSpace),
      e.flipY !== void 0 && (t.flipY = e.flipY),
      e.generateMipmaps !== void 0 && (t.generateMipmaps = e.generateMipmaps),
      e.mipmapsAutoUpdate !== void 0 &&
        (t.mipmapsAutoUpdate = e.mipmapsAutoUpdate),
      e.internalFormat !== void 0 && (t.internalFormat = e.internalFormat));
    for (let n = 0; n < this.textures.length; n++)
      this.textures[n].setValues(t);
  }
  get texture() {
    return this.textures[0];
  }
  set texture(e) {
    this.textures[0] = e;
  }
  set depthTexture(e) {
    (this._depthTexture !== null &&
      this._depthTexture.renderTarget === this &&
      (this._depthTexture.renderTarget = null),
      e !== null && e.renderTarget === null && (e.renderTarget = this),
      (this._depthTexture = e));
  }
  get depthTexture() {
    return this._depthTexture;
  }
  setSize(e, t, n = 1) {
    if (this.width !== e || this.height !== t || this.depth !== n) {
      ((this.width = e), (this.height = t), (this.depth = n));
      for (let r = 0, s = this.textures.length; r < s; r++)
        ((this.textures[r].image.width = e),
          (this.textures[r].image.height = t),
          (this.textures[r].image.depth = n),
          this.textures[r].isData3DTexture !== !0 &&
            (this.textures[r].isArrayTexture =
              this.textures[r].image.depth > 1));
      this.dispose();
    }
    (this.viewport.set(0, 0, e, t), this.scissor.set(0, 0, e, t));
  }
  clone() {
    return new this.constructor().copy(this);
  }
  copy(e) {
    ((this.width = e.width),
      (this.height = e.height),
      (this.depth = e.depth),
      this.scissor.copy(e.scissor),
      (this.scissorTest = e.scissorTest),
      this.viewport.copy(e.viewport),
      (this.textures.length = 0));
    for (let t = 0, n = e.textures.length; t < n; t++) {
      ((this.textures[t] = e.textures[t].clone()),
        (this.textures[t].isRenderTargetTexture = !0),
        (this.textures[t].renderTarget = this));
      const r = Object.assign({}, e.textures[t].image);
      this.textures[t].source = new fs(r);
    }
    if (
      ((this.depthBuffer = e.depthBuffer),
      (this.stencilBuffer = e.stencilBuffer),
      (this.resolveColorBuffer = e.resolveColorBuffer),
      (this.resolveDepthBuffer = e.resolveDepthBuffer),
      (this.resolveStencilBuffer = e.resolveStencilBuffer),
      (this.storeMultisampledColorBuffer = e.storeMultisampledColorBuffer),
      (this.storeMultisampledDepthBuffer = e.storeMultisampledDepthBuffer),
      (this.storeMultisampledStencilBuffer = e.storeMultisampledStencilBuffer),
      e.depthTexture !== null)
    )
      if (e.depthTexture.renderTarget === e) {
        const t = e.depthTexture.clone();
        ((t.renderTarget = null), (this.depthTexture = t));
      } else this.depthTexture = e.depthTexture;
    else this.depthTexture = null;
    return (
      (this.samples = e.samples),
      (this.multiview = e.multiview),
      (this.useArrayDepthTexture = e.useArrayDepthTexture),
      this
    );
  }
  dispose() {
    this.dispatchEvent({ type: "dispose" });
  }
}
class ln extends zo {
  constructor(e = 1, t = 1, n = {}) {
    (super(e, t, n), (this.isWebGLRenderTarget = !0));
  }
}
class Ga extends Ut {
  constructor(e = null, t = 1, n = 1, r = 1) {
    (super(null),
      (this.isDataArrayTexture = !0),
      (this.image = { data: e, width: t, height: n, depth: r }),
      (this.magFilter = 1003),
      (this.minFilter = 1003),
      (this.wrapR = 1001),
      (this.generateMipmaps = !1),
      (this.flipY = !1),
      (this.unpackAlignment = 1),
      (this.layerUpdates = new Set()));
  }
  copy(e) {
    return (super.copy(e), (this.wrapR = e.wrapR), this);
  }
  addLayerUpdate(e) {
    this.layerUpdates.add(e);
  }
  clearLayerUpdates() {
    this.layerUpdates.clear();
  }
}
class Ho extends Ut {
  constructor(e = null, t = 1, n = 1, r = 1) {
    (super(null),
      (this.isData3DTexture = !0),
      (this.image = { data: e, width: t, height: n, depth: r }),
      (this.magFilter = 1003),
      (this.minFilter = 1003),
      (this.wrapR = 1001),
      (this.generateMipmaps = !1),
      (this.flipY = !1),
      (this.unpackAlignment = 1));
  }
  copy(e) {
    return (super.copy(e), (this.wrapR = e.wrapR), this);
  }
}
const Cr = class Cr {
  constructor(e, t, n, r, s, a, o, c, l, u, d, h, f, _, T, m) {
    ((this.elements = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
      e !== void 0 && this.set(e, t, n, r, s, a, o, c, l, u, d, h, f, _, T, m));
  }
  set(e, t, n, r, s, a, o, c, l, u, d, h, f, _, T, m) {
    const p = this.elements;
    return (
      (p[0] = e),
      (p[4] = t),
      (p[8] = n),
      (p[12] = r),
      (p[1] = s),
      (p[5] = a),
      (p[9] = o),
      (p[13] = c),
      (p[2] = l),
      (p[6] = u),
      (p[10] = d),
      (p[14] = h),
      (p[3] = f),
      (p[7] = _),
      (p[11] = T),
      (p[15] = m),
      this
    );
  }
  identity() {
    return (this.set(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1), this);
  }
  clone() {
    return new Cr().fromArray(this.elements);
  }
  copy(e) {
    const t = this.elements,
      n = e.elements;
    return (
      (t[0] = n[0]),
      (t[1] = n[1]),
      (t[2] = n[2]),
      (t[3] = n[3]),
      (t[4] = n[4]),
      (t[5] = n[5]),
      (t[6] = n[6]),
      (t[7] = n[7]),
      (t[8] = n[8]),
      (t[9] = n[9]),
      (t[10] = n[10]),
      (t[11] = n[11]),
      (t[12] = n[12]),
      (t[13] = n[13]),
      (t[14] = n[14]),
      (t[15] = n[15]),
      this
    );
  }
  copyPosition(e) {
    const t = this.elements,
      n = e.elements;
    return ((t[12] = n[12]), (t[13] = n[13]), (t[14] = n[14]), this);
  }
  setFromMatrix3(e) {
    const t = e.elements;
    return (
      this.set(
        t[0],
        t[3],
        t[6],
        0,
        t[1],
        t[4],
        t[7],
        0,
        t[2],
        t[5],
        t[8],
        0,
        0,
        0,
        0,
        1,
      ),
      this
    );
  }
  extractBasis(e, t, n) {
    return this.determinantAffine() === 0
      ? (e.set(1, 0, 0), t.set(0, 1, 0), n.set(0, 0, 1), this)
      : (e.setFromMatrixColumn(this, 0),
        t.setFromMatrixColumn(this, 1),
        n.setFromMatrixColumn(this, 2),
        this);
  }
  makeBasis(e, t, n) {
    return (
      this.set(
        e.x,
        t.x,
        n.x,
        0,
        e.y,
        t.y,
        n.y,
        0,
        e.z,
        t.z,
        n.z,
        0,
        0,
        0,
        0,
        1,
      ),
      this
    );
  }
  extractRotation(e) {
    if (e.determinantAffine() === 0) return this.identity();
    const t = this.elements,
      n = e.elements,
      r = 1 / ii.setFromMatrixColumn(e, 0).length(),
      s = 1 / ii.setFromMatrixColumn(e, 1).length(),
      a = 1 / ii.setFromMatrixColumn(e, 2).length();
    return (
      (t[0] = n[0] * r),
      (t[1] = n[1] * r),
      (t[2] = n[2] * r),
      (t[3] = 0),
      (t[4] = n[4] * s),
      (t[5] = n[5] * s),
      (t[6] = n[6] * s),
      (t[7] = 0),
      (t[8] = n[8] * a),
      (t[9] = n[9] * a),
      (t[10] = n[10] * a),
      (t[11] = 0),
      (t[12] = 0),
      (t[13] = 0),
      (t[14] = 0),
      (t[15] = 1),
      this
    );
  }
  makeRotationFromEuler(e) {
    const t = this.elements,
      n = e.x,
      r = e.y,
      s = e.z,
      a = Math.cos(n),
      o = Math.sin(n),
      c = Math.cos(r),
      l = Math.sin(r),
      u = Math.cos(s),
      d = Math.sin(s);
    if (e.order === "XYZ") {
      const h = a * u,
        f = a * d,
        _ = o * u,
        T = o * d;
      ((t[0] = c * u),
        (t[4] = -c * d),
        (t[8] = l),
        (t[1] = f + _ * l),
        (t[5] = h - T * l),
        (t[9] = -o * c),
        (t[2] = T - h * l),
        (t[6] = _ + f * l),
        (t[10] = a * c));
    } else if (e.order === "YXZ") {
      const h = c * u,
        f = c * d,
        _ = l * u,
        T = l * d;
      ((t[0] = h + T * o),
        (t[4] = _ * o - f),
        (t[8] = a * l),
        (t[1] = a * d),
        (t[5] = a * u),
        (t[9] = -o),
        (t[2] = f * o - _),
        (t[6] = T + h * o),
        (t[10] = a * c));
    } else if (e.order === "ZXY") {
      const h = c * u,
        f = c * d,
        _ = l * u,
        T = l * d;
      ((t[0] = h - T * o),
        (t[4] = -a * d),
        (t[8] = _ + f * o),
        (t[1] = f + _ * o),
        (t[5] = a * u),
        (t[9] = T - h * o),
        (t[2] = -a * l),
        (t[6] = o),
        (t[10] = a * c));
    } else if (e.order === "ZYX") {
      const h = a * u,
        f = a * d,
        _ = o * u,
        T = o * d;
      ((t[0] = c * u),
        (t[4] = _ * l - f),
        (t[8] = h * l + T),
        (t[1] = c * d),
        (t[5] = T * l + h),
        (t[9] = f * l - _),
        (t[2] = -l),
        (t[6] = o * c),
        (t[10] = a * c));
    } else if (e.order === "YZX") {
      const h = a * c,
        f = a * l,
        _ = o * c,
        T = o * l;
      ((t[0] = c * u),
        (t[4] = T - h * d),
        (t[8] = _ * d + f),
        (t[1] = d),
        (t[5] = a * u),
        (t[9] = -o * u),
        (t[2] = -l * u),
        (t[6] = f * d + _),
        (t[10] = h - T * d));
    } else if (e.order === "XZY") {
      const h = a * c,
        f = a * l,
        _ = o * c,
        T = o * l;
      ((t[0] = c * u),
        (t[4] = -d),
        (t[8] = l * u),
        (t[1] = h * d + T),
        (t[5] = a * u),
        (t[9] = f * d - _),
        (t[2] = _ * d - f),
        (t[6] = o * u),
        (t[10] = T * d + h));
    }
    return (
      (t[3] = 0),
      (t[7] = 0),
      (t[11] = 0),
      (t[12] = 0),
      (t[13] = 0),
      (t[14] = 0),
      (t[15] = 1),
      this
    );
  }
  makeRotationFromQuaternion(e) {
    return this.compose(Vo, e, ko);
  }
  lookAt(e, t, n) {
    const r = this.elements;
    return (
      Jt.subVectors(e, t),
      Jt.lengthSq() === 0 && (Jt.z = 1),
      Jt.normalize(),
      Pn.crossVectors(n, Jt),
      Pn.lengthSq() === 0 &&
        (Math.abs(n.z) === 1 ? (Jt.x += 1e-4) : (Jt.z += 1e-4),
        Jt.normalize(),
        Pn.crossVectors(n, Jt)),
      Pn.normalize(),
      ji.crossVectors(Jt, Pn),
      (r[0] = Pn.x),
      (r[4] = ji.x),
      (r[8] = Jt.x),
      (r[1] = Pn.y),
      (r[5] = ji.y),
      (r[9] = Jt.y),
      (r[2] = Pn.z),
      (r[6] = ji.z),
      (r[10] = Jt.z),
      this
    );
  }
  multiply(e) {
    return this.multiplyMatrices(this, e);
  }
  premultiply(e) {
    return this.multiplyMatrices(e, this);
  }
  multiplyMatrices(e, t) {
    const n = e.elements,
      r = t.elements,
      s = this.elements,
      a = n[0],
      o = n[4],
      c = n[8],
      l = n[12],
      u = n[1],
      d = n[5],
      h = n[9],
      f = n[13],
      _ = n[2],
      T = n[6],
      m = n[10],
      p = n[14],
      S = n[3],
      b = n[7],
      M = n[11],
      C = n[15],
      R = r[0],
      g = r[4],
      y = r[8],
      D = r[12],
      P = r[1],
      G = r[5],
      F = r[9],
      q = r[13],
      I = r[2],
      Y = r[6],
      J = r[10],
      X = r[14],
      le = r[3],
      K = r[7],
      ie = r[11],
      ae = r[15];
    return (
      (s[0] = a * R + o * P + c * I + l * le),
      (s[4] = a * g + o * G + c * Y + l * K),
      (s[8] = a * y + o * F + c * J + l * ie),
      (s[12] = a * D + o * q + c * X + l * ae),
      (s[1] = u * R + d * P + h * I + f * le),
      (s[5] = u * g + d * G + h * Y + f * K),
      (s[9] = u * y + d * F + h * J + f * ie),
      (s[13] = u * D + d * q + h * X + f * ae),
      (s[2] = _ * R + T * P + m * I + p * le),
      (s[6] = _ * g + T * G + m * Y + p * K),
      (s[10] = _ * y + T * F + m * J + p * ie),
      (s[14] = _ * D + T * q + m * X + p * ae),
      (s[3] = S * R + b * P + M * I + C * le),
      (s[7] = S * g + b * G + M * Y + C * K),
      (s[11] = S * y + b * F + M * J + C * ie),
      (s[15] = S * D + b * q + M * X + C * ae),
      this
    );
  }
  multiplyScalar(e) {
    const t = this.elements;
    return (
      (t[0] *= e),
      (t[4] *= e),
      (t[8] *= e),
      (t[12] *= e),
      (t[1] *= e),
      (t[5] *= e),
      (t[9] *= e),
      (t[13] *= e),
      (t[2] *= e),
      (t[6] *= e),
      (t[10] *= e),
      (t[14] *= e),
      (t[3] *= e),
      (t[7] *= e),
      (t[11] *= e),
      (t[15] *= e),
      this
    );
  }
  determinant() {
    const e = this.elements,
      t = e[0],
      n = e[4],
      r = e[8],
      s = e[12],
      a = e[1],
      o = e[5],
      c = e[9],
      l = e[13],
      u = e[2],
      d = e[6],
      h = e[10],
      f = e[14],
      _ = e[3],
      T = e[7],
      m = e[11],
      p = e[15],
      S = c * f - l * h,
      b = o * f - l * d,
      M = o * h - c * d,
      C = a * f - l * u,
      R = a * h - c * u,
      g = a * d - o * u;
    return (
      t * (T * S - m * b + p * M) -
      n * (_ * S - m * C + p * R) +
      r * (_ * b - T * C + p * g) -
      s * (_ * M - T * R + m * g)
    );
  }
  determinantAffine() {
    const e = this.elements,
      t = e[0],
      n = e[4],
      r = e[8],
      s = e[1],
      a = e[5],
      o = e[9],
      c = e[2],
      l = e[6],
      u = e[10];
    return t * (a * u - o * l) - n * (s * u - o * c) + r * (s * l - a * c);
  }
  transpose() {
    const e = this.elements;
    let t;
    return (
      (t = e[1]),
      (e[1] = e[4]),
      (e[4] = t),
      (t = e[2]),
      (e[2] = e[8]),
      (e[8] = t),
      (t = e[6]),
      (e[6] = e[9]),
      (e[9] = t),
      (t = e[3]),
      (e[3] = e[12]),
      (e[12] = t),
      (t = e[7]),
      (e[7] = e[13]),
      (e[13] = t),
      (t = e[11]),
      (e[11] = e[14]),
      (e[14] = t),
      this
    );
  }
  setPosition(e, t, n) {
    const r = this.elements;
    return (
      e.isVector3
        ? ((r[12] = e.x), (r[13] = e.y), (r[14] = e.z))
        : ((r[12] = e), (r[13] = t), (r[14] = n)),
      this
    );
  }
  invert() {
    const e = this.elements,
      t = e[0],
      n = e[1],
      r = e[2],
      s = e[3],
      a = e[4],
      o = e[5],
      c = e[6],
      l = e[7],
      u = e[8],
      d = e[9],
      h = e[10],
      f = e[11],
      _ = e[12],
      T = e[13],
      m = e[14],
      p = e[15],
      S = t * o - n * a,
      b = t * c - r * a,
      M = t * l - s * a,
      C = n * c - r * o,
      R = n * l - s * o,
      g = r * l - s * c,
      y = u * T - d * _,
      D = u * m - h * _,
      P = u * p - f * _,
      G = d * m - h * T,
      F = d * p - f * T,
      q = h * p - f * m,
      I = S * q - b * F + M * G + C * P - R * D + g * y;
    if (I === 0)
      return this.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    const Y = 1 / I;
    return (
      (e[0] = (o * q - c * F + l * G) * Y),
      (e[1] = (r * F - n * q - s * G) * Y),
      (e[2] = (T * g - m * R + p * C) * Y),
      (e[3] = (h * R - d * g - f * C) * Y),
      (e[4] = (c * P - a * q - l * D) * Y),
      (e[5] = (t * q - r * P + s * D) * Y),
      (e[6] = (m * M - _ * g - p * b) * Y),
      (e[7] = (u * g - h * M + f * b) * Y),
      (e[8] = (a * F - o * P + l * y) * Y),
      (e[9] = (n * P - t * F - s * y) * Y),
      (e[10] = (_ * R - T * M + p * S) * Y),
      (e[11] = (d * M - u * R - f * S) * Y),
      (e[12] = (o * D - a * G - c * y) * Y),
      (e[13] = (t * G - n * D + r * y) * Y),
      (e[14] = (T * b - _ * C - m * S) * Y),
      (e[15] = (u * C - d * b + h * S) * Y),
      this
    );
  }
  scale(e) {
    const t = this.elements,
      n = e.x,
      r = e.y,
      s = e.z;
    return (
      (t[0] *= n),
      (t[4] *= r),
      (t[8] *= s),
      (t[1] *= n),
      (t[5] *= r),
      (t[9] *= s),
      (t[2] *= n),
      (t[6] *= r),
      (t[10] *= s),
      (t[3] *= n),
      (t[7] *= r),
      (t[11] *= s),
      this
    );
  }
  getMaxScaleOnAxis() {
    const e = this.elements,
      t = e[0] * e[0] + e[1] * e[1] + e[2] * e[2],
      n = e[4] * e[4] + e[5] * e[5] + e[6] * e[6],
      r = e[8] * e[8] + e[9] * e[9] + e[10] * e[10];
    return Math.sqrt(Math.max(t, n, r));
  }
  makeTranslation(e, t, n) {
    return (
      e.isVector3
        ? this.set(1, 0, 0, e.x, 0, 1, 0, e.y, 0, 0, 1, e.z, 0, 0, 0, 1)
        : this.set(1, 0, 0, e, 0, 1, 0, t, 0, 0, 1, n, 0, 0, 0, 1),
      this
    );
  }
  makeRotationX(e) {
    const t = Math.cos(e),
      n = Math.sin(e);
    return (this.set(1, 0, 0, 0, 0, t, -n, 0, 0, n, t, 0, 0, 0, 0, 1), this);
  }
  makeRotationY(e) {
    const t = Math.cos(e),
      n = Math.sin(e);
    return (this.set(t, 0, n, 0, 0, 1, 0, 0, -n, 0, t, 0, 0, 0, 0, 1), this);
  }
  makeRotationZ(e) {
    const t = Math.cos(e),
      n = Math.sin(e);
    return (this.set(t, -n, 0, 0, n, t, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1), this);
  }
  makeRotationAxis(e, t) {
    const n = Math.cos(t),
      r = Math.sin(t),
      s = 1 - n,
      a = e.x,
      o = e.y,
      c = e.z,
      l = s * a,
      u = s * o;
    return (
      this.set(
        l * a + n,
        l * o - r * c,
        l * c + r * o,
        0,
        l * o + r * c,
        u * o + n,
        u * c - r * a,
        0,
        l * c - r * o,
        u * c + r * a,
        s * c * c + n,
        0,
        0,
        0,
        0,
        1,
      ),
      this
    );
  }
  makeScale(e, t, n) {
    return (this.set(e, 0, 0, 0, 0, t, 0, 0, 0, 0, n, 0, 0, 0, 0, 1), this);
  }
  makeShear(e, t, n, r, s, a) {
    return (this.set(1, n, s, 0, e, 1, a, 0, t, r, 1, 0, 0, 0, 0, 1), this);
  }
  compose(e, t, n) {
    const r = this.elements,
      s = t._x,
      a = t._y,
      o = t._z,
      c = t._w,
      l = s + s,
      u = a + a,
      d = o + o,
      h = s * l,
      f = s * u,
      _ = s * d,
      T = a * u,
      m = a * d,
      p = o * d,
      S = c * l,
      b = c * u,
      M = c * d,
      C = n.x,
      R = n.y,
      g = n.z;
    return (
      (r[0] = (1 - (T + p)) * C),
      (r[1] = (f + M) * C),
      (r[2] = (_ - b) * C),
      (r[3] = 0),
      (r[4] = (f - M) * R),
      (r[5] = (1 - (h + p)) * R),
      (r[6] = (m + S) * R),
      (r[7] = 0),
      (r[8] = (_ + b) * g),
      (r[9] = (m - S) * g),
      (r[10] = (1 - (h + T)) * g),
      (r[11] = 0),
      (r[12] = e.x),
      (r[13] = e.y),
      (r[14] = e.z),
      (r[15] = 1),
      this
    );
  }
  decompose(e, t, n) {
    const r = this.elements;
    ((e.x = r[12]), (e.y = r[13]), (e.z = r[14]));
    const s = this.determinantAffine();
    if (s === 0) return (n.set(1, 1, 1), t.identity(), this);
    let a = ii.set(r[0], r[1], r[2]).length();
    const o = ii.set(r[4], r[5], r[6]).length(),
      c = ii.set(r[8], r[9], r[10]).length();
    (s < 0 && (a = -a), nn.copy(this));
    const l = 1 / a,
      u = 1 / o,
      d = 1 / c;
    return (
      (nn.elements[0] *= l),
      (nn.elements[1] *= l),
      (nn.elements[2] *= l),
      (nn.elements[4] *= u),
      (nn.elements[5] *= u),
      (nn.elements[6] *= u),
      (nn.elements[8] *= d),
      (nn.elements[9] *= d),
      (nn.elements[10] *= d),
      t.setFromRotationMatrix(nn),
      (n.x = a),
      (n.y = o),
      (n.z = c),
      this
    );
  }
  makePerspective(e, t, n, r, s, a, o = 2e3, c = !1) {
    const l = this.elements,
      u = (2 * s) / (t - e),
      d = (2 * s) / (n - r),
      h = (t + e) / (t - e),
      f = (n + r) / (n - r);
    let _, T;
    if (c) ((_ = s / (a - s)), (T = (a * s) / (a - s)));
    else if (o === 2e3)
      ((_ = -(a + s) / (a - s)), (T = (-2 * a * s) / (a - s)));
    else if (o === 2001) ((_ = -a / (a - s)), (T = (-a * s) / (a - s)));
    else
      throw new Error(
        "THREE.Matrix4.makePerspective(): Invalid coordinate system: " + o,
      );
    return (
      (l[0] = u),
      (l[4] = 0),
      (l[8] = h),
      (l[12] = 0),
      (l[1] = 0),
      (l[5] = d),
      (l[9] = f),
      (l[13] = 0),
      (l[2] = 0),
      (l[6] = 0),
      (l[10] = _),
      (l[14] = T),
      (l[3] = 0),
      (l[7] = 0),
      (l[11] = -1),
      (l[15] = 0),
      this
    );
  }
  makeOrthographic(e, t, n, r, s, a, o = 2e3, c = !1) {
    const l = this.elements,
      u = 2 / (t - e),
      d = 2 / (n - r),
      h = -(t + e) / (t - e),
      f = -(n + r) / (n - r);
    let _, T;
    if (c) ((_ = 1 / (a - s)), (T = a / (a - s)));
    else if (o === 2e3) ((_ = -2 / (a - s)), (T = -(a + s) / (a - s)));
    else if (o === 2001) ((_ = -1 / (a - s)), (T = -s / (a - s)));
    else
      throw new Error(
        "THREE.Matrix4.makeOrthographic(): Invalid coordinate system: " + o,
      );
    return (
      (l[0] = u),
      (l[4] = 0),
      (l[8] = 0),
      (l[12] = h),
      (l[1] = 0),
      (l[5] = d),
      (l[9] = 0),
      (l[13] = f),
      (l[2] = 0),
      (l[6] = 0),
      (l[10] = _),
      (l[14] = T),
      (l[3] = 0),
      (l[7] = 0),
      (l[11] = 0),
      (l[15] = 1),
      this
    );
  }
  equals(e) {
    const t = this.elements,
      n = e.elements;
    for (let r = 0; r < 16; r++) if (t[r] !== n[r]) return !1;
    return !0;
  }
  fromArray(e, t = 0) {
    for (let n = 0; n < 16; n++) this.elements[n] = e[n + t];
    return this;
  }
  toArray(e = [], t = 0) {
    const n = this.elements;
    return (
      (e[t] = n[0]),
      (e[t + 1] = n[1]),
      (e[t + 2] = n[2]),
      (e[t + 3] = n[3]),
      (e[t + 4] = n[4]),
      (e[t + 5] = n[5]),
      (e[t + 6] = n[6]),
      (e[t + 7] = n[7]),
      (e[t + 8] = n[8]),
      (e[t + 9] = n[9]),
      (e[t + 10] = n[10]),
      (e[t + 11] = n[11]),
      (e[t + 12] = n[12]),
      (e[t + 13] = n[13]),
      (e[t + 14] = n[14]),
      (e[t + 15] = n[15]),
      e
    );
  }
};
Cr.prototype.isMatrix4 = !0;
let lt = Cr;
const ii = new O(),
  nn = new lt(),
  Vo = new O(0, 0, 0),
  ko = new O(1, 1, 1),
  Pn = new O(),
  ji = new O(),
  Jt = new O(),
  Hs = new lt(),
  Vs = new Si();
class bn {
  constructor(e = 0, t = 0, n = 0, r = bn.DEFAULT_ORDER) {
    ((this.isEuler = !0),
      (this._x = e),
      (this._y = t),
      (this._z = n),
      (this._order = r));
  }
  get x() {
    return this._x;
  }
  set x(e) {
    ((this._x = e), this._onChangeCallback());
  }
  get y() {
    return this._y;
  }
  set y(e) {
    ((this._y = e), this._onChangeCallback());
  }
  get z() {
    return this._z;
  }
  set z(e) {
    ((this._z = e), this._onChangeCallback());
  }
  get order() {
    return this._order;
  }
  set order(e) {
    ((this._order = e), this._onChangeCallback());
  }
  set(e, t, n, r = this._order) {
    return (
      (this._x = e),
      (this._y = t),
      (this._z = n),
      (this._order = r),
      this._onChangeCallback(),
      this
    );
  }
  clone() {
    return new this.constructor(this._x, this._y, this._z, this._order);
  }
  copy(e) {
    return (
      (this._x = e._x),
      (this._y = e._y),
      (this._z = e._z),
      (this._order = e._order),
      this._onChangeCallback(),
      this
    );
  }
  setFromRotationMatrix(e, t = this._order, n = !0) {
    const r = e.elements,
      s = r[0],
      a = r[4],
      o = r[8],
      c = r[1],
      l = r[5],
      u = r[9],
      d = r[2],
      h = r[6],
      f = r[10];
    switch (t) {
      case "XYZ":
        ((this._y = Math.asin(Je(o, -1, 1))),
          Math.abs(o) < 0.9999999
            ? ((this._x = Math.atan2(-u, f)), (this._z = Math.atan2(-a, s)))
            : ((this._x = Math.atan2(h, l)), (this._z = 0)));
        break;
      case "YXZ":
        ((this._x = Math.asin(-Je(u, -1, 1))),
          Math.abs(u) < 0.9999999
            ? ((this._y = Math.atan2(o, f)), (this._z = Math.atan2(c, l)))
            : ((this._y = Math.atan2(-d, s)), (this._z = 0)));
        break;
      case "ZXY":
        ((this._x = Math.asin(Je(h, -1, 1))),
          Math.abs(h) < 0.9999999
            ? ((this._y = Math.atan2(-d, f)), (this._z = Math.atan2(-a, l)))
            : ((this._y = 0), (this._z = Math.atan2(c, s))));
        break;
      case "ZYX":
        ((this._y = Math.asin(-Je(d, -1, 1))),
          Math.abs(d) < 0.9999999
            ? ((this._x = Math.atan2(h, f)), (this._z = Math.atan2(c, s)))
            : ((this._x = 0), (this._z = Math.atan2(-a, l))));
        break;
      case "YZX":
        ((this._z = Math.asin(Je(c, -1, 1))),
          Math.abs(c) < 0.9999999
            ? ((this._x = Math.atan2(-u, l)), (this._y = Math.atan2(-d, s)))
            : ((this._x = 0), (this._y = Math.atan2(o, f))));
        break;
      case "XZY":
        ((this._z = Math.asin(-Je(a, -1, 1))),
          Math.abs(a) < 0.9999999
            ? ((this._x = Math.atan2(h, l)), (this._y = Math.atan2(o, s)))
            : ((this._x = Math.atan2(-u, f)), (this._y = 0)));
        break;
      default:
        Fe(
          "Euler: .setFromRotationMatrix() encountered an unknown order: " + t,
        );
    }
    return ((this._order = t), n === !0 && this._onChangeCallback(), this);
  }
  setFromQuaternion(e, t, n) {
    return (
      Hs.makeRotationFromQuaternion(e),
      this.setFromRotationMatrix(Hs, t, n)
    );
  }
  setFromVector3(e, t = this._order) {
    return this.set(e.x, e.y, e.z, t);
  }
  reorder(e) {
    return (Vs.setFromEuler(this), this.setFromQuaternion(Vs, e));
  }
  equals(e) {
    return (
      e._x === this._x &&
      e._y === this._y &&
      e._z === this._z &&
      e._order === this._order
    );
  }
  fromArray(e) {
    return (
      (this._x = e[0]),
      (this._y = e[1]),
      (this._z = e[2]),
      e[3] !== void 0 && (this._order = e[3]),
      this._onChangeCallback(),
      this
    );
  }
  toArray(e = [], t = 0) {
    return (
      (e[t] = this._x),
      (e[t + 1] = this._y),
      (e[t + 2] = this._z),
      (e[t + 3] = this._order),
      e
    );
  }
  _onChange(e) {
    return ((this._onChangeCallback = e), this);
  }
  _onChangeCallback() {}
  *[Symbol.iterator]() {
    (yield this._x, yield this._y, yield this._z, yield this._order);
  }
}
bn.DEFAULT_ORDER = "XYZ";
class za {
  constructor() {
    this.mask = 1;
  }
  set(e) {
    this.mask = ((1 << e) | 0) >>> 0;
  }
  enable(e) {
    this.mask |= (1 << e) | 0;
  }
  enableAll() {
    this.mask = -1;
  }
  toggle(e) {
    this.mask ^= (1 << e) | 0;
  }
  disable(e) {
    this.mask &= ~((1 << e) | 0);
  }
  disableAll() {
    this.mask = 0;
  }
  test(e) {
    return (this.mask & e.mask) !== 0;
  }
  isEnabled(e) {
    return (this.mask & ((1 << e) | 0)) !== 0;
  }
}
let Wo = 0;
const ks = new O(),
  ri = new Si(),
  xn = new lt(),
  er = new O(),
  Li = new O(),
  Xo = new O(),
  qo = new Si(),
  Ws = new O(1, 0, 0),
  Xs = new O(0, 1, 0),
  qs = new O(0, 0, 1),
  Ys = { type: "added" },
  Yo = { type: "removed" },
  si = { type: "childadded", child: null },
  Fr = { type: "childremoved", child: null };
class Rt extends qn {
  constructor() {
    (super(),
      (this.isObject3D = !0),
      Object.defineProperty(this, "id", { value: Wo++ }),
      (this.uuid = Mi()),
      (this.name = ""),
      (this.type = "Object3D"),
      (this.parent = null),
      (this.children = []),
      (this.up = Rt.DEFAULT_UP.clone()));
    const e = new O(),
      t = new bn(),
      n = new Si(),
      r = new O(1, 1, 1);
    function s() {
      n.setFromEuler(t, !1);
    }
    function a() {
      t.setFromQuaternion(n, void 0, !1);
    }
    (t._onChange(s),
      n._onChange(a),
      Object.defineProperties(this, {
        position: { configurable: !0, enumerable: !0, value: e },
        rotation: { configurable: !0, enumerable: !0, value: t },
        quaternion: { configurable: !0, enumerable: !0, value: n },
        scale: { configurable: !0, enumerable: !0, value: r },
        modelViewMatrix: { value: new lt() },
        normalMatrix: { value: new ze() },
      }),
      (this.matrix = new lt()),
      (this.matrixWorld = new lt()),
      (this.matrixAutoUpdate = Rt.DEFAULT_MATRIX_AUTO_UPDATE),
      (this.matrixWorldAutoUpdate = Rt.DEFAULT_MATRIX_WORLD_AUTO_UPDATE),
      (this.matrixWorldNeedsUpdate = !1),
      (this.layers = new za()),
      (this.visible = !0),
      (this.castShadow = !1),
      (this.receiveShadow = !1),
      (this.frustumCulled = !0),
      (this.renderOrder = 0),
      (this.animations = []),
      (this.customDepthMaterial = void 0),
      (this.customDistanceMaterial = void 0),
      (this.static = !1),
      (this.userData = {}),
      (this.pivot = null));
  }
  onBeforeShadow() {}
  onAfterShadow() {}
  onBeforeRender() {}
  onAfterRender() {}
  applyMatrix4(e) {
    (this.matrixAutoUpdate && this.updateMatrix(),
      this.matrix.premultiply(e),
      this.matrix.decompose(this.position, this.quaternion, this.scale),
      this.pivot !== null &&
        this.position
          .copy(this.pivot)
          .applyMatrix4(this.matrix)
          .sub(this.pivot));
  }
  applyQuaternion(e) {
    return (this.quaternion.premultiply(e), this);
  }
  setRotationFromAxisAngle(e, t) {
    this.quaternion.setFromAxisAngle(e, t);
  }
  setRotationFromEuler(e) {
    this.quaternion.setFromEuler(e, !0);
  }
  setRotationFromMatrix(e) {
    this.quaternion.setFromRotationMatrix(e);
  }
  setRotationFromQuaternion(e) {
    this.quaternion.copy(e);
  }
  rotateOnAxis(e, t) {
    return (ri.setFromAxisAngle(e, t), this.quaternion.multiply(ri), this);
  }
  rotateOnWorldAxis(e, t) {
    return (ri.setFromAxisAngle(e, t), this.quaternion.premultiply(ri), this);
  }
  rotateX(e) {
    return this.rotateOnAxis(Ws, e);
  }
  rotateY(e) {
    return this.rotateOnAxis(Xs, e);
  }
  rotateZ(e) {
    return this.rotateOnAxis(qs, e);
  }
  translateOnAxis(e, t) {
    return (
      ks.copy(e).applyQuaternion(this.quaternion),
      this.position.add(ks.multiplyScalar(t)),
      this
    );
  }
  translateX(e) {
    return this.translateOnAxis(Ws, e);
  }
  translateY(e) {
    return this.translateOnAxis(Xs, e);
  }
  translateZ(e) {
    return this.translateOnAxis(qs, e);
  }
  localToWorld(e) {
    return (this.updateWorldMatrix(!0, !1), e.applyMatrix4(this.matrixWorld));
  }
  worldToLocal(e) {
    return (
      this.updateWorldMatrix(!0, !1),
      e.applyMatrix4(xn.copy(this.matrixWorld).invert())
    );
  }
  lookAt(e, t, n) {
    e.isVector3 ? er.copy(e) : er.set(e, t, n);
    const r = this.parent;
    (this.updateWorldMatrix(!0, !1),
      Li.setFromMatrixPosition(this.matrixWorld),
      this.isCamera || this.isLight
        ? xn.lookAt(Li, er, this.up)
        : xn.lookAt(er, Li, this.up),
      this.quaternion.setFromRotationMatrix(xn),
      r &&
        (xn.extractRotation(r.matrixWorld),
        ri.setFromRotationMatrix(xn),
        this.quaternion.premultiply(ri.invert())));
  }
  add(e) {
    if (arguments.length > 1) {
      for (let t = 0; t < arguments.length; t++) this.add(arguments[t]);
      return this;
    }
    return e === this
      ? (st("Object3D.add: object can't be added as a child of itself.", e),
        this)
      : (e && e.isObject3D
          ? (e.removeFromParent(),
            (e.parent = this),
            this.children.push(e),
            e.dispatchEvent(Ys),
            (si.child = e),
            this.dispatchEvent(si),
            (si.child = null))
          : st("Object3D.add: object not an instance of THREE.Object3D.", e),
        this);
  }
  remove(e) {
    if (arguments.length > 1) {
      for (let n = 0; n < arguments.length; n++) this.remove(arguments[n]);
      return this;
    }
    const t = this.children.indexOf(e);
    return (
      t !== -1 &&
        ((e.parent = null),
        this.children.splice(t, 1),
        e.dispatchEvent(Yo),
        (Fr.child = e),
        this.dispatchEvent(Fr),
        (Fr.child = null)),
      this
    );
  }
  removeFromParent() {
    const e = this.parent;
    return (e !== null && e.remove(this), this);
  }
  clear() {
    return this.remove(...this.children);
  }
  attach(e) {
    return (
      this.updateWorldMatrix(!0, !1),
      xn.copy(this.matrixWorld).invert(),
      e.parent !== null &&
        (e.parent.updateWorldMatrix(!0, !1), xn.multiply(e.parent.matrixWorld)),
      e.applyMatrix4(xn),
      e.removeFromParent(),
      (e.parent = this),
      this.children.push(e),
      e.updateWorldMatrix(!1, !0),
      e.dispatchEvent(Ys),
      (si.child = e),
      this.dispatchEvent(si),
      (si.child = null),
      this
    );
  }
  getObjectById(e) {
    return this.getObjectByProperty("id", e);
  }
  getObjectByName(e) {
    return this.getObjectByProperty("name", e);
  }
  getObjectByProperty(e, t) {
    if (this[e] === t) return this;
    for (let n = 0, r = this.children.length; n < r; n++) {
      const a = this.children[n].getObjectByProperty(e, t);
      if (a !== void 0) return a;
    }
  }
  getObjectsByProperty(e, t, n = []) {
    this[e] === t && n.push(this);
    const r = this.children;
    for (let s = 0, a = r.length; s < a; s++)
      r[s].getObjectsByProperty(e, t, n);
    return n;
  }
  getWorldPosition(e) {
    return (
      this.updateWorldMatrix(!0, !1),
      e.setFromMatrixPosition(this.matrixWorld)
    );
  }
  getWorldQuaternion(e) {
    return (
      this.updateWorldMatrix(!0, !1),
      this.matrixWorld.decompose(Li, e, Xo),
      e
    );
  }
  getWorldScale(e) {
    return (
      this.updateWorldMatrix(!0, !1),
      this.matrixWorld.decompose(Li, qo, e),
      e
    );
  }
  getWorldDirection(e) {
    this.updateWorldMatrix(!0, !1);
    const t = this.matrixWorld.elements;
    return e.set(t[8], t[9], t[10]).normalize();
  }
  raycast() {}
  intersectsFrustum() {
    return !0;
  }
  traverse(e) {
    e(this);
    const t = this.children;
    for (let n = 0, r = t.length; n < r; n++) t[n].traverse(e);
  }
  traverseVisible(e) {
    if (this.visible === !1) return;
    e(this);
    const t = this.children;
    for (let n = 0, r = t.length; n < r; n++) t[n].traverseVisible(e);
  }
  traverseAncestors(e) {
    const t = this.parent;
    t !== null && (e(t), t.traverseAncestors(e));
  }
  updateMatrix() {
    this.matrix.compose(this.position, this.quaternion, this.scale);
    const e = this.pivot;
    if (e !== null) {
      const t = e.x,
        n = e.y,
        r = e.z,
        s = this.matrix.elements;
      ((s[12] += t - s[0] * t - s[4] * n - s[8] * r),
        (s[13] += n - s[1] * t - s[5] * n - s[9] * r),
        (s[14] += r - s[2] * t - s[6] * n - s[10] * r));
    }
    this.matrixWorldNeedsUpdate = !0;
  }
  updateMatrixWorld(e) {
    (this.matrixAutoUpdate && this.updateMatrix(),
      (this.matrixWorldNeedsUpdate || e) &&
        (this.matrixWorldAutoUpdate === !0 &&
          (this.parent === null
            ? this.matrixWorld.copy(this.matrix)
            : this.matrixWorld.multiplyMatrices(
                this.parent.matrixWorld,
                this.matrix,
              )),
        (this.matrixWorldNeedsUpdate = !1),
        (e = !0)));
    const t = this.children;
    for (let n = 0, r = t.length; n < r; n++) t[n].updateMatrixWorld(e);
  }
  updateWorldMatrix(e, t, n = !1) {
    const r = this.parent;
    if (
      (e === !0 && r !== null && r.updateWorldMatrix(!0, !1),
      this.matrixAutoUpdate && this.updateMatrix(),
      (this.matrixWorldNeedsUpdate || n) &&
        (this.matrixWorldAutoUpdate === !0 &&
          (this.parent === null
            ? this.matrixWorld.copy(this.matrix)
            : this.matrixWorld.multiplyMatrices(
                this.parent.matrixWorld,
                this.matrix,
              )),
        (this.matrixWorldNeedsUpdate = !1),
        (n = !0)),
      t === !0)
    ) {
      const s = this.children;
      for (let a = 0, o = s.length; a < o; a++)
        s[a].updateWorldMatrix(!1, !0, n);
    }
  }
  toJSON(e) {
    const t = e === void 0 || typeof e == "string",
      n = {};
    t &&
      ((e = {
        geometries: {},
        materials: {},
        textures: {},
        images: {},
        shapes: {},
        skeletons: {},
        animations: {},
        nodes: {},
      }),
      (n.metadata = {
        version: 4.7,
        type: "Object",
        generator: "Object3D.toJSON",
      }));
    const r = {};
    ((r.uuid = this.uuid),
      (r.type = this.type),
      (r.name = this.name),
      (r.castShadow = this.castShadow),
      (r.receiveShadow = this.receiveShadow),
      (r.visible = this.visible),
      (r.frustumCulled = this.frustumCulled),
      (r.renderOrder = this.renderOrder),
      (r.static = this.static),
      (r.matrixAutoUpdate = this.matrixAutoUpdate),
      Object.keys(this.userData).length > 0 && (r.userData = this.userData),
      (r.layers = this.layers.mask),
      (r.matrix = this.matrix.toArray()),
      (r.up = this.up.toArray()),
      this.pivot !== null && (r.pivot = this.pivot.toArray()),
      this.morphTargetDictionary !== void 0 &&
        (r.morphTargetDictionary = Object.assign(
          {},
          this.morphTargetDictionary,
        )),
      this.morphTargetInfluences !== void 0 &&
        (r.morphTargetInfluences = this.morphTargetInfluences.slice()),
      this.isInstancedMesh &&
        ((r.type = "InstancedMesh"),
        (r.count = this.count),
        (r.instanceMatrix = this.instanceMatrix.toJSON()),
        this.instanceColor !== null &&
          (r.instanceColor = this.instanceColor.toJSON())),
      this.isBatchedMesh &&
        ((r.type = "BatchedMesh"),
        (r.perObjectFrustumCulled = this.perObjectFrustumCulled),
        (r.sortObjects = this.sortObjects),
        (r.drawRanges = this._drawRanges),
        (r.reservedRanges = this._reservedRanges),
        (r.geometryInfo = this._geometryInfo.map((o) => ({
          ...o,
          boundingBox: o.boundingBox ? o.boundingBox.toJSON() : void 0,
          boundingSphere: o.boundingSphere ? o.boundingSphere.toJSON() : void 0,
        }))),
        (r.instanceInfo = this._instanceInfo.map((o) => ({ ...o }))),
        (r.availableInstanceIds = this._availableInstanceIds.slice()),
        (r.availableGeometryIds = this._availableGeometryIds.slice()),
        (r.nextIndexStart = this._nextIndexStart),
        (r.nextVertexStart = this._nextVertexStart),
        (r.geometryCount = this._geometryCount),
        (r.maxInstanceCount = this._maxInstanceCount),
        (r.maxVertexCount = this._maxVertexCount),
        (r.maxIndexCount = this._maxIndexCount),
        (r.geometryInitialized = this._geometryInitialized),
        (r.matricesTexture = this._matricesTexture.toJSON(e)),
        (r.indirectTexture = this._indirectTexture.toJSON(e)),
        this._colorsTexture !== null &&
          (r.colorsTexture = this._colorsTexture.toJSON(e)),
        this.boundingSphere !== null &&
          (r.boundingSphere = this.boundingSphere.toJSON()),
        this.boundingBox !== null &&
          (r.boundingBox = this.boundingBox.toJSON())));
    function s(o, c) {
      return (o[c.uuid] === void 0 && (o[c.uuid] = c.toJSON(e)), c.uuid);
    }
    if (this.isScene)
      (this.background &&
        (this.background.isColor
          ? (r.background = this.background.toJSON())
          : this.background.isTexture &&
            (r.background = this.background.toJSON(e).uuid)),
        this.environment &&
          this.environment.isTexture &&
          this.environment.isRenderTargetTexture !== !0 &&
          (r.environment = this.environment.toJSON(e).uuid));
    else if (this.isMesh || this.isLine || this.isPoints) {
      r.geometry = s(e.geometries, this.geometry);
      const o = this.geometry.parameters;
      if (o !== void 0 && o.shapes !== void 0) {
        const c = o.shapes;
        if (Array.isArray(c))
          for (let l = 0, u = c.length; l < u; l++) {
            const d = c[l];
            s(e.shapes, d);
          }
        else s(e.shapes, c);
      }
    }
    if (
      (this.isSkinnedMesh &&
        ((r.bindMode = this.bindMode),
        (r.bindMatrix = this.bindMatrix.toArray()),
        this.skeleton !== void 0 &&
          (s(e.skeletons, this.skeleton), (r.skeleton = this.skeleton.uuid))),
      this.material !== void 0)
    )
      if (Array.isArray(this.material)) {
        const o = [];
        for (let c = 0, l = this.material.length; c < l; c++)
          o.push(s(e.materials, this.material[c]));
        r.material = o;
      } else r.material = s(e.materials, this.material);
    if (this.children.length > 0) {
      r.children = [];
      for (let o = 0; o < this.children.length; o++)
        r.children.push(this.children[o].toJSON(e).object);
    }
    if (this.animations.length > 0) {
      r.animations = [];
      for (let o = 0; o < this.animations.length; o++) {
        const c = this.animations[o];
        r.animations.push(s(e.animations, c));
      }
    }
    if (t) {
      const o = a(e.geometries),
        c = a(e.materials),
        l = a(e.textures),
        u = a(e.images),
        d = a(e.shapes),
        h = a(e.skeletons),
        f = a(e.animations),
        _ = a(e.nodes);
      (o.length > 0 && (n.geometries = o),
        c.length > 0 && (n.materials = c),
        l.length > 0 && (n.textures = l),
        u.length > 0 && (n.images = u),
        d.length > 0 && (n.shapes = d),
        h.length > 0 && (n.skeletons = h),
        f.length > 0 && (n.animations = f),
        _.length > 0 && (n.nodes = _));
    }
    return ((n.object = r), n);
    function a(o) {
      const c = [];
      for (const l in o) {
        const u = o[l];
        (delete u.metadata, c.push(u));
      }
      return c;
    }
  }
  clone(e) {
    return new this.constructor().copy(this, e);
  }
  copy(e, t = !0) {
    if (
      ((this.name = e.name),
      this.up.copy(e.up),
      this.position.copy(e.position),
      (this.rotation.order = e.rotation.order),
      this.quaternion.copy(e.quaternion),
      this.scale.copy(e.scale),
      (this.pivot = e.pivot !== null ? e.pivot.clone() : null),
      this.matrix.copy(e.matrix),
      this.matrixWorld.copy(e.matrixWorld),
      (this.matrixAutoUpdate = e.matrixAutoUpdate),
      (this.matrixWorldAutoUpdate = e.matrixWorldAutoUpdate),
      (this.matrixWorldNeedsUpdate = e.matrixWorldNeedsUpdate),
      (this.layers.mask = e.layers.mask),
      (this.visible = e.visible),
      (this.castShadow = e.castShadow),
      (this.receiveShadow = e.receiveShadow),
      (this.frustumCulled = e.frustumCulled),
      (this.renderOrder = e.renderOrder),
      (this.static = e.static),
      (this.animations = e.animations.slice()),
      (this.userData = JSON.parse(JSON.stringify(e.userData))),
      t === !0)
    )
      for (let n = 0; n < e.children.length; n++) {
        const r = e.children[n];
        this.add(r.clone());
      }
    return this;
  }
  dispose() {
    this.dispatchEvent({ type: "dispose" });
  }
}
Rt.DEFAULT_UP = new O(0, 1, 0);
Rt.DEFAULT_MATRIX_AUTO_UPDATE = !0;
Rt.DEFAULT_MATRIX_WORLD_AUTO_UPDATE = !0;
class Tn extends Rt {
  constructor() {
    (super(), (this.isGroup = !0), (this.type = "Group"));
  }
}
const Ko = { type: "move" };
class Or {
  constructor() {
    ((this._targetRay = null), (this._grip = null), (this._hand = null));
  }
  getHandSpace() {
    return (
      this._hand === null &&
        ((this._hand = new Tn()),
        (this._hand.matrixAutoUpdate = !1),
        (this._hand.visible = !1),
        (this._hand.joints = {}),
        (this._hand.inputState = { pinching: !1 })),
      this._hand
    );
  }
  getTargetRaySpace() {
    return (
      this._targetRay === null &&
        ((this._targetRay = new Tn()),
        (this._targetRay.matrixAutoUpdate = !1),
        (this._targetRay.visible = !1),
        (this._targetRay.hasLinearVelocity = !1),
        (this._targetRay.linearVelocity = new O()),
        (this._targetRay.hasAngularVelocity = !1),
        (this._targetRay.angularVelocity = new O())),
      this._targetRay
    );
  }
  getGripSpace() {
    return (
      this._grip === null &&
        ((this._grip = new Tn()),
        (this._grip.matrixAutoUpdate = !1),
        (this._grip.visible = !1),
        (this._grip.hasLinearVelocity = !1),
        (this._grip.linearVelocity = new O()),
        (this._grip.hasAngularVelocity = !1),
        (this._grip.angularVelocity = new O()),
        (this._grip.eventsEnabled = !1)),
      this._grip
    );
  }
  dispatchEvent(e) {
    return (
      this._targetRay !== null && this._targetRay.dispatchEvent(e),
      this._grip !== null && this._grip.dispatchEvent(e),
      this._hand !== null && this._hand.dispatchEvent(e),
      this
    );
  }
  connect(e) {
    if (e && e.hand) {
      const t = this._hand;
      if (t) for (const n of e.hand.values()) this._getHandJoint(t, n);
    }
    return (this.dispatchEvent({ type: "connected", data: e }), this);
  }
  disconnect(e) {
    return (
      this.dispatchEvent({ type: "disconnected", data: e }),
      this._targetRay !== null && (this._targetRay.visible = !1),
      this._grip !== null && (this._grip.visible = !1),
      this._hand !== null && (this._hand.visible = !1),
      this
    );
  }
  update(e, t, n) {
    let r = null,
      s = null,
      a = null;
    const o = this._targetRay,
      c = this._grip,
      l = this._hand;
    if (e && t.session.visibilityState !== "visible-blurred") {
      if (l && e.hand) {
        a = !0;
        for (const T of e.hand.values()) {
          const m = t.getJointPose(T, n),
            p = this._getHandJoint(l, T);
          (m !== null &&
            (p.matrix.fromArray(m.transform.matrix),
            p.matrix.decompose(p.position, p.quaternion, p.scale),
            (p.matrixWorldNeedsUpdate = !0),
            (p.jointRadius = m.radius)),
            (p.visible = m !== null));
        }
        const u = l.joints["index-finger-tip"],
          d = l.joints["thumb-tip"],
          h = u.position.distanceTo(d.position),
          f = 0.02,
          _ = 0.005;
        l.inputState.pinching && h > f + _
          ? ((l.inputState.pinching = !1),
            this.dispatchEvent({
              type: "pinchend",
              handedness: e.handedness,
              target: this,
            }))
          : !l.inputState.pinching &&
            h <= f - _ &&
            ((l.inputState.pinching = !0),
            this.dispatchEvent({
              type: "pinchstart",
              handedness: e.handedness,
              target: this,
            }));
      } else
        c !== null &&
          e.gripSpace &&
          ((s = t.getPose(e.gripSpace, n)),
          s !== null &&
            (c.matrix.fromArray(s.transform.matrix),
            c.matrix.decompose(c.position, c.quaternion, c.scale),
            (c.matrixWorldNeedsUpdate = !0),
            s.linearVelocity
              ? ((c.hasLinearVelocity = !0),
                c.linearVelocity.copy(s.linearVelocity))
              : (c.hasLinearVelocity = !1),
            s.angularVelocity
              ? ((c.hasAngularVelocity = !0),
                c.angularVelocity.copy(s.angularVelocity))
              : (c.hasAngularVelocity = !1),
            c.eventsEnabled &&
              c.dispatchEvent({ type: "gripUpdated", data: e, target: this })));
      o !== null &&
        ((r = t.getPose(e.targetRaySpace, n)),
        r === null && s !== null && (r = s),
        r !== null &&
          (o.matrix.fromArray(r.transform.matrix),
          o.matrix.decompose(o.position, o.quaternion, o.scale),
          (o.matrixWorldNeedsUpdate = !0),
          r.linearVelocity
            ? ((o.hasLinearVelocity = !0),
              o.linearVelocity.copy(r.linearVelocity))
            : (o.hasLinearVelocity = !1),
          r.angularVelocity
            ? ((o.hasAngularVelocity = !0),
              o.angularVelocity.copy(r.angularVelocity))
            : (o.hasAngularVelocity = !1),
          this.dispatchEvent(Ko)));
    }
    return (
      o !== null && (o.visible = r !== null),
      c !== null && (c.visible = s !== null),
      l !== null && (l.visible = a !== null),
      this
    );
  }
  _getHandJoint(e, t) {
    if (e.joints[t.jointName] === void 0) {
      const n = new Tn();
      ((n.matrixAutoUpdate = !1),
        (n.visible = !1),
        (e.joints[t.jointName] = n),
        e.add(n));
    }
    return e.joints[t.jointName];
  }
}
const Ha = {
    aliceblue: 15792383,
    antiquewhite: 16444375,
    aqua: 65535,
    aquamarine: 8388564,
    azure: 15794175,
    beige: 16119260,
    bisque: 16770244,
    black: 0,
    blanchedalmond: 16772045,
    blue: 255,
    blueviolet: 9055202,
    brown: 10824234,
    burlywood: 14596231,
    cadetblue: 6266528,
    chartreuse: 8388352,
    chocolate: 13789470,
    coral: 16744272,
    cornflowerblue: 6591981,
    cornsilk: 16775388,
    crimson: 14423100,
    cyan: 65535,
    darkblue: 139,
    darkcyan: 35723,
    darkgoldenrod: 12092939,
    darkgray: 11119017,
    darkgreen: 25600,
    darkgrey: 11119017,
    darkkhaki: 12433259,
    darkmagenta: 9109643,
    darkolivegreen: 5597999,
    darkorange: 16747520,
    darkorchid: 10040012,
    darkred: 9109504,
    darksalmon: 15308410,
    darkseagreen: 9419919,
    darkslateblue: 4734347,
    darkslategray: 3100495,
    darkslategrey: 3100495,
    darkturquoise: 52945,
    darkviolet: 9699539,
    deeppink: 16716947,
    deepskyblue: 49151,
    dimgray: 6908265,
    dimgrey: 6908265,
    dodgerblue: 2003199,
    firebrick: 11674146,
    floralwhite: 16775920,
    forestgreen: 2263842,
    fuchsia: 16711935,
    gainsboro: 14474460,
    ghostwhite: 16316671,
    gold: 16766720,
    goldenrod: 14329120,
    gray: 8421504,
    green: 32768,
    greenyellow: 11403055,
    grey: 8421504,
    honeydew: 15794160,
    hotpink: 16738740,
    indianred: 13458524,
    indigo: 4915330,
    ivory: 16777200,
    khaki: 15787660,
    lavender: 15132410,
    lavenderblush: 16773365,
    lawngreen: 8190976,
    lemonchiffon: 16775885,
    lightblue: 11393254,
    lightcoral: 15761536,
    lightcyan: 14745599,
    lightgoldenrodyellow: 16448210,
    lightgray: 13882323,
    lightgreen: 9498256,
    lightgrey: 13882323,
    lightpink: 16758465,
    lightsalmon: 16752762,
    lightseagreen: 2142890,
    lightskyblue: 8900346,
    lightslategray: 7833753,
    lightslategrey: 7833753,
    lightsteelblue: 11584734,
    lightyellow: 16777184,
    lime: 65280,
    limegreen: 3329330,
    linen: 16445670,
    magenta: 16711935,
    maroon: 8388608,
    mediumaquamarine: 6737322,
    mediumblue: 205,
    mediumorchid: 12211667,
    mediumpurple: 9662683,
    mediumseagreen: 3978097,
    mediumslateblue: 8087790,
    mediumspringgreen: 64154,
    mediumturquoise: 4772300,
    mediumvioletred: 13047173,
    midnightblue: 1644912,
    mintcream: 16121850,
    mistyrose: 16770273,
    moccasin: 16770229,
    navajowhite: 16768685,
    navy: 128,
    oldlace: 16643558,
    olive: 8421376,
    olivedrab: 7048739,
    orange: 16753920,
    orangered: 16729344,
    orchid: 14315734,
    palegoldenrod: 15657130,
    palegreen: 10025880,
    paleturquoise: 11529966,
    palevioletred: 14381203,
    papayawhip: 16773077,
    peachpuff: 16767673,
    peru: 13468991,
    pink: 16761035,
    plum: 14524637,
    powderblue: 11591910,
    purple: 8388736,
    rebeccapurple: 6697881,
    red: 16711680,
    rosybrown: 12357519,
    royalblue: 4286945,
    saddlebrown: 9127187,
    salmon: 16416882,
    sandybrown: 16032864,
    seagreen: 3050327,
    seashell: 16774638,
    sienna: 10506797,
    silver: 12632256,
    skyblue: 8900331,
    slateblue: 6970061,
    slategray: 7372944,
    slategrey: 7372944,
    snow: 16775930,
    springgreen: 65407,
    steelblue: 4620980,
    tan: 13808780,
    teal: 32896,
    thistle: 14204888,
    tomato: 16737095,
    turquoise: 4251856,
    violet: 15631086,
    wheat: 16113331,
    white: 16777215,
    whitesmoke: 16119285,
    yellow: 16776960,
    yellowgreen: 10145074,
  },
  Ln = { h: 0, s: 0, l: 0 },
  tr = { h: 0, s: 0, l: 0 };
function Br(i, e, t) {
  return (
    t < 0 && (t += 1),
    t > 1 && (t -= 1),
    t < 1 / 6
      ? i + (e - i) * 6 * t
      : t < 1 / 2
        ? e
        : t < 2 / 3
          ? i + (e - i) * 6 * (2 / 3 - t)
          : i
  );
}
class We {
  constructor(e, t, n) {
    return (
      (this.isColor = !0),
      (this.r = 1),
      (this.g = 1),
      (this.b = 1),
      this.set(e, t, n)
    );
  }
  set(e, t, n) {
    if (t === void 0 && n === void 0) {
      const r = e;
      r && r.isColor
        ? this.copy(r)
        : typeof r == "number"
          ? this.setHex(r)
          : typeof r == "string" && this.setStyle(r);
    } else this.setRGB(e, t, n);
    return this;
  }
  setScalar(e) {
    return ((this.r = e), (this.g = e), (this.b = e), this);
  }
  setHex(e, t = Yt) {
    return (
      (e = Math.floor(e)),
      (this.r = ((e >> 16) & 255) / 255),
      (this.g = ((e >> 8) & 255) / 255),
      (this.b = (e & 255) / 255),
      je.colorSpaceToWorking(this, t),
      this
    );
  }
  setRGB(e, t, n, r = je.workingColorSpace) {
    return (
      (this.r = e),
      (this.g = t),
      (this.b = n),
      je.colorSpaceToWorking(this, r),
      this
    );
  }
  setHSL(e, t, n, r = je.workingColorSpace) {
    if (((e = us(e, 1)), (t = Je(t, 0, 1)), (n = Je(n, 0, 1)), t === 0))
      this.r = this.g = this.b = n;
    else {
      const s = n <= 0.5 ? n * (1 + t) : n + t - n * t,
        a = 2 * n - s;
      ((this.r = Br(a, s, e + 1 / 3)),
        (this.g = Br(a, s, e)),
        (this.b = Br(a, s, e - 1 / 3)));
    }
    return (je.colorSpaceToWorking(this, r), this);
  }
  setStyle(e, t = Yt) {
    function n(s) {
      s !== void 0 &&
        parseFloat(s) < 1 &&
        Fe("Color: Alpha component of " + e + " will be ignored.");
    }
    let r;
    if ((r = /^(\w+)\(([^\)]*)\)/.exec(e))) {
      let s;
      const a = r[1],
        o = r[2];
      switch (a) {
        case "rgb":
        case "rgba":
          if (
            (s =
              /^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(
                o,
              ))
          )
            return (
              n(s[4]),
              this.setRGB(
                Math.min(255, parseInt(s[1], 10)) / 255,
                Math.min(255, parseInt(s[2], 10)) / 255,
                Math.min(255, parseInt(s[3], 10)) / 255,
                t,
              )
            );
          if (
            (s =
              /^\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(
                o,
              ))
          )
            return (
              n(s[4]),
              this.setRGB(
                Math.min(100, parseFloat(s[1])) / 100,
                Math.min(100, parseFloat(s[2])) / 100,
                Math.min(100, parseFloat(s[3])) / 100,
                t,
              )
            );
          break;
        case "hsl":
        case "hsla":
          if (
            (s =
              /^\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(
                o,
              ))
          )
            return (
              n(s[4]),
              this.setHSL(
                parseFloat(s[1]) / 360,
                parseFloat(s[2]) / 100,
                parseFloat(s[3]) / 100,
                t,
              )
            );
          break;
        default:
          Fe("Color: Unknown color model " + e);
      }
    } else if ((r = /^\#([A-Fa-f\d]+)$/.exec(e))) {
      const s = r[1],
        a = s.length;
      if (a === 3)
        return this.setRGB(
          parseInt(s.charAt(0), 16) / 15,
          parseInt(s.charAt(1), 16) / 15,
          parseInt(s.charAt(2), 16) / 15,
          t,
        );
      if (a === 6) return this.setHex(parseInt(s, 16), t);
      Fe("Color: Invalid hex color " + e);
    } else if (e && e.length > 0) return this.setColorName(e, t);
    return this;
  }
  setColorName(e, t = Yt) {
    const n = Ha[e.toLowerCase()];
    return (
      n !== void 0 ? this.setHex(n, t) : Fe("Color: Unknown color " + e),
      this
    );
  }
  clone() {
    return new this.constructor(this.r, this.g, this.b);
  }
  copy(e) {
    return ((this.r = e.r), (this.g = e.g), (this.b = e.b), this);
  }
  copySRGBToLinear(e) {
    return ((this.r = An(e.r)), (this.g = An(e.g)), (this.b = An(e.b)), this);
  }
  copyLinearToSRGB(e) {
    return ((this.r = _i(e.r)), (this.g = _i(e.g)), (this.b = _i(e.b)), this);
  }
  convertSRGBToLinear() {
    return (this.copySRGBToLinear(this), this);
  }
  convertLinearToSRGB() {
    return (this.copyLinearToSRGB(this), this);
  }
  getHex(e = Yt) {
    return (
      je.workingToColorSpace(Ot.copy(this), e),
      Math.round(Je(Ot.r * 255, 0, 255)) * 65536 +
        Math.round(Je(Ot.g * 255, 0, 255)) * 256 +
        Math.round(Je(Ot.b * 255, 0, 255))
    );
  }
  getHexString(e = Yt) {
    return ("000000" + this.getHex(e).toString(16)).slice(-6);
  }
  getHSL(e, t = je.workingColorSpace) {
    je.workingToColorSpace(Ot.copy(this), t);
    const n = Ot.r,
      r = Ot.g,
      s = Ot.b,
      a = Math.max(n, r, s),
      o = Math.min(n, r, s);
    let c, l;
    const u = (o + a) / 2;
    if (o === a) ((c = 0), (l = 0));
    else {
      const d = a - o;
      switch (((l = u <= 0.5 ? d / (a + o) : d / (2 - a - o)), a)) {
        case n:
          c = (r - s) / d + (r < s ? 6 : 0);
          break;
        case r:
          c = (s - n) / d + 2;
          break;
        case s:
          c = (n - r) / d + 4;
          break;
      }
      c /= 6;
    }
    return ((e.h = c), (e.s = l), (e.l = u), e);
  }
  getRGB(e, t = je.workingColorSpace) {
    return (
      je.workingToColorSpace(Ot.copy(this), t),
      (e.r = Ot.r),
      (e.g = Ot.g),
      (e.b = Ot.b),
      e
    );
  }
  getStyle(e = Yt) {
    je.workingToColorSpace(Ot.copy(this), e);
    const t = Ot.r,
      n = Ot.g,
      r = Ot.b;
    return e !== Yt
      ? `color(${e} ${t.toFixed(3)} ${n.toFixed(3)} ${r.toFixed(3)})`
      : `rgb(${Math.round(t * 255)},${Math.round(n * 255)},${Math.round(r * 255)})`;
  }
  offsetHSL(e, t, n) {
    return (this.getHSL(Ln), this.setHSL(Ln.h + e, Ln.s + t, Ln.l + n));
  }
  add(e) {
    return ((this.r += e.r), (this.g += e.g), (this.b += e.b), this);
  }
  addColors(e, t) {
    return (
      (this.r = e.r + t.r),
      (this.g = e.g + t.g),
      (this.b = e.b + t.b),
      this
    );
  }
  addScalar(e) {
    return ((this.r += e), (this.g += e), (this.b += e), this);
  }
  sub(e) {
    return (
      (this.r = Math.max(0, this.r - e.r)),
      (this.g = Math.max(0, this.g - e.g)),
      (this.b = Math.max(0, this.b - e.b)),
      this
    );
  }
  multiply(e) {
    return ((this.r *= e.r), (this.g *= e.g), (this.b *= e.b), this);
  }
  multiplyScalar(e) {
    return ((this.r *= e), (this.g *= e), (this.b *= e), this);
  }
  lerp(e, t) {
    return (
      (this.r += (e.r - this.r) * t),
      (this.g += (e.g - this.g) * t),
      (this.b += (e.b - this.b) * t),
      this
    );
  }
  lerpColors(e, t, n) {
    return (
      (this.r = e.r + (t.r - e.r) * n),
      (this.g = e.g + (t.g - e.g) * n),
      (this.b = e.b + (t.b - e.b) * n),
      this
    );
  }
  lerpHSL(e, t) {
    (this.getHSL(Ln), e.getHSL(tr));
    const n = zi(Ln.h, tr.h, t),
      r = zi(Ln.s, tr.s, t),
      s = zi(Ln.l, tr.l, t);
    return (this.setHSL(n, r, s), this);
  }
  setFromVector3(e) {
    return ((this.r = e.x), (this.g = e.y), (this.b = e.z), this);
  }
  applyMatrix3(e) {
    const t = this.r,
      n = this.g,
      r = this.b,
      s = e.elements;
    return (
      (this.r = s[0] * t + s[3] * n + s[6] * r),
      (this.g = s[1] * t + s[4] * n + s[7] * r),
      (this.b = s[2] * t + s[5] * n + s[8] * r),
      this
    );
  }
  equals(e) {
    return e.r === this.r && e.g === this.g && e.b === this.b;
  }
  fromArray(e, t = 0) {
    return ((this.r = e[t]), (this.g = e[t + 1]), (this.b = e[t + 2]), this);
  }
  toArray(e = [], t = 0) {
    return ((e[t] = this.r), (e[t + 1] = this.g), (e[t + 2] = this.b), e);
  }
  fromBufferAttribute(e, t) {
    return (
      (this.r = e.getX(t)),
      (this.g = e.getY(t)),
      (this.b = e.getZ(t)),
      this
    );
  }
  toJSON() {
    return this.getHex();
  }
  *[Symbol.iterator]() {
    (yield this.r, yield this.g, yield this.b);
  }
}
const Ot = new We();
We.NAMES = Ha;
class ds {
  constructor(e, t = 1, n = 1e3) {
    ((this.isFog = !0),
      (this.name = ""),
      (this.color = new We(e)),
      (this.near = t),
      (this.far = n));
  }
  clone() {
    return new ds(this.color, this.near, this.far);
  }
  toJSON() {
    return {
      type: "Fog",
      name: this.name,
      color: this.color.getHex(),
      near: this.near,
      far: this.far,
    };
  }
}
class Zo extends Rt {
  constructor() {
    (super(),
      (this.isScene = !0),
      (this.type = "Scene"),
      (this.background = null),
      (this.environment = null),
      (this.fog = null),
      (this.backgroundBlurriness = 0),
      (this.backgroundIntensity = 1),
      (this.backgroundRotation = new bn()),
      (this.environmentIntensity = 1),
      (this.environmentRotation = new bn()),
      (this.overrideMaterial = null),
      typeof __THREE_DEVTOOLS__ < "u" &&
        __THREE_DEVTOOLS__.dispatchEvent(
          new CustomEvent("observe", { detail: this }),
        ));
  }
  copy(e, t) {
    return (
      super.copy(e, t),
      (this.background = e.background !== null ? e.background.clone() : null),
      (this.environment =
        e.environment !== null ? e.environment.clone() : null),
      (this.fog = e.fog !== null ? e.fog.clone() : null),
      (this.backgroundBlurriness = e.backgroundBlurriness),
      (this.backgroundIntensity = e.backgroundIntensity),
      this.backgroundRotation.copy(e.backgroundRotation),
      (this.environmentIntensity = e.environmentIntensity),
      this.environmentRotation.copy(e.environmentRotation),
      (this.overrideMaterial =
        e.overrideMaterial !== null ? e.overrideMaterial.clone() : null),
      (this.matrixAutoUpdate = e.matrixAutoUpdate),
      this
    );
  }
  toJSON(e) {
    const t = super.toJSON(e);
    return (
      this.fog !== null && (t.object.fog = this.fog.toJSON()),
      (t.object.backgroundBlurriness = this.backgroundBlurriness),
      (t.object.backgroundIntensity = this.backgroundIntensity),
      (t.object.backgroundRotation = this.backgroundRotation.toArray()),
      (t.object.environmentIntensity = this.environmentIntensity),
      (t.object.environmentRotation = this.environmentRotation.toArray()),
      t
    );
  }
}
const rn = new O(),
  vn = new O(),
  Gr = new O(),
  Mn = new O(),
  ai = new O(),
  oi = new O(),
  Ks = new O(),
  zr = new O(),
  Hr = new O(),
  Vr = new O(),
  kr = new pt(),
  Wr = new pt(),
  Xr = new pt();
class on {
  constructor(e = new O(), t = new O(), n = new O()) {
    ((this.a = e), (this.b = t), (this.c = n));
  }
  static getNormal(e, t, n, r) {
    (r.subVectors(n, t), rn.subVectors(e, t), r.cross(rn));
    const s = r.lengthSq();
    return s > 0 ? r.multiplyScalar(1 / Math.sqrt(s)) : r.set(0, 0, 0);
  }
  static getBarycoord(e, t, n, r, s) {
    (rn.subVectors(r, t), vn.subVectors(n, t), Gr.subVectors(e, t));
    const a = rn.dot(rn),
      o = rn.dot(vn),
      c = rn.dot(Gr),
      l = vn.dot(vn),
      u = vn.dot(Gr),
      d = a * l - o * o;
    if (d === 0) return (s.set(0, 0, 0), null);
    const h = 1 / d,
      f = (l * c - o * u) * h,
      _ = (a * u - o * c) * h;
    return s.set(1 - f - _, _, f);
  }
  static containsPoint(e, t, n, r) {
    return this.getBarycoord(e, t, n, r, Mn) === null
      ? !1
      : Mn.x >= 0 && Mn.y >= 0 && Mn.x + Mn.y <= 1;
  }
  static getInterpolation(e, t, n, r, s, a, o, c) {
    return this.getBarycoord(e, t, n, r, Mn) === null
      ? ((c.x = 0),
        (c.y = 0),
        "z" in c && (c.z = 0),
        "w" in c && (c.w = 0),
        null)
      : (c.setScalar(0),
        c.addScaledVector(s, Mn.x),
        c.addScaledVector(a, Mn.y),
        c.addScaledVector(o, Mn.z),
        c);
  }
  static getInterpolatedAttribute(e, t, n, r, s, a) {
    return (
      kr.setScalar(0),
      Wr.setScalar(0),
      Xr.setScalar(0),
      kr.fromBufferAttribute(e, t),
      Wr.fromBufferAttribute(e, n),
      Xr.fromBufferAttribute(e, r),
      a.setScalar(0),
      a.addScaledVector(kr, s.x),
      a.addScaledVector(Wr, s.y),
      a.addScaledVector(Xr, s.z),
      a
    );
  }
  static isFrontFacing(e, t, n, r) {
    return (rn.subVectors(n, t), vn.subVectors(e, t), rn.cross(vn).dot(r) < 0);
  }
  set(e, t, n) {
    return (this.a.copy(e), this.b.copy(t), this.c.copy(n), this);
  }
  setFromPointsAndIndices(e, t, n, r) {
    return (this.a.copy(e[t]), this.b.copy(e[n]), this.c.copy(e[r]), this);
  }
  setFromAttributeAndIndices(e, t, n, r) {
    return (
      this.a.fromBufferAttribute(e, t),
      this.b.fromBufferAttribute(e, n),
      this.c.fromBufferAttribute(e, r),
      this
    );
  }
  clone() {
    return new this.constructor().copy(this);
  }
  copy(e) {
    return (this.a.copy(e.a), this.b.copy(e.b), this.c.copy(e.c), this);
  }
  getArea() {
    return (
      rn.subVectors(this.c, this.b),
      vn.subVectors(this.a, this.b),
      rn.cross(vn).length() * 0.5
    );
  }
  getMidpoint(e) {
    return e
      .addVectors(this.a, this.b)
      .add(this.c)
      .multiplyScalar(1 / 3);
  }
  getNormal(e) {
    return on.getNormal(this.a, this.b, this.c, e);
  }
  getPlane(e) {
    return e.setFromCoplanarPoints(this.a, this.b, this.c);
  }
  getBarycoord(e, t) {
    return on.getBarycoord(e, this.a, this.b, this.c, t);
  }
  getInterpolation(e, t, n, r, s) {
    return on.getInterpolation(e, this.a, this.b, this.c, t, n, r, s);
  }
  containsPoint(e) {
    return on.containsPoint(e, this.a, this.b, this.c);
  }
  isFrontFacing(e) {
    return on.isFrontFacing(this.a, this.b, this.c, e);
  }
  intersectsBox(e) {
    return e.intersectsTriangle(this);
  }
  closestPointToPoint(e, t) {
    const n = this.a,
      r = this.b,
      s = this.c;
    let a, o;
    (ai.subVectors(r, n), oi.subVectors(s, n), zr.subVectors(e, n));
    const c = ai.dot(zr),
      l = oi.dot(zr);
    if (c <= 0 && l <= 0) return t.copy(n);
    Hr.subVectors(e, r);
    const u = ai.dot(Hr),
      d = oi.dot(Hr);
    if (u >= 0 && d <= u) return t.copy(r);
    const h = c * d - u * l;
    if (h <= 0 && c >= 0 && u <= 0 && c - u > 0)
      return ((a = c / (c - u)), t.copy(n).addScaledVector(ai, a));
    Vr.subVectors(e, s);
    const f = ai.dot(Vr),
      _ = oi.dot(Vr);
    if (_ >= 0 && f <= _) return t.copy(s);
    const T = f * l - c * _;
    if (T <= 0 && l >= 0 && _ <= 0)
      return ((o = l / (l - _)), t.copy(n).addScaledVector(oi, o));
    const m = u * _ - f * d;
    if (m <= 0 && d - u >= 0 && f - _ >= 0)
      return (
        Ks.subVectors(s, r),
        (o = (d - u) / (d - u + (f - _))),
        t.copy(r).addScaledVector(Ks, o)
      );
    const p = 1 / (m + T + h);
    return (
      (a = T * p),
      (o = h * p),
      t.copy(n).addScaledVector(ai, a).addScaledVector(oi, o)
    );
  }
  equals(e) {
    return e.a.equals(this.a) && e.b.equals(this.b) && e.c.equals(this.c);
  }
}
class Yn {
  constructor(
    e = new O(1 / 0, 1 / 0, 1 / 0),
    t = new O(-1 / 0, -1 / 0, -1 / 0),
  ) {
    ((this.isBox3 = !0), (this.min = e), (this.max = t));
  }
  set(e, t) {
    return (this.min.copy(e), this.max.copy(t), this);
  }
  setFromArray(e) {
    this.makeEmpty();
    for (let t = 0, n = e.length; t < n; t += 3)
      this.expandByPoint(sn.fromArray(e, t));
    return this;
  }
  setFromBufferAttribute(e) {
    this.makeEmpty();
    for (let t = 0, n = e.count; t < n; t++)
      this.expandByPoint(sn.fromBufferAttribute(e, t));
    return this;
  }
  setFromPoints(e) {
    this.makeEmpty();
    for (let t = 0, n = e.length; t < n; t++) this.expandByPoint(e[t]);
    return this;
  }
  setFromCenterAndSize(e, t) {
    const n = sn.copy(t).multiplyScalar(0.5);
    return (this.min.copy(e).sub(n), this.max.copy(e).add(n), this);
  }
  setFromObject(e, t = !1) {
    return (this.makeEmpty(), this.expandByObject(e, t));
  }
  clone() {
    return new this.constructor().copy(this);
  }
  copy(e) {
    return (this.min.copy(e.min), this.max.copy(e.max), this);
  }
  makeEmpty() {
    return (
      (this.min.x = this.min.y = this.min.z = 1 / 0),
      (this.max.x = this.max.y = this.max.z = -1 / 0),
      this
    );
  }
  isEmpty() {
    return (
      this.max.x < this.min.x ||
      this.max.y < this.min.y ||
      this.max.z < this.min.z
    );
  }
  getCenter(e) {
    return this.isEmpty()
      ? e.set(0, 0, 0)
      : e.addVectors(this.min, this.max).multiplyScalar(0.5);
  }
  getSize(e) {
    return this.isEmpty() ? e.set(0, 0, 0) : e.subVectors(this.max, this.min);
  }
  expandByPoint(e) {
    return (this.min.min(e), this.max.max(e), this);
  }
  expandByVector(e) {
    return (this.min.sub(e), this.max.add(e), this);
  }
  expandByScalar(e) {
    return (this.min.addScalar(-e), this.max.addScalar(e), this);
  }
  expandByObject(e, t = !1) {
    e.updateWorldMatrix(!1, !1);
    const n = e.geometry;
    if (n !== void 0) {
      const s = n.getAttribute("position");
      if (
        t === !0 &&
        s !== void 0 &&
        e.isInstancedMesh !== !0 &&
        e.isBatchedMesh !== !0
      )
        for (let a = 0, o = s.count; a < o; a++)
          (e.isMesh === !0
            ? e.getVertexPosition(a, sn)
            : sn.fromBufferAttribute(s, a),
            sn.applyMatrix4(e.matrixWorld),
            this.expandByPoint(sn));
      else
        (e.boundingBox !== void 0
          ? (e.boundingBox === null && e.computeBoundingBox(),
            nr.copy(e.boundingBox))
          : (n.boundingBox === null && n.computeBoundingBox(),
            nr.copy(n.boundingBox)),
          nr.applyMatrix4(e.matrixWorld),
          this.union(nr));
    }
    const r = e.children;
    for (let s = 0, a = r.length; s < a; s++) this.expandByObject(r[s], t);
    return this;
  }
  containsPoint(e) {
    return (
      e.x >= this.min.x &&
      e.x <= this.max.x &&
      e.y >= this.min.y &&
      e.y <= this.max.y &&
      e.z >= this.min.z &&
      e.z <= this.max.z
    );
  }
  containsBox(e) {
    return (
      this.min.x <= e.min.x &&
      e.max.x <= this.max.x &&
      this.min.y <= e.min.y &&
      e.max.y <= this.max.y &&
      this.min.z <= e.min.z &&
      e.max.z <= this.max.z
    );
  }
  getParameter(e, t) {
    return t.set(
      (e.x - this.min.x) / (this.max.x - this.min.x),
      (e.y - this.min.y) / (this.max.y - this.min.y),
      (e.z - this.min.z) / (this.max.z - this.min.z),
    );
  }
  intersectsBox(e) {
    return (
      e.max.x >= this.min.x &&
      e.min.x <= this.max.x &&
      e.max.y >= this.min.y &&
      e.min.y <= this.max.y &&
      e.max.z >= this.min.z &&
      e.min.z <= this.max.z
    );
  }
  intersectsSphere(e) {
    return (
      this.clampPoint(e.center, sn),
      sn.distanceToSquared(e.center) <= e.radius * e.radius
    );
  }
  intersectsPlane(e) {
    let t, n;
    return (
      e.normal.x > 0
        ? ((t = e.normal.x * this.min.x), (n = e.normal.x * this.max.x))
        : ((t = e.normal.x * this.max.x), (n = e.normal.x * this.min.x)),
      e.normal.y > 0
        ? ((t += e.normal.y * this.min.y), (n += e.normal.y * this.max.y))
        : ((t += e.normal.y * this.max.y), (n += e.normal.y * this.min.y)),
      e.normal.z > 0
        ? ((t += e.normal.z * this.min.z), (n += e.normal.z * this.max.z))
        : ((t += e.normal.z * this.max.z), (n += e.normal.z * this.min.z)),
      t <= -e.constant && n >= -e.constant
    );
  }
  intersectsTriangle(e) {
    if (this.isEmpty()) return !1;
    (this.getCenter(Di),
      ir.subVectors(this.max, Di),
      li.subVectors(e.a, Di),
      ci.subVectors(e.b, Di),
      ui.subVectors(e.c, Di),
      Dn.subVectors(ci, li),
      Nn.subVectors(ui, ci),
      Vn.subVectors(li, ui));
    let t = [
      0,
      -Dn.z,
      Dn.y,
      0,
      -Nn.z,
      Nn.y,
      0,
      -Vn.z,
      Vn.y,
      Dn.z,
      0,
      -Dn.x,
      Nn.z,
      0,
      -Nn.x,
      Vn.z,
      0,
      -Vn.x,
      -Dn.y,
      Dn.x,
      0,
      -Nn.y,
      Nn.x,
      0,
      -Vn.y,
      Vn.x,
      0,
    ];
    return !qr(t, li, ci, ui, ir) ||
      ((t = [1, 0, 0, 0, 1, 0, 0, 0, 1]), !qr(t, li, ci, ui, ir))
      ? !1
      : (rr.crossVectors(Dn, Nn),
        (t = [rr.x, rr.y, rr.z]),
        qr(t, li, ci, ui, ir));
  }
  clampPoint(e, t) {
    return t.copy(e).clamp(this.min, this.max);
  }
  distanceToPoint(e) {
    return this.clampPoint(e, sn).distanceTo(e);
  }
  getBoundingSphere(e) {
    return (
      this.isEmpty()
        ? e.makeEmpty()
        : (this.getCenter(e.center),
          (e.radius = this.getSize(sn).length() * 0.5)),
      e
    );
  }
  intersect(e) {
    return (
      this.min.max(e.min),
      this.max.min(e.max),
      this.isEmpty() && this.makeEmpty(),
      this
    );
  }
  union(e) {
    return (this.min.min(e.min), this.max.max(e.max), this);
  }
  applyMatrix4(e) {
    return this.isEmpty()
      ? this
      : (Sn[0].set(this.min.x, this.min.y, this.min.z).applyMatrix4(e),
        Sn[1].set(this.min.x, this.min.y, this.max.z).applyMatrix4(e),
        Sn[2].set(this.min.x, this.max.y, this.min.z).applyMatrix4(e),
        Sn[3].set(this.min.x, this.max.y, this.max.z).applyMatrix4(e),
        Sn[4].set(this.max.x, this.min.y, this.min.z).applyMatrix4(e),
        Sn[5].set(this.max.x, this.min.y, this.max.z).applyMatrix4(e),
        Sn[6].set(this.max.x, this.max.y, this.min.z).applyMatrix4(e),
        Sn[7].set(this.max.x, this.max.y, this.max.z).applyMatrix4(e),
        this.setFromPoints(Sn),
        this);
  }
  translate(e) {
    return (this.min.add(e), this.max.add(e), this);
  }
  equals(e) {
    return e.min.equals(this.min) && e.max.equals(this.max);
  }
  toJSON() {
    return { min: this.min.toArray(), max: this.max.toArray() };
  }
  fromJSON(e) {
    return (this.min.fromArray(e.min), this.max.fromArray(e.max), this);
  }
}
const Sn = [
    new O(),
    new O(),
    new O(),
    new O(),
    new O(),
    new O(),
    new O(),
    new O(),
  ],
  sn = new O(),
  nr = new Yn(),
  li = new O(),
  ci = new O(),
  ui = new O(),
  Dn = new O(),
  Nn = new O(),
  Vn = new O(),
  Di = new O(),
  ir = new O(),
  rr = new O(),
  kn = new O();
function qr(i, e, t, n, r) {
  for (let s = 0, a = i.length - 3; s <= a; s += 3) {
    kn.fromArray(i, s);
    const o =
        r.x * Math.abs(kn.x) + r.y * Math.abs(kn.y) + r.z * Math.abs(kn.z),
      c = e.dot(kn),
      l = t.dot(kn),
      u = n.dot(kn);
    if (Math.max(-Math.max(c, l, u), Math.min(c, l, u)) > o) return !1;
  }
  return !0;
}
const At = new O(),
  sr = new Pe();
let Jo = 0;
class Un extends qn {
  constructor(e, t, n = !1) {
    if ((super(), Array.isArray(e)))
      throw new TypeError(
        "THREE.BufferAttribute: array should be a Typed Array.",
      );
    ((this.isBufferAttribute = !0),
      Object.defineProperty(this, "id", { value: Jo++ }),
      (this.name = ""),
      (this.array = e),
      (this.itemSize = t),
      (this.count = e !== void 0 ? e.length / t : 0),
      (this.normalized = n),
      (this.usage = 35044),
      (this.updateRanges = []),
      (this.gpuType = 1015),
      (this.version = 0),
      (this._normalizationScale = e !== void 0 ? hs(e) : void 0));
  }
  onUploadCallback() {}
  set needsUpdate(e) {
    e === !0 && this.version++;
  }
  setUsage(e) {
    return ((this.usage = e), this);
  }
  addUpdateRange(e, t) {
    this.updateRanges.push({ start: e, count: t });
  }
  clearUpdateRanges() {
    this.updateRanges.length = 0;
  }
  copy(e) {
    return (
      (this.name = e.name),
      (this.array = new e.array.constructor(e.array)),
      (this.itemSize = e.itemSize),
      (this.count = e.count),
      (this.normalized = e.normalized),
      (this.usage = e.usage),
      (this.gpuType = e.gpuType),
      (this._normalizationScale = e._normalizationScale),
      this
    );
  }
  copyAt(e, t, n) {
    ((e *= this.itemSize), (n *= t.itemSize));
    for (let r = 0, s = this.itemSize; r < s; r++)
      this.array[e + r] = t.array[n + r];
    return this;
  }
  copyArray(e) {
    return (this.array.set(e), this);
  }
  applyMatrix3(e) {
    if (this.itemSize === 2)
      for (let t = 0, n = this.count; t < n; t++)
        (sr.fromBufferAttribute(this, t),
          sr.applyMatrix3(e),
          this.setXY(t, sr.x, sr.y));
    else if (this.itemSize === 3)
      for (let t = 0, n = this.count; t < n; t++)
        (At.fromBufferAttribute(this, t),
          At.applyMatrix3(e),
          this.setXYZ(t, At.x, At.y, At.z));
    return this;
  }
  applyMatrix4(e) {
    for (let t = 0, n = this.count; t < n; t++)
      (At.fromBufferAttribute(this, t),
        At.applyMatrix4(e),
        this.setXYZ(t, At.x, At.y, At.z));
    return this;
  }
  applyNormalMatrix(e) {
    for (let t = 0, n = this.count; t < n; t++)
      (At.fromBufferAttribute(this, t),
        At.applyNormalMatrix(e),
        this.setXYZ(t, At.x, At.y, At.z));
    return this;
  }
  transformDirection(e) {
    for (let t = 0, n = this.count; t < n; t++)
      (At.fromBufferAttribute(this, t),
        At.transformDirection(e),
        this.setXYZ(t, At.x, At.y, At.z));
    return this;
  }
  set(e, t = 0) {
    return (this.array.set(e, t), this);
  }
  getComponent(e, t) {
    let n = this.array[e * this.itemSize + t];
    return (this.normalized && (n = this._denormalize(n)), n);
  }
  setComponent(e, t, n) {
    return (
      this.normalized && (n = this._normalize(n)),
      (this.array[e * this.itemSize + t] = n),
      this
    );
  }
  getX(e) {
    let t = this.array[e * this.itemSize];
    return (this.normalized && (t = this._denormalize(t)), t);
  }
  setX(e, t) {
    return (
      this.normalized && (t = this._normalize(t)),
      (this.array[e * this.itemSize] = t),
      this
    );
  }
  getY(e) {
    let t = this.array[e * this.itemSize + 1];
    return (this.normalized && (t = this._denormalize(t)), t);
  }
  setY(e, t) {
    return (
      this.normalized && (t = this._normalize(t)),
      (this.array[e * this.itemSize + 1] = t),
      this
    );
  }
  getZ(e) {
    let t = this.array[e * this.itemSize + 2];
    return (this.normalized && (t = this._denormalize(t)), t);
  }
  setZ(e, t) {
    return (
      this.normalized && (t = this._normalize(t)),
      (this.array[e * this.itemSize + 2] = t),
      this
    );
  }
  getW(e) {
    let t = this.array[e * this.itemSize + 3];
    return (this.normalized && (t = this._denormalize(t)), t);
  }
  setW(e, t) {
    return (
      this.normalized && (t = this._normalize(t)),
      (this.array[e * this.itemSize + 3] = t),
      this
    );
  }
  setXY(e, t, n) {
    return (
      (e *= this.itemSize),
      this.normalized && ((t = this._normalize(t)), (n = this._normalize(n))),
      (this.array[e + 0] = t),
      (this.array[e + 1] = n),
      this
    );
  }
  setXYZ(e, t, n, r) {
    return (
      (e *= this.itemSize),
      this.normalized &&
        ((t = this._normalize(t)),
        (n = this._normalize(n)),
        (r = this._normalize(r))),
      (this.array[e + 0] = t),
      (this.array[e + 1] = n),
      (this.array[e + 2] = r),
      this
    );
  }
  setXYZW(e, t, n, r, s) {
    return (
      (e *= this.itemSize),
      this.normalized &&
        ((t = this._normalize(t)),
        (n = this._normalize(n)),
        (r = this._normalize(r)),
        (s = this._normalize(s))),
      (this.array[e + 0] = t),
      (this.array[e + 1] = n),
      (this.array[e + 2] = r),
      (this.array[e + 3] = s),
      this
    );
  }
  onUpload(e) {
    return ((this.onUploadCallback = e), this);
  }
  clone() {
    return new this.constructor(this.array, this.itemSize).copy(this);
  }
  toJSON() {
    const e = {
      itemSize: this.itemSize,
      type: this.array.constructor.name,
      array: Array.from(this.array),
      normalized: this.normalized,
    };
    return (
      (e.name = this.name),
      (e.usage = this.usage),
      (e.gpuType = this.gpuType),
      e
    );
  }
  dispose() {
    this.dispatchEvent({ type: "dispose" });
  }
  _denormalize(e) {
    const t = this._normalizationScale;
    return t !== void 0 ? Math.max(e / t, -1) : Oa(e, this.array);
  }
  _normalize(e) {
    const t = this._normalizationScale;
    return t !== void 0 ? Math.round(e * t) : Ba(e, this.array);
  }
}
class Va extends Un {
  constructor(e, t, n) {
    super(new Uint16Array(e), t, n);
  }
}
class ka extends Un {
  constructor(e, t, n) {
    super(new Uint32Array(e), t, n);
  }
}
class tt extends Un {
  constructor(e, t, n) {
    super(new Float32Array(e), t, n);
  }
}
const $o = new Yn(),
  Ni = new O(),
  Yr = new O();
class qi {
  constructor(e = new O(), t = -1) {
    ((this.isSphere = !0), (this.center = e), (this.radius = t));
  }
  set(e, t) {
    return (this.center.copy(e), (this.radius = t), this);
  }
  setFromPoints(e, t) {
    const n = this.center;
    t !== void 0 ? n.copy(t) : $o.setFromPoints(e).getCenter(n);
    let r = 0;
    for (let s = 0, a = e.length; s < a; s++)
      r = Math.max(r, n.distanceToSquared(e[s]));
    return ((this.radius = Math.sqrt(r)), this);
  }
  copy(e) {
    return (this.center.copy(e.center), (this.radius = e.radius), this);
  }
  isEmpty() {
    return this.radius < 0;
  }
  makeEmpty() {
    return (this.center.set(0, 0, 0), (this.radius = -1), this);
  }
  containsPoint(e) {
    return e.distanceToSquared(this.center) <= this.radius * this.radius;
  }
  distanceToPoint(e) {
    return e.distanceTo(this.center) - this.radius;
  }
  intersectsSphere(e) {
    const t = this.radius + e.radius;
    return e.center.distanceToSquared(this.center) <= t * t;
  }
  intersectsBox(e) {
    return e.intersectsSphere(this);
  }
  intersectsPlane(e) {
    return Math.abs(e.distanceToPoint(this.center)) <= this.radius;
  }
  clampPoint(e, t) {
    const n = this.center.distanceToSquared(e);
    return (
      t.copy(e),
      n > this.radius * this.radius &&
        (t.sub(this.center).normalize(),
        t.multiplyScalar(this.radius).add(this.center)),
      t
    );
  }
  getBoundingBox(e) {
    return this.isEmpty()
      ? (e.makeEmpty(), e)
      : (e.set(this.center, this.center), e.expandByScalar(this.radius), e);
  }
  applyMatrix4(e) {
    return (
      this.center.applyMatrix4(e),
      (this.radius = this.radius * e.getMaxScaleOnAxis()),
      this
    );
  }
  translate(e) {
    return (this.center.add(e), this);
  }
  expandByPoint(e) {
    if (this.isEmpty()) return (this.center.copy(e), (this.radius = 0), this);
    Ni.subVectors(e, this.center);
    const t = Ni.lengthSq();
    if (t > this.radius * this.radius) {
      const n = Math.sqrt(t),
        r = (n - this.radius) * 0.5;
      (this.center.addScaledVector(Ni, r / n), (this.radius += r));
    }
    return this;
  }
  union(e) {
    return e.isEmpty()
      ? this
      : this.isEmpty()
        ? (this.copy(e), this)
        : (this.center.equals(e.center) === !0
            ? (this.radius = Math.max(this.radius, e.radius))
            : (Yr.subVectors(e.center, this.center).setLength(e.radius),
              this.expandByPoint(Ni.copy(e.center).add(Yr)),
              this.expandByPoint(Ni.copy(e.center).sub(Yr))),
          this);
  }
  equals(e) {
    return e.center.equals(this.center) && e.radius === this.radius;
  }
  clone() {
    return new this.constructor().copy(this);
  }
  toJSON() {
    return { radius: this.radius, center: this.center.toArray() };
  }
  fromJSON(e) {
    return ((this.radius = e.radius), this.center.fromArray(e.center), this);
  }
}
let Qo = 0;
const tn = new lt(),
  Kr = new Rt(),
  hi = new O(),
  $t = new Yn(),
  Ii = new Yn(),
  Lt = new O();
class Bt extends qn {
  constructor() {
    (super(),
      (this.isBufferGeometry = !0),
      Object.defineProperty(this, "id", { value: Qo++ }),
      (this.uuid = Mi()),
      (this.name = ""),
      (this.type = "BufferGeometry"),
      (this.index = null),
      (this.indirect = null),
      (this.indirectOffset = 0),
      (this.attributes = {}),
      (this.morphAttributes = {}),
      (this.morphTargetsRelative = !1),
      (this.groups = []),
      (this.boundingBox = null),
      (this.boundingSphere = null),
      (this.drawRange = { start: 0, count: 1 / 0 }),
      (this.userData = {}),
      (this._transformed = !1));
  }
  getIndex() {
    return this.index;
  }
  setIndex(e) {
    return (
      Array.isArray(e)
        ? (this.index = new (_o(e) ? ka : Va)(e, 1))
        : (this.index = e),
      this
    );
  }
  setIndirect(e, t = 0) {
    return ((this.indirect = e), (this.indirectOffset = t), this);
  }
  getIndirect() {
    return this.indirect;
  }
  getAttribute(e) {
    return this.attributes[e];
  }
  setAttribute(e, t) {
    return ((this.attributes[e] = t), this);
  }
  deleteAttribute(e) {
    return (delete this.attributes[e], this);
  }
  hasAttribute(e) {
    return this.attributes[e] !== void 0;
  }
  addGroup(e, t, n = 0) {
    this.groups.push({ start: e, count: t, materialIndex: n });
  }
  clearGroups() {
    this.groups = [];
  }
  setDrawRange(e, t) {
    ((this.drawRange.start = e), (this.drawRange.count = t));
  }
  applyMatrix4(e) {
    const t = this.attributes.position;
    t !== void 0 && (t.applyMatrix4(e), (t.needsUpdate = !0));
    const n = this.attributes.normal;
    if (n !== void 0) {
      const s = new ze().getNormalMatrix(e);
      (n.applyNormalMatrix(s), (n.needsUpdate = !0));
    }
    const r = this.attributes.tangent;
    return (
      r !== void 0 && (r.transformDirection(e), (r.needsUpdate = !0)),
      this.boundingBox !== null && this.computeBoundingBox(),
      this.boundingSphere !== null && this.computeBoundingSphere(),
      (this._transformed = !0),
      this
    );
  }
  applyQuaternion(e) {
    return (tn.makeRotationFromQuaternion(e), this.applyMatrix4(tn), this);
  }
  rotateX(e) {
    return (tn.makeRotationX(e), this.applyMatrix4(tn), this);
  }
  rotateY(e) {
    return (tn.makeRotationY(e), this.applyMatrix4(tn), this);
  }
  rotateZ(e) {
    return (tn.makeRotationZ(e), this.applyMatrix4(tn), this);
  }
  translate(e, t, n) {
    return (tn.makeTranslation(e, t, n), this.applyMatrix4(tn), this);
  }
  scale(e, t, n) {
    return (tn.makeScale(e, t, n), this.applyMatrix4(tn), this);
  }
  lookAt(e) {
    return (
      Kr.lookAt(e),
      Kr.updateMatrix(),
      this.applyMatrix4(Kr.matrix),
      this
    );
  }
  center() {
    return (
      this.computeBoundingBox(),
      this.boundingBox.getCenter(hi).negate(),
      this.translate(hi.x, hi.y, hi.z),
      this
    );
  }
  setFromPoints(e) {
    const t = this.getAttribute("position");
    if (t === void 0) {
      const n = [];
      for (let r = 0, s = e.length; r < s; r++) {
        const a = e[r];
        n.push(a.x, a.y, a.z || 0);
      }
      this.setAttribute("position", new tt(n, 3));
    } else {
      const n = Math.min(e.length, t.count);
      for (let r = 0; r < n; r++) {
        const s = e[r];
        t.setXYZ(r, s.x, s.y, s.z || 0);
      }
      (e.length > t.count &&
        Fe(
          "BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry.",
        ),
        (t.needsUpdate = !0));
    }
    return this;
  }
  computeBoundingBox() {
    this.boundingBox === null && (this.boundingBox = new Yn());
    const e = this.attributes.position,
      t = this.morphAttributes.position;
    if (e && e.isGLBufferAttribute) {
      (st(
        "BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",
        this,
      ),
        this.boundingBox.set(
          new O(-1 / 0, -1 / 0, -1 / 0),
          new O(1 / 0, 1 / 0, 1 / 0),
        ));
      return;
    }
    if (e !== void 0) {
      if ((this.boundingBox.setFromBufferAttribute(e), t))
        for (let n = 0, r = t.length; n < r; n++) {
          const s = t[n];
          ($t.setFromBufferAttribute(s),
            this.morphTargetsRelative
              ? (Lt.addVectors(this.boundingBox.min, $t.min),
                this.boundingBox.expandByPoint(Lt),
                Lt.addVectors(this.boundingBox.max, $t.max),
                this.boundingBox.expandByPoint(Lt))
              : (this.boundingBox.expandByPoint($t.min),
                this.boundingBox.expandByPoint($t.max)));
        }
    } else this.boundingBox.makeEmpty();
    (isNaN(this.boundingBox.min.x) ||
      isNaN(this.boundingBox.min.y) ||
      isNaN(this.boundingBox.min.z)) &&
      st(
        'BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',
        this,
      );
  }
  computeBoundingSphere() {
    this.boundingSphere === null && (this.boundingSphere = new qi());
    const e = this.attributes.position,
      t = this.morphAttributes.position;
    if (e && e.isGLBufferAttribute) {
      (st(
        "BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",
        this,
      ),
        this.boundingSphere.set(new O(), 1 / 0));
      return;
    }
    if (e) {
      const n = this.boundingSphere.center;
      if (($t.setFromBufferAttribute(e), t))
        for (let s = 0, a = t.length; s < a; s++) {
          const o = t[s];
          (Ii.setFromBufferAttribute(o),
            this.morphTargetsRelative
              ? (Lt.addVectors($t.min, Ii.min),
                $t.expandByPoint(Lt),
                Lt.addVectors($t.max, Ii.max),
                $t.expandByPoint(Lt))
              : ($t.expandByPoint(Ii.min), $t.expandByPoint(Ii.max)));
        }
      $t.getCenter(n);
      let r = 0;
      for (let s = 0, a = e.count; s < a; s++)
        (Lt.fromBufferAttribute(e, s),
          (r = Math.max(r, n.distanceToSquared(Lt))));
      if (t)
        for (let s = 0, a = t.length; s < a; s++) {
          const o = t[s],
            c = this.morphTargetsRelative;
          for (let l = 0, u = o.count; l < u; l++)
            (Lt.fromBufferAttribute(o, l),
              c && (hi.fromBufferAttribute(e, l), Lt.add(hi)),
              (r = Math.max(r, n.distanceToSquared(Lt))));
        }
      ((this.boundingSphere.radius = Math.sqrt(r)),
        isNaN(this.boundingSphere.radius) &&
          st(
            'BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',
            this,
          ));
    }
  }
  computeTangents() {
    const e = this.index,
      t = this.attributes;
    if (
      e === null ||
      t.position === void 0 ||
      t.normal === void 0 ||
      t.uv === void 0
    ) {
      st(
        "BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)",
      );
      return;
    }
    const n = t.position,
      r = t.normal,
      s = t.uv;
    let a = this.getAttribute("tangent");
    (a === void 0 || a.count !== n.count) &&
      ((a = new Un(new Float32Array(4 * n.count), 4)),
      this.setAttribute("tangent", a));
    const o = [],
      c = [],
      l = new Uint8Array(n.count);
    for (let D = 0; D < n.count; D++) ((o[D] = new O()), (c[D] = new O()));
    const u = new O(),
      d = new O(),
      h = new O(),
      f = new Pe(),
      _ = new Pe(),
      T = new Pe(),
      m = new O(),
      p = new O();
    function S(D, P, G) {
      ((l[D] = l[P] = l[G] = 1),
        u.fromBufferAttribute(n, D),
        d.fromBufferAttribute(n, P),
        h.fromBufferAttribute(n, G),
        f.fromBufferAttribute(s, D),
        _.fromBufferAttribute(s, P),
        T.fromBufferAttribute(s, G),
        d.sub(u),
        h.sub(u),
        _.sub(f),
        T.sub(f));
      const F = 1 / (_.x * T.y - T.x * _.y);
      isFinite(F) &&
        (m
          .copy(d)
          .multiplyScalar(T.y)
          .addScaledVector(h, -_.y)
          .multiplyScalar(F),
        p
          .copy(h)
          .multiplyScalar(_.x)
          .addScaledVector(d, -T.x)
          .multiplyScalar(F),
        o[D].add(m),
        o[P].add(m),
        o[G].add(m),
        c[D].add(p),
        c[P].add(p),
        c[G].add(p));
    }
    let b = this.groups;
    b.length === 0 && (b = [{ start: 0, count: e.count }]);
    for (let D = 0, P = b.length; D < P; ++D) {
      const G = b[D],
        F = G.start,
        q = G.count;
      for (let I = F, Y = F + q; I < Y; I += 3)
        S(e.getX(I + 0), e.getX(I + 1), e.getX(I + 2));
    }
    const M = new O(),
      C = new O(),
      R = new O(),
      g = new O();
    function y(D) {
      (R.fromBufferAttribute(r, D), g.copy(R));
      const P = o[D];
      (M.copy(P),
        M.sub(R.multiplyScalar(R.dot(P))).normalize(),
        C.crossVectors(g, P));
      const F = C.dot(c[D]) < 0 ? -1 : 1;
      a.setXYZW(D, M.x, M.y, M.z, F);
    }
    for (let D = 0, P = n.count; D < P; ++D) l[D] && y(D);
    this._transformed = !0;
  }
  computeVertexNormals() {
    const e = this.index,
      t = this.getAttribute("position");
    if (t !== void 0) {
      let n = this.getAttribute("normal");
      if (n === void 0 || n.count !== t.count)
        ((n = new Un(new Float32Array(t.count * 3), 3)),
          this.setAttribute("normal", n));
      else for (let h = 0, f = n.count; h < f; h++) n.setXYZ(h, 0, 0, 0);
      const r = new O(),
        s = new O(),
        a = new O(),
        o = new O(),
        c = new O(),
        l = new O(),
        u = new O(),
        d = new O();
      if (e)
        for (let h = 0, f = e.count; h < f; h += 3) {
          const _ = e.getX(h + 0),
            T = e.getX(h + 1),
            m = e.getX(h + 2);
          (r.fromBufferAttribute(t, _),
            s.fromBufferAttribute(t, T),
            a.fromBufferAttribute(t, m),
            u.subVectors(a, s),
            d.subVectors(r, s),
            u.cross(d),
            o.fromBufferAttribute(n, _),
            c.fromBufferAttribute(n, T),
            l.fromBufferAttribute(n, m),
            o.add(u),
            c.add(u),
            l.add(u),
            n.setXYZ(_, o.x, o.y, o.z),
            n.setXYZ(T, c.x, c.y, c.z),
            n.setXYZ(m, l.x, l.y, l.z));
        }
      else
        for (let h = 0, f = t.count; h < f; h += 3)
          (r.fromBufferAttribute(t, h + 0),
            s.fromBufferAttribute(t, h + 1),
            a.fromBufferAttribute(t, h + 2),
            u.subVectors(a, s),
            d.subVectors(r, s),
            u.cross(d),
            n.setXYZ(h + 0, u.x, u.y, u.z),
            n.setXYZ(h + 1, u.x, u.y, u.z),
            n.setXYZ(h + 2, u.x, u.y, u.z));
      (this.normalizeNormals(), (n.needsUpdate = !0));
    }
  }
  normalizeNormals() {
    const e = this.attributes.normal;
    for (let t = 0, n = e.count; t < n; t++)
      (Lt.fromBufferAttribute(e, t),
        Lt.normalize(),
        e.setXYZ(t, Lt.x, Lt.y, Lt.z));
  }
  toNonIndexed() {
    function e(o, c) {
      const l = o.array,
        u = o.itemSize,
        d = o.normalized,
        h = new l.constructor(c.length * u);
      let f = 0,
        _ = 0;
      for (let T = 0, m = c.length; T < m; T++) {
        o.isInterleavedBufferAttribute
          ? (f = c[T] * o.data.stride + o.offset)
          : (f = c[T] * u);
        for (let p = 0; p < u; p++) h[_++] = l[f++];
      }
      return new Un(h, u, d);
    }
    if (this.index === null)
      return (
        Fe(
          "BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed.",
        ),
        this
      );
    const t = new Bt(),
      n = this.index.array,
      r = this.attributes;
    for (const o in r) {
      const c = r[o],
        l = e(c, n);
      t.setAttribute(o, l);
    }
    const s = this.morphAttributes;
    for (const o in s) {
      const c = [],
        l = s[o];
      for (let u = 0, d = l.length; u < d; u++) {
        const h = l[u],
          f = e(h, n);
        c.push(f);
      }
      t.morphAttributes[o] = c;
    }
    t.morphTargetsRelative = this.morphTargetsRelative;
    const a = this.groups;
    for (let o = 0, c = a.length; o < c; o++) {
      const l = a[o];
      t.addGroup(l.start, l.count, l.materialIndex);
    }
    return t;
  }
  toJSON() {
    const e = {
      metadata: {
        version: 4.7,
        type: "BufferGeometry",
        generator: "BufferGeometry.toJSON",
      },
    };
    if (
      ((e.uuid = this.uuid),
      (e.type =
        this.parameters !== void 0 && this._transformed === !0
          ? "BufferGeometry"
          : this.type),
      (e.name = this.name),
      Object.keys(this.userData).length > 0 && (e.userData = this.userData),
      this.parameters !== void 0 && this._transformed !== !0)
    ) {
      const c = this.parameters;
      for (const l in c) c[l] !== void 0 && (e[l] = c[l]);
      return e;
    }
    e.data = { attributes: {} };
    const t = this.index;
    t !== null &&
      (e.data.index = {
        type: t.array.constructor.name,
        array: Array.prototype.slice.call(t.array),
      });
    const n = this.attributes;
    for (const c in n) {
      const l = n[c];
      e.data.attributes[c] = l.toJSON(e.data);
    }
    const r = {};
    let s = !1;
    for (const c in this.morphAttributes) {
      const l = this.morphAttributes[c],
        u = [];
      for (let d = 0, h = l.length; d < h; d++) {
        const f = l[d];
        u.push(f.toJSON(e.data));
      }
      u.length > 0 && ((r[c] = u), (s = !0));
    }
    s &&
      ((e.data.morphAttributes = r),
      (e.data.morphTargetsRelative = this.morphTargetsRelative));
    const a = this.groups;
    a.length > 0 && (e.data.groups = JSON.parse(JSON.stringify(a)));
    const o = this.boundingSphere;
    return (o !== null && (e.data.boundingSphere = o.toJSON()), e);
  }
  clone() {
    return new this.constructor().copy(this);
  }
  copy(e) {
    ((this.index = null),
      (this.attributes = {}),
      (this.morphAttributes = {}),
      (this.groups = []),
      (this.boundingBox = null),
      (this.boundingSphere = null));
    const t = {};
    this.name = e.name;
    const n = e.index;
    n !== null && this.setIndex(n.clone());
    const r = e.attributes;
    for (const l in r) {
      const u = r[l];
      this.setAttribute(l, u.clone(t));
    }
    const s = e.morphAttributes;
    for (const l in s) {
      const u = [],
        d = s[l];
      for (let h = 0, f = d.length; h < f; h++) u.push(d[h].clone(t));
      this.morphAttributes[l] = u;
    }
    this.morphTargetsRelative = e.morphTargetsRelative;
    const a = e.groups;
    for (let l = 0, u = a.length; l < u; l++) {
      const d = a[l];
      this.addGroup(d.start, d.count, d.materialIndex);
    }
    const o = e.boundingBox;
    o !== null && (this.boundingBox = o.clone());
    const c = e.boundingSphere;
    return (
      c !== null && (this.boundingSphere = c.clone()),
      (this.drawRange.start = e.drawRange.start),
      (this.drawRange.count = e.drawRange.count),
      (this.userData = e.userData),
      (this._transformed = e._transformed),
      this
    );
  }
  dispose() {
    this.dispatchEvent({ type: "dispose" });
  }
}
const Zr = new O(),
  jo = new O(),
  el = new ze();
class yn {
  constructor(e = new O(1, 0, 0), t = 0) {
    ((this.isPlane = !0), (this.normal = e), (this.constant = t));
  }
  set(e, t) {
    return (this.normal.copy(e), (this.constant = t), this);
  }
  setComponents(e, t, n, r) {
    return (this.normal.set(e, t, n), (this.constant = r), this);
  }
  setFromNormalAndCoplanarPoint(e, t) {
    return (this.normal.copy(e), (this.constant = -t.dot(this.normal)), this);
  }
  setFromCoplanarPoints(e, t, n) {
    const r = Zr.subVectors(n, t).cross(jo.subVectors(e, t)).normalize();
    return (this.setFromNormalAndCoplanarPoint(r, e), this);
  }
  copy(e) {
    return (this.normal.copy(e.normal), (this.constant = e.constant), this);
  }
  normalize() {
    const e = 1 / this.normal.length();
    return (this.normal.multiplyScalar(e), (this.constant *= e), this);
  }
  negate() {
    return ((this.constant *= -1), this.normal.negate(), this);
  }
  distanceToPoint(e) {
    return this.normal.dot(e) + this.constant;
  }
  distanceToSphere(e) {
    return this.distanceToPoint(e.center) - e.radius;
  }
  projectPoint(e, t) {
    return t.copy(e).addScaledVector(this.normal, -this.distanceToPoint(e));
  }
  intersectLine(e, t, n = !0) {
    const r = e.delta(Zr),
      s = this.normal.dot(r);
    if (s === 0)
      return this.distanceToPoint(e.start) === 0 ? t.copy(e.start) : null;
    const a = -(e.start.dot(this.normal) + this.constant) / s;
    return n === !0 && (a < 0 || a > 1)
      ? null
      : t.copy(e.start).addScaledVector(r, a);
  }
  intersectsLine(e) {
    const t = this.distanceToPoint(e.start),
      n = this.distanceToPoint(e.end);
    return (t < 0 && n > 0) || (n < 0 && t > 0);
  }
  intersectsBox(e) {
    return e.intersectsPlane(this);
  }
  intersectsSphere(e) {
    return e.intersectsPlane(this);
  }
  coplanarPoint(e) {
    return e.copy(this.normal).multiplyScalar(-this.constant);
  }
  applyMatrix4(e, t) {
    const n = t || el.getNormalMatrix(e),
      r = this.coplanarPoint(Zr).applyMatrix4(e),
      s = this.normal.applyMatrix3(n).normalize();
    return ((this.constant = -r.dot(s)), this);
  }
  translate(e) {
    return ((this.constant -= e.dot(this.normal)), this);
  }
  equals(e) {
    return e.normal.equals(this.normal) && e.constant === this.constant;
  }
  clone() {
    return new this.constructor().copy(this);
  }
  toJSON() {
    return { normal: this.normal.toArray(), constant: this.constant };
  }
  fromJSON(e) {
    return (
      this.normal.fromArray(e.normal),
      (this.constant = e.constant),
      this
    );
  }
}
let tl = 0;
class Ei extends qn {
  constructor() {
    (super(),
      (this.isMaterial = !0),
      Object.defineProperty(this, "id", { value: tl++ }),
      (this.uuid = Mi()),
      (this.name = ""),
      (this.type = "Material"),
      (this.blending = 1),
      (this.side = 0),
      (this.vertexColors = !1),
      (this.opacity = 1),
      (this.transparent = !1),
      (this.alphaHash = !1),
      (this.blendSrc = 204),
      (this.blendDst = 205),
      (this.blendEquation = 100),
      (this.blendSrcAlpha = null),
      (this.blendDstAlpha = null),
      (this.blendEquationAlpha = null),
      (this.blendColor = new We(0, 0, 0)),
      (this.blendAlpha = 0),
      (this.depthFunc = 3),
      (this.depthTest = !0),
      (this.depthWrite = !0),
      (this.stencilWriteMask = 255),
      (this.stencilFunc = 519),
      (this.stencilRef = 0),
      (this.stencilFuncMask = 255),
      (this.stencilFail = 7680),
      (this.stencilZFail = 7680),
      (this.stencilZPass = 7680),
      (this.stencilWrite = !1),
      (this.clippingPlanes = null),
      (this.clipIntersection = !1),
      (this.clipShadows = !1),
      (this.shadowSide = null),
      (this.colorWrite = !0),
      (this.precision = null),
      (this.polygonOffset = !1),
      (this.polygonOffsetFactor = 0),
      (this.polygonOffsetUnits = 0),
      (this.dithering = !1),
      (this.alphaToCoverage = !1),
      (this.premultipliedAlpha = !1),
      (this.forceSinglePass = !1),
      (this.allowOverride = !0),
      (this.visible = !0),
      (this.toneMapped = !0),
      (this.userData = {}),
      (this.version = 0),
      (this._alphaTest = 0));
  }
  get alphaTest() {
    return this._alphaTest;
  }
  set alphaTest(e) {
    (this._alphaTest > 0 != e > 0 && this.version++, (this._alphaTest = e));
  }
  onBeforeRender() {}
  onBeforeCompile() {}
  customProgramCacheKey() {
    return this.onBeforeCompile.toString();
  }
  setValues(e) {
    if (e !== void 0)
      for (const t in e) {
        const n = e[t];
        if (n === void 0) {
          Fe(`Material: parameter '${t}' has value of undefined.`);
          continue;
        }
        const r = this[t];
        if (r === void 0) {
          Fe(`Material: '${t}' is not a property of THREE.${this.type}.`);
          continue;
        }
        r && r.isColor
          ? r.set(n)
          : (r && r.isVector2 && n && n.isVector2) ||
              (r && r.isEuler && n && n.isEuler) ||
              (r && r.isVector3 && n && n.isVector3)
            ? r.copy(n)
            : (this[t] = n);
      }
  }
  toJSON(e) {
    const t = e === void 0 || typeof e == "string";
    t && (e = { textures: {}, images: {} });
    const n = {
      metadata: {
        version: 4.7,
        type: "Material",
        generator: "Material.toJSON",
      },
    };
    ((n.uuid = this.uuid),
      (n.type = this.type),
      (n.blending = this.blending),
      (n.side = this.side),
      (n.shadowSide = this.shadowSide),
      (n.vertexColors = this.vertexColors),
      (n.opacity = this.opacity),
      (n.transparent = this.transparent),
      (n.blendSrc = this.blendSrc),
      (n.blendDst = this.blendDst),
      (n.blendEquation = this.blendEquation),
      (n.blendSrcAlpha = this.blendSrcAlpha),
      (n.blendDstAlpha = this.blendDstAlpha),
      (n.blendEquationAlpha = this.blendEquationAlpha),
      (n.blendColor = this.blendColor.getHex()),
      (n.blendAlpha = this.blendAlpha),
      (n.depthFunc = this.depthFunc),
      (n.depthTest = this.depthTest),
      (n.depthWrite = this.depthWrite),
      (n.colorWrite = this.colorWrite),
      (n.clipIntersection = this.clipIntersection),
      (n.clipShadows = this.clipShadows),
      (n.stencilWriteMask = this.stencilWriteMask),
      (n.stencilFunc = this.stencilFunc),
      (n.stencilRef = this.stencilRef),
      (n.stencilFuncMask = this.stencilFuncMask),
      (n.stencilFail = this.stencilFail),
      (n.stencilZFail = this.stencilZFail),
      (n.stencilZPass = this.stencilZPass),
      (n.stencilWrite = this.stencilWrite),
      (n.polygonOffset = this.polygonOffset),
      (n.polygonOffsetFactor = this.polygonOffsetFactor),
      (n.polygonOffsetUnits = this.polygonOffsetUnits),
      (n.dithering = this.dithering),
      (n.alphaTest = this.alphaTest),
      (n.alphaHash = this.alphaHash),
      (n.alphaToCoverage = this.alphaToCoverage),
      (n.premultipliedAlpha = this.premultipliedAlpha),
      (n.forceSinglePass = this.forceSinglePass),
      (n.allowOverride = this.allowOverride),
      (n.visible = this.visible),
      (n.toneMapped = this.toneMapped),
      (n.name = this.name),
      this.color && this.color.isColor && (n.color = this.color.getHex()),
      this.roughness !== void 0 && (n.roughness = this.roughness),
      this.metalness !== void 0 && (n.metalness = this.metalness),
      this.sheen !== void 0 && (n.sheen = this.sheen),
      this.sheenColor &&
        this.sheenColor.isColor &&
        (n.sheenColor = this.sheenColor.getHex()),
      this.sheenRoughness !== void 0 &&
        (n.sheenRoughness = this.sheenRoughness),
      this.emissive &&
        this.emissive.isColor &&
        (n.emissive = this.emissive.getHex()),
      this.emissiveIntensity !== void 0 &&
        (n.emissiveIntensity = this.emissiveIntensity),
      this.specular &&
        this.specular.isColor &&
        (n.specular = this.specular.getHex()),
      this.specularIntensity !== void 0 &&
        (n.specularIntensity = this.specularIntensity),
      this.specularColor &&
        this.specularColor.isColor &&
        (n.specularColor = this.specularColor.getHex()),
      this.shininess !== void 0 && (n.shininess = this.shininess),
      this.clearcoat !== void 0 && (n.clearcoat = this.clearcoat),
      this.clearcoatRoughness !== void 0 &&
        (n.clearcoatRoughness = this.clearcoatRoughness),
      this.diffuseRoughness !== void 0 &&
        (n.diffuseRoughness = this.diffuseRoughness),
      this.diffuseRoughnessMap &&
        this.diffuseRoughnessMap.isTexture &&
        (n.diffuseRoughnessMap = this.diffuseRoughnessMap.toJSON(e).uuid),
      this.clearcoatMap &&
        this.clearcoatMap.isTexture &&
        (n.clearcoatMap = this.clearcoatMap.toJSON(e).uuid),
      this.clearcoatRoughnessMap &&
        this.clearcoatRoughnessMap.isTexture &&
        (n.clearcoatRoughnessMap = this.clearcoatRoughnessMap.toJSON(e).uuid),
      this.clearcoatNormalMap &&
        this.clearcoatNormalMap.isTexture &&
        ((n.clearcoatNormalMap = this.clearcoatNormalMap.toJSON(e).uuid),
        (n.clearcoatNormalScale = this.clearcoatNormalScale.toArray())),
      this.sheenColorMap &&
        this.sheenColorMap.isTexture &&
        (n.sheenColorMap = this.sheenColorMap.toJSON(e).uuid),
      this.sheenRoughnessMap &&
        this.sheenRoughnessMap.isTexture &&
        (n.sheenRoughnessMap = this.sheenRoughnessMap.toJSON(e).uuid),
      this.dispersion !== void 0 && (n.dispersion = this.dispersion),
      this.retroreflectivity !== void 0 &&
        (n.retroreflectivity = this.retroreflectivity),
      this.iridescence !== void 0 && (n.iridescence = this.iridescence),
      this.iridescenceIOR !== void 0 &&
        (n.iridescenceIOR = this.iridescenceIOR),
      this.iridescenceThicknessMinimum !== void 0 &&
        (n.iridescenceThicknessMinimum = this.iridescenceThicknessMinimum),
      this.iridescenceThicknessMaximum !== void 0 &&
        (n.iridescenceThicknessMaximum = this.iridescenceThicknessMaximum),
      this.iridescenceMap &&
        this.iridescenceMap.isTexture &&
        (n.iridescenceMap = this.iridescenceMap.toJSON(e).uuid),
      this.iridescenceThicknessMap &&
        this.iridescenceThicknessMap.isTexture &&
        (n.iridescenceThicknessMap =
          this.iridescenceThicknessMap.toJSON(e).uuid),
      this.anisotropy !== void 0 && (n.anisotropy = this.anisotropy),
      this.anisotropyRotation !== void 0 &&
        (n.anisotropyRotation = this.anisotropyRotation),
      this.anisotropyMap &&
        this.anisotropyMap.isTexture &&
        (n.anisotropyMap = this.anisotropyMap.toJSON(e).uuid),
      this.map && this.map.isTexture && (n.map = this.map.toJSON(e).uuid),
      this.matcap &&
        this.matcap.isTexture &&
        (n.matcap = this.matcap.toJSON(e).uuid),
      this.alphaMap &&
        this.alphaMap.isTexture &&
        (n.alphaMap = this.alphaMap.toJSON(e).uuid),
      this.lightMap &&
        this.lightMap.isTexture &&
        ((n.lightMap = this.lightMap.toJSON(e).uuid),
        (n.lightMapIntensity = this.lightMapIntensity)),
      this.aoMap &&
        this.aoMap.isTexture &&
        ((n.aoMap = this.aoMap.toJSON(e).uuid),
        (n.aoMapIntensity = this.aoMapIntensity)),
      this.bumpMap &&
        this.bumpMap.isTexture &&
        ((n.bumpMap = this.bumpMap.toJSON(e).uuid),
        (n.bumpScale = this.bumpScale)),
      this.normalMap &&
        this.normalMap.isTexture &&
        ((n.normalMap = this.normalMap.toJSON(e).uuid),
        (n.normalMapType = this.normalMapType),
        (n.normalScale = this.normalScale.toArray())),
      this.displacementMap &&
        this.displacementMap.isTexture &&
        ((n.displacementMap = this.displacementMap.toJSON(e).uuid),
        (n.displacementScale = this.displacementScale),
        (n.displacementBias = this.displacementBias)),
      this.roughnessMap &&
        this.roughnessMap.isTexture &&
        (n.roughnessMap = this.roughnessMap.toJSON(e).uuid),
      this.metalnessMap &&
        this.metalnessMap.isTexture &&
        (n.metalnessMap = this.metalnessMap.toJSON(e).uuid),
      this.emissiveMap &&
        this.emissiveMap.isTexture &&
        (n.emissiveMap = this.emissiveMap.toJSON(e).uuid),
      this.specularMap &&
        this.specularMap.isTexture &&
        (n.specularMap = this.specularMap.toJSON(e).uuid),
      this.specularIntensityMap &&
        this.specularIntensityMap.isTexture &&
        (n.specularIntensityMap = this.specularIntensityMap.toJSON(e).uuid),
      this.specularColorMap &&
        this.specularColorMap.isTexture &&
        (n.specularColorMap = this.specularColorMap.toJSON(e).uuid),
      this.envMap &&
        this.envMap.isTexture &&
        ((n.envMap = this.envMap.toJSON(e).uuid),
        this.combine !== void 0 && (n.combine = this.combine)),
      this.envMapRotation !== void 0 &&
        (n.envMapRotation = this.envMapRotation.toArray()),
      this.envMapIntensity !== void 0 &&
        (n.envMapIntensity = this.envMapIntensity),
      this.reflectivity !== void 0 && (n.reflectivity = this.reflectivity),
      this.refractionRatio !== void 0 &&
        (n.refractionRatio = this.refractionRatio),
      this.gradientMap &&
        this.gradientMap.isTexture &&
        (n.gradientMap = this.gradientMap.toJSON(e).uuid),
      this.transmission !== void 0 && (n.transmission = this.transmission),
      this.transmissionMap &&
        this.transmissionMap.isTexture &&
        (n.transmissionMap = this.transmissionMap.toJSON(e).uuid),
      this.thickness !== void 0 && (n.thickness = this.thickness),
      this.thicknessMap &&
        this.thicknessMap.isTexture &&
        (n.thicknessMap = this.thicknessMap.toJSON(e).uuid),
      this.attenuationDistance !== void 0 &&
        (n.attenuationDistance = this.attenuationDistance),
      this.attenuationColor !== void 0 &&
        (n.attenuationColor = this.attenuationColor.getHex()),
      this.size !== void 0 && (n.size = this.size),
      this.sizeAttenuation !== void 0 &&
        (n.sizeAttenuation = this.sizeAttenuation),
      Array.isArray(this.clippingPlanes) &&
        this.clippingPlanes.length > 0 &&
        (n.clippingPlanes = this.clippingPlanes.map((s) => s.toJSON())),
      this.rotation !== void 0 && (n.rotation = this.rotation),
      this.depthPacking !== void 0 && (n.depthPacking = this.depthPacking),
      this.linewidth !== void 0 && (n.linewidth = this.linewidth),
      this.linecap !== void 0 && (n.linecap = this.linecap),
      this.linejoin !== void 0 && (n.linejoin = this.linejoin),
      this.dashSize !== void 0 && (n.dashSize = this.dashSize),
      this.gapSize !== void 0 && (n.gapSize = this.gapSize),
      this.scale !== void 0 && (n.scale = this.scale),
      this.wireframe !== void 0 && (n.wireframe = this.wireframe),
      this.wireframeLinewidth !== void 0 &&
        (n.wireframeLinewidth = this.wireframeLinewidth),
      this.wireframeLinecap !== void 0 &&
        (n.wireframeLinecap = this.wireframeLinecap),
      this.wireframeLinejoin !== void 0 &&
        (n.wireframeLinejoin = this.wireframeLinejoin),
      this.flatShading !== void 0 && (n.flatShading = this.flatShading),
      this.fog !== void 0 && (n.fog = this.fog),
      Object.keys(this.userData).length > 0 && (n.userData = this.userData));
    function r(s) {
      const a = [];
      for (const o in s) {
        const c = s[o];
        (delete c.metadata, a.push(c));
      }
      return a;
    }
    if (t) {
      const s = r(e.textures),
        a = r(e.images);
      (s.length > 0 && (n.textures = s), a.length > 0 && (n.images = a));
    }
    return n;
  }
  fromJSON(e, t) {
    if (
      (e.uuid !== void 0 && (this.uuid = e.uuid),
      e.name !== void 0 && (this.name = e.name),
      e.color !== void 0 && this.color !== void 0 && this.color.setHex(e.color),
      e.roughness !== void 0 && (this.roughness = e.roughness),
      e.metalness !== void 0 && (this.metalness = e.metalness),
      e.sheen !== void 0 && (this.sheen = e.sheen),
      e.sheenColor !== void 0 &&
        (this.sheenColor = new We().setHex(e.sheenColor)),
      e.sheenRoughness !== void 0 && (this.sheenRoughness = e.sheenRoughness),
      e.emissive !== void 0 &&
        this.emissive !== void 0 &&
        this.emissive.setHex(e.emissive),
      e.specular !== void 0 &&
        this.specular !== void 0 &&
        this.specular.setHex(e.specular),
      e.specularIntensity !== void 0 &&
        (this.specularIntensity = e.specularIntensity),
      e.specularColor !== void 0 &&
        this.specularColor !== void 0 &&
        this.specularColor.setHex(e.specularColor),
      e.shininess !== void 0 && (this.shininess = e.shininess),
      e.clearcoat !== void 0 && (this.clearcoat = e.clearcoat),
      e.clearcoatRoughness !== void 0 &&
        (this.clearcoatRoughness = e.clearcoatRoughness),
      e.diffuseRoughness !== void 0 &&
        (this.diffuseRoughness = e.diffuseRoughness),
      e.dispersion !== void 0 && (this.dispersion = e.dispersion),
      e.retroreflectivity !== void 0 &&
        (this.retroreflectivity = e.retroreflectivity),
      e.iridescence !== void 0 && (this.iridescence = e.iridescence),
      e.iridescenceIOR !== void 0 && (this.iridescenceIOR = e.iridescenceIOR),
      e.iridescenceThicknessMinimum !== void 0 &&
        (this.iridescenceThicknessMinimum = e.iridescenceThicknessMinimum),
      e.iridescenceThicknessMaximum !== void 0 &&
        (this.iridescenceThicknessMaximum = e.iridescenceThicknessMaximum),
      e.iridescenceThicknessRange !== void 0 &&
        ((this.iridescenceThicknessMinimum = e.iridescenceThicknessRange[0]),
        (this.iridescenceThicknessMaximum = e.iridescenceThicknessRange[1])),
      e.transmission !== void 0 && (this.transmission = e.transmission),
      e.thickness !== void 0 && (this.thickness = e.thickness),
      e.attenuationDistance !== void 0 &&
        (this.attenuationDistance = e.attenuationDistance),
      e.attenuationColor !== void 0 &&
        this.attenuationColor !== void 0 &&
        this.attenuationColor.setHex(e.attenuationColor),
      e.anisotropy !== void 0 && (this.anisotropy = e.anisotropy),
      e.anisotropyRotation !== void 0 &&
        (this.anisotropyRotation = e.anisotropyRotation),
      e.fog !== void 0 && (this.fog = e.fog),
      e.flatShading !== void 0 && (this.flatShading = e.flatShading),
      e.blending !== void 0 && (this.blending = e.blending),
      e.combine !== void 0 && (this.combine = e.combine),
      e.side !== void 0 && (this.side = e.side),
      e.shadowSide !== void 0 && (this.shadowSide = e.shadowSide),
      e.opacity !== void 0 && (this.opacity = e.opacity),
      e.transparent !== void 0 && (this.transparent = e.transparent),
      e.alphaTest !== void 0 && (this.alphaTest = e.alphaTest),
      e.alphaHash !== void 0 && (this.alphaHash = e.alphaHash),
      e.depthFunc !== void 0 && (this.depthFunc = e.depthFunc),
      e.depthTest !== void 0 && (this.depthTest = e.depthTest),
      e.depthWrite !== void 0 && (this.depthWrite = e.depthWrite),
      e.colorWrite !== void 0 && (this.colorWrite = e.colorWrite),
      e.clippingPlanes !== void 0 &&
        (this.clippingPlanes = e.clippingPlanes.map((n) =>
          new yn().fromJSON(n),
        )),
      e.clipIntersection !== void 0 &&
        (this.clipIntersection = e.clipIntersection),
      e.clipShadows !== void 0 && (this.clipShadows = e.clipShadows),
      e.depthPacking !== void 0 && (this.depthPacking = e.depthPacking),
      e.blendSrc !== void 0 && (this.blendSrc = e.blendSrc),
      e.blendDst !== void 0 && (this.blendDst = e.blendDst),
      e.blendEquation !== void 0 && (this.blendEquation = e.blendEquation),
      e.blendSrcAlpha !== void 0 && (this.blendSrcAlpha = e.blendSrcAlpha),
      e.blendDstAlpha !== void 0 && (this.blendDstAlpha = e.blendDstAlpha),
      e.blendEquationAlpha !== void 0 &&
        (this.blendEquationAlpha = e.blendEquationAlpha),
      e.blendColor !== void 0 &&
        this.blendColor !== void 0 &&
        this.blendColor.setHex(e.blendColor),
      e.blendAlpha !== void 0 && (this.blendAlpha = e.blendAlpha),
      e.stencilWriteMask !== void 0 &&
        (this.stencilWriteMask = e.stencilWriteMask),
      e.stencilFunc !== void 0 && (this.stencilFunc = e.stencilFunc),
      e.stencilRef !== void 0 && (this.stencilRef = e.stencilRef),
      e.stencilFuncMask !== void 0 &&
        (this.stencilFuncMask = e.stencilFuncMask),
      e.stencilFail !== void 0 && (this.stencilFail = e.stencilFail),
      e.stencilZFail !== void 0 && (this.stencilZFail = e.stencilZFail),
      e.stencilZPass !== void 0 && (this.stencilZPass = e.stencilZPass),
      e.stencilWrite !== void 0 && (this.stencilWrite = e.stencilWrite),
      e.wireframe !== void 0 && (this.wireframe = e.wireframe),
      e.wireframeLinewidth !== void 0 &&
        (this.wireframeLinewidth = e.wireframeLinewidth),
      e.wireframeLinecap !== void 0 &&
        (this.wireframeLinecap = e.wireframeLinecap),
      e.wireframeLinejoin !== void 0 &&
        (this.wireframeLinejoin = e.wireframeLinejoin),
      e.rotation !== void 0 && (this.rotation = e.rotation),
      e.linewidth !== void 0 && (this.linewidth = e.linewidth),
      e.linecap !== void 0 && (this.linecap = e.linecap),
      e.linejoin !== void 0 && (this.linejoin = e.linejoin),
      e.dashSize !== void 0 && (this.dashSize = e.dashSize),
      e.gapSize !== void 0 && (this.gapSize = e.gapSize),
      e.scale !== void 0 && (this.scale = e.scale),
      e.polygonOffset !== void 0 && (this.polygonOffset = e.polygonOffset),
      e.polygonOffsetFactor !== void 0 &&
        (this.polygonOffsetFactor = e.polygonOffsetFactor),
      e.polygonOffsetUnits !== void 0 &&
        (this.polygonOffsetUnits = e.polygonOffsetUnits),
      e.dithering !== void 0 && (this.dithering = e.dithering),
      e.alphaToCoverage !== void 0 &&
        (this.alphaToCoverage = e.alphaToCoverage),
      e.premultipliedAlpha !== void 0 &&
        (this.premultipliedAlpha = e.premultipliedAlpha),
      e.forceSinglePass !== void 0 &&
        (this.forceSinglePass = e.forceSinglePass),
      e.allowOverride !== void 0 && (this.allowOverride = e.allowOverride),
      e.visible !== void 0 && (this.visible = e.visible),
      e.toneMapped !== void 0 && (this.toneMapped = e.toneMapped),
      e.userData !== void 0 && (this.userData = e.userData),
      e.vertexColors !== void 0 &&
        (typeof e.vertexColors == "number"
          ? (this.vertexColors = e.vertexColors > 0)
          : (this.vertexColors = e.vertexColors)),
      e.size !== void 0 && (this.size = e.size),
      e.sizeAttenuation !== void 0 &&
        (this.sizeAttenuation = e.sizeAttenuation),
      e.map !== void 0 && (this.map = t[e.map] || null),
      e.matcap !== void 0 && (this.matcap = t[e.matcap] || null),
      e.alphaMap !== void 0 && (this.alphaMap = t[e.alphaMap] || null),
      e.bumpMap !== void 0 && (this.bumpMap = t[e.bumpMap] || null),
      e.bumpScale !== void 0 && (this.bumpScale = e.bumpScale),
      e.normalMap !== void 0 && (this.normalMap = t[e.normalMap] || null),
      e.normalMapType !== void 0 && (this.normalMapType = e.normalMapType),
      e.normalScale !== void 0)
    ) {
      let n = e.normalScale;
      (Array.isArray(n) === !1 && (n = [n, n]),
        (this.normalScale = new Pe().fromArray(n)));
    }
    return (
      e.displacementMap !== void 0 &&
        (this.displacementMap = t[e.displacementMap] || null),
      e.displacementScale !== void 0 &&
        (this.displacementScale = e.displacementScale),
      e.displacementBias !== void 0 &&
        (this.displacementBias = e.displacementBias),
      e.roughnessMap !== void 0 &&
        (this.roughnessMap = t[e.roughnessMap] || null),
      e.metalnessMap !== void 0 &&
        (this.metalnessMap = t[e.metalnessMap] || null),
      e.emissiveMap !== void 0 && (this.emissiveMap = t[e.emissiveMap] || null),
      e.emissiveIntensity !== void 0 &&
        (this.emissiveIntensity = e.emissiveIntensity),
      e.specularMap !== void 0 && (this.specularMap = t[e.specularMap] || null),
      e.specularIntensityMap !== void 0 &&
        (this.specularIntensityMap = t[e.specularIntensityMap] || null),
      e.specularColorMap !== void 0 &&
        (this.specularColorMap = t[e.specularColorMap] || null),
      e.envMap !== void 0 && (this.envMap = t[e.envMap] || null),
      e.envMapRotation !== void 0 &&
        this.envMapRotation.fromArray(e.envMapRotation),
      e.envMapIntensity !== void 0 &&
        (this.envMapIntensity = e.envMapIntensity),
      e.reflectivity !== void 0 && (this.reflectivity = e.reflectivity),
      e.refractionRatio !== void 0 &&
        (this.refractionRatio = e.refractionRatio),
      e.lightMap !== void 0 && (this.lightMap = t[e.lightMap] || null),
      e.lightMapIntensity !== void 0 &&
        (this.lightMapIntensity = e.lightMapIntensity),
      e.aoMap !== void 0 && (this.aoMap = t[e.aoMap] || null),
      e.aoMapIntensity !== void 0 && (this.aoMapIntensity = e.aoMapIntensity),
      e.gradientMap !== void 0 && (this.gradientMap = t[e.gradientMap] || null),
      e.clearcoatMap !== void 0 &&
        (this.clearcoatMap = t[e.clearcoatMap] || null),
      e.clearcoatRoughnessMap !== void 0 &&
        (this.clearcoatRoughnessMap = t[e.clearcoatRoughnessMap] || null),
      e.clearcoatNormalMap !== void 0 &&
        (this.clearcoatNormalMap = t[e.clearcoatNormalMap] || null),
      e.clearcoatNormalScale !== void 0 &&
        (this.clearcoatNormalScale = new Pe().fromArray(
          e.clearcoatNormalScale,
        )),
      e.diffuseRoughnessMap !== void 0 &&
        (this.diffuseRoughnessMap = t[e.diffuseRoughnessMap] || null),
      e.iridescenceMap !== void 0 &&
        (this.iridescenceMap = t[e.iridescenceMap] || null),
      e.iridescenceThicknessMap !== void 0 &&
        (this.iridescenceThicknessMap = t[e.iridescenceThicknessMap] || null),
      e.transmissionMap !== void 0 &&
        (this.transmissionMap = t[e.transmissionMap] || null),
      e.thicknessMap !== void 0 &&
        (this.thicknessMap = t[e.thicknessMap] || null),
      e.anisotropyMap !== void 0 &&
        (this.anisotropyMap = t[e.anisotropyMap] || null),
      e.sheenColorMap !== void 0 &&
        (this.sheenColorMap = t[e.sheenColorMap] || null),
      e.sheenRoughnessMap !== void 0 &&
        (this.sheenRoughnessMap = t[e.sheenRoughnessMap] || null),
      this
    );
  }
  clone() {
    return new this.constructor().copy(this);
  }
  copy(e) {
    ((this.name = e.name),
      (this.blending = e.blending),
      (this.side = e.side),
      (this.vertexColors = e.vertexColors),
      (this.opacity = e.opacity),
      (this.transparent = e.transparent),
      (this.blendSrc = e.blendSrc),
      (this.blendDst = e.blendDst),
      (this.blendEquation = e.blendEquation),
      (this.blendSrcAlpha = e.blendSrcAlpha),
      (this.blendDstAlpha = e.blendDstAlpha),
      (this.blendEquationAlpha = e.blendEquationAlpha),
      this.blendColor.copy(e.blendColor),
      (this.blendAlpha = e.blendAlpha),
      (this.depthFunc = e.depthFunc),
      (this.depthTest = e.depthTest),
      (this.depthWrite = e.depthWrite),
      (this.stencilWriteMask = e.stencilWriteMask),
      (this.stencilFunc = e.stencilFunc),
      (this.stencilRef = e.stencilRef),
      (this.stencilFuncMask = e.stencilFuncMask),
      (this.stencilFail = e.stencilFail),
      (this.stencilZFail = e.stencilZFail),
      (this.stencilZPass = e.stencilZPass),
      (this.stencilWrite = e.stencilWrite));
    const t = e.clippingPlanes;
    let n = null;
    if (t !== null) {
      const r = t.length;
      n = new Array(r);
      for (let s = 0; s !== r; ++s) n[s] = t[s].clone();
    }
    return (
      (this.clippingPlanes = n),
      (this.clipIntersection = e.clipIntersection),
      (this.clipShadows = e.clipShadows),
      (this.shadowSide = e.shadowSide),
      (this.colorWrite = e.colorWrite),
      (this.precision = e.precision),
      (this.polygonOffset = e.polygonOffset),
      (this.polygonOffsetFactor = e.polygonOffsetFactor),
      (this.polygonOffsetUnits = e.polygonOffsetUnits),
      (this.dithering = e.dithering),
      (this.alphaTest = e.alphaTest),
      (this.alphaHash = e.alphaHash),
      (this.alphaToCoverage = e.alphaToCoverage),
      (this.premultipliedAlpha = e.premultipliedAlpha),
      (this.forceSinglePass = e.forceSinglePass),
      (this.allowOverride = e.allowOverride),
      (this.visible = e.visible),
      (this.toneMapped = e.toneMapped),
      (this.userData = JSON.parse(JSON.stringify(e.userData))),
      this
    );
  }
  dispose() {
    this.dispatchEvent({ type: "dispose" });
  }
  set needsUpdate(e) {
    e === !0 && this.version++;
  }
}
const En = new O(),
  Jr = new O(),
  ar = new O(),
  or = new O();
class nl {
  constructor(e = new O(), t = new O(0, 0, -1)) {
    ((this.origin = e), (this.direction = t));
  }
  set(e, t) {
    return (this.origin.copy(e), this.direction.copy(t), this);
  }
  copy(e) {
    return (this.origin.copy(e.origin), this.direction.copy(e.direction), this);
  }
  at(e, t) {
    return t.copy(this.origin).addScaledVector(this.direction, e);
  }
  lookAt(e) {
    return (this.direction.copy(e).sub(this.origin).normalize(), this);
  }
  recast(e) {
    return (this.origin.copy(this.at(e, En)), this);
  }
  closestPointToPoint(e, t) {
    t.subVectors(e, this.origin);
    const n = t.dot(this.direction);
    return n < 0
      ? t.copy(this.origin)
      : t.copy(this.origin).addScaledVector(this.direction, n);
  }
  distanceToPoint(e) {
    return Math.sqrt(this.distanceSqToPoint(e));
  }
  distanceSqToPoint(e) {
    const t = En.subVectors(e, this.origin).dot(this.direction);
    return t < 0
      ? this.origin.distanceToSquared(e)
      : (En.copy(this.origin).addScaledVector(this.direction, t),
        En.distanceToSquared(e));
  }
  distanceSqToSegment(e, t, n, r) {
    (Jr.copy(e).add(t).multiplyScalar(0.5),
      ar.copy(t).sub(e).normalize(),
      or.copy(this.origin).sub(Jr));
    const s = e.distanceTo(t) * 0.5,
      a = -this.direction.dot(ar),
      o = or.dot(this.direction),
      c = -or.dot(ar),
      l = or.lengthSq(),
      u = Math.abs(1 - a * a);
    let d, h, f, _;
    if (u > 0)
      if (((d = a * c - o), (h = a * o - c), (_ = s * u), d >= 0))
        if (h >= -_)
          if (h <= _) {
            const T = 1 / u;
            ((d *= T),
              (h *= T),
              (f = d * (d + a * h + 2 * o) + h * (a * d + h + 2 * c) + l));
          } else
            ((h = s),
              (d = Math.max(0, -(a * h + o))),
              (f = -d * d + h * (h + 2 * c) + l));
        else
          ((h = -s),
            (d = Math.max(0, -(a * h + o))),
            (f = -d * d + h * (h + 2 * c) + l));
      else
        h <= -_
          ? ((d = Math.max(0, -(-a * s + o))),
            (h = d > 0 ? -s : Math.min(Math.max(-s, -c), s)),
            (f = -d * d + h * (h + 2 * c) + l))
          : h <= _
            ? ((d = 0),
              (h = Math.min(Math.max(-s, -c), s)),
              (f = h * (h + 2 * c) + l))
            : ((d = Math.max(0, -(a * s + o))),
              (h = d > 0 ? s : Math.min(Math.max(-s, -c), s)),
              (f = -d * d + h * (h + 2 * c) + l));
    else
      ((h = a > 0 ? -s : s),
        (d = Math.max(0, -(a * h + o))),
        (f = -d * d + h * (h + 2 * c) + l));
    return (
      n && n.copy(this.origin).addScaledVector(this.direction, d),
      r && r.copy(Jr).addScaledVector(ar, h),
      f
    );
  }
  intersectSphere(e, t) {
    if (e.radius < 0) return null;
    En.subVectors(e.center, this.origin);
    const n = En.dot(this.direction),
      r = En.dot(En) - n * n,
      s = e.radius * e.radius;
    if (r > s) return null;
    const a = Math.sqrt(s - r),
      o = n - a,
      c = n + a;
    return c < 0 ? null : o < 0 ? this.at(c, t) : this.at(o, t);
  }
  intersectsSphere(e) {
    return e.radius < 0
      ? !1
      : this.distanceSqToPoint(e.center) <= e.radius * e.radius;
  }
  distanceToPlane(e) {
    const t = e.normal.dot(this.direction);
    if (t === 0) return e.distanceToPoint(this.origin) === 0 ? 0 : null;
    const n = -(this.origin.dot(e.normal) + e.constant) / t;
    return n >= 0 ? n : null;
  }
  intersectPlane(e, t) {
    const n = this.distanceToPlane(e);
    return n === null ? null : this.at(n, t);
  }
  intersectsPlane(e) {
    const t = e.distanceToPoint(this.origin);
    return t === 0 || e.normal.dot(this.direction) * t < 0;
  }
  intersectBox(e, t) {
    let n, r, s, a, o, c;
    const l = 1 / this.direction.x,
      u = 1 / this.direction.y,
      d = 1 / this.direction.z,
      h = this.origin;
    return (
      l >= 0
        ? ((n = (e.min.x - h.x) * l), (r = (e.max.x - h.x) * l))
        : ((n = (e.max.x - h.x) * l), (r = (e.min.x - h.x) * l)),
      u >= 0
        ? ((s = (e.min.y - h.y) * u), (a = (e.max.y - h.y) * u))
        : ((s = (e.max.y - h.y) * u), (a = (e.min.y - h.y) * u)),
      n > a ||
      s > r ||
      ((s > n || isNaN(n)) && (n = s),
      (a < r || isNaN(r)) && (r = a),
      d >= 0
        ? ((o = (e.min.z - h.z) * d), (c = (e.max.z - h.z) * d))
        : ((o = (e.max.z - h.z) * d), (c = (e.min.z - h.z) * d)),
      n > c || o > r) ||
      ((o > n || n !== n) && (n = o), (c < r || r !== r) && (r = c), r < 0)
        ? null
        : this.at(n >= 0 ? n : r, t)
    );
  }
  intersectsBox(e) {
    return this.intersectBox(e, En) !== null;
  }
  intersectTriangle(e, t, n, r, s) {
    const a = this.origin,
      o = this.direction,
      c = o.x,
      l = o.y,
      u = o.z,
      d = e.x - a.x,
      h = e.y - a.y,
      f = e.z - a.z,
      _ = t.x - a.x,
      T = t.y - a.y,
      m = t.z - a.z,
      p = n.x - a.x,
      S = n.y - a.y,
      b = n.z - a.z,
      M = Math.abs(c),
      C = Math.abs(l),
      R = Math.abs(u);
    let g, y, D, P, G, F, q, I, Y, J, X, le;
    if (
      (M >= C && M >= R
        ? ((D = c),
          (F = d),
          (Y = _),
          (le = p),
          c >= 0
            ? ((g = l),
              (y = u),
              (P = h),
              (G = f),
              (q = T),
              (I = m),
              (J = S),
              (X = b))
            : ((g = u),
              (y = l),
              (P = f),
              (G = h),
              (q = m),
              (I = T),
              (J = b),
              (X = S)))
        : C >= R
          ? ((D = l),
            (F = h),
            (Y = T),
            (le = S),
            l >= 0
              ? ((g = u),
                (y = c),
                (P = f),
                (G = d),
                (q = m),
                (I = _),
                (J = b),
                (X = p))
              : ((g = c),
                (y = u),
                (P = d),
                (G = f),
                (q = _),
                (I = m),
                (J = p),
                (X = b)))
          : ((D = u),
            (F = f),
            (Y = m),
            (le = b),
            u >= 0
              ? ((g = c),
                (y = l),
                (P = d),
                (G = h),
                (q = _),
                (I = T),
                (J = p),
                (X = S))
              : ((g = l),
                (y = c),
                (P = h),
                (G = d),
                (q = T),
                (I = _),
                (J = S),
                (X = p))),
      D === 0)
    )
      return null;
    const K = g / D,
      ie = y / D,
      ae = 1 / D,
      be = P - K * F,
      Ue = G - ie * F,
      j = q - K * Y,
      Me = I - ie * Y,
      ye = J - K * le,
      De = X - ie * le,
      Se = ye * Me - De * j,
      Oe = be * De - Ue * ye,
      _t = j * Ue - Me * be;
    if (r) {
      if (Se < 0 || Oe < 0 || _t < 0) return null;
    } else if ((Se < 0 || Oe < 0 || _t < 0) && (Se > 0 || Oe > 0 || _t > 0))
      return null;
    const Ie = Se + Oe + _t;
    if (Ie === 0) return null;
    const Ge = ae * (Se * F + Oe * Y + _t * le);
    return (Ie > 0 ? Ge < 0 : Ge > 0) ? null : this.at(Ge / Ie, s);
  }
  applyMatrix4(e) {
    return (
      this.origin.applyMatrix4(e),
      this.direction.transformDirection(e),
      this
    );
  }
  equals(e) {
    return e.origin.equals(this.origin) && e.direction.equals(this.direction);
  }
  clone() {
    return new this.constructor().copy(this);
  }
}
class Dt extends Ei {
  constructor(e) {
    (super(),
      (this.isMeshBasicMaterial = !0),
      (this.type = "MeshBasicMaterial"),
      (this.color = new We(16777215)),
      (this.map = null),
      (this.lightMap = null),
      (this.lightMapIntensity = 1),
      (this.aoMap = null),
      (this.aoMapIntensity = 1),
      (this.specularMap = null),
      (this.alphaMap = null),
      (this.envMap = null),
      (this.envMapRotation = new bn()),
      (this.combine = 0),
      (this.reflectivity = 1),
      (this.refractionRatio = 0.98),
      (this.wireframe = !1),
      (this.wireframeLinewidth = 1),
      (this.wireframeLinecap = "round"),
      (this.wireframeLinejoin = "round"),
      (this.fog = !0),
      this.setValues(e));
  }
  copy(e) {
    return (
      super.copy(e),
      this.color.copy(e.color),
      (this.map = e.map),
      (this.lightMap = e.lightMap),
      (this.lightMapIntensity = e.lightMapIntensity),
      (this.aoMap = e.aoMap),
      (this.aoMapIntensity = e.aoMapIntensity),
      (this.specularMap = e.specularMap),
      (this.alphaMap = e.alphaMap),
      (this.envMap = e.envMap),
      this.envMapRotation.copy(e.envMapRotation),
      (this.combine = e.combine),
      (this.reflectivity = e.reflectivity),
      (this.refractionRatio = e.refractionRatio),
      (this.wireframe = e.wireframe),
      (this.wireframeLinewidth = e.wireframeLinewidth),
      (this.wireframeLinecap = e.wireframeLinecap),
      (this.wireframeLinejoin = e.wireframeLinejoin),
      (this.fog = e.fog),
      this
    );
  }
}
const Zs = new lt(),
  Wn = new nl(),
  lr = new qi(),
  Js = new O(),
  cr = new O(),
  ur = new O(),
  hr = new O(),
  $r = new O(),
  fr = new O(),
  $s = new O(),
  dr = new O();
class dt extends Rt {
  constructor(e = new Bt(), t = new Dt()) {
    (super(),
      (this.isMesh = !0),
      (this.type = "Mesh"),
      (this.geometry = e),
      (this.material = t),
      (this.morphTargetDictionary = void 0),
      (this.morphTargetInfluences = void 0),
      (this.count = 1),
      this.updateMorphTargets());
  }
  copy(e, t) {
    return (
      super.copy(e, t),
      e.morphTargetInfluences !== void 0
        ? (this.morphTargetInfluences = e.morphTargetInfluences.slice())
        : (this.morphTargetInfluences = void 0),
      e.morphTargetDictionary !== void 0
        ? (this.morphTargetDictionary = Object.assign(
            {},
            e.morphTargetDictionary,
          ))
        : (this.morphTargetDictionary = void 0),
      (this.material = Array.isArray(e.material)
        ? e.material.slice()
        : e.material),
      (this.geometry = e.geometry),
      this
    );
  }
  updateMorphTargets() {
    const t = this.geometry.morphAttributes,
      n = Object.keys(t);
    if (n.length > 0) {
      const r = t[n[0]];
      if (r !== void 0) {
        ((this.morphTargetInfluences = []), (this.morphTargetDictionary = {}));
        for (let s = 0, a = r.length; s < a; s++) {
          const o = r[s].name || String(s);
          (this.morphTargetInfluences.push(0),
            (this.morphTargetDictionary[o] = s));
        }
      }
    }
  }
  getVertexPosition(e, t) {
    const n = this.geometry,
      r = n.attributes.position,
      s = n.morphAttributes.position,
      a = n.morphTargetsRelative;
    t.fromBufferAttribute(r, e);
    const o = this.morphTargetInfluences;
    if (s && o) {
      fr.set(0, 0, 0);
      for (let c = 0, l = s.length; c < l; c++) {
        const u = o[c],
          d = s[c];
        u !== 0 &&
          ($r.fromBufferAttribute(d, e),
          a ? fr.addScaledVector($r, u) : fr.addScaledVector($r.sub(t), u));
      }
      t.add(fr);
    }
    return t;
  }
  intersectsFrustum(e) {
    return e.intersectsObject(this);
  }
  raycast(e, t) {
    const n = this.geometry,
      r = this.material,
      s = this.matrixWorld;
    r !== void 0 &&
      (n.boundingSphere === null && n.computeBoundingSphere(),
      lr.copy(n.boundingSphere),
      lr.applyMatrix4(s),
      Wn.copy(e.ray).recast(e.near),
      !(
        lr.containsPoint(Wn.origin) === !1 &&
        (Wn.intersectSphere(lr, Js) === null ||
          Wn.origin.distanceToSquared(Js) > (e.far - e.near) ** 2)
      ) &&
        (Zs.copy(s).invert(),
        Wn.copy(e.ray).applyMatrix4(Zs),
        !(n.boundingBox !== null && Wn.intersectsBox(n.boundingBox) === !1) &&
          this._computeIntersections(e, t, Wn)));
  }
  _computeIntersections(e, t, n) {
    let r;
    const s = this.geometry,
      a = this.material,
      o = s.index,
      c = s.attributes.position,
      l = s.attributes.uv,
      u = s.attributes.uv1,
      d = s.attributes.normal,
      h = s.groups,
      f = s.drawRange;
    if (o !== null)
      if (Array.isArray(a))
        for (let _ = 0, T = h.length; _ < T; _++) {
          const m = h[_],
            p = a[m.materialIndex],
            S = Math.max(m.start, f.start),
            b = Math.min(
              o.count,
              Math.min(m.start + m.count, f.start + f.count),
            );
          for (let M = S, C = b; M < C; M += 3) {
            const R = o.getX(M),
              g = o.getX(M + 1),
              y = o.getX(M + 2);
            ((r = pr(this, p, e, n, l, u, d, R, g, y)),
              r &&
                ((r.faceIndex = Math.floor(M / 3)),
                (r.face.materialIndex = m.materialIndex),
                t.push(r)));
          }
        }
      else {
        const _ = Math.max(0, f.start),
          T = Math.min(o.count, f.start + f.count);
        for (let m = _, p = T; m < p; m += 3) {
          const S = o.getX(m),
            b = o.getX(m + 1),
            M = o.getX(m + 2);
          ((r = pr(this, a, e, n, l, u, d, S, b, M)),
            r && ((r.faceIndex = Math.floor(m / 3)), t.push(r)));
        }
      }
    else if (c !== void 0)
      if (Array.isArray(a))
        for (let _ = 0, T = h.length; _ < T; _++) {
          const m = h[_],
            p = a[m.materialIndex],
            S = Math.max(m.start, f.start),
            b = Math.min(
              c.count,
              Math.min(m.start + m.count, f.start + f.count),
            );
          for (let M = S, C = b; M < C; M += 3) {
            const R = M,
              g = M + 1,
              y = M + 2;
            ((r = pr(this, p, e, n, l, u, d, R, g, y)),
              r &&
                ((r.faceIndex = Math.floor(M / 3)),
                (r.face.materialIndex = m.materialIndex),
                t.push(r)));
          }
        }
      else {
        const _ = Math.max(0, f.start),
          T = Math.min(c.count, f.start + f.count);
        for (let m = _, p = T; m < p; m += 3) {
          const S = m,
            b = m + 1,
            M = m + 2;
          ((r = pr(this, a, e, n, l, u, d, S, b, M)),
            r && ((r.faceIndex = Math.floor(m / 3)), t.push(r)));
        }
      }
  }
}
function il(i, e, t, n, r, s, a, o) {
  let c;
  if (
    (e.side === 1
      ? (c = n.intersectTriangle(a, s, r, !0, o))
      : (c = n.intersectTriangle(r, s, a, e.side === 0, o)),
    c === null)
  )
    return null;
  (dr.copy(o), dr.applyMatrix4(i.matrixWorld));
  const l = t.ray.origin.distanceTo(dr);
  return l < t.near || l > t.far
    ? null
    : { distance: l, point: dr.clone(), object: i };
}
function pr(i, e, t, n, r, s, a, o, c, l) {
  (i.getVertexPosition(o, cr),
    i.getVertexPosition(c, ur),
    i.getVertexPosition(l, hr));
  const u = il(i, e, t, n, cr, ur, hr, $s);
  if (u) {
    const d = new O();
    (on.getBarycoord($s, cr, ur, hr, d),
      r && (u.uv = on.getInterpolatedAttribute(r, o, c, l, d, new Pe())),
      s && (u.uv1 = on.getInterpolatedAttribute(s, o, c, l, d, new Pe())),
      a &&
        ((u.normal = on.getInterpolatedAttribute(a, o, c, l, d, new O())),
        u.normal.dot(n.direction) > 0 && u.normal.multiplyScalar(-1)));
    const h = { a: o, b: c, c: l, normal: new O(), materialIndex: 0 };
    (on.getNormal(cr, ur, hr, h.normal), (u.face = h), (u.barycoord = d));
  }
  return u;
}
class Wa extends Ut {
  constructor(e = null, t = 1, n = 1, r, s, a, o, c, l = 1003, u = 1003, d, h) {
    (super(null, a, o, c, l, u, r, s, d, h),
      (this.isDataTexture = !0),
      (this.image = { data: e, width: t, height: n }),
      (this.generateMipmaps = !1),
      (this.flipY = !1),
      (this.unpackAlignment = 1));
  }
}
class Qs extends Un {
  constructor(e, t, n, r = 1) {
    (super(e, t, n),
      (this.isInstancedBufferAttribute = !0),
      (this.meshPerAttribute = r));
  }
  copy(e) {
    return (super.copy(e), (this.meshPerAttribute = e.meshPerAttribute), this);
  }
  toJSON() {
    const e = super.toJSON();
    return (
      (e.meshPerAttribute = this.meshPerAttribute),
      (e.isInstancedBufferAttribute = !0),
      e
    );
  }
}
const fi = new lt(),
  js = new lt(),
  mr = [],
  ea = new Yn(),
  rl = new lt(),
  Ui = new dt(),
  Fi = new qi();
class Xa extends dt {
  constructor(e, t, n) {
    (super(e, t),
      (this.isInstancedMesh = !0),
      (this.instanceMatrix = new Qs(new Float32Array(n * 16), 16)),
      (this.instanceColor = null),
      (this.morphTexture = null),
      (this.count = n),
      (this.boundingBox = null),
      (this.boundingSphere = null));
    for (let r = 0; r < n; r++) this.setMatrixAt(r, rl);
  }
  computeBoundingBox() {
    const e = this.geometry,
      t = this.count;
    (this.boundingBox === null && (this.boundingBox = new Yn()),
      e.boundingBox === null && e.computeBoundingBox(),
      this.boundingBox.makeEmpty());
    for (let n = 0; n < t; n++)
      (this.getMatrixAt(n, fi),
        ea.copy(e.boundingBox).applyMatrix4(fi),
        this.boundingBox.union(ea));
  }
  computeBoundingSphere() {
    const e = this.geometry,
      t = this.count;
    (this.boundingSphere === null && (this.boundingSphere = new qi()),
      e.boundingSphere === null && e.computeBoundingSphere(),
      this.boundingSphere.makeEmpty());
    for (let n = 0; n < t; n++)
      (this.getMatrixAt(n, fi),
        Fi.copy(e.boundingSphere).applyMatrix4(fi),
        this.boundingSphere.union(Fi));
  }
  copy(e, t) {
    return (
      super.copy(e, t),
      this.instanceMatrix.copy(e.instanceMatrix),
      (this.morphTexture =
        e.morphTexture !== null ? e.morphTexture.clone() : null),
      (this.instanceColor =
        e.instanceColor !== null ? e.instanceColor.clone() : null),
      (this.count = e.count),
      (this.boundingBox =
        e.boundingBox !== null ? e.boundingBox.clone() : null),
      (this.boundingSphere =
        e.boundingSphere !== null ? e.boundingSphere.clone() : null),
      this
    );
  }
  getColorAt(e, t) {
    return this.instanceColor === null
      ? t.setRGB(1, 1, 1)
      : t.fromArray(this.instanceColor.array, e * 3);
  }
  getMatrixAt(e, t) {
    return t.fromArray(this.instanceMatrix.array, e * 16);
  }
  getMorphAt(e, t) {
    const n = t.morphTargetInfluences,
      r = this.morphTexture.source.data.data,
      s = n.length + 1,
      a = e * s + 1;
    for (let o = 0; o < n.length; o++) n[o] = r[a + o];
  }
  raycast(e, t) {
    const n = this.matrixWorld,
      r = this.count;
    if (
      ((Ui.geometry = this.geometry),
      (Ui.material = this.material),
      Ui.material !== void 0 &&
        (this.boundingSphere === null && this.computeBoundingSphere(),
        Fi.copy(this.boundingSphere),
        Fi.applyMatrix4(n),
        e.ray.intersectsSphere(Fi) !== !1))
    )
      for (let s = 0; s < r; s++) {
        (this.getMatrixAt(s, fi),
          js.multiplyMatrices(n, fi),
          (Ui.matrixWorld = js),
          Ui.raycast(e, mr));
        for (let a = 0, o = mr.length; a < o; a++) {
          const c = mr[a];
          ((c.instanceId = s), (c.object = this), t.push(c));
        }
        mr.length = 0;
      }
  }
  setColorAt(e, t) {
    return (
      this.instanceColor === null &&
        (this.instanceColor = new Qs(
          new Float32Array(this.instanceMatrix.count * 3).fill(1),
          3,
        )),
      t.toArray(this.instanceColor.array, e * 3),
      this
    );
  }
  setMatrixAt(e, t) {
    return (t.toArray(this.instanceMatrix.array, e * 16), this);
  }
  setMorphAt(e, t) {
    const n = t.morphTargetInfluences,
      r = n.length + 1;
    this.morphTexture === null &&
      (this.morphTexture = new Wa(
        new Float32Array(r * this.count),
        r,
        this.count,
        1028,
        1015,
      ));
    const s = this.morphTexture.source.data.data;
    let a = 0;
    for (let l = 0; l < n.length; l++) a += n[l];
    const o = this.geometry.morphTargetsRelative ? 1 : 1 - a,
      c = r * e;
    return ((s[c] = o), s.set(n, c + 1), this);
  }
  updateMorphTargets() {}
  dispose() {
    (super.dispose(),
      this.instanceMatrix.dispose(),
      this.instanceColor !== null && this.instanceColor.dispose(),
      this.morphTexture !== null &&
        (this.morphTexture.dispose(), (this.morphTexture = null)));
  }
}
const Xn = new qi(),
  sl = new Pe(0.5, 0.5),
  gr = new O();
class Xi {
  constructor(
    e = new yn(),
    t = new yn(),
    n = new yn(),
    r = new yn(),
    s = new yn(),
    a = new yn(),
  ) {
    this.planes = [e, t, n, r, s, a];
  }
  set(e, t, n, r, s, a) {
    const o = this.planes;
    return (
      o[0].copy(e),
      o[1].copy(t),
      o[2].copy(n),
      o[3].copy(r),
      o[4].copy(s),
      o[5].copy(a),
      this
    );
  }
  copy(e) {
    const t = this.planes;
    for (let n = 0; n < 6; n++) t[n].copy(e.planes[n]);
    return this;
  }
  setFromProjectionMatrix(e, t = 2e3, n = !1) {
    const r = this.planes,
      s = e.elements,
      a = s[0],
      o = s[1],
      c = s[2],
      l = s[3],
      u = s[4],
      d = s[5],
      h = s[6],
      f = s[7],
      _ = s[8],
      T = s[9],
      m = s[10],
      p = s[11],
      S = s[12],
      b = s[13],
      M = s[14],
      C = s[15];
    if (
      (r[0].setComponents(l - a, f - u, p - _, C - S).normalize(),
      r[1].setComponents(l + a, f + u, p + _, C + S).normalize(),
      r[2].setComponents(l + o, f + d, p + T, C + b).normalize(),
      r[3].setComponents(l - o, f - d, p - T, C - b).normalize(),
      n)
    )
      (r[4].setComponents(c, h, m, M).normalize(),
        r[5].setComponents(l - c, f - h, p - m, C - M).normalize());
    else if (
      (r[4].setComponents(l - c, f - h, p - m, C - M).normalize(), t === 2e3)
    )
      r[5].setComponents(l + c, f + h, p + m, C + M).normalize();
    else if (t === 2001) r[5].setComponents(c, h, m, M).normalize();
    else
      throw new Error(
        "THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: " +
          t,
      );
    return this;
  }
  intersectsObject(e) {
    if (e.boundingSphere !== void 0)
      (e.boundingSphere === null && e.computeBoundingSphere(),
        Xn.copy(e.boundingSphere).applyMatrix4(e.matrixWorld));
    else {
      const t = e.geometry;
      (t.boundingSphere === null && t.computeBoundingSphere(),
        Xn.copy(t.boundingSphere).applyMatrix4(e.matrixWorld));
    }
    return this.intersectsSphere(Xn);
  }
  intersectsSprite(e) {
    Xn.center.set(0, 0, 0);
    const t = sl.distanceTo(e.center);
    return (
      (Xn.radius = 0.7071067811865476 + t),
      Xn.applyMatrix4(e.matrixWorld),
      this.intersectsSphere(Xn)
    );
  }
  intersectsSphere(e) {
    const t = this.planes,
      n = e.center,
      r = -e.radius;
    for (let s = 0; s < 6; s++) if (t[s].distanceToPoint(n) < r) return !1;
    return !0;
  }
  intersectsBox(e) {
    const t = this.planes;
    for (let n = 0; n < 6; n++) {
      const r = t[n];
      if (
        ((gr.x = r.normal.x > 0 ? e.max.x : e.min.x),
        (gr.y = r.normal.y > 0 ? e.max.y : e.min.y),
        (gr.z = r.normal.z > 0 ? e.max.z : e.min.z),
        r.distanceToPoint(gr) < 0)
      )
        return !1;
    }
    return !0;
  }
  containsPoint(e) {
    const t = this.planes;
    for (let n = 0; n < 6; n++) if (t[n].distanceToPoint(e) < 0) return !1;
    return !0;
  }
  clone() {
    return new this.constructor().copy(this);
  }
}
const ta = new lt();
class ps {
  constructor() {
    ((this.coordinateSystem = 2e3), (this._frustums = []), (this._count = 0));
  }
  setFromArrayCamera(e) {
    const t = e.cameras,
      n = this._frustums;
    for (let r = 0; r < t.length; r++) {
      const s = t[r];
      (ta.multiplyMatrices(s.projectionMatrix, s.matrixWorldInverse),
        n[r] === void 0 && (n[r] = new Xi()),
        n[r].setFromProjectionMatrix(ta, s.coordinateSystem, s.reversedDepth));
    }
    return ((this._count = t.length), this);
  }
  getFrustum(e) {
    return this._frustums[e];
  }
  intersectsObject(e) {
    const t = this._frustums;
    for (let n = 0; n < this._count; n++)
      if (t[n].intersectsObject(e)) return !0;
    return !1;
  }
  intersectsSprite(e) {
    const t = this._frustums;
    for (let n = 0; n < this._count; n++)
      if (t[n].intersectsSprite(e)) return !0;
    return !1;
  }
  intersectsSphere(e) {
    const t = this._frustums;
    for (let n = 0; n < this._count; n++)
      if (t[n].intersectsSphere(e)) return !0;
    return !1;
  }
  intersectsBox(e) {
    const t = this._frustums;
    for (let n = 0; n < this._count; n++) if (t[n].intersectsBox(e)) return !0;
    return !1;
  }
  containsPoint(e) {
    const t = this._frustums;
    for (let n = 0; n < this._count; n++) if (t[n].containsPoint(e)) return !0;
    return !1;
  }
  copy(e) {
    this.coordinateSystem = e.coordinateSystem;
    const t = this._frustums,
      n = e._frustums;
    for (let r = 0; r < e._count; r++)
      (t[r] === void 0 && (t[r] = new Xi()), t[r].copy(n[r]));
    return ((this._count = e._count), this);
  }
  clone() {
    return new ps().copy(this);
  }
}
class qa extends Ut {
  constructor(e = [], t = 301, n, r, s, a, o, c, l, u) {
    (super(e, t, n, r, s, a, o, c, l, u),
      (this.isCubeTexture = !0),
      (this.flipY = !1));
  }
  get images() {
    return this.image;
  }
  set images(e) {
    this.image = e;
  }
}
class al extends Ut {
  constructor(e, t, n, r, s, a, o, c, l) {
    (super(e, t, n, r, s, a, o, c, l),
      (this.isCanvasTexture = !0),
      (this.needsUpdate = !0));
  }
}
class xi extends Ut {
  constructor(e, t, n = 1014, r, s, a, o = 1003, c = 1003, l, u = 1026, d = 1) {
    if (u !== 1026 && u !== 1027)
      throw new Error(
        "THREE.DepthTexture: format must be either THREE.DepthFormat or THREE.DepthStencilFormat",
      );
    const h = { width: e, height: t, depth: d };
    (super(h, r, s, a, o, c, u, n, l),
      (this.isDepthTexture = !0),
      (this.flipY = !1),
      (this.generateMipmaps = !1),
      (this.compareFunction = null));
  }
  copy(e) {
    return (
      super.copy(e),
      (this.source = new fs(Object.assign({}, e.image))),
      (this.compareFunction = e.compareFunction),
      this
    );
  }
  toJSON(e) {
    const t = super.toJSON(e);
    return ((t.compareFunction = this.compareFunction), t);
  }
}
class Ya extends xi {
  constructor(e, t = 1014, n = 301, r, s, a = 1003, o = 1003, c, l = 1026) {
    const u = { width: e, height: e, depth: 1 },
      d = [u, u, u, u, u, u];
    (super(e, e, t, n, r, s, a, o, c, l),
      (this.image = d),
      (this.isCubeDepthTexture = !0),
      (this.isCubeTexture = !0));
  }
  get images() {
    return this.image;
  }
  set images(e) {
    this.image = e;
  }
}
class Ka extends Ut {
  constructor(e = null) {
    (super(), (this.sourceTexture = e), (this.isExternalTexture = !0));
  }
  copy(e) {
    return (super.copy(e), (this.sourceTexture = e.sourceTexture), this);
  }
}
class yi extends Bt {
  constructor(e = 1, t = 1, n = 1, r = 1, s = 1, a = 1) {
    (super(),
      (this.type = "BoxGeometry"),
      (this.parameters = {
        width: e,
        height: t,
        depth: n,
        widthSegments: r,
        heightSegments: s,
        depthSegments: a,
      }));
    const o = this;
    ((r = Math.floor(r)), (s = Math.floor(s)), (a = Math.floor(a)));
    const c = [],
      l = [],
      u = [],
      d = [];
    let h = 0,
      f = 0;
    (_("z", "y", "x", -1, -1, n, t, e, a, s, 0),
      _("z", "y", "x", 1, -1, n, t, -e, a, s, 1),
      _("x", "z", "y", 1, 1, e, n, t, r, a, 2),
      _("x", "z", "y", 1, -1, e, n, -t, r, a, 3),
      _("x", "y", "z", 1, -1, e, t, n, r, s, 4),
      _("x", "y", "z", -1, -1, e, t, -n, r, s, 5),
      this.setIndex(c),
      this.setAttribute("position", new tt(l, 3)),
      this.setAttribute("normal", new tt(u, 3)),
      this.setAttribute("uv", new tt(d, 2)));
    function _(T, m, p, S, b, M, C, R, g, y, D) {
      const P = M / g,
        G = C / y,
        F = M / 2,
        q = C / 2,
        I = R / 2,
        Y = g + 1,
        J = y + 1;
      let X = 0,
        le = 0;
      const K = new O();
      for (let ie = 0; ie < J; ie++) {
        const ae = ie * G - q;
        for (let be = 0; be < Y; be++) {
          const Ue = be * P - F;
          ((K[T] = Ue * S),
            (K[m] = ae * b),
            (K[p] = I),
            l.push(K.x, K.y, K.z),
            (K[T] = 0),
            (K[m] = 0),
            (K[p] = R > 0 ? 1 : -1),
            u.push(K.x, K.y, K.z),
            d.push(be / g),
            d.push(1 - ie / y),
            (X += 1));
        }
      }
      for (let ie = 0; ie < y; ie++)
        for (let ae = 0; ae < g; ae++) {
          const be = h + ae + Y * ie,
            Ue = h + ae + Y * (ie + 1),
            j = h + (ae + 1) + Y * (ie + 1),
            Me = h + (ae + 1) + Y * ie;
          (c.push(be, Ue, Me), c.push(Ue, j, Me), (le += 6));
        }
      (o.addGroup(f, le, D), (f += le), (h += X));
    }
  }
  copy(e) {
    return (
      super.copy(e),
      (this.parameters = Object.assign({}, e.parameters)),
      this
    );
  }
  static fromJSON(e) {
    return new yi(
      e.width,
      e.height,
      e.depth,
      e.widthSegments,
      e.heightSegments,
      e.depthSegments,
    );
  }
}
class gi extends Bt {
  constructor(e = 1, t = 32, n = 0, r = Math.PI * 2) {
    (super(),
      (this.type = "CircleGeometry"),
      (this.parameters = {
        radius: e,
        segments: t,
        thetaStart: n,
        thetaLength: r,
      }),
      (t = Math.max(3, t)));
    const s = [],
      a = [],
      o = [],
      c = [],
      l = new O(),
      u = new Pe();
    (a.push(0, 0, 0), o.push(0, 0, 1), c.push(0.5, 0.5));
    for (let d = 0, h = 3; d <= t; d++, h += 3) {
      const f = n + (d / t) * r;
      ((l.x = e * Math.cos(f)),
        (l.y = e * Math.sin(f)),
        a.push(l.x, l.y, l.z),
        o.push(0, 0, 1),
        (u.x = (a[h] / e + 1) / 2),
        (u.y = (a[h + 1] / e + 1) / 2),
        c.push(u.x, u.y));
    }
    for (let d = 1; d <= t; d++) s.push(d, d + 1, 0);
    (this.setIndex(s),
      this.setAttribute("position", new tt(a, 3)),
      this.setAttribute("normal", new tt(o, 3)),
      this.setAttribute("uv", new tt(c, 2)));
  }
  copy(e) {
    return (
      super.copy(e),
      (this.parameters = Object.assign({}, e.parameters)),
      this
    );
  }
  static fromJSON(e) {
    return new gi(e.radius, e.segments, e.thetaStart, e.thetaLength);
  }
}
class pn extends Bt {
  constructor(
    e = 1,
    t = 1,
    n = 1,
    r = 32,
    s = 1,
    a = !1,
    o = 0,
    c = Math.PI * 2,
  ) {
    (super(),
      (this.type = "CylinderGeometry"),
      (this.parameters = {
        radiusTop: e,
        radiusBottom: t,
        height: n,
        radialSegments: r,
        heightSegments: s,
        openEnded: a,
        thetaStart: o,
        thetaLength: c,
      }));
    const l = this;
    ((r = Math.floor(r)), (s = Math.floor(s)));
    const u = [],
      d = [],
      h = [],
      f = [];
    let _ = 0;
    const T = [],
      m = n / 2;
    let p = 0;
    (S(),
      a === !1 && (e > 0 && b(!0), t > 0 && b(!1)),
      this.setIndex(u),
      this.setAttribute("position", new tt(d, 3)),
      this.setAttribute("normal", new tt(h, 3)),
      this.setAttribute("uv", new tt(f, 2)));
    function S() {
      const M = new O(),
        C = new O();
      let R = 0;
      const g = (t - e) / n;
      for (let y = 0; y <= s; y++) {
        const D = [],
          P = y / s,
          G = P * (t - e) + e;
        for (let F = 0; F <= r; F++) {
          const q = F / r,
            I = q * c + o,
            Y = Math.sin(I),
            J = Math.cos(I);
          ((C.x = G * Y),
            (C.y = -P * n + m),
            (C.z = G * J),
            d.push(C.x, C.y, C.z),
            M.set(Y, g, J).normalize(),
            h.push(M.x, M.y, M.z),
            f.push(q, 1 - P),
            D.push(_++));
        }
        T.push(D);
      }
      for (let y = 0; y < r; y++)
        for (let D = 0; D < s; D++) {
          const P = T[D][y],
            G = T[D + 1][y],
            F = T[D + 1][y + 1],
            q = T[D][y + 1];
          ((e > 0 || D !== 0) && (u.push(P, G, q), (R += 3)),
            (t > 0 || D !== s - 1) && (u.push(G, F, q), (R += 3)));
        }
      (l.addGroup(p, R, 0), (p += R));
    }
    function b(M) {
      const C = _,
        R = new Pe(),
        g = new O();
      let y = 0;
      const D = M === !0 ? e : t,
        P = M === !0 ? 1 : -1;
      for (let F = 1; F <= r; F++)
        (d.push(0, m * P, 0), h.push(0, P, 0), f.push(0.5, 0.5), _++);
      const G = _;
      for (let F = 0; F <= r; F++) {
        const I = (F / r) * c + o,
          Y = Math.cos(I),
          J = Math.sin(I);
        ((g.x = D * J),
          (g.y = m * P),
          (g.z = D * Y),
          d.push(g.x, g.y, g.z),
          h.push(0, P, 0),
          (R.x = Y * 0.5 + 0.5),
          (R.y = J * 0.5 * P + 0.5),
          f.push(R.x, R.y),
          _++);
      }
      for (let F = 0; F < r; F++) {
        const q = C + F,
          I = G + F;
        (M === !0 ? u.push(I, I + 1, q) : u.push(I + 1, I, q), (y += 3));
      }
      (l.addGroup(p, y, M === !0 ? 1 : 2), (p += y));
    }
  }
  copy(e) {
    return (
      super.copy(e),
      (this.parameters = Object.assign({}, e.parameters)),
      this
    );
  }
  static fromJSON(e) {
    return new pn(
      e.radiusTop,
      e.radiusBottom,
      e.height,
      e.radialSegments,
      e.heightSegments,
      e.openEnded,
      e.thetaStart,
      e.thetaLength,
    );
  }
}
class ms extends pn {
  constructor(e = 1, t = 1, n = 32, r = 1, s = !1, a = 0, o = Math.PI * 2) {
    (super(0, e, t, n, r, s, a, o),
      (this.type = "ConeGeometry"),
      (this.parameters = {
        radius: e,
        height: t,
        radialSegments: n,
        heightSegments: r,
        openEnded: s,
        thetaStart: a,
        thetaLength: o,
      }));
  }
  static fromJSON(e) {
    return new ms(
      e.radius,
      e.height,
      e.radialSegments,
      e.heightSegments,
      e.openEnded,
      e.thetaStart,
      e.thetaLength,
    );
  }
}
class gs extends Bt {
  constructor(e = [], t = [], n = 1, r = 0) {
    (super(),
      (this.type = "PolyhedronGeometry"),
      (this.parameters = { vertices: e, indices: t, radius: n, detail: r }));
    const s = [],
      a = [];
    (o(r),
      l(n),
      u(),
      this.setAttribute("position", new tt(s, 3)),
      this.setAttribute("normal", new tt(s.slice(), 3)),
      this.setAttribute("uv", new tt(a, 2)),
      r === 0 ? this.computeVertexNormals() : this.normalizeNormals());
    function o(S) {
      const b = new O(),
        M = new O(),
        C = new O();
      for (let R = 0; R < t.length; R += 3)
        (f(t[R + 0], b), f(t[R + 1], M), f(t[R + 2], C), c(b, M, C, S));
    }
    function c(S, b, M, C) {
      const R = C + 1,
        g = [];
      for (let y = 0; y <= R; y++) {
        g[y] = [];
        const D = S.clone().lerp(M, y / R),
          P = b.clone().lerp(M, y / R),
          G = R - y;
        for (let F = 0; F <= G; F++)
          F === 0 && y === R
            ? (g[y][F] = D)
            : (g[y][F] = D.clone().lerp(P, F / G));
      }
      for (let y = 0; y < R; y++)
        for (let D = 0; D < 2 * (R - y) - 1; D++) {
          const P = Math.floor(D / 2);
          D % 2 === 0
            ? (h(g[y][P + 1]), h(g[y + 1][P]), h(g[y][P]))
            : (h(g[y][P + 1]), h(g[y + 1][P + 1]), h(g[y + 1][P]));
        }
    }
    function l(S) {
      const b = new O();
      for (let M = 0; M < s.length; M += 3)
        ((b.x = s[M + 0]),
          (b.y = s[M + 1]),
          (b.z = s[M + 2]),
          b.normalize().multiplyScalar(S),
          (s[M + 0] = b.x),
          (s[M + 1] = b.y),
          (s[M + 2] = b.z));
    }
    function u() {
      const S = new O();
      for (let b = 0; b < s.length; b += 3) {
        ((S.x = s[b + 0]), (S.y = s[b + 1]), (S.z = s[b + 2]));
        const M = m(S) / 2 / Math.PI + 0.5,
          C = p(S) / Math.PI + 0.5;
        a.push(M, 1 - C);
      }
      (_(), d());
    }
    function d() {
      for (let S = 0; S < a.length; S += 6) {
        const b = a[S + 0],
          M = a[S + 2],
          C = a[S + 4],
          R = Math.max(b, M, C),
          g = Math.min(b, M, C);
        R > 0.9 &&
          g < 0.1 &&
          (b < 0.2 && (a[S + 0] += 1),
          M < 0.2 && (a[S + 2] += 1),
          C < 0.2 && (a[S + 4] += 1));
      }
    }
    function h(S) {
      s.push(S.x, S.y, S.z);
    }
    function f(S, b) {
      const M = S * 3;
      ((b.x = e[M + 0]), (b.y = e[M + 1]), (b.z = e[M + 2]));
    }
    function _() {
      const S = new O(),
        b = new O(),
        M = new O(),
        C = new O(),
        R = new Pe(),
        g = new Pe(),
        y = new Pe();
      for (let D = 0, P = 0; D < s.length; D += 9, P += 6) {
        (S.set(s[D + 0], s[D + 1], s[D + 2]),
          b.set(s[D + 3], s[D + 4], s[D + 5]),
          M.set(s[D + 6], s[D + 7], s[D + 8]),
          R.set(a[P + 0], a[P + 1]),
          g.set(a[P + 2], a[P + 3]),
          y.set(a[P + 4], a[P + 5]),
          C.copy(S).add(b).add(M).divideScalar(3));
        const G = m(C);
        (T(R, P + 0, S, G), T(g, P + 2, b, G), T(y, P + 4, M, G));
      }
    }
    function T(S, b, M, C) {
      (C < 0 && S.x === 1 && (a[b] = S.x - 1),
        M.x === 0 && M.z === 0 && (a[b] = C / 2 / Math.PI + 0.5));
    }
    function m(S) {
      return Math.atan2(S.z, -S.x);
    }
    function p(S) {
      return Math.atan2(-S.y, Math.sqrt(S.x * S.x + S.z * S.z));
    }
  }
  copy(e) {
    return (
      super.copy(e),
      (this.parameters = Object.assign({}, e.parameters)),
      this
    );
  }
  static fromJSON(e) {
    return new gs(e.vertices, e.indices, e.radius, e.detail);
  }
}
class Rn {
  constructor() {
    ((this.type = "Curve"),
      (this.arcLengthDivisions = 200),
      (this.needsUpdate = !1),
      (this.cacheArcLengths = null));
  }
  getPoint() {
    Fe("Curve: .getPoint() not implemented.");
  }
  getPointAt(e, t) {
    const n = this.getUtoTmapping(e);
    return this.getPoint(n, t);
  }
  getPoints(e = 5) {
    const t = [];
    for (let n = 0; n <= e; n++) t.push(this.getPoint(n / e));
    return t;
  }
  getSpacedPoints(e = 5) {
    const t = [];
    for (let n = 0; n <= e; n++) t.push(this.getPointAt(n / e));
    return t;
  }
  getLength() {
    const e = this.getLengths();
    return e[e.length - 1];
  }
  getLengths(e = this.arcLengthDivisions) {
    if (
      this.cacheArcLengths &&
      this.cacheArcLengths.length === e + 1 &&
      !this.needsUpdate
    )
      return this.cacheArcLengths;
    this.needsUpdate = !1;
    const t = [];
    let n,
      r = this.getPoint(0),
      s = 0;
    t.push(0);
    for (let a = 1; a <= e; a++)
      ((n = this.getPoint(a / e)), (s += n.distanceTo(r)), t.push(s), (r = n));
    return ((this.cacheArcLengths = t), t);
  }
  updateArcLengths() {
    ((this.needsUpdate = !0), this.getLengths());
  }
  getUtoTmapping(e, t = null) {
    const n = this.getLengths();
    let r = 0;
    const s = n.length;
    let a;
    t ? (a = t) : (a = e * n[s - 1]);
    let o = 0,
      c = s - 1,
      l;
    for (; o <= c;)
      if (((r = Math.floor(o + (c - o) / 2)), (l = n[r] - a), l < 0)) o = r + 1;
      else if (l > 0) c = r - 1;
      else {
        c = r;
        break;
      }
    if (((r = c), n[r] === a)) return r / (s - 1);
    const u = n[r],
      h = n[r + 1] - u,
      f = (a - u) / h;
    return (r + f) / (s - 1);
  }
  getTangent(e, t) {
    let r = e - 1e-4,
      s = e + 1e-4;
    (r < 0 && (r = 0), s > 1 && (s = 1));
    const a = this.getPoint(r),
      o = this.getPoint(s),
      c = t || (a.isVector2 ? new Pe() : new O());
    return (c.copy(o).sub(a).normalize(), c);
  }
  getTangentAt(e, t) {
    const n = this.getUtoTmapping(e);
    return this.getTangent(n, t);
  }
  computeFrenetFrames(e, t = !1) {
    const n = new O(),
      r = [],
      s = [],
      a = [],
      o = new O(),
      c = new lt();
    for (let f = 0; f <= e; f++) {
      const _ = f / e;
      r[f] = this.getTangentAt(_, new O());
    }
    ((s[0] = new O()), (a[0] = new O()));
    let l = Number.MAX_VALUE;
    const u = Math.abs(r[0].x),
      d = Math.abs(r[0].y),
      h = Math.abs(r[0].z);
    (u <= l && ((l = u), n.set(1, 0, 0)),
      d <= l && ((l = d), n.set(0, 1, 0)),
      h <= l && n.set(0, 0, 1),
      o.crossVectors(r[0], n).normalize(),
      s[0].crossVectors(r[0], o),
      a[0].crossVectors(r[0], s[0]));
    for (let f = 1; f <= e; f++) {
      if (
        ((s[f] = s[f - 1].clone()),
        (a[f] = a[f - 1].clone()),
        o.crossVectors(r[f - 1], r[f]),
        o.length() > Number.EPSILON)
      ) {
        o.normalize();
        const _ = Math.acos(Je(r[f - 1].dot(r[f]), -1, 1));
        s[f].applyMatrix4(c.makeRotationAxis(o, _));
      }
      a[f].crossVectors(r[f], s[f]);
    }
    if (t === !0) {
      let f = Math.acos(Je(s[0].dot(s[e]), -1, 1));
      ((f /= e), r[0].dot(o.crossVectors(s[0], s[e])) > 0 && (f = -f));
      for (let _ = 1; _ <= e; _++)
        (s[_].applyMatrix4(c.makeRotationAxis(r[_], f * _)),
          a[_].crossVectors(r[_], s[_]));
    }
    return { tangents: r, normals: s, binormals: a };
  }
  clone() {
    return new this.constructor().copy(this);
  }
  copy(e) {
    return (
      (this.arcLengthDivisions = e.arcLengthDivisions),
      (this.cacheArcLengths = null),
      this
    );
  }
  toJSON() {
    const e = {
      metadata: { version: 4.7, type: "Curve", generator: "Curve.toJSON" },
    };
    return (
      (e.arcLengthDivisions = this.arcLengthDivisions),
      (e.type = this.type),
      e
    );
  }
  fromJSON(e) {
    return (
      (this.arcLengthDivisions = e.arcLengthDivisions),
      (this.cacheArcLengths = null),
      this
    );
  }
}
class Za extends Rn {
  constructor(
    e = 0,
    t = 0,
    n = 1,
    r = 1,
    s = 0,
    a = Math.PI * 2,
    o = !1,
    c = 0,
  ) {
    (super(),
      (this.isEllipseCurve = !0),
      (this.type = "EllipseCurve"),
      (this.aX = e),
      (this.aY = t),
      (this.xRadius = n),
      (this.yRadius = r),
      (this.aStartAngle = s),
      (this.aEndAngle = a),
      (this.aClockwise = o),
      (this.aRotation = c));
  }
  getPoint(e, t = new Pe()) {
    const n = t,
      r = Math.PI * 2;
    let s = this.aEndAngle - this.aStartAngle;
    const a = Math.abs(s) < Number.EPSILON;
    for (; s < 0;) s += r;
    for (; s > r;) s -= r;
    (s < Number.EPSILON && (a ? (s = 0) : (s = r)),
      this.aClockwise === !0 && !a && (s === r ? (s = -r) : (s = s - r)));
    const o = this.aStartAngle + e * s;
    let c = this.aX + this.xRadius * Math.cos(o),
      l = this.aY + this.yRadius * Math.sin(o);
    if (this.aRotation !== 0) {
      const u = Math.cos(this.aRotation),
        d = Math.sin(this.aRotation),
        h = c - this.aX,
        f = l - this.aY;
      ((c = h * u - f * d + this.aX), (l = h * d + f * u + this.aY));
    }
    return n.set(c, l);
  }
  copy(e) {
    return (
      super.copy(e),
      (this.aX = e.aX),
      (this.aY = e.aY),
      (this.xRadius = e.xRadius),
      (this.yRadius = e.yRadius),
      (this.aStartAngle = e.aStartAngle),
      (this.aEndAngle = e.aEndAngle),
      (this.aClockwise = e.aClockwise),
      (this.aRotation = e.aRotation),
      this
    );
  }
  toJSON() {
    const e = super.toJSON();
    return (
      (e.aX = this.aX),
      (e.aY = this.aY),
      (e.xRadius = this.xRadius),
      (e.yRadius = this.yRadius),
      (e.aStartAngle = this.aStartAngle),
      (e.aEndAngle = this.aEndAngle),
      (e.aClockwise = this.aClockwise),
      (e.aRotation = this.aRotation),
      e
    );
  }
  fromJSON(e) {
    return (
      super.fromJSON(e),
      (this.aX = e.aX),
      (this.aY = e.aY),
      (this.xRadius = e.xRadius),
      (this.yRadius = e.yRadius),
      (this.aStartAngle = e.aStartAngle),
      (this.aEndAngle = e.aEndAngle),
      (this.aClockwise = e.aClockwise),
      (this.aRotation = e.aRotation),
      this
    );
  }
}
class ol extends Za {
  constructor(e, t, n, r, s, a) {
    (super(e, t, n, n, r, s, a),
      (this.isArcCurve = !0),
      (this.type = "ArcCurve"));
  }
}
function _s() {
  let i = 0,
    e = 0,
    t = 0,
    n = 0;
  function r(s, a, o, c) {
    ((i = s),
      (e = o),
      (t = -3 * s + 3 * a - 2 * o - c),
      (n = 2 * s - 2 * a + o + c));
  }
  return {
    initCatmullRom: function (s, a, o, c, l) {
      r(a, o, l * (o - s), l * (c - a));
    },
    initNonuniformCatmullRom: function (s, a, o, c, l, u, d) {
      let h = (a - s) / l - (o - s) / (l + u) + (o - a) / u,
        f = (o - a) / u - (c - a) / (u + d) + (c - o) / d;
      ((h *= u), (f *= u), r(a, o, h, f));
    },
    calc: function (s) {
      const a = s * s,
        o = a * s;
      return i + e * s + t * a + n * o;
    },
  };
}
const na = new O(),
  ia = new O(),
  Qr = new _s(),
  jr = new _s(),
  es = new _s();
class xs extends Rn {
  constructor(e = [], t = !1, n = "centripetal", r = 0.5) {
    (super(),
      (this.isCatmullRomCurve3 = !0),
      (this.type = "CatmullRomCurve3"),
      (this.points = e),
      (this.closed = t),
      (this.curveType = n),
      (this.tension = r));
  }
  getPoint(e, t = new O()) {
    const n = t,
      r = this.points,
      s = r.length,
      a = (s - (this.closed ? 0 : 1)) * e;
    let o = Math.floor(a),
      c = a - o;
    this.closed
      ? (o += o > 0 ? 0 : (Math.floor(Math.abs(o) / s) + 1) * s)
      : c === 0 && o === s - 1 && ((o = s - 2), (c = 1));
    let l, u;
    this.closed || o > 0
      ? (l = r[(o - 1) % s])
      : (ia.subVectors(r[0], r[1]).add(r[0]), (l = ia));
    const d = r[o % s],
      h = r[(o + 1) % s];
    if (
      (this.closed || o + 2 < s
        ? (u = r[(o + 2) % s])
        : (na.subVectors(r[s - 1], r[s - 2]).add(r[s - 1]), (u = na)),
      this.curveType === "centripetal" || this.curveType === "chordal")
    ) {
      const f = this.curveType === "chordal" ? 0.5 : 0.25;
      let _ = Math.pow(l.distanceToSquared(d), f),
        T = Math.pow(d.distanceToSquared(h), f),
        m = Math.pow(h.distanceToSquared(u), f);
      (T < 1e-4 && (T = 1),
        _ < 1e-4 && (_ = T),
        m < 1e-4 && (m = T),
        Qr.initNonuniformCatmullRom(l.x, d.x, h.x, u.x, _, T, m),
        jr.initNonuniformCatmullRom(l.y, d.y, h.y, u.y, _, T, m),
        es.initNonuniformCatmullRom(l.z, d.z, h.z, u.z, _, T, m));
    } else
      this.curveType === "catmullrom" &&
        (Qr.initCatmullRom(l.x, d.x, h.x, u.x, this.tension),
        jr.initCatmullRom(l.y, d.y, h.y, u.y, this.tension),
        es.initCatmullRom(l.z, d.z, h.z, u.z, this.tension));
    return (n.set(Qr.calc(c), jr.calc(c), es.calc(c)), n);
  }
  copy(e) {
    (super.copy(e), (this.points = []));
    for (let t = 0, n = e.points.length; t < n; t++) {
      const r = e.points[t];
      this.points.push(r.clone());
    }
    return (
      (this.closed = e.closed),
      (this.curveType = e.curveType),
      (this.tension = e.tension),
      this
    );
  }
  toJSON() {
    const e = super.toJSON();
    e.points = [];
    for (let t = 0, n = this.points.length; t < n; t++) {
      const r = this.points[t];
      e.points.push(r.toArray());
    }
    return (
      (e.closed = this.closed),
      (e.curveType = this.curveType),
      (e.tension = this.tension),
      e
    );
  }
  fromJSON(e) {
    (super.fromJSON(e), (this.points = []));
    for (let t = 0, n = e.points.length; t < n; t++) {
      const r = e.points[t];
      this.points.push(new O().fromArray(r));
    }
    return (
      (this.closed = e.closed),
      (this.curveType = e.curveType),
      (this.tension = e.tension),
      this
    );
  }
}
function ra(i, e, t, n, r) {
  const s = (n - e) * 0.5,
    a = (r - t) * 0.5,
    o = i * i,
    c = i * o;
  return (
    (2 * t - 2 * n + s + a) * c + (-3 * t + 3 * n - 2 * s - a) * o + s * i + t
  );
}
function ll(i, e) {
  const t = 1 - i;
  return t * t * e;
}
function cl(i, e) {
  return 2 * (1 - i) * i * e;
}
function ul(i, e) {
  return i * i * e;
}
function Hi(i, e, t, n) {
  return ll(i, e) + cl(i, t) + ul(i, n);
}
function hl(i, e) {
  const t = 1 - i;
  return t * t * t * e;
}
function fl(i, e) {
  const t = 1 - i;
  return 3 * t * t * i * e;
}
function dl(i, e) {
  return 3 * (1 - i) * i * i * e;
}
function pl(i, e) {
  return i * i * i * e;
}
function Vi(i, e, t, n, r) {
  return hl(i, e) + fl(i, t) + dl(i, n) + pl(i, r);
}
class ml extends Rn {
  constructor(e = new Pe(), t = new Pe(), n = new Pe(), r = new Pe()) {
    (super(),
      (this.isCubicBezierCurve = !0),
      (this.type = "CubicBezierCurve"),
      (this.v0 = e),
      (this.v1 = t),
      (this.v2 = n),
      (this.v3 = r));
  }
  getPoint(e, t = new Pe()) {
    const n = t,
      r = this.v0,
      s = this.v1,
      a = this.v2,
      o = this.v3;
    return (n.set(Vi(e, r.x, s.x, a.x, o.x), Vi(e, r.y, s.y, a.y, o.y)), n);
  }
  copy(e) {
    return (
      super.copy(e),
      this.v0.copy(e.v0),
      this.v1.copy(e.v1),
      this.v2.copy(e.v2),
      this.v3.copy(e.v3),
      this
    );
  }
  toJSON() {
    const e = super.toJSON();
    return (
      (e.v0 = this.v0.toArray()),
      (e.v1 = this.v1.toArray()),
      (e.v2 = this.v2.toArray()),
      (e.v3 = this.v3.toArray()),
      e
    );
  }
  fromJSON(e) {
    return (
      super.fromJSON(e),
      this.v0.fromArray(e.v0),
      this.v1.fromArray(e.v1),
      this.v2.fromArray(e.v2),
      this.v3.fromArray(e.v3),
      this
    );
  }
}
class gl extends Rn {
  constructor(e = new O(), t = new O(), n = new O(), r = new O()) {
    (super(),
      (this.isCubicBezierCurve3 = !0),
      (this.type = "CubicBezierCurve3"),
      (this.v0 = e),
      (this.v1 = t),
      (this.v2 = n),
      (this.v3 = r));
  }
  getPoint(e, t = new O()) {
    const n = t,
      r = this.v0,
      s = this.v1,
      a = this.v2,
      o = this.v3;
    return (
      n.set(
        Vi(e, r.x, s.x, a.x, o.x),
        Vi(e, r.y, s.y, a.y, o.y),
        Vi(e, r.z, s.z, a.z, o.z),
      ),
      n
    );
  }
  copy(e) {
    return (
      super.copy(e),
      this.v0.copy(e.v0),
      this.v1.copy(e.v1),
      this.v2.copy(e.v2),
      this.v3.copy(e.v3),
      this
    );
  }
  toJSON() {
    const e = super.toJSON();
    return (
      (e.v0 = this.v0.toArray()),
      (e.v1 = this.v1.toArray()),
      (e.v2 = this.v2.toArray()),
      (e.v3 = this.v3.toArray()),
      e
    );
  }
  fromJSON(e) {
    return (
      super.fromJSON(e),
      this.v0.fromArray(e.v0),
      this.v1.fromArray(e.v1),
      this.v2.fromArray(e.v2),
      this.v3.fromArray(e.v3),
      this
    );
  }
}
class _l extends Rn {
  constructor(e = new Pe(), t = new Pe()) {
    (super(),
      (this.isLineCurve = !0),
      (this.type = "LineCurve"),
      (this.v1 = e),
      (this.v2 = t));
  }
  getPoint(e, t = new Pe()) {
    const n = t;
    return (
      e === 1
        ? n.copy(this.v2)
        : (n.copy(this.v2).sub(this.v1), n.multiplyScalar(e).add(this.v1)),
      n
    );
  }
  getPointAt(e, t) {
    return this.getPoint(e, t);
  }
  getTangent(e, t = new Pe()) {
    return t.subVectors(this.v2, this.v1).normalize();
  }
  getTangentAt(e, t) {
    return this.getTangent(e, t);
  }
  copy(e) {
    return (super.copy(e), this.v1.copy(e.v1), this.v2.copy(e.v2), this);
  }
  toJSON() {
    const e = super.toJSON();
    return ((e.v1 = this.v1.toArray()), (e.v2 = this.v2.toArray()), e);
  }
  fromJSON(e) {
    return (
      super.fromJSON(e),
      this.v1.fromArray(e.v1),
      this.v2.fromArray(e.v2),
      this
    );
  }
}
class xl extends Rn {
  constructor(e = new O(), t = new O()) {
    (super(),
      (this.isLineCurve3 = !0),
      (this.type = "LineCurve3"),
      (this.v1 = e),
      (this.v2 = t));
  }
  getPoint(e, t = new O()) {
    const n = t;
    return (
      e === 1
        ? n.copy(this.v2)
        : (n.copy(this.v2).sub(this.v1), n.multiplyScalar(e).add(this.v1)),
      n
    );
  }
  getPointAt(e, t) {
    return this.getPoint(e, t);
  }
  getTangent(e, t = new O()) {
    return t.subVectors(this.v2, this.v1).normalize();
  }
  getTangentAt(e, t) {
    return this.getTangent(e, t);
  }
  copy(e) {
    return (super.copy(e), this.v1.copy(e.v1), this.v2.copy(e.v2), this);
  }
  toJSON() {
    const e = super.toJSON();
    return ((e.v1 = this.v1.toArray()), (e.v2 = this.v2.toArray()), e);
  }
  fromJSON(e) {
    return (
      super.fromJSON(e),
      this.v1.fromArray(e.v1),
      this.v2.fromArray(e.v2),
      this
    );
  }
}
class vl extends Rn {
  constructor(e = new Pe(), t = new Pe(), n = new Pe()) {
    (super(),
      (this.isQuadraticBezierCurve = !0),
      (this.type = "QuadraticBezierCurve"),
      (this.v0 = e),
      (this.v1 = t),
      (this.v2 = n));
  }
  getPoint(e, t = new Pe()) {
    const n = t,
      r = this.v0,
      s = this.v1,
      a = this.v2;
    return (n.set(Hi(e, r.x, s.x, a.x), Hi(e, r.y, s.y, a.y)), n);
  }
  copy(e) {
    return (
      super.copy(e),
      this.v0.copy(e.v0),
      this.v1.copy(e.v1),
      this.v2.copy(e.v2),
      this
    );
  }
  toJSON() {
    const e = super.toJSON();
    return (
      (e.v0 = this.v0.toArray()),
      (e.v1 = this.v1.toArray()),
      (e.v2 = this.v2.toArray()),
      e
    );
  }
  fromJSON(e) {
    return (
      super.fromJSON(e),
      this.v0.fromArray(e.v0),
      this.v1.fromArray(e.v1),
      this.v2.fromArray(e.v2),
      this
    );
  }
}
class vs extends Rn {
  constructor(e = new O(), t = new O(), n = new O()) {
    (super(),
      (this.isQuadraticBezierCurve3 = !0),
      (this.type = "QuadraticBezierCurve3"),
      (this.v0 = e),
      (this.v1 = t),
      (this.v2 = n));
  }
  getPoint(e, t = new O()) {
    const n = t,
      r = this.v0,
      s = this.v1,
      a = this.v2;
    return (
      n.set(Hi(e, r.x, s.x, a.x), Hi(e, r.y, s.y, a.y), Hi(e, r.z, s.z, a.z)),
      n
    );
  }
  copy(e) {
    return (
      super.copy(e),
      this.v0.copy(e.v0),
      this.v1.copy(e.v1),
      this.v2.copy(e.v2),
      this
    );
  }
  toJSON() {
    const e = super.toJSON();
    return (
      (e.v0 = this.v0.toArray()),
      (e.v1 = this.v1.toArray()),
      (e.v2 = this.v2.toArray()),
      e
    );
  }
  fromJSON(e) {
    return (
      super.fromJSON(e),
      this.v0.fromArray(e.v0),
      this.v1.fromArray(e.v1),
      this.v2.fromArray(e.v2),
      this
    );
  }
}
class Ml extends Rn {
  constructor(e = []) {
    (super(),
      (this.isSplineCurve = !0),
      (this.type = "SplineCurve"),
      (this.points = e));
  }
  getPoint(e, t = new Pe()) {
    const n = t,
      r = this.points,
      s = (r.length - 1) * e,
      a = Math.floor(s),
      o = s - a,
      c = r[a === 0 ? a : a - 1],
      l = r[a],
      u = r[a > r.length - 2 ? r.length - 1 : a + 1],
      d = r[a > r.length - 3 ? r.length - 1 : a + 2];
    return (n.set(ra(o, c.x, l.x, u.x, d.x), ra(o, c.y, l.y, u.y, d.y)), n);
  }
  copy(e) {
    (super.copy(e), (this.points = []));
    for (let t = 0, n = e.points.length; t < n; t++) {
      const r = e.points[t];
      this.points.push(r.clone());
    }
    return this;
  }
  toJSON() {
    const e = super.toJSON();
    e.points = [];
    for (let t = 0, n = this.points.length; t < n; t++) {
      const r = this.points[t];
      e.points.push(r.toArray());
    }
    return e;
  }
  fromJSON(e) {
    (super.fromJSON(e), (this.points = []));
    for (let t = 0, n = e.points.length; t < n; t++) {
      const r = e.points[t];
      this.points.push(new Pe().fromArray(r));
    }
    return this;
  }
}
var Sl = Object.freeze({
  __proto__: null,
  ArcCurve: ol,
  CatmullRomCurve3: xs,
  CubicBezierCurve: ml,
  CubicBezierCurve3: gl,
  EllipseCurve: Za,
  LineCurve: _l,
  LineCurve3: xl,
  QuadraticBezierCurve: vl,
  QuadraticBezierCurve3: vs,
  SplineCurve: Ml,
});
class Ms extends gs {
  constructor(e = 1, t = 0) {
    const n = [1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1],
      r = [
        0, 2, 4, 0, 4, 3, 0, 3, 5, 0, 5, 2, 1, 2, 5, 1, 5, 3, 1, 3, 4, 1, 4, 2,
      ];
    (super(n, r, e, t),
      (this.type = "OctahedronGeometry"),
      (this.parameters = { radius: e, detail: t }));
  }
  static fromJSON(e) {
    return new Ms(e.radius, e.detail);
  }
}
class Fn extends Bt {
  constructor(e = 1, t = 1, n = 1, r = 1) {
    (super(),
      (this.type = "PlaneGeometry"),
      (this.parameters = {
        width: e,
        height: t,
        widthSegments: n,
        heightSegments: r,
      }));
    const s = e / 2,
      a = t / 2,
      o = Math.floor(n),
      c = Math.floor(r),
      l = o + 1,
      u = c + 1,
      d = e / o,
      h = t / c,
      f = [],
      _ = [],
      T = [],
      m = [];
    for (let p = 0; p < u; p++) {
      const S = p * h - a;
      for (let b = 0; b < l; b++) {
        const M = b * d - s;
        (_.push(M, -S, 0), T.push(0, 0, 1), m.push(b / o), m.push(1 - p / c));
      }
    }
    for (let p = 0; p < c; p++)
      for (let S = 0; S < o; S++) {
        const b = S + l * p,
          M = S + l * (p + 1),
          C = S + 1 + l * (p + 1),
          R = S + 1 + l * p;
        (f.push(b, M, R), f.push(M, C, R));
      }
    (this.setIndex(f),
      this.setAttribute("position", new tt(_, 3)),
      this.setAttribute("normal", new tt(T, 3)),
      this.setAttribute("uv", new tt(m, 2)));
  }
  copy(e) {
    return (
      super.copy(e),
      (this.parameters = Object.assign({}, e.parameters)),
      this
    );
  }
  static fromJSON(e) {
    return new Fn(e.width, e.height, e.widthSegments, e.heightSegments);
  }
}
class Ss extends Bt {
  constructor(e = 0.5, t = 1, n = 32, r = 1, s = 0, a = Math.PI * 2) {
    (super(),
      (this.type = "RingGeometry"),
      (this.parameters = {
        innerRadius: e,
        outerRadius: t,
        thetaSegments: n,
        phiSegments: r,
        thetaStart: s,
        thetaLength: a,
      }),
      (n = Math.max(3, n)),
      (r = Math.max(1, r)));
    const o = [],
      c = [],
      l = [],
      u = [];
    let d = e;
    const h = (t - e) / r,
      f = new O(),
      _ = new Pe();
    for (let T = 0; T <= r; T++) {
      for (let m = 0; m <= n; m++) {
        const p = s + (m / n) * a;
        ((f.x = d * Math.cos(p)),
          (f.y = d * Math.sin(p)),
          c.push(f.x, f.y, f.z),
          l.push(0, 0, 1),
          (_.x = (f.x / t + 1) / 2),
          (_.y = (f.y / t + 1) / 2),
          u.push(_.x, _.y));
      }
      d += h;
    }
    for (let T = 0; T < r; T++) {
      const m = T * (n + 1);
      for (let p = 0; p < n; p++) {
        const S = p + m,
          b = S,
          M = S + n + 1,
          C = S + n + 2,
          R = S + 1;
        (o.push(b, M, R), o.push(M, C, R));
      }
    }
    (this.setIndex(o),
      this.setAttribute("position", new tt(c, 3)),
      this.setAttribute("normal", new tt(l, 3)),
      this.setAttribute("uv", new tt(u, 2)));
  }
  copy(e) {
    return (
      super.copy(e),
      (this.parameters = Object.assign({}, e.parameters)),
      this
    );
  }
  static fromJSON(e) {
    return new Ss(
      e.innerRadius,
      e.outerRadius,
      e.thetaSegments,
      e.phiSegments,
      e.thetaStart,
      e.thetaLength,
    );
  }
}
class Es extends Bt {
  constructor(
    e = 1,
    t = 32,
    n = 16,
    r = 0,
    s = Math.PI * 2,
    a = 0,
    o = Math.PI,
  ) {
    (super(),
      (this.type = "SphereGeometry"),
      (this.parameters = {
        radius: e,
        widthSegments: t,
        heightSegments: n,
        phiStart: r,
        phiLength: s,
        thetaStart: a,
        thetaLength: o,
      }),
      (t = Math.max(3, Math.floor(t))),
      (n = Math.max(2, Math.floor(n))));
    const c = Math.min(a + o, Math.PI);
    let l = 0;
    const u = [],
      d = new O(),
      h = new O(),
      f = [],
      _ = [],
      T = [],
      m = [];
    for (let p = 0; p <= n; p++) {
      const S = [],
        b = p / n,
        M = a + b * o,
        C = e * Math.cos(M),
        R = Math.sqrt(e * e - C * C);
      let g = 0;
      p === 0 && a === 0
        ? (g = 0.5 / t)
        : p === n && c === Math.PI && (g = -0.5 / t);
      for (let y = 0; y <= t; y++) {
        const D = y / t,
          P = r + D * s;
        ((d.x = -R * Math.cos(P)),
          (d.y = C),
          (d.z = R * Math.sin(P)),
          _.push(d.x, d.y, d.z),
          h.copy(d).normalize(),
          T.push(h.x, h.y, h.z),
          m.push(D + g, 1 - b),
          S.push(l++));
      }
      u.push(S);
    }
    for (let p = 0; p < n; p++)
      for (let S = 0; S < t; S++) {
        const b = u[p][S + 1],
          M = u[p][S],
          C = u[p + 1][S],
          R = u[p + 1][S + 1];
        ((p !== 0 || a > 0) && f.push(b, M, R),
          (p !== n - 1 || c < Math.PI) && f.push(M, C, R));
      }
    (this.setIndex(f),
      this.setAttribute("position", new tt(_, 3)),
      this.setAttribute("normal", new tt(T, 3)),
      this.setAttribute("uv", new tt(m, 2)));
  }
  copy(e) {
    return (
      super.copy(e),
      (this.parameters = Object.assign({}, e.parameters)),
      this
    );
  }
  static fromJSON(e) {
    return new Es(
      e.radius,
      e.widthSegments,
      e.heightSegments,
      e.phiStart,
      e.phiLength,
      e.thetaStart,
      e.thetaLength,
    );
  }
}
class ys extends Bt {
  constructor(
    e = 1,
    t = 0.4,
    n = 12,
    r = 48,
    s = Math.PI * 2,
    a = 0,
    o = Math.PI * 2,
  ) {
    (super(),
      (this.type = "TorusGeometry"),
      (this.parameters = {
        radius: e,
        tube: t,
        radialSegments: n,
        tubularSegments: r,
        arc: s,
        thetaStart: a,
        thetaLength: o,
      }),
      (n = Math.floor(n)),
      (r = Math.floor(r)));
    const c = [],
      l = [],
      u = [],
      d = [],
      h = new O(),
      f = new O(),
      _ = new O();
    for (let T = 0; T <= n; T++) {
      const m = a + (T / n) * o;
      for (let p = 0; p <= r; p++) {
        const S = (p / r) * s;
        ((f.x = (e + t * Math.cos(m)) * Math.cos(S)),
          (f.y = (e + t * Math.cos(m)) * Math.sin(S)),
          (f.z = t * Math.sin(m)),
          l.push(f.x, f.y, f.z),
          (h.x = e * Math.cos(S)),
          (h.y = e * Math.sin(S)),
          _.subVectors(f, h).normalize(),
          u.push(_.x, _.y, _.z),
          d.push(p / r),
          d.push(T / n));
      }
    }
    for (let T = 1; T <= n; T++)
      for (let m = 1; m <= r; m++) {
        const p = (r + 1) * T + m - 1,
          S = (r + 1) * (T - 1) + m - 1,
          b = (r + 1) * (T - 1) + m,
          M = (r + 1) * T + m;
        (c.push(p, S, M), c.push(S, b, M));
      }
    (this.setIndex(c),
      this.setAttribute("position", new tt(l, 3)),
      this.setAttribute("normal", new tt(u, 3)),
      this.setAttribute("uv", new tt(d, 2)));
  }
  copy(e) {
    return (
      super.copy(e),
      (this.parameters = Object.assign({}, e.parameters)),
      this
    );
  }
  static fromJSON(e) {
    return new ys(
      e.radius,
      e.tube,
      e.radialSegments,
      e.tubularSegments,
      e.arc,
      e.thetaStart,
      e.thetaLength,
    );
  }
}
class Ar extends Bt {
  constructor(
    e = new vs(new O(-1, -1, 0), new O(-1, 1, 0), new O(1, 1, 0)),
    t = 64,
    n = 1,
    r = 8,
    s = !1,
  ) {
    (super(),
      (this.type = "TubeGeometry"),
      (this.parameters = {
        path: e,
        tubularSegments: t,
        radius: n,
        radialSegments: r,
        closed: s,
      }));
    const a = e.computeFrenetFrames(t, s);
    ((this.tangents = a.tangents),
      (this.normals = a.normals),
      (this.binormals = a.binormals));
    const o = new O(),
      c = new O(),
      l = new Pe();
    let u = new O();
    const d = [],
      h = [],
      f = [],
      _ = [];
    (T(),
      this.setIndex(_),
      this.setAttribute("position", new tt(d, 3)),
      this.setAttribute("normal", new tt(h, 3)),
      this.setAttribute("uv", new tt(f, 2)));
    function T() {
      for (let b = 0; b < t; b++) m(b);
      (m(s === !1 ? t : 0), S(), p());
    }
    function m(b) {
      u = e.getPointAt(b / t, u);
      const M = a.normals[b],
        C = a.binormals[b];
      for (let R = 0; R <= r; R++) {
        const g = (R / r) * Math.PI * 2,
          y = Math.sin(g),
          D = -Math.cos(g);
        ((c.x = D * M.x + y * C.x),
          (c.y = D * M.y + y * C.y),
          (c.z = D * M.z + y * C.z),
          c.normalize(),
          h.push(c.x, c.y, c.z),
          (o.x = u.x + n * c.x),
          (o.y = u.y + n * c.y),
          (o.z = u.z + n * c.z),
          d.push(o.x, o.y, o.z));
      }
    }
    function p() {
      for (let b = 1; b <= t; b++)
        for (let M = 1; M <= r; M++) {
          const C = (r + 1) * (b - 1) + (M - 1),
            R = (r + 1) * b + (M - 1),
            g = (r + 1) * b + M,
            y = (r + 1) * (b - 1) + M;
          (_.push(C, R, y), _.push(R, g, y));
        }
    }
    function S() {
      for (let b = 0; b <= t; b++)
        for (let M = 0; M <= r; M++)
          ((l.x = b / t), (l.y = M / r), f.push(l.x, l.y));
    }
  }
  copy(e) {
    return (
      super.copy(e),
      (this.parameters = Object.assign({}, e.parameters)),
      this
    );
  }
  toJSON() {
    const e = super.toJSON();
    return ((e.path = this.parameters.path.toJSON()), e);
  }
  static fromJSON(e) {
    return new Ar(
      new Sl[e.path.type]().fromJSON(e.path),
      e.tubularSegments,
      e.radius,
      e.radialSegments,
      e.closed,
    );
  }
}
function vi(i) {
  const e = {};
  for (const t in i) {
    e[t] = {};
    for (const n in i[t]) {
      const r = i[t][n];
      if (sa(r))
        r.isRenderTargetTexture
          ? (Fe(
              "UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms().",
            ),
            (e[t][n] = null))
          : (e[t][n] = r.clone());
      else if (Array.isArray(r))
        if (sa(r[0])) {
          const s = [];
          for (let a = 0, o = r.length; a < o; a++) s[a] = r[a].clone();
          e[t][n] = s;
        } else e[t][n] = r.slice();
      else e[t][n] = r;
    }
  }
  return e;
}
function zt(i) {
  const e = {};
  for (let t = 0; t < i.length; t++) {
    const n = vi(i[t]);
    for (const r in n) e[r] = n[r];
  }
  return e;
}
function sa(i) {
  return (
    i &&
    (i.isColor ||
      i.isMatrix3 ||
      i.isMatrix4 ||
      i.isVector2 ||
      i.isVector3 ||
      i.isVector4 ||
      i.isTexture ||
      i.isQuaternion)
  );
}
function El(i) {
  const e = [];
  for (let t = 0; t < i.length; t++) e.push(i[t].clone());
  return e;
}
function Ja(i) {
  const e = i.getRenderTarget();
  return e === null
    ? i.outputColorSpace
    : e.isXRRenderTarget === !0
      ? e.texture.colorSpace
      : je.workingColorSpace;
}
const $a = { clone: vi, merge: zt };
var yl = `void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,
  Tl = `void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`;
class On extends Ei {
  constructor(e) {
    (super(),
      (this.isShaderMaterial = !0),
      (this.type = "ShaderMaterial"),
      (this.defines = {}),
      (this.uniforms = {}),
      (this.uniformsGroups = []),
      (this.vertexShader = yl),
      (this.fragmentShader = Tl),
      (this.linewidth = 1),
      (this.wireframe = !1),
      (this.wireframeLinewidth = 1),
      (this.fog = !1),
      (this.lights = !1),
      (this.clipping = !1),
      (this.forceSinglePass = !0),
      (this.extensions = { clipCullDistance: !1, multiDraw: !1 }),
      (this.defaultAttributeValues = {
        color: [1, 1, 1],
        uv: [0, 0],
        uv1: [0, 0],
      }),
      (this.index0AttributeName = void 0),
      (this.uniformsNeedUpdate = !1),
      (this.glslVersion = null),
      e !== void 0 && this.setValues(e));
  }
  copy(e) {
    return (
      super.copy(e),
      (this.fragmentShader = e.fragmentShader),
      (this.vertexShader = e.vertexShader),
      (this.uniforms = vi(e.uniforms)),
      (this.uniformsGroups = El(e.uniformsGroups)),
      (this.defines = Object.assign({}, e.defines)),
      (this.wireframe = e.wireframe),
      (this.wireframeLinewidth = e.wireframeLinewidth),
      (this.fog = e.fog),
      (this.lights = e.lights),
      (this.clipping = e.clipping),
      (this.extensions = Object.assign({}, e.extensions)),
      (this.glslVersion = e.glslVersion),
      (this.defaultAttributeValues = Object.assign(
        {},
        e.defaultAttributeValues,
      )),
      (this.index0AttributeName = e.index0AttributeName),
      (this.uniformsNeedUpdate = e.uniformsNeedUpdate),
      this
    );
  }
  toJSON(e) {
    const t = super.toJSON(e);
    ((t.glslVersion = this.glslVersion), (t.uniforms = {}));
    for (const r in this.uniforms) {
      const a = this.uniforms[r].value;
      a && a.isTexture
        ? (t.uniforms[r] = { type: "t", value: a.toJSON(e).uuid })
        : a && a.isColor
          ? (t.uniforms[r] = { type: "c", value: a.getHex() })
          : a && a.isVector2
            ? (t.uniforms[r] = { type: "v2", value: a.toArray() })
            : a && a.isVector3
              ? (t.uniforms[r] = { type: "v3", value: a.toArray() })
              : a && a.isVector4
                ? (t.uniforms[r] = { type: "v4", value: a.toArray() })
                : a && a.isMatrix3
                  ? (t.uniforms[r] = { type: "m3", value: a.toArray() })
                  : a && a.isMatrix4
                    ? (t.uniforms[r] = { type: "m4", value: a.toArray() })
                    : (t.uniforms[r] = { value: a });
    }
    (Object.keys(this.defines).length > 0 && (t.defines = this.defines),
      (t.vertexShader = this.vertexShader),
      (t.fragmentShader = this.fragmentShader),
      (t.lights = this.lights),
      (t.clipping = this.clipping));
    const n = {};
    for (const r in this.extensions) this.extensions[r] === !0 && (n[r] = !0);
    return (Object.keys(n).length > 0 && (t.extensions = n), t);
  }
  fromJSON(e, t) {
    if ((super.fromJSON(e, t), e.uniforms !== void 0))
      for (const n in e.uniforms) {
        const r = e.uniforms[n];
        switch (((this.uniforms[n] = {}), r.type)) {
          case "t":
            this.uniforms[n].value = t[r.value] || null;
            break;
          case "c":
            this.uniforms[n].value = new We().setHex(r.value);
            break;
          case "v2":
            this.uniforms[n].value = new Pe().fromArray(r.value);
            break;
          case "v3":
            this.uniforms[n].value = new O().fromArray(r.value);
            break;
          case "v4":
            this.uniforms[n].value = new pt().fromArray(r.value);
            break;
          case "m3":
            this.uniforms[n].value = new ze().fromArray(r.value);
            break;
          case "m4":
            this.uniforms[n].value = new lt().fromArray(r.value);
            break;
          default:
            this.uniforms[n].value = r.value;
        }
      }
    if (
      (e.defines !== void 0 && (this.defines = e.defines),
      e.vertexShader !== void 0 && (this.vertexShader = e.vertexShader),
      e.fragmentShader !== void 0 && (this.fragmentShader = e.fragmentShader),
      e.glslVersion !== void 0 && (this.glslVersion = e.glslVersion),
      e.extensions !== void 0)
    )
      for (const n in e.extensions) this.extensions[n] = e.extensions[n];
    return (
      e.lights !== void 0 && (this.lights = e.lights),
      e.clipping !== void 0 && (this.clipping = e.clipping),
      this
    );
  }
}
class Al extends On {
  constructor(e) {
    (super(e),
      (this.isRawShaderMaterial = !0),
      (this.type = "RawShaderMaterial"));
  }
}
class bl extends Ei {
  constructor(e) {
    (super(),
      (this.isMeshPhongMaterial = !0),
      (this.type = "MeshPhongMaterial"),
      (this.color = new We(16777215)),
      (this.specular = new We(1118481)),
      (this.shininess = 30),
      (this.map = null),
      (this.lightMap = null),
      (this.lightMapIntensity = 1),
      (this.aoMap = null),
      (this.aoMapIntensity = 1),
      (this.emissive = new We(0)),
      (this.emissiveIntensity = 1),
      (this.emissiveMap = null),
      (this.bumpMap = null),
      (this.bumpScale = 1),
      (this.normalMap = null),
      (this.normalMapType = 0),
      (this.normalScale = new Pe(1, 1)),
      (this.displacementMap = null),
      (this.displacementScale = 1),
      (this.displacementBias = 0),
      (this.specularMap = null),
      (this.alphaMap = null),
      (this.envMap = null),
      (this.envMapRotation = new bn()),
      (this.combine = 0),
      (this.reflectivity = 1),
      (this.envMapIntensity = 1),
      (this.refractionRatio = 0.98),
      (this.wireframe = !1),
      (this.wireframeLinewidth = 1),
      (this.wireframeLinecap = "round"),
      (this.wireframeLinejoin = "round"),
      (this.flatShading = !1),
      (this.fog = !0),
      this.setValues(e));
  }
  copy(e) {
    return (
      super.copy(e),
      this.color.copy(e.color),
      this.specular.copy(e.specular),
      (this.shininess = e.shininess),
      (this.map = e.map),
      (this.lightMap = e.lightMap),
      (this.lightMapIntensity = e.lightMapIntensity),
      (this.aoMap = e.aoMap),
      (this.aoMapIntensity = e.aoMapIntensity),
      this.emissive.copy(e.emissive),
      (this.emissiveMap = e.emissiveMap),
      (this.emissiveIntensity = e.emissiveIntensity),
      (this.bumpMap = e.bumpMap),
      (this.bumpScale = e.bumpScale),
      (this.normalMap = e.normalMap),
      (this.normalMapType = e.normalMapType),
      this.normalScale.copy(e.normalScale),
      (this.displacementMap = e.displacementMap),
      (this.displacementScale = e.displacementScale),
      (this.displacementBias = e.displacementBias),
      (this.specularMap = e.specularMap),
      (this.alphaMap = e.alphaMap),
      (this.envMap = e.envMap),
      this.envMapRotation.copy(e.envMapRotation),
      (this.combine = e.combine),
      (this.reflectivity = e.reflectivity),
      (this.envMapIntensity = e.envMapIntensity),
      (this.refractionRatio = e.refractionRatio),
      (this.wireframe = e.wireframe),
      (this.wireframeLinewidth = e.wireframeLinewidth),
      (this.wireframeLinecap = e.wireframeLinecap),
      (this.wireframeLinejoin = e.wireframeLinejoin),
      (this.flatShading = e.flatShading),
      (this.fog = e.fog),
      this
    );
  }
}
class dn extends Ei {
  constructor(e) {
    (super(),
      (this.isMeshLambertMaterial = !0),
      (this.type = "MeshLambertMaterial"),
      (this.color = new We(16777215)),
      (this.map = null),
      (this.lightMap = null),
      (this.lightMapIntensity = 1),
      (this.aoMap = null),
      (this.aoMapIntensity = 1),
      (this.emissive = new We(0)),
      (this.emissiveIntensity = 1),
      (this.emissiveMap = null),
      (this.bumpMap = null),
      (this.bumpScale = 1),
      (this.normalMap = null),
      (this.normalMapType = 0),
      (this.normalScale = new Pe(1, 1)),
      (this.displacementMap = null),
      (this.displacementScale = 1),
      (this.displacementBias = 0),
      (this.specularMap = null),
      (this.alphaMap = null),
      (this.envMap = null),
      (this.envMapRotation = new bn()),
      (this.combine = 0),
      (this.reflectivity = 1),
      (this.envMapIntensity = 1),
      (this.refractionRatio = 0.98),
      (this.wireframe = !1),
      (this.wireframeLinewidth = 1),
      (this.wireframeLinecap = "round"),
      (this.wireframeLinejoin = "round"),
      (this.flatShading = !1),
      (this.fog = !0),
      this.setValues(e));
  }
  copy(e) {
    return (
      super.copy(e),
      this.color.copy(e.color),
      (this.map = e.map),
      (this.lightMap = e.lightMap),
      (this.lightMapIntensity = e.lightMapIntensity),
      (this.aoMap = e.aoMap),
      (this.aoMapIntensity = e.aoMapIntensity),
      this.emissive.copy(e.emissive),
      (this.emissiveMap = e.emissiveMap),
      (this.emissiveIntensity = e.emissiveIntensity),
      (this.bumpMap = e.bumpMap),
      (this.bumpScale = e.bumpScale),
      (this.normalMap = e.normalMap),
      (this.normalMapType = e.normalMapType),
      this.normalScale.copy(e.normalScale),
      (this.displacementMap = e.displacementMap),
      (this.displacementScale = e.displacementScale),
      (this.displacementBias = e.displacementBias),
      (this.specularMap = e.specularMap),
      (this.alphaMap = e.alphaMap),
      (this.envMap = e.envMap),
      this.envMapRotation.copy(e.envMapRotation),
      (this.combine = e.combine),
      (this.reflectivity = e.reflectivity),
      (this.envMapIntensity = e.envMapIntensity),
      (this.refractionRatio = e.refractionRatio),
      (this.wireframe = e.wireframe),
      (this.wireframeLinewidth = e.wireframeLinewidth),
      (this.wireframeLinecap = e.wireframeLinecap),
      (this.wireframeLinejoin = e.wireframeLinejoin),
      (this.flatShading = e.flatShading),
      (this.fog = e.fog),
      this
    );
  }
}
class Rl extends Ei {
  constructor(e) {
    (super(),
      (this.isMeshDepthMaterial = !0),
      (this.type = "MeshDepthMaterial"),
      (this.depthPacking = 3200),
      (this.map = null),
      (this.alphaMap = null),
      (this.displacementMap = null),
      (this.displacementScale = 1),
      (this.displacementBias = 0),
      (this.wireframe = !1),
      (this.wireframeLinewidth = 1),
      this.setValues(e));
  }
  copy(e) {
    return (
      super.copy(e),
      (this.depthPacking = e.depthPacking),
      (this.map = e.map),
      (this.alphaMap = e.alphaMap),
      (this.displacementMap = e.displacementMap),
      (this.displacementScale = e.displacementScale),
      (this.displacementBias = e.displacementBias),
      (this.wireframe = e.wireframe),
      (this.wireframeLinewidth = e.wireframeLinewidth),
      this
    );
  }
}
class wl extends Ei {
  constructor(e) {
    (super(),
      (this.isMeshDistanceMaterial = !0),
      (this.type = "MeshDistanceMaterial"),
      (this.map = null),
      (this.alphaMap = null),
      (this.displacementMap = null),
      (this.displacementScale = 1),
      (this.displacementBias = 0),
      this.setValues(e));
  }
  copy(e) {
    return (
      super.copy(e),
      (this.map = e.map),
      (this.alphaMap = e.alphaMap),
      (this.displacementMap = e.displacementMap),
      (this.displacementScale = e.displacementScale),
      (this.displacementBias = e.displacementBias),
      this
    );
  }
}
const ts = {
  enabled: !1,
  files: {},
  add: function (i, e) {
    this.enabled !== !1 && (aa(i) || (this.files[i] = e));
  },
  get: function (i) {
    if (this.enabled !== !1 && !aa(i)) return this.files[i];
  },
  remove: function (i) {
    delete this.files[i];
  },
  clear: function () {
    this.files = {};
  },
};
function aa(i) {
  try {
    const e = i.slice(i.indexOf(":") + 1);
    return new URL(e).protocol === "blob:";
  } catch {
    return !1;
  }
}
class Qa {
  constructor(e, t, n) {
    const r = this;
    let s = !1,
      a = 0,
      o = 0,
      c;
    const l = [];
    ((this.onStart = void 0),
      (this.onLoad = e),
      (this.onProgress = t),
      (this.onError = n),
      (this._abortController = null),
      (this.itemStart = function (u) {
        (o++, s === !1 && r.onStart !== void 0 && r.onStart(u, a, o), (s = !0));
      }),
      (this.itemEnd = function (u) {
        (a++,
          r.onProgress !== void 0 && r.onProgress(u, a, o),
          a === o && ((s = !1), r.onLoad !== void 0 && r.onLoad()));
      }),
      (this.itemError = function (u) {
        r.onError !== void 0 && r.onError(u);
      }),
      (this.resolveURL = function (u) {
        return ((u = u.normalize("NFC")), c ? c(u) : u);
      }),
      (this.setURLModifier = function (u) {
        return ((c = u), this);
      }),
      (this.addHandler = function (u, d) {
        return (l.push(u, d), this);
      }),
      (this.removeHandler = function (u) {
        const d = l.indexOf(u);
        return (d !== -1 && l.splice(d, 2), this);
      }),
      (this.getHandler = function (u) {
        for (let d = 0, h = l.length; d < h; d += 2) {
          const f = l[d],
            _ = l[d + 1];
          if ((f.global && (f.lastIndex = 0), f.test(u))) return _;
        }
        return null;
      }),
      (this.abort = function () {
        return (
          this.abortController.abort(),
          (this._abortController = null),
          this
        );
      }));
  }
  get abortController() {
    return (
      this._abortController || (this._abortController = new AbortController()),
      this._abortController
    );
  }
}
const Cl = new Qa();
class Ts {
  constructor(e) {
    ((this.manager = e !== void 0 ? e : Cl),
      (this.crossOrigin = "anonymous"),
      (this.withCredentials = !1),
      (this.path = ""),
      (this.resourcePath = ""),
      (this.requestHeader = {}),
      (this.priority = "auto"),
      (this.cache = "default"),
      typeof __THREE_DEVTOOLS__ < "u" &&
        __THREE_DEVTOOLS__.dispatchEvent(
          new CustomEvent("observe", { detail: this }),
        ));
  }
  load() {}
  loadAsync(e, t) {
    const n = this;
    return new Promise(function (r, s) {
      n.load(e, r, t, s);
    });
  }
  parse() {}
  setCrossOrigin(e) {
    return ((this.crossOrigin = e), this);
  }
  setWithCredentials(e) {
    return ((this.withCredentials = e), this);
  }
  setPath(e) {
    return ((this.path = e), this);
  }
  setResourcePath(e) {
    return ((this.resourcePath = e), this);
  }
  setRequestHeader(e) {
    return ((this.requestHeader = e), this);
  }
  setPriority(e) {
    return ((this.priority = e), this);
  }
  setCache(e) {
    return ((this.cache = e), this);
  }
  abort() {
    return this;
  }
}
Ts.DEFAULT_MATERIAL_NAME = "__DEFAULT";
const di = new WeakMap();
class Pl extends Ts {
  constructor(e) {
    super(e);
  }
  load(e, t, n, r) {
    (this.path !== void 0 && (e = this.path + e),
      (e = this.manager.resolveURL(e)));
    const s = this,
      a = ts.get(`image:${e}`);
    if (a !== void 0) {
      if (a.complete === !0)
        (s.manager.itemStart(e),
          setTimeout(function () {
            (t && t(a), s.manager.itemEnd(e));
          }, 0));
      else {
        let d = di.get(a);
        (d === void 0 && ((d = []), di.set(a, d)),
          d.push({ onLoad: t, onError: r }));
      }
      return a;
    }
    const o = ki("img");
    function c() {
      (u(), t && t(this));
      const d = di.get(this) || [];
      for (let h = 0; h < d.length; h++) {
        const f = d[h];
        f.onLoad && f.onLoad(this);
      }
      (di.delete(this), s.manager.itemEnd(e));
    }
    function l(d) {
      (u(), r && r(d), ts.remove(`image:${e}`));
      const h = di.get(this) || [];
      for (let f = 0; f < h.length; f++) {
        const _ = h[f];
        _.onError && _.onError(d);
      }
      (di.delete(this), s.manager.itemError(e), s.manager.itemEnd(e));
    }
    function u() {
      (o.removeEventListener("load", c, !1),
        o.removeEventListener("error", l, !1));
    }
    return (
      o.addEventListener("load", c, !1),
      o.addEventListener("error", l, !1),
      e.slice(0, 5) !== "data:" &&
        this.crossOrigin !== void 0 &&
        (o.crossOrigin = this.crossOrigin),
      ts.add(`image:${e}`, o),
      s.manager.itemStart(e),
      (o.fetchPriority = this.priority),
      (o.src = e),
      o
    );
  }
}
class Ll extends Ts {
  constructor(e) {
    super(e);
  }
  load(e, t, n, r) {
    const s = new Ut(),
      a = new Pl(this.manager);
    return (
      a.setPriority(this.priority),
      a.setCache(this.cache),
      a.setCrossOrigin(this.crossOrigin),
      a.setPath(this.path),
      a.load(
        e,
        function (o) {
          ((s.image = o), (s.needsUpdate = !0), t !== void 0 && t(s));
        },
        n,
        r,
      ),
      s
    );
  }
}
class ja extends Rt {
  static registerNode(e) {
    this.prototype._lightNode = e;
  }
  constructor(e, t = 1) {
    (super(),
      (this.isLight = !0),
      (this.type = "Light"),
      (this.color = new We(e)),
      (this.intensity = t));
  }
  copy(e, t) {
    return (
      super.copy(e, t),
      this.color.copy(e.color),
      (this.intensity = e.intensity),
      this
    );
  }
  toJSON(e) {
    const t = super.toJSON(e);
    return (
      (t.object.color = this.color.getHex()),
      (t.object.intensity = this.intensity),
      t
    );
  }
}
class Dl extends ja {
  constructor(e, t, n) {
    (super(e, n),
      (this.isHemisphereLight = !0),
      (this.type = "HemisphereLight"),
      this.position.copy(Rt.DEFAULT_UP),
      this.updateMatrix(),
      (this.groundColor = new We(t)));
  }
  copy(e, t) {
    return (super.copy(e, t), this.groundColor.copy(e.groundColor), this);
  }
  toJSON(e) {
    const t = super.toJSON(e);
    return ((t.object.groundColor = this.groundColor.getHex()), t);
  }
}
const ns = new lt(),
  oa = new O(),
  la = new O();
class Nl {
  constructor(e) {
    ((this.camera = e),
      (this.intensity = 1),
      (this.bias = 0),
      (this.biasNode = null),
      (this.normalBias = 0),
      (this.radius = 1),
      (this.blurSamples = 8),
      (this.mapSize = new Pe(512, 512)),
      (this.mapType = 1009),
      (this.map = null),
      (this.mapPass = null),
      (this.matrix = new lt()),
      (this.autoUpdate = !0),
      (this.needsUpdate = !1),
      (this._frustum = new Xi()),
      (this._frameExtents = new Pe(1, 1)),
      (this._viewportCount = 1),
      (this._viewports = [new pt(0, 0, 1, 1)]));
  }
  getViewportCount() {
    return this._viewportCount;
  }
  getCamera() {
    return this.camera;
  }
  getFrustum() {
    return this._frustum;
  }
  updateMatrices(e) {
    const t = this.camera;
    (oa.setFromMatrixPosition(e.matrixWorld),
      t.position.copy(oa),
      la.setFromMatrixPosition(e.target.matrixWorld),
      t.lookAt(la),
      t.updateMatrixWorld(),
      this._updateMatrix(t, this.matrix, this._frustum));
  }
  _updateMatrix(e, t, n, r) {
    (ns.multiplyMatrices(e.projectionMatrix, e.matrixWorldInverse),
      n.setFromProjectionMatrix(ns, e.coordinateSystem, e.reversedDepth));
    const s = this._frameExtents,
      a = r ? r.z / s.x : 1,
      o = r ? r.w / s.y : 1,
      c = r ? r.x / s.x : 0,
      l = r ? r.y / s.y : 0;
    (e.coordinateSystem === 2001 || e.reversedDepth
      ? t.set(
          0.5 * a,
          0,
          0,
          0.5 * a + c,
          0,
          0.5 * o,
          0,
          0.5 * o + l,
          0,
          0,
          1,
          0,
          0,
          0,
          0,
          1,
        )
      : t.set(
          0.5 * a,
          0,
          0,
          0.5 * a + c,
          0,
          0.5 * o,
          0,
          0.5 * o + l,
          0,
          0,
          0.5,
          0.5,
          0,
          0,
          0,
          1,
        ),
      t.multiply(ns));
  }
  getViewport(e) {
    return this._viewports[e];
  }
  getFrameExtents() {
    return this._frameExtents;
  }
  dispose() {
    (this.map && this.map.dispose(), this.mapPass && this.mapPass.dispose());
  }
  copy(e) {
    return (
      (this.camera = e.camera.clone()),
      (this.intensity = e.intensity),
      (this.bias = e.bias),
      (this.radius = e.radius),
      (this.autoUpdate = e.autoUpdate),
      (this.needsUpdate = e.needsUpdate),
      (this.normalBias = e.normalBias),
      (this.blurSamples = e.blurSamples),
      this.mapSize.copy(e.mapSize),
      (this.mapType = e.mapType),
      (this.biasNode = e.biasNode),
      this
    );
  }
  clone() {
    return new this.constructor().copy(this);
  }
  toJSON() {
    const e = {};
    return (
      (e.intensity = this.intensity),
      (e.bias = this.bias),
      (e.normalBias = this.normalBias),
      (e.radius = this.radius),
      (e.blurSamples = this.blurSamples),
      (e.mapSize = this.mapSize.toArray()),
      (e.mapType = this.mapType),
      (e.camera = this.camera.toJSON(!1).object),
      delete e.camera.matrix,
      e
    );
  }
}
const _r = new O(),
  xr = new Si(),
  hn = new O();
class eo extends Rt {
  constructor() {
    (super(),
      (this.isCamera = !0),
      (this.type = "Camera"),
      (this.matrixWorldInverse = new lt()),
      (this.projectionMatrix = new lt()),
      (this.projectionMatrixInverse = new lt()),
      (this.coordinateSystem = 2e3),
      (this._reversedDepth = !1));
  }
  get reversedDepth() {
    return this._reversedDepth;
  }
  copy(e, t) {
    return (
      super.copy(e, t),
      this.matrixWorldInverse.copy(e.matrixWorldInverse),
      this.projectionMatrix.copy(e.projectionMatrix),
      this.projectionMatrixInverse.copy(e.projectionMatrixInverse),
      (this.coordinateSystem = e.coordinateSystem),
      this
    );
  }
  getWorldDirection(e) {
    return super.getWorldDirection(e).negate();
  }
  updateMatrixWorld(e) {
    (super.updateMatrixWorld(e),
      this.matrixWorld.decompose(_r, xr, hn),
      hn.x === 1 && hn.y === 1 && hn.z === 1
        ? this.matrixWorldInverse.copy(this.matrixWorld).invert()
        : this.matrixWorldInverse.compose(_r, xr, hn.set(1, 1, 1)).invert());
  }
  updateWorldMatrix(e, t, n = !1) {
    (super.updateWorldMatrix(e, t, n),
      this.matrixWorld.decompose(_r, xr, hn),
      hn.x === 1 && hn.y === 1 && hn.z === 1
        ? this.matrixWorldInverse.copy(this.matrixWorld).invert()
        : this.matrixWorldInverse.compose(_r, xr, hn.set(1, 1, 1)).invert());
  }
  clone() {
    return new this.constructor().copy(this);
  }
}
const In = new O(),
  ca = new Pe(),
  ua = new Pe();
class an extends eo {
  constructor(e = 50, t = 1, n = 0.1, r = 2e3) {
    (super(),
      (this.isPerspectiveCamera = !0),
      (this.type = "PerspectiveCamera"),
      (this.fov = e),
      (this.zoom = 1),
      (this.near = n),
      (this.far = r),
      (this.focus = 10),
      (this.aspect = t),
      (this.view = null),
      (this.filmGauge = 35),
      (this.filmOffset = 0),
      this.updateProjectionMatrix());
  }
  copy(e, t) {
    return (
      super.copy(e, t),
      (this.fov = e.fov),
      (this.zoom = e.zoom),
      (this.near = e.near),
      (this.far = e.far),
      (this.focus = e.focus),
      (this.aspect = e.aspect),
      (this.view = e.view === null ? null : Object.assign({}, e.view)),
      (this.filmGauge = e.filmGauge),
      (this.filmOffset = e.filmOffset),
      this
    );
  }
  setFocalLength(e) {
    const t = (0.5 * this.getFilmHeight()) / e;
    ((this.fov = Wi * 2 * Math.atan(t)), this.updateProjectionMatrix());
  }
  getFocalLength() {
    const e = Math.tan(Gi * 0.5 * this.fov);
    return (0.5 * this.getFilmHeight()) / e;
  }
  getEffectiveFOV() {
    return Wi * 2 * Math.atan(Math.tan(Gi * 0.5 * this.fov) / this.zoom);
  }
  getFilmWidth() {
    return this.filmGauge * Math.min(this.aspect, 1);
  }
  getFilmHeight() {
    return this.filmGauge / Math.max(this.aspect, 1);
  }
  getViewBounds(e, t, n) {
    (In.set(-1, -1, 0.5).applyMatrix4(this.projectionMatrixInverse),
      t.set(In.x, In.y).multiplyScalar(-e / In.z),
      In.set(1, 1, 0.5).applyMatrix4(this.projectionMatrixInverse),
      n.set(In.x, In.y).multiplyScalar(-e / In.z));
  }
  getViewSize(e, t) {
    return (this.getViewBounds(e, ca, ua), t.subVectors(ua, ca));
  }
  setViewOffset(e, t, n, r, s, a) {
    ((this.aspect = e / t),
      this.view === null &&
        (this.view = {
          enabled: !0,
          fullWidth: 1,
          fullHeight: 1,
          offsetX: 0,
          offsetY: 0,
          width: 1,
          height: 1,
        }),
      (this.view.enabled = !0),
      (this.view.fullWidth = e),
      (this.view.fullHeight = t),
      (this.view.offsetX = n),
      (this.view.offsetY = r),
      (this.view.width = s),
      (this.view.height = a),
      this.updateProjectionMatrix());
  }
  clearViewOffset() {
    (this.view !== null && (this.view.enabled = !1),
      this.updateProjectionMatrix());
  }
  updateProjectionMatrix() {
    const e = this.near;
    let t = (e * Math.tan(Gi * 0.5 * this.fov)) / this.zoom,
      n = 2 * t,
      r = this.aspect * n,
      s = -0.5 * r;
    const a = this.view;
    if (this.view !== null && this.view.enabled) {
      const c = a.fullWidth,
        l = a.fullHeight;
      ((s += (a.offsetX * r) / c),
        (t -= (a.offsetY * n) / l),
        (r *= a.width / c),
        (n *= a.height / l));
    }
    const o = this.filmOffset;
    (o !== 0 && (s += (e * o) / this.getFilmWidth()),
      this.projectionMatrix.makePerspective(
        s,
        s + r,
        t,
        t - n,
        e,
        this.far,
        this.coordinateSystem,
        this.reversedDepth,
      ),
      this.projectionMatrixInverse.copy(this.projectionMatrix).invert());
  }
  toJSON(e) {
    const t = super.toJSON(e);
    return (
      (t.object.fov = this.fov),
      (t.object.zoom = this.zoom),
      (t.object.near = this.near),
      (t.object.far = this.far),
      (t.object.focus = this.focus),
      (t.object.aspect = this.aspect),
      this.view !== null && (t.object.view = Object.assign({}, this.view)),
      (t.object.filmGauge = this.filmGauge),
      (t.object.filmOffset = this.filmOffset),
      t
    );
  }
}
class to extends eo {
  constructor(e = -1, t = 1, n = 1, r = -1, s = 0.1, a = 2e3) {
    (super(),
      (this.isOrthographicCamera = !0),
      (this.type = "OrthographicCamera"),
      (this.zoom = 1),
      (this.view = null),
      (this.left = e),
      (this.right = t),
      (this.top = n),
      (this.bottom = r),
      (this.near = s),
      (this.far = a),
      this.updateProjectionMatrix());
  }
  copy(e, t) {
    return (
      super.copy(e, t),
      (this.left = e.left),
      (this.right = e.right),
      (this.top = e.top),
      (this.bottom = e.bottom),
      (this.near = e.near),
      (this.far = e.far),
      (this.zoom = e.zoom),
      (this.view = e.view === null ? null : Object.assign({}, e.view)),
      this
    );
  }
  setViewOffset(e, t, n, r, s, a) {
    (this.view === null &&
      (this.view = {
        enabled: !0,
        fullWidth: 1,
        fullHeight: 1,
        offsetX: 0,
        offsetY: 0,
        width: 1,
        height: 1,
      }),
      (this.view.enabled = !0),
      (this.view.fullWidth = e),
      (this.view.fullHeight = t),
      (this.view.offsetX = n),
      (this.view.offsetY = r),
      (this.view.width = s),
      (this.view.height = a),
      this.updateProjectionMatrix());
  }
  clearViewOffset() {
    (this.view !== null && (this.view.enabled = !1),
      this.updateProjectionMatrix());
  }
  updateProjectionMatrix() {
    const e = (this.right - this.left) / (2 * this.zoom),
      t = (this.top - this.bottom) / (2 * this.zoom),
      n = (this.right + this.left) / 2,
      r = (this.top + this.bottom) / 2;
    let s = n - e,
      a = n + e,
      o = r + t,
      c = r - t;
    if (this.view !== null && this.view.enabled) {
      const l = (this.right - this.left) / this.view.fullWidth / this.zoom,
        u = (this.top - this.bottom) / this.view.fullHeight / this.zoom;
      ((s += l * this.view.offsetX),
        (a = s + l * this.view.width),
        (o -= u * this.view.offsetY),
        (c = o - u * this.view.height));
    }
    (this.projectionMatrix.makeOrthographic(
      s,
      a,
      o,
      c,
      this.near,
      this.far,
      this.coordinateSystem,
      this.reversedDepth,
    ),
      this.projectionMatrixInverse.copy(this.projectionMatrix).invert());
  }
  toJSON(e) {
    const t = super.toJSON(e);
    return (
      (t.object.zoom = this.zoom),
      (t.object.left = this.left),
      (t.object.right = this.right),
      (t.object.top = this.top),
      (t.object.bottom = this.bottom),
      (t.object.near = this.near),
      (t.object.far = this.far),
      this.view !== null && (t.object.view = Object.assign({}, this.view)),
      t
    );
  }
}
class Il extends Nl {
  constructor() {
    (super(new to(-5, 5, 5, -5, 0.5, 500)),
      (this.isDirectionalLightShadow = !0));
  }
}
class Ul extends ja {
  constructor(e, t) {
    (super(e, t),
      (this.isDirectionalLight = !0),
      (this.type = "DirectionalLight"),
      this.position.copy(Rt.DEFAULT_UP),
      this.updateMatrix(),
      (this.target = new Rt()),
      (this.shadow = new Il()));
  }
  dispose() {
    (super.dispose(), this.shadow.dispose());
  }
  copy(e) {
    return (
      super.copy(e),
      (this.target = e.target.clone()),
      (this.shadow = e.shadow.clone()),
      this
    );
  }
  toJSON(e) {
    const t = super.toJSON(e);
    return (
      (t.object.shadow = this.shadow.toJSON()),
      (t.object.target = this.target.uuid),
      t
    );
  }
}
const pi = -90,
  mi = 1;
class as extends Rt {
  constructor(e, t, n) {
    (super(),
      (this.type = "CubeCamera"),
      (this.renderTarget = n),
      (this.coordinateSystem = null),
      (this.activeMipmapLevel = 0));
    const r = new an(pi, mi, e, t);
    ((r.layers = this.layers), this.add(r));
    const s = new an(pi, mi, e, t);
    ((s.layers = this.layers), this.add(s));
    const a = new an(pi, mi, e, t);
    ((a.layers = this.layers), this.add(a));
    const o = new an(pi, mi, e, t);
    ((o.layers = this.layers), this.add(o));
    const c = new an(pi, mi, e, t);
    ((c.layers = this.layers), this.add(c));
    const l = new an(pi, mi, e, t);
    ((l.layers = this.layers), this.add(l));
  }
  updateCoordinateSystem() {
    const e = this.coordinateSystem,
      t = this.children.concat(),
      [n, r, s, a, o, c] = t;
    for (const l of t) this.remove(l);
    if (e === 2e3)
      (n.up.set(0, 1, 0),
        n.lookAt(1, 0, 0),
        r.up.set(0, 1, 0),
        r.lookAt(-1, 0, 0),
        s.up.set(0, 0, -1),
        s.lookAt(0, 1, 0),
        a.up.set(0, 0, 1),
        a.lookAt(0, -1, 0),
        o.up.set(0, 1, 0),
        o.lookAt(0, 0, 1),
        c.up.set(0, 1, 0),
        c.lookAt(0, 0, -1));
    else if (e === 2001)
      (n.up.set(0, -1, 0),
        n.lookAt(-1, 0, 0),
        r.up.set(0, -1, 0),
        r.lookAt(1, 0, 0),
        s.up.set(0, 0, 1),
        s.lookAt(0, 1, 0),
        a.up.set(0, 0, -1),
        a.lookAt(0, -1, 0),
        o.up.set(0, -1, 0),
        o.lookAt(0, 0, 1),
        c.up.set(0, -1, 0),
        c.lookAt(0, 0, -1));
    else
      throw new Error(
        "THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: " +
          e,
      );
    for (const l of t) (this.add(l), l.updateMatrixWorld());
  }
  update(e, t) {
    this.parent === null && this.updateMatrixWorld();
    const { renderTarget: n, activeMipmapLevel: r } = this;
    this.coordinateSystem !== e.coordinateSystem &&
      ((this.coordinateSystem = e.coordinateSystem),
      this.updateCoordinateSystem());
    const [s, a, o, c, l, u] = this.children,
      d = e.getRenderTarget(),
      h = e.getActiveCubeFace(),
      f = e.getActiveMipmapLevel(),
      _ = e.xr.enabled;
    e.xr.enabled = !1;
    const T = n.texture.mipmapsAutoUpdate;
    n.texture.mipmapsAutoUpdate = !1;
    let m = !1;
    (e.isWebGLRenderer === !0
      ? (m = e.state.buffers.depth.getReversed())
      : (m = e.reversedDepthBuffer),
      e.setRenderTarget(n, 0, r),
      m && e.autoClear === !1 && e.clearDepth(),
      e.render(t, s),
      e.setRenderTarget(n, 1, r),
      m && e.autoClear === !1 && e.clearDepth(),
      e.render(t, a),
      e.setRenderTarget(n, 2, r),
      m && e.autoClear === !1 && e.clearDepth(),
      e.render(t, o),
      e.setRenderTarget(n, 3, r),
      m && e.autoClear === !1 && e.clearDepth(),
      e.render(t, c),
      e.setRenderTarget(n, 4, r),
      m && e.autoClear === !1 && e.clearDepth(),
      e.render(t, l),
      (n.texture.mipmapsAutoUpdate = T),
      e.setRenderTarget(n, 5, r),
      m && e.autoClear === !1 && e.clearDepth(),
      e.render(t, u),
      e.setRenderTarget(d, h, f),
      (e.xr.enabled = _),
      (n.texture.needsPMREMUpdate = !0));
  }
}
class Fl extends an {
  constructor(e = []) {
    (super(),
      (this.isArrayCamera = !0),
      (this.isMultiViewCamera = !1),
      (this.cameras = e),
      (this.perCameraFrustumCulled = !1));
  }
}
function ha(i, e, t, n) {
  const r = Ol(n);
  switch (t) {
    case 1021:
      return i * e;
    case 1028:
      return ((i * e) / r.components) * r.byteLength;
    case 1029:
      return ((i * e) / r.components) * r.byteLength;
    case 1030:
      return ((i * e * 2) / r.components) * r.byteLength;
    case 1031:
      return ((i * e * 2) / r.components) * r.byteLength;
    case 1022:
      return ((i * e * 3) / r.components) * r.byteLength;
    case 1023:
      return ((i * e * 4) / r.components) * r.byteLength;
    case 1033:
      return ((i * e * 4) / r.components) * r.byteLength;
    case 33776:
    case 33777:
      return Math.floor((i + 3) / 4) * Math.floor((e + 3) / 4) * 8;
    case 33778:
    case 33779:
      return Math.floor((i + 3) / 4) * Math.floor((e + 3) / 4) * 16;
    case 35841:
    case 35843:
      return (Math.max(i, 16) * Math.max(e, 8)) / 4;
    case 35840:
    case 35842:
      return (Math.max(i, 8) * Math.max(e, 8)) / 2;
    case 36196:
    case 37492:
    case 37488:
    case 37489:
      return Math.floor((i + 3) / 4) * Math.floor((e + 3) / 4) * 8;
    case 37496:
    case 37490:
    case 37491:
      return Math.floor((i + 3) / 4) * Math.floor((e + 3) / 4) * 16;
    case 37808:
      return Math.floor((i + 3) / 4) * Math.floor((e + 3) / 4) * 16;
    case 37809:
      return Math.floor((i + 4) / 5) * Math.floor((e + 3) / 4) * 16;
    case 37810:
      return Math.floor((i + 4) / 5) * Math.floor((e + 4) / 5) * 16;
    case 37811:
      return Math.floor((i + 5) / 6) * Math.floor((e + 4) / 5) * 16;
    case 37812:
      return Math.floor((i + 5) / 6) * Math.floor((e + 5) / 6) * 16;
    case 37813:
      return Math.floor((i + 7) / 8) * Math.floor((e + 4) / 5) * 16;
    case 37814:
      return Math.floor((i + 7) / 8) * Math.floor((e + 5) / 6) * 16;
    case 37815:
      return Math.floor((i + 7) / 8) * Math.floor((e + 7) / 8) * 16;
    case 37816:
      return Math.floor((i + 9) / 10) * Math.floor((e + 4) / 5) * 16;
    case 37817:
      return Math.floor((i + 9) / 10) * Math.floor((e + 5) / 6) * 16;
    case 37818:
      return Math.floor((i + 9) / 10) * Math.floor((e + 7) / 8) * 16;
    case 37819:
      return Math.floor((i + 9) / 10) * Math.floor((e + 9) / 10) * 16;
    case 37820:
      return Math.floor((i + 11) / 12) * Math.floor((e + 9) / 10) * 16;
    case 37821:
      return Math.floor((i + 11) / 12) * Math.floor((e + 11) / 12) * 16;
    case 36492:
    case 36494:
    case 36495:
      return Math.ceil(i / 4) * Math.ceil(e / 4) * 16;
    case 36283:
    case 36284:
      return Math.ceil(i / 4) * Math.ceil(e / 4) * 8;
    case 36285:
    case 36286:
      return Math.ceil(i / 4) * Math.ceil(e / 4) * 16;
  }
  throw new Error(`Unable to determine texture byte length for ${t} format.`);
}
function Ol(i) {
  switch (i) {
    case 1009:
    case 1010:
      return { byteLength: 1, components: 1 };
    case 1012:
    case 1011:
    case 1016:
      return { byteLength: 2, components: 1 };
    case 1017:
    case 1018:
      return { byteLength: 2, components: 4 };
    case 1014:
    case 1013:
    case 1015:
      return { byteLength: 4, components: 1 };
    case 35902:
    case 35899:
      return { byteLength: 4, components: 3 };
  }
  throw new Error(`THREE.TextureUtils: Unknown texture type ${i}.`);
}
typeof __THREE_DEVTOOLS__ < "u" &&
  __THREE_DEVTOOLS__.dispatchEvent(
    new CustomEvent("register", { detail: { revision: "187" } }),
  );
typeof window < "u" &&
  (window.__THREE__
    ? Fe("WARNING: Multiple instances of Three.js being imported.")
    : (window.__THREE__ = "187"));
/**
 * @license
 * Copyright 2010-2026 Three.js Authors
 * SPDX-License-Identifier: MIT
 */ function no() {
  let i = null,
    e = !1,
    t = null,
    n = null;
  function r(s, a) {
    ((n = i.requestAnimationFrame(r)), t(s, a));
  }
  return {
    start: function () {
      e !== !0 &&
        t !== null &&
        i !== null &&
        ((n = i.requestAnimationFrame(r)), (e = !0));
    },
    stop: function () {
      (i !== null && i.cancelAnimationFrame(n), (e = !1));
    },
    setAnimationLoop: function (s) {
      t = s;
    },
    setContext: function (s) {
      i = s;
    },
  };
}
function Bl(i) {
  const e = new WeakMap();
  function t(o, c) {
    const l = o.array,
      u = o.usage,
      d = l.byteLength,
      h = i.createBuffer();
    (i.bindBuffer(c, h), i.bufferData(c, l, u), o.onUploadCallback());
    let f;
    if (l instanceof Float32Array) f = i.FLOAT;
    else if (typeof Float16Array < "u" && l instanceof Float16Array)
      f = i.HALF_FLOAT;
    else if (l instanceof Uint16Array)
      o.isFloat16BufferAttribute ? (f = i.HALF_FLOAT) : (f = i.UNSIGNED_SHORT);
    else if (l instanceof Int16Array) f = i.SHORT;
    else if (l instanceof Uint32Array) f = i.UNSIGNED_INT;
    else if (l instanceof Int32Array) f = i.INT;
    else if (l instanceof Int8Array) f = i.BYTE;
    else if (l instanceof Uint8Array) f = i.UNSIGNED_BYTE;
    else if (l instanceof Uint8ClampedArray) f = i.UNSIGNED_BYTE;
    else
      throw new Error(
        "THREE.WebGLAttributes: Unsupported buffer data format: " + l,
      );
    return {
      buffer: h,
      type: f,
      bytesPerElement: l.BYTES_PER_ELEMENT,
      version: o.version,
      size: d,
    };
  }
  function n(o, c, l) {
    const u = c.array,
      d = c.updateRanges;
    if ((i.bindBuffer(l, o), d.length === 0)) i.bufferSubData(l, 0, u);
    else {
      d.sort((f, _) => f.start - _.start);
      let h = 0;
      for (let f = 1; f < d.length; f++) {
        const _ = d[h],
          T = d[f];
        T.start <= _.start + _.count + 1
          ? (_.count = Math.max(_.count, T.start + T.count - _.start))
          : (++h, (d[h] = T));
      }
      d.length = h + 1;
      for (let f = 0, _ = d.length; f < _; f++) {
        const T = d[f];
        i.bufferSubData(l, T.start * u.BYTES_PER_ELEMENT, u, T.start, T.count);
      }
      c.clearUpdateRanges();
    }
    c.onUploadCallback();
  }
  function r(o) {
    return (o.isInterleavedBufferAttribute && (o = o.data), e.get(o));
  }
  function s(o) {
    o.isInterleavedBufferAttribute && (o = o.data);
    const c = e.get(o);
    c && (i.deleteBuffer(c.buffer), e.delete(o));
  }
  function a(o, c) {
    if (
      (o.isInterleavedBufferAttribute && (o = o.data), o.isGLBufferAttribute)
    ) {
      const u = e.get(o);
      (!u || u.version < o.version) &&
        e.set(o, {
          buffer: o.buffer,
          type: o.type,
          bytesPerElement: o.elementSize,
          version: o.version,
        });
      return;
    }
    const l = e.get(o);
    if (l === void 0) e.set(o, t(o, c));
    else if (l.version < o.version) {
      if (l.size !== o.array.byteLength)
        throw new Error(
          "THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.",
        );
      (n(l.buffer, o, c), (l.version = o.version));
    }
  }
  return { get: r, remove: s, update: a };
}
var Gl = `#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,
  zl = `#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,
  Hl = `#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,
  Vl = `#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,
  kl = `#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,
  Wl = `#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,
  Xl = `#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`,
  ql = `#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,
  Yl = `#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec4 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 );
	}
#endif`,
  Kl = `#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,
  Zl = `vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,
  Jl = `vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,
  $l = `float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,
  Ql = `#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,
  jl = `#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,
  ec = `#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,
  tc = `#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,
  nc = `#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,
  ic = `#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,
  rc = `#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`,
  sc = `#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`,
  ac = `#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`,
  oc = `#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec4( 1.0 );
#endif
#ifdef USE_COLOR_ALPHA
	vColor *= color;
#elif defined( USE_COLOR )
	vColor.rgb *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.rgb *= instanceColor.rgb;
#endif
#ifdef USE_BATCHING_COLOR
	vColor *= getBatchingColor( getIndirectIndex( gl_DrawID ) );
#endif`,
  lc = `#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
#define inverseTransformDirection transformDirectionByInverseViewMatrix
vec3 transformNormalByInverseViewMatrix( in vec3 normal, in mat4 viewMatrix ) {
	return normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
}
vec3 transformDirectionByInverseViewMatrix( in vec3 dir, in mat4 viewMatrix ) {
	return normalize( ( vec4( dir, 0.0 ) * viewMatrix ).xyz );
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,
  cc = `vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
#endif`,
  uc = `#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,
  hc = `#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,
  fc = `#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,
  dc = `#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,
  pc = "gl_FragColor = linearToOutputTexel( gl_FragColor );",
  mc = `vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,
  gc = `#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * reflectVec );
		#ifdef ENVMAP_BLENDING_MULTIPLY
			outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_MIX )
			outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_ADD )
			outgoingLight += envColor.xyz * specularStrength * reflectivity;
		#endif
	#endif
#endif`,
  _c = `#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	uniform samplerCube envMap;
	#ifdef ENVMAP_TYPE_PMREM
		float roughnessToMip( const in float roughness ) {
			float r = clamp( roughness, 0.0, 1.0 );
			return ENVMAP_MAX_LOD * r * ( 2.0 - r );
		}
	#endif
#endif`,
  xc = `#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,
  vc = `#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,
  Mc = `#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,
  Sc = `#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,
  Ec = `#ifdef USE_FOG
	varying float vFogDepth;
#endif`,
  yc = `#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,
  Tc = `#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,
  Ac = `#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,
  bc = `#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,
  Rc = `LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,
  wc = `varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,
  Cc = `uniform bool receiveShadow;
uniform vec3 ambientLightColor;
#if defined( USE_LIGHT_PROBES )
	uniform vec3 lightProbe[ 9 ];
#endif
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_SUN_LIGHTS > 0
	struct SunLight {
		vec3 direction;
		vec3 color;
	};
	uniform SunLight sunLights[ NUM_SUN_LIGHTS ];
	void getSunLightInfo( const in SunLight sunLight, out IncidentLight light ) {
		light.color = sunLight.color;
		light.direction = sunLight.direction;
		light.visible = true;
	}
#endif
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif
#include <lightprobes_pars_fragment>`,
  Pc = `#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * worldNormal, ENVMAP_MAX_LOD );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, pow4( roughness ) ) );
			reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_RETROREFLECTION
		vec3 getIBLRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 retroVec = normalize( mix( viewDir, normal, pow4( roughness ) ) );
				retroVec = transformDirectionByInverseViewMatrix( retroVec, viewMatrix );
				vec4 envMapColor = textureLod( envMap, envMapRotation * retroVec, roughnessToMip( roughness ) );
				return envMapColor.rgb * envMapIntensity;
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
		#ifdef USE_RETROREFLECTION
			vec3 getIBLAnisotropyRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
				#ifdef ENVMAP_TYPE_PMREM
					vec3 bentNormal = cross( bitangent, viewDir );
					bentNormal = normalize( cross( bentNormal, bitangent ) );
					bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
					return getIBLRetroRadiance( viewDir, bentNormal, roughness );
				#else
					return vec3( 0.0 );
				#endif
			}
		#endif
	#endif
#endif`,
  Lc = `ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,
  Dc = `varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,
  Nc = `BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,
  Ic = `varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,
  Uc = `PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.diffuseContribution = diffuseColor.rgb * ( 1.0 - metalnessFactor );
material.metalness = metalnessFactor;
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.045 );
material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef USE_DIFFUSE_ROUGHNESS
	float diffuseRoughnessFactor = diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		diffuseRoughnessFactor *= texture2D( diffuseRoughnessMap, vDiffuseRoughnessMapUv ).r;
	#endif
	material.diffuseRoughness = saturate( diffuseRoughnessFactor );
#endif
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor;
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = vec3( 0.04 );
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.045 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_RETROREFLECTION
	material.retroreflectivity = retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.0001, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,
  Fc = `uniform sampler2D dfgLUT;
struct PhysicalMaterial {
	vec3 diffuseColor;
	vec3 diffuseContribution;
	vec3 specularColor;
	vec3 specularColorBlended;
	float roughness;
	float metalness;
	float specularF90;
	float dispersion;
	vec2 dfg;
	vec3 multiScatteringCompensation;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float diffuseRoughness;
	#endif
	#ifdef USE_RETROREFLECTION
		float retroreflectivity;
	#endif
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0Dielectric;
		vec3 iridescenceF0Metallic;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
#ifdef USE_DIFFUSE_ROUGHNESS
	const float EON_EPSILON = 1e-7;
	float FON_DirectionalAlbedo( const in float mu, const in float roughness, const in float A ) {
		float muComp = 1.0 - mu;
		float gOverPi = muComp * ( 0.0571085289 + muComp * ( 0.491881867 + muComp * ( - 0.332181442 + muComp * 0.0714429953 ) ) );
		return A * ( 1.0 + roughness * gOverPi );
	}
	vec3 BRDF_EON( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 diffuseColor, const in float roughness ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return BRDF_Lambert( rho );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float s = dot( lightDir, viewDir ) - dotNL * dotNV;
		float sOverT = ( s > 0.0 ) ? s / max( max( dotNL, dotNV ), EON_EPSILON ) : s;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		vec3 singleScatter = rho * RECIPROCAL_PI * A * ( 1.0 + roughness * sOverT );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		float albedoV = FON_DirectionalAlbedo( dotNV, roughness, A );
		float albedoL = FON_DirectionalAlbedo( dotNL, roughness, A );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		vec3 multiScatter = rhoMultiScatter * RECIPROCAL_PI
			* max( EON_EPSILON, 1.0 - albedoV )
			* max( EON_EPSILON, 1.0 - albedoL )
			/ max( EON_EPSILON, 1.0 - averageAlbedo );
		return singleScatter + multiScatter;
	}
	vec3 EON_DirectionalAlbedo( const in vec3 diffuseColor, const in float roughness, const in float dotNV ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return rho;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		float directionalAlbedo = FON_DirectionalAlbedo( dotNV, roughness, A );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		return rho * directionalAlbedo + rhoMultiScatter * ( 1.0 - directionalAlbedo );
	}
#endif
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		return 0.5 / max( gv + gl, EPSILON );
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = max( material.clearcoatRoughness, 0.045 );
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColorBlended;
	float f90 = material.specularF90;
	float roughness = max( material.roughness, 0.045 );
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float alphaT = max( material.alphaT, alpha );
		float V = V_GGX_SmithCorrelated_Anisotropic( alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transpose( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float rInv = 1.0 / ( roughness + 0.1 );
	float a = -1.9362 + 1.0678 * roughness + 0.4573 * r2 - 0.8469 * rInv;
	float b = -0.6014 + 0.5538 * roughness - 0.4670 * r2 - 0.1255 * rInv;
	float DG = exp( a * dotNV + b );
	return saturate( DG );
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	vec2 fab = texture2D( dfgLUT, vec2( roughness, dotNV ) ).rg;
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec2 fab, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec2 fab, const in vec3 specularColor, const in float specularF90, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColorBlended * t2.x + ( material.specularF90 - material.specularColorBlended ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseContribution * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
		#ifdef USE_CLEARCOAT
			vec3 Ncc = geometryClearcoatNormal;
			vec2 uvClearcoat = LTC_Uv( Ncc, viewDir, material.clearcoatRoughness );
			vec4 t1Clearcoat = texture2D( ltc_1, uvClearcoat );
			vec4 t2Clearcoat = texture2D( ltc_2, uvClearcoat );
			mat3 mInvClearcoat = mat3(
				vec3( t1Clearcoat.x, 0, t1Clearcoat.y ),
				vec3(             0, 1,             0 ),
				vec3( t1Clearcoat.z, 0, t1Clearcoat.w )
			);
			vec3 fresnelClearcoat = material.clearcoatF0 * t2Clearcoat.x + ( material.clearcoatF90 - material.clearcoatF0 ) * t2Clearcoat.y;
			clearcoatSpecularDirect += lightColor * fresnelClearcoat * LTC_Evaluate( Ncc, viewDir, position, mInvClearcoat, rectCoords );
		#endif
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
 
 		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
 
 		float sheenAlbedoV = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
 		float sheenAlbedoL = IBLSheenBRDF( geometryNormal, directLight.direction, material.sheenRoughness );
 
 		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * max( sheenAlbedoV, sheenAlbedoL );
 
 		irradiance *= sheenEnergyComp;
 
 	#endif
	vec3 specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	#ifdef USE_RETROREFLECTION
		vec3 retroViewDir = reflect( - geometryViewDir, geometryNormal );
		vec3 retroSpecularBRDF = BRDF_GGX( directLight.direction, retroViewDir, geometryNormal, material );
		specularBRDF = mix( specularBRDF, retroSpecularBRDF, saturate( material.retroreflectivity ) );
	#endif
	reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;
	vec3 halfDir = normalize( directLight.direction + geometryViewDir );
	float dotVH = saturate( dot( geometryViewDir, halfDir ) );
	vec3 F = F_Schlick( material.specularColor, material.specularF90, dotVH );
	#ifdef USE_RETROREFLECTION
		vec3 retroHalfDir = normalize( directLight.direction + retroViewDir );
		float dotRetroVH = saturate( dot( retroViewDir, retroHalfDir ) );
		vec3 retroF = F_Schlick( material.specularColor, material.specularF90, dotRetroVH );
		F = mix( F, retroF, saturate( material.retroreflectivity ) );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		vec3 diffuseBRDF = BRDF_EON( directLight.direction, geometryViewDir, geometryNormal, material.diffuseColor, material.diffuseRoughness ) * ( 1.0 - material.metalness );
	#else
		vec3 diffuseBRDF = BRDF_Lambert( material.diffuseContribution );
	#endif
	reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScattering, multiScattering );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScattering, multiScattering );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuseAlbedo = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness );
		vec3 diffuse = irradiance * RECIPROCAL_PI * diffuseAlbedo * ( 1.0 - singleScattering - multiScattering );
	#else
		vec3 diffuse = irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - singleScattering - multiScattering );
	#endif
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		sheenSpecularIndirect += irradiance * material.sheenColor * sheenAlbedo * RECIPROCAL_PI;
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		diffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectDiffuse += diffuse;
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness ) * RECIPROCAL_PI;
 	#endif
	vec3 singleScatteringDielectric = vec3( 0.0 );
	vec3 multiScatteringDielectric = vec3( 0.0 );
	vec3 singleScatteringMetallic = vec3( 0.0 );
	vec3 multiScatteringMetallic = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscatteringIridescence( material.dfg, material.diffuseColor, material.specularF90, material.iridescence, material.iridescenceF0Metallic, singleScatteringMetallic, multiScatteringMetallic );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscattering( material.dfg, material.diffuseColor, material.specularF90, singleScatteringMetallic, multiScatteringMetallic );
	#endif
	vec3 singleScattering = mix( singleScatteringDielectric, singleScatteringMetallic, material.metalness );
	vec3 multiScattering = mix( multiScatteringDielectric, multiScatteringMetallic, material.metalness );
	vec3 totalScatteringDielectric = singleScatteringDielectric + multiScatteringDielectric;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuse = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness ) * ( 1.0 - totalScatteringDielectric );
	#else
		vec3 diffuse = material.diffuseContribution * ( 1.0 - totalScatteringDielectric );
	#endif
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	vec3 indirectSpecular = radiance * singleScattering;
	indirectSpecular += multiScattering * cosineWeightedIrradiance;
	vec3 indirectDiffuse = diffuse * cosineWeightedIrradiance;
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		indirectSpecular *= sheenEnergyComp;
		indirectDiffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectSpecular += indirectSpecular;
	reflectedLight.indirectDiffuse += indirectDiffuse;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`,
  Oc = `
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		vec3 iridescenceFresnelDielectric = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		vec3 iridescenceFresnelMetallic = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.diffuseColor );
		material.iridescenceFresnel = mix( iridescenceFresnelDielectric, iridescenceFresnelMetallic, material.metalness );
		material.iridescenceF0Dielectric = Schlick_to_F0( iridescenceFresnelDielectric, 1.0, dotNVi );
		material.iridescenceF0Metallic = Schlick_to_F0( iridescenceFresnelMetallic, 1.0, dotNVi );
	}
#endif
#ifdef STANDARD
	float dotNVms = saturate( dot( geometryNormal, geometryViewDir ) );
	material.dfg = texture2D( dfgLUT, vec2( material.roughness, dotNVms ) ).rg;
	#if ( NUM_SUN_LIGHTS > 0 || NUM_DIR_LIGHTS > 0 || NUM_POINT_LIGHTS > 0 || NUM_SPOT_LIGHTS > 0 )
		float EssMs = material.dfg.x + material.dfg.y;
		material.multiScatteringCompensation = 1.0 + material.specularColorBlended * ( 1.0 / EssMs - 1.0 );
	#endif
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SUN_LIGHTS > 0 ) && defined( RE_Direct )
	SunLight sunLight;
	#if defined( USE_SHADOWMAP ) && NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHTS; i ++ ) {
		sunLight = sunLights[ i ];
		getSunLightInfo( sunLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SUN_LIGHT_SHADOWS )
		sunLightShadow = sunLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getSunShadow( sunShadowMap[ i ], sunLightShadow, UNROLLED_LOOP_INDEX ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if defined( USE_LIGHT_PROBES )
		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );
	#endif
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_LIGHT_PROBE_GRIDS > 0
		vec3 probeWorldPos = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
		vec3 probeWorldNormal = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
		int probeGrid = - 1;
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( isInsideLightProbeGrid( probeWorldPos, probeWorldNormal, probesMin[ i ], probesMax[ i ], probesResolution[ i ] ) ) probeGrid = UNROLLED_LOOP_INDEX;
		}
		#pragma unroll_loop_end
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( probeGrid == UNROLLED_LOOP_INDEX ) irradiance += getLightProbeGridIrradiance( probesSH[ i ], probesMin[ i ], probesMax[ i ], probesResolution[ i ], probeWorldPos, probeWorldNormal );
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,
  Bc = `#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
		#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )
			iblIrradiance += getIBLIrradiance( geometryNormal );
		#endif
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 iblRadiance = getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_RETROREFLECTION
		#ifdef USE_ANISOTROPY
			vec3 retroIBLRadiance = getIBLAnisotropyRetroRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
		#else
			vec3 retroIBLRadiance = getIBLRetroRadiance( geometryViewDir, geometryNormal, material.roughness );
		#endif
		iblRadiance = mix( iblRadiance, retroIBLRadiance, saturate( material.retroreflectivity ) );
	#endif
	radiance += iblRadiance;
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,
  Gc = `#if defined( RE_IndirectDiffuse )
	#if defined( LAMBERT ) || defined( PHONG )
		irradiance += iblIrradiance;
	#endif
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,
  zc = `#if NUM_LIGHT_PROBE_GRIDS > 0
uniform highp sampler3D probesSH[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMin[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMax[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesResolution[ NUM_LIGHT_PROBE_GRIDS ];
bool isInsideLightProbeGrid( vec3 worldPos, vec3 worldNormal, vec3 probesMin, vec3 probesMax, vec3 probesResolution ) {
	vec3 spacing = ( probesMax - probesMin ) / probesResolution;
	vec3 samplePos = worldPos + worldNormal * spacing * 0.5;
	vec3 margin = spacing * 0.01;
	return all( greaterThanEqual( samplePos, probesMin - margin ) ) && all( lessThanEqual( samplePos, probesMax + margin ) );
}
vec3 getLightProbeGridIrradiance( highp sampler3D probesSH, vec3 probesMin, vec3 probesMax, vec3 probesResolution, vec3 worldPos, vec3 worldNormal ) {
	vec3 res = probesResolution;
	vec3 gridRange = probesMax - probesMin;
	vec3 probeSpacing = gridRange / res;
	vec3 samplePos = worldPos + worldNormal * probeSpacing * 0.5;
	vec3 uvw = clamp( ( samplePos - probesMin ) / gridRange, 0.5 / res, 1.0 - 0.5 / res );
	float nz          = res.z;
	float paddedSlices = nz + 2.0;
	float atlasDepth  = 7.0 * paddedSlices;
	float uvZBase     = uvw.z * nz + 1.0;
	vec4 s0 = texture( probesSH, vec3( uvw.xy, ( uvZBase                       ) / atlasDepth ) );
	vec4 s1 = texture( probesSH, vec3( uvw.xy, ( uvZBase +       paddedSlices   ) / atlasDepth ) );
	vec4 s2 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 2.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s3 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 3.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s4 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 4.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s5 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 5.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s6 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 6.0 * paddedSlices   ) / atlasDepth ) );
	vec3 c0 = s0.xyz;
	vec3 c1 = vec3( s0.w, s1.xy );
	vec3 c2 = vec3( s1.zw, s2.x );
	vec3 c3 = s2.yzw;
	vec3 c4 = s3.xyz;
	vec3 c5 = vec3( s3.w, s4.xy );
	vec3 c6 = vec3( s4.zw, s5.x );
	vec3 c7 = s5.yzw;
	vec3 c8 = s6.xyz;
	float x = worldNormal.x, y = worldNormal.y, z = worldNormal.z;
	vec3 result = c0 * 0.886227;
	result += c1 * 2.0 * 0.511664 * y;
	result += c2 * 2.0 * 0.511664 * z;
	result += c3 * 2.0 * 0.511664 * x;
	result += c4 * 2.0 * 0.429043 * x * y;
	result += c5 * 2.0 * 0.429043 * y * z;
	result += c6 * ( 0.743125 * z * z - 0.247708 );
	result += c7 * 2.0 * 0.429043 * x * z;
	result += c8 * 0.429043 * ( x * x - y * y );
	return max( result, vec3( 0.0 ) );
}
#endif`,
  Hc = `#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,
  Vc = `#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,
  kc = `#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,
  Wc = `#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,
  Xc = `#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,
  qc = `#ifdef USE_MAP
	uniform sampler2D map;
#endif`,
  Yc = `#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,
  Kc = `#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,
  Zc = `float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,
  Jc = `#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,
  $c = `#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,
  Qc = `#if defined( USE_MORPHCOLORS )
	#if defined( USE_COLOR_ALPHA )
		vColor *= morphTargetBaseInfluence;
	#elif defined( USE_COLOR )
		vColor.rgb *= morphTargetBaseInfluence;
	#endif
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor.rgb += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,
  jc = `#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,
  eu = `#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,
  tu = `#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,
  nu = `float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#ifdef DOUBLE_SIDED
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#ifdef DOUBLE_SIDED
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,
  iu = `#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#if defined( USE_PACKED_NORMALMAP )
		mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
	#endif
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,
  ru = `#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,
  su = `#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,
  au = `#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`,
  ou = `#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,
  lu = `#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,
  cu = `#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,
  uu = `#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,
  hu = `#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,
  fu = `#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,
  du = `vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	#ifdef USE_REVERSED_DEPTH_BUFFER
	
		return depth * ( far - near ) - far;
	#else
		return depth * ( near - far ) - near;
	#endif
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	
	#ifdef USE_REVERSED_DEPTH_BUFFER
		return ( near * far ) / ( ( near - far ) * depth - near );
	#else
		return ( near * far ) / ( ( far - near ) * depth - far );
	#endif
}`,
  pu = `#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,
  mu = `vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,
  gu = `#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,
  _u = `#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,
  xu = `float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,
  vu = `#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,
  Mu = `#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		#define SUN_LIGHT_CASCADES 2
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#else
			uniform sampler2D sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#endif
		uniform mat4 sunShadowMatrix[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		uniform vec4 sunShadowCascade[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
		struct SunLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SunLightShadow sunLightShadows[ NUM_SUN_LIGHT_SHADOWS ];
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#else
			uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#endif
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#else
			uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#endif
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform samplerCubeShadow pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#elif defined( SHADOWMAP_TYPE_BASIC )
			uniform samplerCube pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#endif
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float interleavedGradientNoise( vec2 position ) {
			return fract( 52.9829189 * fract( dot( position, vec2( 0.06711056, 0.00583715 ) ) ) );
		}
		vec2 vogelDiskSample( int sampleIndex, int samplesCount, float phi ) {
			const float goldenAngle = 2.399963229728653;
			float r = sqrt( ( float( sampleIndex ) + 0.5 ) / float( samplesCount ) );
			float theta = float( sampleIndex ) * goldenAngle + phi;
			return vec2( cos( theta ), sin( theta ) ) * r;
		}
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				vec2 radius = shadowRadius * texelSize;
				float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
				shadow = (
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 1, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 3, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 4, 5, phi ) * radius, shadowCoord.z ) )
				) * 0.2;
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#elif defined( SHADOWMAP_TYPE_VSM )
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 distribution = texture2D( shadowMap, shadowCoord.xy ).rg;
				float mean = distribution.x;
				float variance = distribution.y * distribution.y;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					float hard_shadow = step( mean, shadowCoord.z );
				#else
					float hard_shadow = step( shadowCoord.z, mean );
				#endif
				
				if ( hard_shadow == 1.0 ) {
					shadow = 1.0;
				} else {
					variance = max( variance, 0.0000001 );
					float d = shadowCoord.z - mean;
					float p_max = variance / ( variance + d * d );
					p_max = clamp( ( p_max - 0.3 ) / 0.65, 0.0, 1.0 );
					shadow = max( hard_shadow, p_max );
				}
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#else
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				float depth = texture2D( shadowMap, shadowCoord.xy ).r;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					shadow = step( depth, shadowCoord.z );
				#else
					shadow = step( shadowCoord.z, depth );
				#endif
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#endif
	#if NUM_SUN_LIGHT_SHADOWS > 0
		float getSunShadow(
			#if defined( SHADOWMAP_TYPE_PCF )
				sampler2DShadow shadowMap,
			#else
				sampler2D shadowMap,
			#endif
			SunLightShadow sunLightShadow,
			int shadowIndex
		) {
			vec4 shadowWorldPosition = vec4( vSunShadowWorldPosition.xyz + vSunShadowWorldNormal * sunLightShadow.shadowNormalBias, 1.0 );
			float viewDepth = vSunShadowWorldPosition.w;
			int cascadeOffset = shadowIndex * SUN_LIGHT_CASCADES;
			float shadow = 1.0;
			for ( int i = SUN_LIGHT_CASCADES - 1; i >= 0; i -- ) {
				vec4 cascade = sunShadowCascade[ cascadeOffset + i ];
				if ( viewDepth >= cascade.x && viewDepth < cascade.y ) {
					float cascadeShadow = getShadow(
						shadowMap,
						sunLightShadow.shadowMapSize,
						sunLightShadow.shadowIntensity,
						sunLightShadow.shadowBias,
						sunLightShadow.shadowRadius,
						sunShadowMatrix[ cascadeOffset + i ] * shadowWorldPosition
					);
					shadow = mix( cascadeShadow, shadow, smoothstep( cascade.z, cascade.y, viewDepth ) );
				}
			}
			return shadow;
		}
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	#if defined( SHADOWMAP_TYPE_PCF )
	float getPointShadow( samplerCubeShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 bd3D = normalize( lightToPosition );
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float lightDistance = length( lightToPosition );
			float depthRange = shadowCameraFar - shadowCameraNear;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				float depthA = - shadowCameraNear / depthRange - shadowBias;
				float depthB = shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#else
				float depthA = shadowCameraFar / depthRange + shadowBias;
				float depthB = - shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#endif
			float texelSize = shadowRadius / shadowMapSize.x;
			vec3 absDir = abs( bd3D );
			vec3 tangent = absDir.x > absDir.z ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 );
			tangent = normalize( cross( bd3D, tangent ) );
			vec3 bitangent = cross( bd3D, tangent );
			float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
			shadow = 0.0;
			for ( int i = 0; i < 5; i ++ ) {
				vec2 offset = vogelDiskSample( i, 5, phi );
				vec3 direction = bd3D + ( tangent * offset.x + bitangent * offset.y ) * texelSize;
				vec3 absDirection = abs( direction );
				float dp = depthA + depthB / max( max( absDirection.x, absDirection.y ), absDirection.z );
				shadow += texture( shadowMap, vec4( direction, dp ) );
			}
			shadow *= 0.2;
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#elif defined( SHADOWMAP_TYPE_BASIC )
	float getPointShadow( samplerCube shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float dp = ( shadowCameraFar * ( viewSpaceZ - shadowCameraNear ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			float depth = textureCube( shadowMap, bd3D ).r;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				depth = 1.0 - depth;
			#endif
			shadow = step( dp, depth );
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#endif
	#endif
#endif`,
  Su = `#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,
  Eu = `#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SUN_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	#ifdef HAS_NORMAL
		vec3 shadowWorldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
	#else
		vec3 shadowWorldNormal = vec3( 0.0 );
	#endif
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_SUN_LIGHT_SHADOWS > 0
		vSunShadowWorldPosition = vec4( worldPosition.xyz, - mvPosition.z );
		vSunShadowWorldNormal = shadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,
  yu = `float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHT_SHADOWS; i ++ ) {
		sunLight = sunLightShadows[ i ];
		shadow *= receiveShadow ? getSunShadow( sunShadowMap[ i ], sunLight, UNROLLED_LOOP_INDEX ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0 && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,
  Tu = `#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,
  Au = `#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,
  bu = `#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,
  Ru = `#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,
  wu = `float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,
  Cu = `#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,
  Pu = `#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,
  Lu = `#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,
  Du = `#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseContribution, material.specularColorBlended, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,
  Nu = `#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,
  Iu = `#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,
  Uu = `#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	uniform mat3 diffuseRoughnessMapTransform;
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,
  Fu = `#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	vDiffuseRoughnessMapUv = ( diffuseRoughnessMapTransform * vec3( DIFFUSE_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,
  Ou = `#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`;
const Bu = `varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,
  Gu = `uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,
  zu = `varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,
  Hu = `uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <envmap_common_pars_fragment>
void main() {
	#ifdef ENVMAP_TYPE_PMREM
		vec4 texColor = textureLod( envMap, backgroundRotation * vWorldDirection, roughnessToMip( backgroundBlurriness ) );
	#else
		vec4 texColor = textureCube( envMap, backgroundRotation * vWorldDirection );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,
  Vu = `varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,
  ku = `uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,
  Wu = `#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,
  Xu = `#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,
  qu = `#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,
  Yu = `#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = vec4( dist, 0.0, 0.0, 1.0 );
}`,
  Ku = `varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,
  Zu = `uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,
  Ju = `uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,
  $u = `uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,
  Qu = `#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,
  ju = `uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,
  eh = `#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,
  th = `#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,
  nh = `#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,
  ih = `#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,
  rh = `#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,
  sh = `#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( normalize( normal ) * 0.5 + 0.5, diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,
  ah = `#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,
  oh = `#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,
  lh = `#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,
  ch = `#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DIFFUSE_ROUGHNESS
	uniform float diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		uniform sampler2D diffuseRoughnessMap;
	#endif
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_RETROREFLECTION
	uniform float retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
 
		outgoingLight = outgoingLight + sheenSpecularDirect + sheenSpecularIndirect;
 
 	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,
  uh = `#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,
  hh = `#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,
  fh = `uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,
  dh = `uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,
  ph = `#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,
  mh = `uniform vec3 color;
uniform float opacity;
#include <common>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,
  gh = `uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,
  _h = `uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,
  Ke = {
    alphahash_fragment: Gl,
    alphahash_pars_fragment: zl,
    alphamap_fragment: Hl,
    alphamap_pars_fragment: Vl,
    alphatest_fragment: kl,
    alphatest_pars_fragment: Wl,
    aomap_fragment: Xl,
    aomap_pars_fragment: ql,
    batching_pars_vertex: Yl,
    batching_vertex: Kl,
    begin_vertex: Zl,
    beginnormal_vertex: Jl,
    bsdfs: $l,
    iridescence_fragment: Ql,
    bumpmap_pars_fragment: jl,
    clipping_planes_fragment: ec,
    clipping_planes_pars_fragment: tc,
    clipping_planes_pars_vertex: nc,
    clipping_planes_vertex: ic,
    color_fragment: rc,
    color_pars_fragment: sc,
    color_pars_vertex: ac,
    color_vertex: oc,
    common: lc,
    defaultnormal_vertex: cc,
    displacementmap_pars_vertex: uc,
    displacementmap_vertex: hc,
    emissivemap_fragment: fc,
    emissivemap_pars_fragment: dc,
    colorspace_fragment: pc,
    colorspace_pars_fragment: mc,
    envmap_fragment: gc,
    envmap_common_pars_fragment: _c,
    envmap_pars_fragment: xc,
    envmap_pars_vertex: vc,
    envmap_physical_pars_fragment: Pc,
    envmap_vertex: Mc,
    fog_vertex: Sc,
    fog_pars_vertex: Ec,
    fog_fragment: yc,
    fog_pars_fragment: Tc,
    gradientmap_pars_fragment: Ac,
    lightmap_pars_fragment: bc,
    lights_lambert_fragment: Rc,
    lights_lambert_pars_fragment: wc,
    lights_pars_begin: Cc,
    lights_toon_fragment: Lc,
    lights_toon_pars_fragment: Dc,
    lights_phong_fragment: Nc,
    lights_phong_pars_fragment: Ic,
    lights_physical_fragment: Uc,
    lights_physical_pars_fragment: Fc,
    lights_fragment_begin: Oc,
    lights_fragment_maps: Bc,
    lights_fragment_end: Gc,
    lightprobes_pars_fragment: zc,
    logdepthbuf_fragment: Hc,
    logdepthbuf_pars_fragment: Vc,
    logdepthbuf_pars_vertex: kc,
    logdepthbuf_vertex: Wc,
    map_fragment: Xc,
    map_pars_fragment: qc,
    map_particle_fragment: Yc,
    map_particle_pars_fragment: Kc,
    metalnessmap_fragment: Zc,
    metalnessmap_pars_fragment: Jc,
    morphinstance_vertex: $c,
    morphcolor_vertex: Qc,
    morphnormal_vertex: jc,
    morphtarget_pars_vertex: eu,
    morphtarget_vertex: tu,
    normal_fragment_begin: nu,
    normal_fragment_maps: iu,
    normal_pars_fragment: ru,
    normal_pars_vertex: su,
    normal_vertex: au,
    normalmap_pars_fragment: ou,
    clearcoat_normal_fragment_begin: lu,
    clearcoat_normal_fragment_maps: cu,
    clearcoat_pars_fragment: uu,
    iridescence_pars_fragment: hu,
    opaque_fragment: fu,
    packing: du,
    premultiplied_alpha_fragment: pu,
    project_vertex: mu,
    dithering_fragment: gu,
    dithering_pars_fragment: _u,
    roughnessmap_fragment: xu,
    roughnessmap_pars_fragment: vu,
    shadowmap_pars_fragment: Mu,
    shadowmap_pars_vertex: Su,
    shadowmap_vertex: Eu,
    shadowmask_pars_fragment: yu,
    skinbase_vertex: Tu,
    skinning_pars_vertex: Au,
    skinning_vertex: bu,
    skinnormal_vertex: Ru,
    specularmap_fragment: wu,
    specularmap_pars_fragment: Cu,
    tonemapping_fragment: Pu,
    tonemapping_pars_fragment: Lu,
    transmission_fragment: Du,
    transmission_pars_fragment: Nu,
    uv_pars_fragment: Iu,
    uv_pars_vertex: Uu,
    uv_vertex: Fu,
    worldpos_vertex: Ou,
    background_vert: Bu,
    background_frag: Gu,
    backgroundCube_vert: zu,
    backgroundCube_frag: Hu,
    cube_vert: Vu,
    cube_frag: ku,
    depth_vert: Wu,
    depth_frag: Xu,
    distance_vert: qu,
    distance_frag: Yu,
    equirect_vert: Ku,
    equirect_frag: Zu,
    linedashed_vert: Ju,
    linedashed_frag: $u,
    meshbasic_vert: Qu,
    meshbasic_frag: ju,
    meshlambert_vert: eh,
    meshlambert_frag: th,
    meshmatcap_vert: nh,
    meshmatcap_frag: ih,
    meshnormal_vert: rh,
    meshnormal_frag: sh,
    meshphong_vert: ah,
    meshphong_frag: oh,
    meshphysical_vert: lh,
    meshphysical_frag: ch,
    meshtoon_vert: uh,
    meshtoon_frag: hh,
    points_vert: fh,
    points_frag: dh,
    shadow_vert: ph,
    shadow_frag: mh,
    sprite_vert: gh,
    sprite_frag: _h,
  },
  Ee = {
    common: {
      diffuse: { value: new We(16777215) },
      opacity: { value: 1 },
      map: { value: null },
      mapTransform: { value: new ze() },
      alphaMap: { value: null },
      alphaMapTransform: { value: new ze() },
      alphaTest: { value: 0 },
    },
    specularmap: {
      specularMap: { value: null },
      specularMapTransform: { value: new ze() },
    },
    envmap: {
      envMap: { value: null },
      envMapRotation: { value: new ze() },
      reflectivity: { value: 1 },
      ior: { value: 1.5 },
      refractionRatio: { value: 0.98 },
      dfgLUT: { value: null },
    },
    aomap: {
      aoMap: { value: null },
      aoMapIntensity: { value: 1 },
      aoMapTransform: { value: new ze() },
    },
    lightmap: {
      lightMap: { value: null },
      lightMapIntensity: { value: 1 },
      lightMapTransform: { value: new ze() },
    },
    bumpmap: {
      bumpMap: { value: null },
      bumpMapTransform: { value: new ze() },
      bumpScale: { value: 1 },
    },
    normalmap: {
      normalMap: { value: null },
      normalMapTransform: { value: new ze() },
      normalScale: { value: new Pe(1, 1) },
    },
    displacementmap: {
      displacementMap: { value: null },
      displacementMapTransform: { value: new ze() },
      displacementScale: { value: 1 },
      displacementBias: { value: 0 },
    },
    emissivemap: {
      emissiveMap: { value: null },
      emissiveMapTransform: { value: new ze() },
    },
    metalnessmap: {
      metalnessMap: { value: null },
      metalnessMapTransform: { value: new ze() },
    },
    roughnessmap: {
      roughnessMap: { value: null },
      roughnessMapTransform: { value: new ze() },
    },
    gradientmap: { gradientMap: { value: null } },
    fog: {
      fogDensity: { value: 25e-5 },
      fogNear: { value: 1 },
      fogFar: { value: 2e3 },
      fogColor: { value: new We(16777215) },
    },
    lights: {
      ambientLightColor: { value: [] },
      lightProbe: { value: [] },
      sunLights: { value: [], properties: { direction: {}, color: {} } },
      sunLightShadows: {
        value: [],
        properties: {
          shadowIntensity: 1,
          shadowBias: {},
          shadowNormalBias: {},
          shadowRadius: {},
          shadowMapSize: {},
        },
      },
      sunShadowMatrix: { value: [] },
      sunShadowCascade: { value: [] },
      directionalLights: {
        value: [],
        properties: { direction: {}, color: {} },
      },
      directionalLightShadows: {
        value: [],
        properties: {
          shadowIntensity: 1,
          shadowBias: {},
          shadowNormalBias: {},
          shadowRadius: {},
          shadowMapSize: {},
        },
      },
      directionalShadowMatrix: { value: [] },
      spotLights: {
        value: [],
        properties: {
          color: {},
          position: {},
          direction: {},
          distance: {},
          coneCos: {},
          penumbraCos: {},
          decay: {},
        },
      },
      spotLightShadows: {
        value: [],
        properties: {
          shadowIntensity: 1,
          shadowBias: {},
          shadowNormalBias: {},
          shadowRadius: {},
          shadowMapSize: {},
        },
      },
      spotLightMap: { value: [] },
      spotLightMatrix: { value: [] },
      pointLights: {
        value: [],
        properties: { color: {}, position: {}, decay: {}, distance: {} },
      },
      pointLightShadows: {
        value: [],
        properties: {
          shadowIntensity: 1,
          shadowBias: {},
          shadowNormalBias: {},
          shadowRadius: {},
          shadowMapSize: {},
          shadowCameraNear: {},
          shadowCameraFar: {},
        },
      },
      pointShadowMatrix: { value: [] },
      hemisphereLights: {
        value: [],
        properties: { direction: {}, skyColor: {}, groundColor: {} },
      },
      rectAreaLights: {
        value: [],
        properties: { color: {}, position: {}, width: {}, height: {} },
      },
      ltc_1: { value: null },
      ltc_2: { value: null },
      probesSH: { value: [] },
      probesMin: { value: [] },
      probesMax: { value: [] },
      probesResolution: { value: [] },
    },
    points: {
      diffuse: { value: new We(16777215) },
      opacity: { value: 1 },
      size: { value: 1 },
      scale: { value: 1 },
      map: { value: null },
      alphaMap: { value: null },
      alphaMapTransform: { value: new ze() },
      alphaTest: { value: 0 },
      uvTransform: { value: new ze() },
    },
    sprite: {
      diffuse: { value: new We(16777215) },
      opacity: { value: 1 },
      center: { value: new Pe(0.5, 0.5) },
      rotation: { value: 0 },
      map: { value: null },
      mapTransform: { value: new ze() },
      alphaMap: { value: null },
      alphaMapTransform: { value: new ze() },
      alphaTest: { value: 0 },
    },
  },
  mn = {
    basic: {
      uniforms: zt([
        Ee.common,
        Ee.specularmap,
        Ee.envmap,
        Ee.aomap,
        Ee.lightmap,
        Ee.fog,
      ]),
      vertexShader: Ke.meshbasic_vert,
      fragmentShader: Ke.meshbasic_frag,
    },
    lambert: {
      uniforms: zt([
        Ee.common,
        Ee.specularmap,
        Ee.envmap,
        Ee.aomap,
        Ee.lightmap,
        Ee.emissivemap,
        Ee.bumpmap,
        Ee.normalmap,
        Ee.displacementmap,
        Ee.fog,
        Ee.lights,
        { emissive: { value: new We(0) }, envMapIntensity: { value: 1 } },
      ]),
      vertexShader: Ke.meshlambert_vert,
      fragmentShader: Ke.meshlambert_frag,
    },
    phong: {
      uniforms: zt([
        Ee.common,
        Ee.specularmap,
        Ee.envmap,
        Ee.aomap,
        Ee.lightmap,
        Ee.emissivemap,
        Ee.bumpmap,
        Ee.normalmap,
        Ee.displacementmap,
        Ee.fog,
        Ee.lights,
        {
          emissive: { value: new We(0) },
          specular: { value: new We(1118481) },
          shininess: { value: 30 },
          envMapIntensity: { value: 1 },
        },
      ]),
      vertexShader: Ke.meshphong_vert,
      fragmentShader: Ke.meshphong_frag,
    },
    standard: {
      uniforms: zt([
        Ee.common,
        Ee.envmap,
        Ee.aomap,
        Ee.lightmap,
        Ee.emissivemap,
        Ee.bumpmap,
        Ee.normalmap,
        Ee.displacementmap,
        Ee.roughnessmap,
        Ee.metalnessmap,
        Ee.fog,
        Ee.lights,
        {
          emissive: { value: new We(0) },
          roughness: { value: 1 },
          metalness: { value: 0 },
          envMapIntensity: { value: 1 },
        },
      ]),
      vertexShader: Ke.meshphysical_vert,
      fragmentShader: Ke.meshphysical_frag,
    },
    toon: {
      uniforms: zt([
        Ee.common,
        Ee.aomap,
        Ee.lightmap,
        Ee.emissivemap,
        Ee.bumpmap,
        Ee.normalmap,
        Ee.displacementmap,
        Ee.gradientmap,
        Ee.fog,
        Ee.lights,
        { emissive: { value: new We(0) } },
      ]),
      vertexShader: Ke.meshtoon_vert,
      fragmentShader: Ke.meshtoon_frag,
    },
    matcap: {
      uniforms: zt([
        Ee.common,
        Ee.bumpmap,
        Ee.normalmap,
        Ee.displacementmap,
        Ee.fog,
        { matcap: { value: null } },
      ]),
      vertexShader: Ke.meshmatcap_vert,
      fragmentShader: Ke.meshmatcap_frag,
    },
    points: {
      uniforms: zt([Ee.points, Ee.fog]),
      vertexShader: Ke.points_vert,
      fragmentShader: Ke.points_frag,
    },
    dashed: {
      uniforms: zt([
        Ee.common,
        Ee.fog,
        {
          scale: { value: 1 },
          dashSize: { value: 1 },
          totalSize: { value: 2 },
        },
      ]),
      vertexShader: Ke.linedashed_vert,
      fragmentShader: Ke.linedashed_frag,
    },
    depth: {
      uniforms: zt([Ee.common, Ee.displacementmap]),
      vertexShader: Ke.depth_vert,
      fragmentShader: Ke.depth_frag,
    },
    normal: {
      uniforms: zt([
        Ee.common,
        Ee.bumpmap,
        Ee.normalmap,
        Ee.displacementmap,
        { opacity: { value: 1 } },
      ]),
      vertexShader: Ke.meshnormal_vert,
      fragmentShader: Ke.meshnormal_frag,
    },
    sprite: {
      uniforms: zt([Ee.sprite, Ee.fog]),
      vertexShader: Ke.sprite_vert,
      fragmentShader: Ke.sprite_frag,
    },
    background: {
      uniforms: {
        uvTransform: { value: new ze() },
        t2D: { value: null },
        backgroundIntensity: { value: 1 },
      },
      vertexShader: Ke.background_vert,
      fragmentShader: Ke.background_frag,
    },
    backgroundCube: {
      uniforms: {
        envMap: { value: null },
        backgroundBlurriness: { value: 0 },
        backgroundIntensity: { value: 1 },
        backgroundRotation: { value: new ze() },
      },
      vertexShader: Ke.backgroundCube_vert,
      fragmentShader: Ke.backgroundCube_frag,
    },
    cube: {
      uniforms: {
        tCube: { value: null },
        tFlip: { value: -1 },
        opacity: { value: 1 },
      },
      vertexShader: Ke.cube_vert,
      fragmentShader: Ke.cube_frag,
    },
    equirect: {
      uniforms: { tEquirect: { value: null } },
      vertexShader: Ke.equirect_vert,
      fragmentShader: Ke.equirect_frag,
    },
    distance: {
      uniforms: zt([
        Ee.common,
        Ee.displacementmap,
        {
          referencePosition: { value: new O() },
          nearDistance: { value: 1 },
          farDistance: { value: 1e3 },
        },
      ]),
      vertexShader: Ke.distance_vert,
      fragmentShader: Ke.distance_frag,
    },
    shadow: {
      uniforms: zt([
        Ee.lights,
        Ee.fog,
        { color: { value: new We(0) }, opacity: { value: 1 } },
      ]),
      vertexShader: Ke.shadow_vert,
      fragmentShader: Ke.shadow_frag,
    },
  };
mn.physical = {
  uniforms: zt([
    mn.standard.uniforms,
    {
      clearcoat: { value: 0 },
      clearcoatMap: { value: null },
      clearcoatMapTransform: { value: new ze() },
      clearcoatNormalMap: { value: null },
      clearcoatNormalMapTransform: { value: new ze() },
      clearcoatNormalScale: { value: new Pe(1, 1) },
      clearcoatRoughness: { value: 0 },
      clearcoatRoughnessMap: { value: null },
      clearcoatRoughnessMapTransform: { value: new ze() },
      diffuseRoughness: { value: 0 },
      diffuseRoughnessMap: { value: null },
      diffuseRoughnessMapTransform: { value: new ze() },
      dispersion: { value: 0 },
      retroreflectivity: { value: 0 },
      iridescence: { value: 0 },
      iridescenceMap: { value: null },
      iridescenceMapTransform: { value: new ze() },
      iridescenceIOR: { value: 1.3 },
      iridescenceThicknessMinimum: { value: 100 },
      iridescenceThicknessMaximum: { value: 400 },
      iridescenceThicknessMap: { value: null },
      iridescenceThicknessMapTransform: { value: new ze() },
      sheen: { value: 0 },
      sheenColor: { value: new We(0) },
      sheenColorMap: { value: null },
      sheenColorMapTransform: { value: new ze() },
      sheenRoughness: { value: 1 },
      sheenRoughnessMap: { value: null },
      sheenRoughnessMapTransform: { value: new ze() },
      transmission: { value: 0 },
      transmissionMap: { value: null },
      transmissionMapTransform: { value: new ze() },
      transmissionSamplerSize: { value: new Pe() },
      transmissionSamplerMap: { value: null },
      thickness: { value: 0 },
      thicknessMap: { value: null },
      thicknessMapTransform: { value: new ze() },
      attenuationDistance: { value: 0 },
      attenuationColor: { value: new We(0) },
      specularColor: { value: new We(1, 1, 1) },
      specularColorMap: { value: null },
      specularColorMapTransform: { value: new ze() },
      specularIntensity: { value: 1 },
      specularIntensityMap: { value: null },
      specularIntensityMapTransform: { value: new ze() },
      anisotropyVector: { value: new Pe() },
      anisotropyMap: { value: null },
      anisotropyMapTransform: { value: new ze() },
    },
  ]),
  vertexShader: Ke.meshphysical_vert,
  fragmentShader: Ke.meshphysical_frag,
};
const vr = { r: 0, b: 0, g: 0 },
  xh = new lt(),
  io = new ze();
io.set(-1, 0, 0, 0, 1, 0, 0, 0, 1);
function vh(i, e, t, n, r, s) {
  const a = new We(0);
  let o = r === !0 ? 0 : 1,
    c,
    l,
    u = null,
    d = 0,
    h = null;
  function f(S) {
    let b = S.isScene === !0 ? S.background : null;
    if (b && b.isTexture) {
      const M = S.backgroundBlurriness > 0;
      b = e.get(b, M);
    }
    return b;
  }
  function _(S) {
    let b = !1;
    const M = f(S);
    M === null ? m(a, o) : M && M.isColor && (m(M, 1), (b = !0));
    const C = i.xr.getEnvironmentBlendMode();
    (C === "additive"
      ? t.buffers.color.setClear(0, 0, 0, 1, s)
      : C === "alpha-blend" && t.buffers.color.setClear(0, 0, 0, 0, s),
      (i.autoClear || b) &&
        (t.buffers.depth.setTest(!0),
        t.buffers.depth.setMask(!0),
        t.buffers.color.setMask(!0),
        i.clear(i.autoClearColor, i.autoClearDepth, i.autoClearStencil)));
  }
  function T(S, b) {
    const M = f(b);
    M && M.isCubeTexture
      ? (l === void 0 &&
          ((l = new dt(
            new yi(1, 1, 1),
            new On({
              name: "BackgroundCubeMaterial",
              uniforms: vi(mn.backgroundCube.uniforms),
              vertexShader: mn.backgroundCube.vertexShader,
              fragmentShader: mn.backgroundCube.fragmentShader,
              side: 1,
              depthTest: !1,
              depthWrite: !1,
              fog: !1,
              allowOverride: !1,
            }),
          )),
          l.geometry.deleteAttribute("normal"),
          l.geometry.deleteAttribute("uv"),
          (l.onBeforeRender = function (C, R, g) {
            this.matrixWorld.copyPosition(g.matrixWorld);
          }),
          Object.defineProperty(l.material, "envMap", {
            get: function () {
              return this.uniforms.envMap.value;
            },
          }),
          n.update(l)),
        (l.material.uniforms.envMap.value = M),
        (l.material.uniforms.backgroundBlurriness.value =
          b.backgroundBlurriness),
        (l.material.uniforms.backgroundIntensity.value = b.backgroundIntensity),
        l.material.uniforms.backgroundRotation.value
          .setFromMatrix4(xh.makeRotationFromEuler(b.backgroundRotation))
          .transpose(),
        M.isRenderTargetTexture === !1 &&
          l.material.uniforms.backgroundRotation.value.premultiply(io),
        (l.material.toneMapped = je.getTransfer(M.colorSpace) !== ot),
        (u !== M || d !== M.version || h !== i.toneMapping) &&
          ((l.material.needsUpdate = !0),
          (u = M),
          (d = M.version),
          (h = i.toneMapping)),
        l.layers.enableAll(),
        S.unshift(l, l.geometry, l.material, 0, 0, null))
      : M &&
        M.isTexture &&
        (c === void 0 &&
          ((c = new dt(
            new Fn(2, 2),
            new On({
              name: "BackgroundMaterial",
              uniforms: vi(mn.background.uniforms),
              vertexShader: mn.background.vertexShader,
              fragmentShader: mn.background.fragmentShader,
              side: 0,
              depthTest: !1,
              depthWrite: !1,
              fog: !1,
              allowOverride: !1,
            }),
          )),
          c.geometry.deleteAttribute("normal"),
          Object.defineProperty(c.material, "map", {
            get: function () {
              return this.uniforms.t2D.value;
            },
          }),
          n.update(c)),
        (c.material.uniforms.t2D.value = M),
        (c.material.uniforms.backgroundIntensity.value = b.backgroundIntensity),
        (c.material.toneMapped = je.getTransfer(M.colorSpace) !== ot),
        M.matrixAutoUpdate === !0 && M.updateMatrix(),
        c.material.uniforms.uvTransform.value.copy(M.matrix),
        (u !== M || d !== M.version || h !== i.toneMapping) &&
          ((c.material.needsUpdate = !0),
          (u = M),
          (d = M.version),
          (h = i.toneMapping)),
        c.layers.enableAll(),
        S.unshift(c, c.geometry, c.material, 0, 0, null));
  }
  function m(S, b) {
    (S.getRGB(vr, Ja(i)), t.buffers.color.setClear(vr.r, vr.g, vr.b, b, s));
  }
  function p() {
    (l !== void 0 && (l.geometry.dispose(), l.material.dispose(), (l = void 0)),
      c !== void 0 &&
        (c.geometry.dispose(), c.material.dispose(), (c = void 0)));
  }
  return {
    getClearColor: function () {
      return a;
    },
    setClearColor: function (S, b = 1) {
      (a.set(S), (o = b), m(a, o));
    },
    getClearAlpha: function () {
      return o;
    },
    setClearAlpha: function (S) {
      ((o = S), m(a, o));
    },
    render: _,
    addToRenderList: T,
    dispose: p,
  };
}
function Mh(i, e) {
  const t = i.getParameter(i.MAX_VERTEX_ATTRIBS),
    n = {},
    r = h(null);
  let s = r,
    a = !1;
  function o(G, F, q, I, Y) {
    let J = !1;
    const X = d(G, I, q, F);
    (s !== X && ((s = X), l(s.object)),
      (J = f(G, I, q, Y)),
      J && _(G, I, q, Y),
      Y !== null && e.update(Y, i.ELEMENT_ARRAY_BUFFER),
      (J || a) &&
        ((a = !1),
        M(G, F, q, I),
        Y !== null && i.bindBuffer(i.ELEMENT_ARRAY_BUFFER, e.get(Y).buffer)));
  }
  function c() {
    return i.createVertexArray();
  }
  function l(G) {
    return i.bindVertexArray(G);
  }
  function u(G) {
    return i.deleteVertexArray(G);
  }
  function d(G, F, q, I) {
    const Y = I.wireframe === !0;
    let J = n[F.id];
    J === void 0 && ((J = {}), (n[F.id] = J));
    const X = G.isInstancedMesh === !0 ? G.id : 0;
    let le = J[X];
    le === void 0 && ((le = {}), (J[X] = le));
    let K = le[q.id];
    K === void 0 && ((K = {}), (le[q.id] = K));
    let ie = K[Y];
    return (ie === void 0 && ((ie = h(c())), (K[Y] = ie)), ie);
  }
  function h(G) {
    const F = [],
      q = [],
      I = [];
    for (let Y = 0; Y < t; Y++) ((F[Y] = 0), (q[Y] = 0), (I[Y] = 0));
    return {
      geometry: null,
      program: null,
      wireframe: !1,
      newAttributes: F,
      enabledAttributes: q,
      attributeDivisors: I,
      object: G,
      attributes: {},
      index: null,
    };
  }
  function f(G, F, q, I) {
    const Y = s.attributes,
      J = F.attributes;
    let X = 0;
    const le = q.getAttributes();
    for (const K in le)
      if (le[K].location >= 0) {
        const ae = Y[K];
        let be = J[K];
        if (
          (be === void 0 &&
            (K === "instanceMatrix" &&
              G.instanceMatrix &&
              (be = G.instanceMatrix),
            K === "instanceColor" && G.instanceColor && (be = G.instanceColor)),
          ae === void 0 || ae.attribute !== be || (be && ae.data !== be.data))
        )
          return !0;
        X++;
      }
    return s.attributesNum !== X || s.index !== I;
  }
  function _(G, F, q, I) {
    const Y = {},
      J = F.attributes;
    let X = 0;
    const le = q.getAttributes();
    for (const K in le)
      if (le[K].location >= 0) {
        let ae = J[K];
        ae === void 0 &&
          (K === "instanceMatrix" &&
            G.instanceMatrix &&
            (ae = G.instanceMatrix),
          K === "instanceColor" && G.instanceColor && (ae = G.instanceColor));
        const be = {};
        ((be.attribute = ae),
          ae && ae.data && (be.data = ae.data),
          (Y[K] = be),
          X++);
      }
    ((s.attributes = Y), (s.attributesNum = X), (s.index = I));
  }
  function T() {
    const G = s.newAttributes;
    for (let F = 0, q = G.length; F < q; F++) G[F] = 0;
  }
  function m(G) {
    p(G, 0);
  }
  function p(G, F) {
    const q = s.newAttributes,
      I = s.enabledAttributes,
      Y = s.attributeDivisors;
    ((q[G] = 1),
      I[G] === 0 && (i.enableVertexAttribArray(G), (I[G] = 1)),
      Y[G] !== F && (i.vertexAttribDivisor(G, F), (Y[G] = F)));
  }
  function S() {
    const G = s.newAttributes,
      F = s.enabledAttributes;
    for (let q = 0, I = F.length; q < I; q++)
      F[q] !== G[q] && (i.disableVertexAttribArray(q), (F[q] = 0));
  }
  function b(G, F, q, I, Y, J, X) {
    X === !0
      ? i.vertexAttribIPointer(G, F, q, Y, J)
      : i.vertexAttribPointer(G, F, q, I, Y, J);
  }
  function M(G, F, q, I) {
    T();
    const Y = I.attributes,
      J = q.getAttributes(),
      X = F.defaultAttributeValues;
    for (const le in J) {
      const K = J[le];
      if (K.location >= 0) {
        let ie = Y[le];
        if (
          (ie === void 0 &&
            (le === "instanceMatrix" &&
              G.instanceMatrix &&
              (ie = G.instanceMatrix),
            le === "instanceColor" &&
              G.instanceColor &&
              (ie = G.instanceColor)),
          ie !== void 0)
        ) {
          const ae = ie.normalized,
            be = ie.itemSize,
            Ue = e.get(ie);
          if (Ue === void 0) continue;
          const j = Ue.buffer,
            Me = Ue.type,
            ye = Ue.bytesPerElement,
            De = Me === i.INT || Me === i.UNSIGNED_INT || ie.gpuType === 1013;
          if (ie.isInterleavedBufferAttribute) {
            const Se = ie.data,
              Oe = Se.isInterleavedBuffer === !0 ? Se.stride : Se.itemSize,
              _t = ie.offset;
            if (
              Se.isInstancedInterleavedBuffer ||
              Se.isInstancedBufferAttribute
            ) {
              for (let Ie = 0; Ie < K.locationSize; Ie++)
                p(K.location + Ie, Se.meshPerAttribute);
              G.isInstancedMesh !== !0 &&
                I._maxInstanceCount === void 0 &&
                (I._maxInstanceCount = Se.meshPerAttribute * Se.count);
            } else
              for (let Ie = 0; Ie < K.locationSize; Ie++) m(K.location + Ie);
            i.bindBuffer(i.ARRAY_BUFFER, j);
            for (let Ie = 0; Ie < K.locationSize; Ie++)
              b(
                K.location + Ie,
                be / K.locationSize,
                Me,
                ae,
                Oe * ye,
                (_t + (be / K.locationSize) * Ie) * ye,
                De,
              );
          } else {
            if (ie.isInstancedBufferAttribute) {
              for (let Se = 0; Se < K.locationSize; Se++)
                p(K.location + Se, ie.meshPerAttribute);
              G.isInstancedMesh !== !0 &&
                I._maxInstanceCount === void 0 &&
                (I._maxInstanceCount = ie.meshPerAttribute * ie.count);
            } else
              for (let Se = 0; Se < K.locationSize; Se++) m(K.location + Se);
            i.bindBuffer(i.ARRAY_BUFFER, j);
            for (let Se = 0; Se < K.locationSize; Se++)
              b(
                K.location + Se,
                be / K.locationSize,
                Me,
                ae,
                be * ye,
                (be / K.locationSize) * Se * ye,
                De,
              );
          }
        } else if (X !== void 0) {
          const ae = X[le];
          if (ae !== void 0)
            switch (ae.length) {
              case 2:
                i.vertexAttrib2fv(K.location, ae);
                break;
              case 3:
                i.vertexAttrib3fv(K.location, ae);
                break;
              case 4:
                i.vertexAttrib4fv(K.location, ae);
                break;
              default:
                i.vertexAttrib1fv(K.location, ae);
            }
        }
      }
    }
    S();
  }
  function C() {
    D();
    for (const G in n) {
      const F = n[G];
      for (const q in F) {
        const I = F[q];
        for (const Y in I) {
          const J = I[Y];
          for (const X in J) (u(J[X].object), delete J[X]);
          delete I[Y];
        }
      }
      delete n[G];
    }
  }
  function R(G) {
    if (n[G.id] === void 0) return;
    const F = n[G.id];
    for (const q in F) {
      const I = F[q];
      for (const Y in I) {
        const J = I[Y];
        for (const X in J) (u(J[X].object), delete J[X]);
        delete I[Y];
      }
    }
    delete n[G.id];
  }
  function g(G) {
    for (const F in n) {
      const q = n[F];
      for (const I in q) {
        const Y = q[I];
        if (Y[G.id] === void 0) continue;
        const J = Y[G.id];
        for (const X in J) (u(J[X].object), delete J[X]);
        delete Y[G.id];
      }
    }
  }
  function y(G) {
    for (const F in n) {
      const q = n[F],
        I = G.isInstancedMesh === !0 ? G.id : 0,
        Y = q[I];
      if (Y !== void 0) {
        for (const J in Y) {
          const X = Y[J];
          for (const le in X) (u(X[le].object), delete X[le]);
          delete Y[J];
        }
        (delete q[I], Object.keys(q).length === 0 && delete n[F]);
      }
    }
  }
  function D() {
    (P(), (a = !0), s !== r && ((s = r), l(s.object)));
  }
  function P() {
    ((r.geometry = null), (r.program = null), (r.wireframe = !1));
  }
  return {
    setup: o,
    reset: D,
    resetDefaultState: P,
    dispose: C,
    releaseStatesOfGeometry: R,
    releaseStatesOfObject: y,
    releaseStatesOfProgram: g,
    initAttributes: T,
    enableAttribute: m,
    disableUnusedAttributes: S,
  };
}
function Sh(i, e, t) {
  let n;
  function r(c) {
    n = c;
  }
  function s(c, l) {
    (i.drawArrays(n, c, l), t.update(l, n, 1));
  }
  function a(c, l, u) {
    u !== 0 && (i.drawArraysInstanced(n, c, l, u), t.update(l, n, u));
  }
  function o(c, l, u) {
    if (u === 0) return;
    e.get("WEBGL_multi_draw").multiDrawArraysWEBGL(n, c, 0, l, 0, u);
    let h = 0;
    for (let f = 0; f < u; f++) h += l[f];
    t.update(h, n, 1);
  }
  ((this.setMode = r),
    (this.render = s),
    (this.renderInstances = a),
    (this.renderMultiDraw = o));
}
function Eh(i, e, t, n) {
  let r;
  function s() {
    if (r !== void 0) return r;
    if (e.has("EXT_texture_filter_anisotropic") === !0) {
      const g = e.get("EXT_texture_filter_anisotropic");
      r = i.getParameter(g.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
    } else r = 0;
    return r;
  }
  function a(g) {
    return !(
      g !== 1023 &&
      n.convert(g) !== i.getParameter(i.IMPLEMENTATION_COLOR_READ_FORMAT)
    );
  }
  function o(g) {
    const y =
      g === 1016 &&
      (e.has("EXT_color_buffer_half_float") || e.has("EXT_color_buffer_float"));
    return !(
      g !== 1009 &&
      g !== 1015 &&
      !y &&
      n.convert(g) !== i.getParameter(i.IMPLEMENTATION_COLOR_READ_TYPE)
    );
  }
  function c(g) {
    if (g === "highp") {
      if (
        i.getShaderPrecisionFormat(i.VERTEX_SHADER, i.HIGH_FLOAT).precision >
          0 &&
        i.getShaderPrecisionFormat(i.FRAGMENT_SHADER, i.HIGH_FLOAT).precision >
          0
      )
        return "highp";
      g = "mediump";
    }
    return g === "mediump" &&
      i.getShaderPrecisionFormat(i.VERTEX_SHADER, i.MEDIUM_FLOAT).precision >
        0 &&
      i.getShaderPrecisionFormat(i.FRAGMENT_SHADER, i.MEDIUM_FLOAT).precision >
        0
      ? "mediump"
      : "lowp";
  }
  let l = t.precision !== void 0 ? t.precision : "highp";
  const u = c(l);
  u !== l &&
    (Fe("WebGLRenderer:", l, "not supported, using", u, "instead."), (l = u));
  const d = t.reversedDepthBuffer === !0 && e.has("EXT_clip_control"),
    h = t.logarithmicDepthBuffer === !0 && d === !1;
  (t.reversedDepthBuffer === !0 &&
    d === !1 &&
    Fe(
      "WebGLRenderer: Unable to use reversed depth buffer due to missing EXT_clip_control extension. Fallback to default depth buffer.",
    ),
    t.logarithmicDepthBuffer === !0 &&
      d === !0 &&
      Fe(
        "WebGLRenderer: Logarithmic depth buffer is ignored when reversed depth buffer is enabled.",
      ));
  const f = i.getParameter(i.MAX_TEXTURE_IMAGE_UNITS),
    _ = i.getParameter(i.MAX_VERTEX_TEXTURE_IMAGE_UNITS),
    T = i.getParameter(i.MAX_TEXTURE_SIZE),
    m = i.getParameter(i.MAX_CUBE_MAP_TEXTURE_SIZE),
    p = i.getParameter(i.MAX_VERTEX_ATTRIBS),
    S = i.getParameter(i.MAX_VERTEX_UNIFORM_VECTORS),
    b = i.getParameter(i.MAX_VARYING_VECTORS),
    M = i.getParameter(i.MAX_FRAGMENT_UNIFORM_VECTORS),
    C = i.getParameter(i.MAX_SAMPLES),
    R = i.getParameter(i.SAMPLES);
  return {
    isWebGL2: !0,
    getMaxAnisotropy: s,
    getMaxPrecision: c,
    textureFormatReadable: a,
    textureTypeReadable: o,
    precision: l,
    logarithmicDepthBuffer: h,
    reversedDepthBuffer: d,
    maxTextures: f,
    maxVertexTextures: _,
    maxTextureSize: T,
    maxCubemapSize: m,
    maxAttributes: p,
    maxVertexUniforms: S,
    maxVaryings: b,
    maxFragmentUniforms: M,
    maxSamples: C,
    samples: R,
  };
}
function yh(i) {
  const e = this;
  let t = null,
    n = 0,
    r = !1,
    s = !1;
  const a = new yn(),
    o = new ze(),
    c = { value: null, needsUpdate: !1 };
  ((this.uniform = c),
    (this.numPlanes = 0),
    (this.numIntersection = 0),
    (this.init = function (d, h) {
      const f = d.length !== 0 || h || n !== 0 || r;
      return ((r = h), (n = d.length), f);
    }),
    (this.beginShadows = function () {
      ((s = !0), u(null));
    }),
    (this.endShadows = function () {
      s = !1;
    }),
    (this.setGlobalState = function (d, h) {
      t = u(d, h, 0);
    }),
    (this.setState = function (d, h, f) {
      const _ = d.clippingPlanes,
        T = d.clipIntersection,
        m = d.clipShadows,
        p = i.get(d);
      if (!r || _ === null || _.length === 0 || (s && !m)) s ? u(null) : l();
      else {
        const S = s ? 0 : n,
          b = S * 4;
        let M = p.clippingState || null;
        ((c.value = M), (M = u(_, h, b, f)));
        for (let C = 0; C !== b; ++C) M[C] = t[C];
        ((p.clippingState = M),
          (this.numIntersection = T ? this.numPlanes : 0),
          (this.numPlanes += S));
      }
    }));
  function l() {
    (c.value !== t && ((c.value = t), (c.needsUpdate = n > 0)),
      (e.numPlanes = n),
      (e.numIntersection = 0));
  }
  function u(d, h, f, _) {
    const T = d !== null ? d.length : 0;
    let m = null;
    if (T !== 0) {
      if (((m = c.value), _ !== !0 || m === null)) {
        const p = f + T * 4,
          S = h.matrixWorldInverse;
        (o.getNormalMatrix(S),
          (m === null || m.length < p) && (m = new Float32Array(p)));
        for (let b = 0, M = f; b !== T; ++b, M += 4)
          (a.copy(d[b]).applyMatrix4(S, o),
            a.normal.toArray(m, M),
            (m[M + 3] = a.constant));
      }
      ((c.value = m), (c.needsUpdate = !0));
    }
    return ((e.numPlanes = T), (e.numIntersection = 0), m);
  }
}
class As extends ln {
  constructor(e = 1, t = {}) {
    (super(e, e, t), (this.isWebGLCubeRenderTarget = !0));
    const n = { width: e, height: e, depth: 1 },
      r = [n, n, n, n, n, n];
    ((this.texture = new qa(r)),
      this._setTextureOptions(t),
      (this.texture.isRenderTargetTexture = !0));
  }
  fromEquirectangularTexture(e, t) {
    ((this.texture.type = t.type),
      (this.texture.colorSpace = t.colorSpace),
      (this.texture.generateMipmaps = t.generateMipmaps),
      (this.texture.minFilter = t.minFilter),
      (this.texture.magFilter = t.magFilter));
    const n = {
        uniforms: { tEquirect: { value: null } },
        vertexShader: `

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,
        fragmentShader: `

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`,
      },
      r = new yi(5, 5, 5),
      s = new On({
        name: "CubemapFromEquirect",
        uniforms: vi(n.uniforms),
        vertexShader: n.vertexShader,
        fragmentShader: n.fragmentShader,
        side: 1,
        blending: 0,
      });
    s.uniforms.tEquirect.value = t;
    const a = new dt(r, s),
      o = t.minFilter;
    return (
      t.minFilter === 1008 && (t.minFilter = 1006),
      new as(1, 10, this).update(e, a),
      (t.minFilter = o),
      a.geometry.dispose(),
      a.material.dispose(),
      this
    );
  }
  clear(e, t = !0, n = !0, r = !0) {
    const s = e.getRenderTarget();
    for (let a = 0; a < 6; a++) (e.setRenderTarget(this, a), e.clear(t, n, r));
    e.setRenderTarget(s);
  }
}
const fa = 256,
  Th = 3,
  Ah = 20,
  ro = 256,
  so = 16,
  bh = 3,
  Rh = new O(),
  wh = new We();
class br {
  constructor(e) {
    ((this._renderer = e),
      (this._cubeSize = 0),
      (this._sourceTarget = null),
      (this._cubeCamera = new as(1, 10, null)),
      (this._boxMesh = new dt(new yi(5, 5, 5), null)),
      (this._cubemapMaterial = null),
      (this._equirectMaterial = null),
      (this._blurMaterial = null),
      (this._ggxMaterial = null),
      (this._integrationMaterial = null));
  }
  fromScene(e, t = 0, n = 0.1, r = 100, s = {}) {
    const { size: a = 256, position: o = Rh } = s,
      c = this._renderer;
    this._setSize(a);
    const l = this._allocateTarget(),
      u = this._getSourceTarget(!0);
    t > 0 && (u.texture.mipmapsAutoUpdate = !1);
    const d = c.autoClear,
      h = c.autoClearColor,
      f = c.autoClearDepth,
      _ = c.autoClearStencil,
      T = e.background;
    ((c.autoClear = !0),
      (c.autoClearColor = !0),
      (c.autoClearDepth = !0),
      (c.autoClearStencil = !0),
      T === null && (e.background = c.getClearColor(wh)));
    const m = new as(n, r, u);
    return (
      m.position.copy(o),
      m.update(c, e),
      (c.autoClear = d),
      (c.autoClearColor = h),
      (c.autoClearDepth = f),
      (c.autoClearStencil = _),
      (e.background = T),
      t > 0 && ((u.texture.mipmapsAutoUpdate = !0), this._blur(l, t)),
      this._applyPMREM(l),
      l
    );
  }
  fromEquirectangular(e, t = null) {
    return this._fromTexture(e, t);
  }
  fromCubemap(e, t = null) {
    return this._fromTexture(e, t);
  }
  compileCubemapShader() {
    this._cubemapMaterial === null &&
      ((this._cubemapMaterial = ma()),
      this._compileMaterial(this._cubemapMaterial));
  }
  compileEquirectangularShader() {
    this._equirectMaterial === null &&
      ((this._equirectMaterial = pa()),
      this._compileMaterial(this._equirectMaterial));
  }
  dispose() {
    (this._sourceTarget !== null && this._sourceTarget.dispose(),
      this._cubemapMaterial !== null && this._cubemapMaterial.dispose(),
      this._equirectMaterial !== null && this._equirectMaterial.dispose(),
      this._blurMaterial !== null && this._blurMaterial.dispose(),
      this._ggxMaterial !== null && this._ggxMaterial.dispose(),
      this._integrationMaterial !== null && this._integrationMaterial.dispose(),
      this._boxMesh.geometry.dispose());
  }
  static lodToRoughness(e, t) {
    return t > 0 ? 1 - Math.sqrt(1 - e / t) : 0;
  }
  _setSize(e) {
    this._cubeSize = Math.max(fa, Fa(e));
  }
  _fromTexture(e, t) {
    e.mapping === 301 || e.mapping === 302
      ? this._setSize(
          e.image.length === 0
            ? fa
            : e.image[0].width || e.image[0].image.width,
        )
      : this._setSize(e.image.width / 4);
    const n = t || this._allocateTarget();
    return (this._textureToCubemap(e), this._applyPMREM(n), n);
  }
  _allocateTarget() {
    const e = this._cubeSize,
      t = da(e, !1, !1),
      n = Math.log2(e) - Th;
    for (let r = 0; r <= n; r++)
      t.texture.mipmaps.push({ width: e >> r, height: e >> r });
    return ((t.texture.name = "PMREM"), (t.texture.isPMREMTexture = !0), t);
  }
  _getSourceTarget(e = !1) {
    const t = this._cubeSize,
      n = this._sourceTarget;
    return (
      (n === null || n.width !== t || (e && n.depthBuffer === !1)) &&
        (n !== null && n.dispose(), (this._sourceTarget = da(t, !0, e))),
      this._sourceTarget
    );
  }
  _compileMaterial(e) {
    ((this._boxMesh.material = e),
      this._renderer.compile(this._boxMesh, this._cubeCamera.children[0]));
  }
  _renderCube(e, t, n) {
    const r = this._boxMesh,
      s = this._cubeCamera;
    ((r.material = n), (s.renderTarget = e), (s.activeMipmapLevel = t));
    const a = e.width >> t;
    (e.viewport.set(0, 0, a, a),
      s.update(this._renderer, r),
      e.viewport.set(0, 0, e.width, e.height));
  }
  _textureToCubemap(e) {
    let t;
    (e.mapping === 301 || e.mapping === 302
      ? (this._cubemapMaterial === null && (this._cubemapMaterial = ma()),
        (t = this._cubemapMaterial),
        (t.uniforms.flipEnvMap.value = e.isRenderTargetTexture === !1 ? -1 : 1))
      : (this._equirectMaterial === null && (this._equirectMaterial = pa()),
        (t = this._equirectMaterial)),
      (t.uniforms.envMap.value = e),
      this._renderCube(this._getSourceTarget(), 0, t));
  }
  _applyPMREM(e) {
    this._ggxMaterial === null &&
      ((this._ggxMaterial = Ch()), (this._integrationMaterial = Ph()));
    const t = this._cubeSize,
      n = e.texture.mipmaps.length - 1,
      r = this._ggxMaterial.uniforms;
    r.envMap.value = this._sourceTarget.texture;
    const s = this._integrationMaterial.uniforms;
    ((s.envMap.value = this._sourceTarget.texture),
      (s.sourceLod.value = Math.log2(t / so)));
    for (let a = 0; a <= n; a++) {
      const o = br.lodToRoughness(a, n);
      if (a > n - bh)
        ((s.roughness.value = o),
          this._renderCube(e, a, this._integrationMaterial));
      else {
        const c =
          o > 0
            ? Math.log2(t) + 0.5 * Math.log2(6 / (ro * Math.pow(o, 4))) + 0.5
            : 0;
        ((r.roughness.value = o),
          (r.lodBias.value = c),
          this._renderCube(e, a, this._ggxMaterial));
      }
    }
  }
  _blur(e, t) {
    this._blurMaterial === null && (this._blurMaterial = Lh());
    const n = this._blurMaterial,
      r = n.uniforms,
      s = this._sourceTarget;
    ((r.sigma.value = Math.min(t, Math.PI) / Math.SQRT2),
      (r.envMap.value = s.texture),
      this._renderCube(e, 0, n),
      (r.envMap.value = e.texture),
      this._renderCube(s, 0, n));
  }
}
function da(i, e, t) {
  return new As(i, {
    minFilter: 1008,
    generateMipmaps: e,
    type: 1016,
    colorSpace: yr,
    depthBuffer: t,
  });
}
function Yi(i, e, t) {
  return new On({
    name: i,
    uniforms: e,
    vertexShader: Ke.cube_vert,
    fragmentShader: t,
    side: 1,
    blending: 0,
    depthTest: !1,
    depthWrite: !1,
  });
}
function Ch() {
  return Yi(
    "PMREMGGXConvolution",
    { envMap: { value: null }, roughness: { value: 0 }, lodBias: { value: 0 } },
    `

		#define GGX_SAMPLES ${ro}u

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float lodBias;

		#include <common>

		// Van der Corput radical inverse
		float radicalInverse_VdC( uint bits ) {

			bits = ( bits << 16u ) | ( bits >> 16u );
			bits = ( ( bits & 0x55555555u ) << 1u ) | ( ( bits & 0xAAAAAAAAu ) >> 1u );
			bits = ( ( bits & 0x33333333u ) << 2u ) | ( ( bits & 0xCCCCCCCCu ) >> 2u );
			bits = ( ( bits & 0x0F0F0F0Fu ) << 4u ) | ( ( bits & 0xF0F0F0F0u ) >> 4u );
			bits = ( ( bits & 0x00FF00FFu ) << 8u ) | ( ( bits & 0xFF00FF00u ) >> 8u );
			return float( bits ) * 2.3283064365386963e-10; // / 0x100000000

		}

		// Hammersley sequence
		vec2 hammersley( uint i, uint N ) {

			return vec2( float( i ) / float( N ), radicalInverse_VdC( i ) );

		}

		void main() {

			vec3 N = normalize( vWorldDirection );

			// For very low roughness, just sample the environment directly
			if ( roughness < 0.001 ) {

				gl_FragColor = vec4( textureLod( envMap, N, 0.0 ).rgb, 1.0 );
				return;

			}

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			// Tangent space basis for VNDF sampling
			vec3 up = abs( N.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, N ) );
			vec3 bitangent = cross( N, tangent );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			for ( uint i = 0u; i < GGX_SAMPLES; i ++ ) {

				vec2 Xi = hammersley( i, GGX_SAMPLES );

				// With V = N, sample the reflected direction directly.
				float invQ = 1.0 / ( 1.0 - Xi.x + alpha2 * Xi.x );
				float NdotL = ( 1.0 - Xi.x - alpha2 * Xi.x ) * invQ;

				if ( NdotL > 0.0 ) {

					float phi = 2.0 * PI * Xi.y;
					float sinTheta = 2.0 * alpha * sqrt( Xi.x * ( 1.0 - Xi.x ) ) * invQ;
					vec3 L = N * NdotL + ( tangent * cos( phi ) + bitangent * sin( phi ) ) * sinTheta;

					// Match the source mip to the sample's solid angle. The terms
					// independent of the sample are precomputed in lodBias.
					float d = alpha2 * invQ;
					float lod = max( log2( d ) + lodBias, 0.0 );

					// Weight by NdotL for the split-sum approximation
					prefilteredColor += textureLod( envMap, L, lod ).rgb * NdotL;
					totalWeight += NdotL;

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`,
  );
}
function Ph() {
  return Yi(
    "PMREMGGXIntegration",
    {
      envMap: { value: null },
      roughness: { value: 0 },
      sourceLod: { value: 0 },
      sourceSize: { value: so },
    },
    `

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float sourceLod;
		uniform int sourceSize;

		void main() {

			vec3 N = normalize( vWorldDirection );

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			float texelSize = 2.0 / float( sourceSize );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			// Pair opposite texels: only the one in N's hemisphere contributes.
			for ( int face = 0; face < 3; face ++ ) {

				for ( int y = 0; y < sourceSize; y ++ ) {

					for ( int x = 0; x < sourceSize; x ++ ) {

						vec2 uv = ( vec2( x, y ) + 0.5 ) * texelSize - 1.0;
						vec3 texelDirection = face == 0 ? vec3( 1.0, uv ) : ( face == 1 ? vec3( uv.x, 1.0, uv.y ) : vec3( uv, 1.0 ) );

						float invDistance = inversesqrt( 1.0 + dot( uv, uv ) );
						float NdotL = dot( N, texelDirection );
						texelDirection *= NdotL < 0.0 ? - 1.0 : 1.0;
						NdotL = abs( NdotL ) * invDistance;

						// With V = N, NdotH squared is ( 1 + NdotL ) / 2. Common factors
						// in the GGX distribution and texel solid angle cancel when normalized.
						float d = 1.0 + alpha2 + ( alpha2 - 1.0 ) * NdotL;
						float weight = NdotL * invDistance * invDistance * invDistance / ( d * d );

						prefilteredColor += textureLod( envMap, texelDirection, sourceLod ).rgb * weight;
						totalWeight += weight;

					}

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`,
  );
}
function Lh() {
  return Yi(
    "PMREMSphericalGaussianBlur",
    { envMap: { value: null }, sigma: { value: 0 } },
    `

		#define SAMPLES ${Ah}
		#define GOLDEN_ANGLE 2.39996322973

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float sigma;

		#include <common>

		void main() {

			vec3 outputDirection = normalize( vWorldDirection );

			vec3 up = abs( outputDirection.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, outputDirection ) );
			vec3 bitangent = cross( outputDirection, tangent );

			// Truncate the kernel at three standard deviations or at the antipode.
			float thetaMax = min( 3.0 * sigma, PI );
			float truncation = 1.0 - exp( - 0.5 * thetaMax * thetaMax / ( sigma * sigma ) );

			vec3 accumColor = vec3( 0.0 );
			float accumWeight = 0.0;

			for ( int i = 0; i < SAMPLES; i ++ ) {

				// Stratified inverse-CDF sampling of the Gaussian, placed on a golden-angle spiral.
				float stratum = ( float( i ) + 0.5 ) / float( SAMPLES );
				float theta = sigma * sqrt( - 2.0 * log( 1.0 - stratum * truncation ) );
				float phi = float( i ) * GOLDEN_ANGLE;

				vec3 offset = cos( phi ) * tangent + sin( phi ) * bitangent;
				vec3 sampleDirection = cos( theta ) * outputDirection + sin( theta ) * offset;

				// Correct the planar sample density to solid angle.
				float weight = sin( theta ) / theta;

				accumColor += weight * textureLod( envMap, sampleDirection, 0.0 ).rgb;
				accumWeight += weight;

			}

			gl_FragColor = vec4( accumColor / accumWeight, 1.0 );

		}
	`,
  );
}
function pa() {
  return Yi(
    "PMREMEquirectangularToCubemap",
    { envMap: { value: null } },
    `

		varying vec3 vWorldDirection;

		uniform sampler2D envMap;

		#include <common>

		void main() {

			// Average four subpixel samples to preserve small, bright features.
			vec3 direction = normalize( vWorldDirection );
			vec3 dx = dFdx( direction ) * 0.25;
			vec3 dy = dFdy( direction ) * 0.25;

			vec3 color = textureLod( envMap, equirectUv( normalize( direction - dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction - dx + dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx + dy ) ), 0.0 ).rgb;
			gl_FragColor = vec4( color * 0.25, 1.0 );

		}
	`,
  );
}
function ma() {
  return Yi(
    "PMREMCubemapToCubemap",
    { envMap: { value: null }, flipEnvMap: { value: -1 } },
    `

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float flipEnvMap;

		void main() {

			gl_FragColor = vec4( textureCube( envMap, vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ) ).rgb, 1.0 );

		}
	`,
  );
}
function Dh(i) {
  let e = new WeakMap(),
    t = new WeakMap(),
    n = null;
  function r(h, f = !1) {
    return h == null ? null : f ? a(h) : s(h);
  }
  function s(h) {
    if (h && h.isTexture) {
      const f = h.mapping;
      if (f === 303 || f === 304)
        if (e.has(h)) {
          const _ = e.get(h).texture;
          return o(_, h.mapping);
        } else {
          const _ = h.image;
          if (_ && _.height > 0) {
            const T = new As(_.height);
            return (
              T.fromEquirectangularTexture(i, h),
              e.set(h, T),
              h.addEventListener("dispose", l),
              o(T.texture, h.mapping)
            );
          } else return null;
        }
    }
    return h;
  }
  function a(h) {
    if (h && h.isTexture && h.isPMREMTexture !== !0) {
      const f = h.mapping,
        _ = f === 303 || f === 304,
        T = f === 301 || f === 302;
      if (_ || T) {
        let m = t.get(h);
        const p = m !== void 0 ? m.texture.pmremVersion : 0;
        if (h.isRenderTargetTexture && h.pmremVersion !== p)
          return (
            n === null && (n = new br(i)),
            (m = _ ? n.fromEquirectangular(h, m) : n.fromCubemap(h, m)),
            (m.texture.pmremVersion = h.pmremVersion),
            t.set(h, m),
            m.texture
          );
        if (m !== void 0) return m.texture;
        {
          const S = h.image;
          return (_ && S && S.height > 0) || (T && S && c(S))
            ? (n === null && (n = new br(i)),
              (m = _ ? n.fromEquirectangular(h) : n.fromCubemap(h)),
              (m.texture.pmremVersion = h.pmremVersion),
              t.set(h, m),
              h.addEventListener("dispose", u),
              m.texture)
            : null;
        }
      }
    }
    return h;
  }
  function o(h, f) {
    return (f === 303 ? (h.mapping = 301) : f === 304 && (h.mapping = 302), h);
  }
  function c(h) {
    let f = 0;
    const _ = 6;
    for (let T = 0; T < _; T++) h[T] !== void 0 && f++;
    return f === _;
  }
  function l(h) {
    const f = h.target;
    f.removeEventListener("dispose", l);
    const _ = e.get(f);
    _ !== void 0 && (e.delete(f), _.dispose());
  }
  function u(h) {
    const f = h.target;
    f.removeEventListener("dispose", u);
    const _ = t.get(f);
    _ !== void 0 && (t.delete(f), _.dispose());
  }
  function d() {
    ((e = new WeakMap()),
      (t = new WeakMap()),
      n !== null && (n.dispose(), (n = null)));
  }
  return { get: r, dispose: d };
}
function Nh(i) {
  const e = {};
  function t(n) {
    if (e[n] !== void 0) return e[n];
    const r = i.getExtension(n);
    return ((e[n] = r), r);
  }
  return {
    has: function (n) {
      return t(n) !== null;
    },
    init: function () {
      (t("EXT_color_buffer_float"),
        t("WEBGL_clip_cull_distance"),
        t("OES_texture_float_linear"),
        t("EXT_color_buffer_half_float"),
        t("WEBGL_multisampled_render_to_texture"),
        t("WEBGL_render_shared_exponent"));
    },
    get: function (n) {
      const r = t(n);
      return (
        r === null && Sr("WebGLRenderer: " + n + " extension not supported."),
        r
      );
    },
  };
}
function Ih(i, e, t, n) {
  const r = {},
    s = new WeakMap(),
    a = new FinalizationRegistry((_) => delete r[_]);
  function o(_) {
    c(_.target);
  }
  function c(_) {
    _.index !== null && e.remove(_.index);
    for (const m in _.attributes) e.remove(_.attributes[m]);
    (_.removeEventListener("dispose", o), delete r[_.id], a.unregister(_));
    const T = s.get(_);
    (T && (e.remove(T), s.delete(_)),
      n.releaseStatesOfGeometry(_),
      _.isInstancedBufferGeometry === !0 && delete _._maxInstanceCount,
      t.memory.geometries--);
  }
  function l(_, T) {
    return (
      r[T.id] !== void 0 ||
        (T.addEventListener("dispose", o),
        (r[T.id] = new WeakRef(T)),
        a.register(T, T.id, T),
        t.memory.geometries++),
      T
    );
  }
  function u(_) {
    const T = _.attributes;
    for (const m in T) e.update(T[m], i.ARRAY_BUFFER);
  }
  function d(_) {
    const T = _.index,
      m = _.attributes.position;
    let p = 0;
    if (m === void 0) return;
    const S = T !== null ? T.array.length : m.array.length / 3 - 1,
      b = m.count >= 65535 ? ka : Va,
      M = new b(Math.ceil(S / 3) * 6, 1),
      C = M.array;
    if (T !== null) {
      const g = T.array;
      p = T.version;
      for (let y = 0, D = 0; y < S; y += 3) {
        const P = g[y + 0],
          G = g[y + 1],
          F = g[y + 2];
        ((C[D++] = P),
          (C[D++] = G),
          (C[D++] = G),
          (C[D++] = F),
          (C[D++] = F),
          (C[D++] = P));
      }
    } else {
      p = m.version;
      for (let g = 0, y = 0; g < S; g += 3) {
        const D = g + 0,
          P = g + 1,
          G = g + 2;
        ((C[y++] = D),
          (C[y++] = P),
          (C[y++] = P),
          (C[y++] = G),
          (C[y++] = G),
          (C[y++] = D));
      }
    }
    M.version = p;
    const R = s.get(_);
    (R && e.remove(R), s.set(_, M));
  }
  function h(_) {
    const T = s.get(_);
    if (T) {
      const m = _.index;
      m !== null && T.version < m.version && d(_);
    } else d(_);
    return s.get(_);
  }
  function f() {
    for (const _ in r) {
      const T = r[_].deref();
      T !== void 0 && c(T);
    }
  }
  return { get: l, update: u, getWireframeAttribute: h, dispose: f };
}
function Uh(i, e, t) {
  let n;
  function r(d) {
    n = d;
  }
  let s, a;
  function o(d) {
    ((s = d.type), (a = d.bytesPerElement));
  }
  function c(d, h) {
    (i.drawElements(n, h, s, d * a), t.update(h, n, 1));
  }
  function l(d, h, f) {
    f !== 0 && (i.drawElementsInstanced(n, h, s, d * a, f), t.update(h, n, f));
  }
  function u(d, h, f) {
    if (f === 0) return;
    e.get("WEBGL_multi_draw").multiDrawElementsWEBGL(n, h, 0, s, d, 0, f);
    let T = 0;
    for (let m = 0; m < f; m++) T += h[m];
    t.update(T, n, 1);
  }
  ((this.setMode = r),
    (this.setIndex = o),
    (this.render = c),
    (this.renderInstances = l),
    (this.renderMultiDraw = u));
}
function Fh(i) {
  const e = { geometries: 0, textures: 0 },
    t = { frame: 0, calls: 0, triangles: 0, points: 0, lines: 0 };
  function n(s, a, o) {
    switch ((t.calls++, a)) {
      case i.TRIANGLES:
        t.triangles += o * (s / 3);
        break;
      case i.LINES:
        t.lines += o * (s / 2);
        break;
      case i.LINE_STRIP:
        t.lines += o * (s - 1);
        break;
      case i.LINE_LOOP:
        t.lines += o * s;
        break;
      case i.POINTS:
        t.points += o * s;
        break;
      default:
        st("WebGLInfo: Unknown draw mode:", a);
        break;
    }
  }
  function r() {
    ((t.calls = 0), (t.triangles = 0), (t.points = 0), (t.lines = 0));
  }
  return {
    memory: e,
    render: t,
    programs: null,
    autoReset: !0,
    reset: r,
    update: n,
  };
}
function Oh(i, e, t) {
  const n = new WeakMap(),
    r = new pt();
  function s(a, o, c) {
    const l = a.morphTargetInfluences,
      u =
        o.morphAttributes.position ||
        o.morphAttributes.normal ||
        o.morphAttributes.color,
      d = u !== void 0 ? u.length : 0;
    let h = n.get(o);
    if (h === void 0 || h.count !== d) {
      let D = function () {
        (g.dispose(), n.delete(o), o.removeEventListener("dispose", D));
      };
      h !== void 0 && h.texture.dispose();
      const f = o.morphAttributes.position !== void 0,
        _ = o.morphAttributes.normal !== void 0,
        T = o.morphAttributes.color !== void 0,
        m = o.morphAttributes.position || [],
        p = o.morphAttributes.normal || [],
        S = o.morphAttributes.color || [];
      let b = 0;
      (f === !0 && (b = 1), _ === !0 && (b = 2), T === !0 && (b = 3));
      let M = o.attributes.position.count * b,
        C = 1;
      M > e.maxTextureSize &&
        ((C = Math.ceil(M / e.maxTextureSize)), (M = e.maxTextureSize));
      const R = new Float32Array(M * C * 4 * d),
        g = new Ga(R, M, C, d);
      ((g.type = 1015), (g.needsUpdate = !0));
      const y = b * 4;
      for (let P = 0; P < d; P++) {
        const G = m[P],
          F = p[P],
          q = S[P],
          I = M * C * 4 * P;
        for (let Y = 0; Y < G.count; Y++) {
          const J = Y * y;
          (f === !0 &&
            (r.fromBufferAttribute(G, Y),
            (R[I + J + 0] = r.x),
            (R[I + J + 1] = r.y),
            (R[I + J + 2] = r.z),
            (R[I + J + 3] = 0)),
            _ === !0 &&
              (r.fromBufferAttribute(F, Y),
              (R[I + J + 4] = r.x),
              (R[I + J + 5] = r.y),
              (R[I + J + 6] = r.z),
              (R[I + J + 7] = 0)),
            T === !0 &&
              (r.fromBufferAttribute(q, Y),
              (R[I + J + 8] = r.x),
              (R[I + J + 9] = r.y),
              (R[I + J + 10] = r.z),
              (R[I + J + 11] = q.itemSize === 4 ? r.w : 1)));
        }
      }
      ((h = { count: d, texture: g, size: new Pe(M, C) }),
        n.set(o, h),
        o.addEventListener("dispose", D));
    }
    if (a.isInstancedMesh === !0 && a.morphTexture !== null)
      c.getUniforms().setValue(i, "morphTexture", a.morphTexture, t);
    else {
      let f = 0;
      for (let T = 0; T < l.length; T++) f += l[T];
      const _ = o.morphTargetsRelative ? 1 : 1 - f;
      (c.getUniforms().setValue(i, "morphTargetBaseInfluence", _),
        c.getUniforms().setValue(i, "morphTargetInfluences", l));
    }
    (c.getUniforms().setValue(i, "morphTargetsTexture", h.texture, t),
      c.getUniforms().setValue(i, "morphTargetsTextureSize", h.size));
  }
  return { update: s };
}
function Bh(i, e, t, n, r) {
  let s = new WeakMap();
  function a(l) {
    const u = r.render.frame,
      d = l.geometry,
      h = e.get(l, d);
    if (
      (s.get(h) !== u && (e.update(h), s.set(h, u)),
      l.isInstancedMesh &&
        (l.hasEventListener("dispose", c) === !1 &&
          l.addEventListener("dispose", c),
        s.get(l) !== u &&
          (t.update(l.instanceMatrix, i.ARRAY_BUFFER),
          l.instanceColor !== null && t.update(l.instanceColor, i.ARRAY_BUFFER),
          s.set(l, u))),
      l.isSkinnedMesh)
    ) {
      const f = l.skeleton;
      s.get(f) !== u && (f.update(), s.set(f, u));
    }
    return h;
  }
  function o() {
    s = new WeakMap();
  }
  function c(l) {
    const u = l.target;
    (u.removeEventListener("dispose", c),
      n.releaseStatesOfObject(u),
      t.remove(u.instanceMatrix),
      u.instanceColor !== null && t.remove(u.instanceColor));
  }
  return { update: a, dispose: o };
}
const Gh = {
  1: "LINEAR_TONE_MAPPING",
  2: "REINHARD_TONE_MAPPING",
  3: "CINEON_TONE_MAPPING",
  4: "ACES_FILMIC_TONE_MAPPING",
  6: "AGX_TONE_MAPPING",
  7: "NEUTRAL_TONE_MAPPING",
  5: "CUSTOM_TONE_MAPPING",
};
function zh(i, e, t, n, r, s) {
  const a = new ln(e, t, {
    type: i,
    depthBuffer: r,
    stencilBuffer: s,
    samples: n ? 4 : 0,
    storeMultisampledDepthBuffer: !1,
    storeMultisampledStencilBuffer: !1,
    resolveDepthBuffer: !1,
    resolveStencilBuffer: !1,
  });
  let o = null,
    c = null,
    l = null;
  const u = new Bt();
  (u.setAttribute("position", new tt([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3)),
    u.setAttribute("uv", new tt([0, 2, 0, 0, 2, 0], 2)));
  const d = new Al({
      uniforms: { tDiffuse: { value: null } },
      vertexShader: `
			precision highp float;

			uniform mat4 modelViewMatrix;
			uniform mat4 projectionMatrix;

			attribute vec3 position;
			attribute vec2 uv;

			varying vec2 vUv;

			void main() {
				vUv = uv;
				gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
			}`,
      fragmentShader: `
			precision highp float;

			uniform sampler2D tDiffuse;

			varying vec2 vUv;

			#include <tonemapping_pars_fragment>
			#include <colorspace_pars_fragment>

			void main() {
				gl_FragColor = texture2D( tDiffuse, vUv );

				#ifdef LINEAR_TONE_MAPPING
					gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );
				#elif defined( REINHARD_TONE_MAPPING )
					gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );
				#elif defined( CINEON_TONE_MAPPING )
					gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );
				#elif defined( ACES_FILMIC_TONE_MAPPING )
					gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );
				#elif defined( AGX_TONE_MAPPING )
					gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );
				#elif defined( NEUTRAL_TONE_MAPPING )
					gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );
				#elif defined( CUSTOM_TONE_MAPPING )
					gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );
				#endif

				#ifdef SRGB_TRANSFER
					gl_FragColor = sRGBTransferOETF( gl_FragColor );
				#endif
			}`,
      depthTest: !1,
      depthWrite: !1,
    }),
    h = new dt(u, d),
    f = new to(-1, 1, 1, -1, 0, 1);
  let _ = null,
    T = null,
    m = !1,
    p,
    S = null,
    b = [],
    M = !1;
  ((this.setSize = function (C, R) {
    (a.setSize(C, R),
      o !== null && o.setSize(C, R),
      c !== null && c.setSize(C, R));
    for (let g = 0; g < b.length; g++) {
      const y = b[g];
      y.setSize && y.setSize(C, R);
    }
  }),
    (this.setEffects = function (C) {
      ((b = C), (M = b.length > 0 && b[0].isRenderPass === !0));
      const R = a.width,
        g = a.height;
      b.length > 0 &&
        o === null &&
        ((o = new ln(R, g, { type: 1016, depthBuffer: !1, stencilBuffer: !1 })),
        (c = new ln(R, g, { type: 1016, depthBuffer: !1, stencilBuffer: !1 })));
      const y = r === !0 && b.some((D) => D.needsDepthTexture === !0);
      y !== (a.depthTexture !== null) &&
        (y === !0 &&
          l === null &&
          ((l = new xi(R, g)),
          s === !0 && ((l.format = 1027), (l.type = 1020))),
        a.dispose(),
        (a.depthTexture = y ? l : null),
        (a.resolveDepthBuffer = y),
        (a.storeMultisampledDepthBuffer = y));
      for (let D = 0; D < b.length; D++) {
        const P = b[D];
        (P.setSize && P.setSize(R, g),
          y &&
            P.needsDepthTexture === !0 &&
            P.setDepthTexture &&
            P.setDepthTexture(l));
      }
    }),
    (this.begin = function (C, R) {
      if (m || (C.toneMapping === 0 && b.length === 0)) return !1;
      if (((S = R), R !== null)) {
        const g = R.width,
          y = R.height;
        (a.width !== g || a.height !== y) && this.setSize(g, y);
      }
      return (
        M === !1 && C.setRenderTarget(a),
        (p = C.toneMapping),
        (C.toneMapping = 0),
        !0
      );
    }),
    (this.hasRenderPass = function () {
      return M;
    }),
    (this.end = function (C, R) {
      ((C.toneMapping = p), (m = !0));
      let g = a,
        y = o;
      for (let D = 0; D < b.length; D++) {
        const P = b[D];
        P.enabled !== !1 &&
          (P.render(C, y, g, R),
          P.needsSwap !== !1 && ((g = y), (y = y === o ? c : o)));
      }
      if (_ !== C.outputColorSpace || T !== C.toneMapping) {
        ((_ = C.outputColorSpace),
          (T = C.toneMapping),
          (d.defines = {}),
          je.getTransfer(_) === ot && (d.defines.SRGB_TRANSFER = ""));
        const D = Gh[T];
        (D && (d.defines[D] = ""), (d.needsUpdate = !0));
      }
      ((d.uniforms.tDiffuse.value = g.texture),
        C.setRenderTarget(S),
        C.render(h, f),
        (S = null),
        (m = !1));
    }),
    (this.isCompositing = function () {
      return m;
    }),
    (this.dispose = function () {
      (a.dispose(),
        o !== null && o.dispose(),
        c !== null && c.dispose(),
        u.dispose(),
        d.dispose());
    }));
}
const ao = new Ut(),
  oo = new xi(1, 1),
  lo = new Ya(1),
  co = new Ga(),
  uo = new Ho(),
  ho = new qa(),
  ga = [],
  _a = [],
  xa = new Float32Array(16),
  va = new Float32Array(9),
  Ma = new Float32Array(4);
function Ti(i, e, t) {
  const n = i[0];
  if (n <= 0 || n > 0) return i;
  const r = e * t;
  let s = ga[r];
  if ((s === void 0 && ((s = new Float32Array(r)), (ga[r] = s)), e !== 0)) {
    n.toArray(s, 0);
    for (let a = 1, o = 0; a !== e; ++a) ((o += t), i[a].toArray(s, o));
  }
  return s;
}
function wt(i, e) {
  if (i.length !== e.length) return !1;
  for (let t = 0, n = i.length; t < n; t++) if (i[t] !== e[t]) return !1;
  return !0;
}
function Ct(i, e) {
  for (let t = 0, n = e.length; t < n; t++) i[t] = e[t];
}
function Pr(i, e) {
  let t = _a[e];
  t === void 0 && ((t = new Int32Array(e)), (_a[e] = t));
  for (let n = 0; n !== e; ++n) t[n] = i.allocateTextureUnit();
  return t;
}
function Hh(i, e) {
  const t = this.cache;
  t[0] !== e && (i.uniform1f(this.addr, e), (t[0] = e));
}
function Vh(i, e) {
  const t = this.cache;
  if (e.x !== void 0)
    (t[0] !== e.x || t[1] !== e.y) &&
      (i.uniform2f(this.addr, e.x, e.y), (t[0] = e.x), (t[1] = e.y));
  else {
    if (wt(t, e)) return;
    (i.uniform2fv(this.addr, e), Ct(t, e));
  }
}
function kh(i, e) {
  const t = this.cache;
  if (e.x !== void 0)
    (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z) &&
      (i.uniform3f(this.addr, e.x, e.y, e.z),
      (t[0] = e.x),
      (t[1] = e.y),
      (t[2] = e.z));
  else if (e.r !== void 0)
    (t[0] !== e.r || t[1] !== e.g || t[2] !== e.b) &&
      (i.uniform3f(this.addr, e.r, e.g, e.b),
      (t[0] = e.r),
      (t[1] = e.g),
      (t[2] = e.b));
  else {
    if (wt(t, e)) return;
    (i.uniform3fv(this.addr, e), Ct(t, e));
  }
}
function Wh(i, e) {
  const t = this.cache;
  if (e.x !== void 0)
    (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z || t[3] !== e.w) &&
      (i.uniform4f(this.addr, e.x, e.y, e.z, e.w),
      (t[0] = e.x),
      (t[1] = e.y),
      (t[2] = e.z),
      (t[3] = e.w));
  else {
    if (wt(t, e)) return;
    (i.uniform4fv(this.addr, e), Ct(t, e));
  }
}
function Xh(i, e) {
  const t = this.cache,
    n = e.elements;
  if (n === void 0) {
    if (wt(t, e)) return;
    (i.uniformMatrix2fv(this.addr, !1, e), Ct(t, e));
  } else {
    if (wt(t, n)) return;
    (Ma.set(n), i.uniformMatrix2fv(this.addr, !1, Ma), Ct(t, n));
  }
}
function qh(i, e) {
  const t = this.cache,
    n = e.elements;
  if (n === void 0) {
    if (wt(t, e)) return;
    (i.uniformMatrix3fv(this.addr, !1, e), Ct(t, e));
  } else {
    if (wt(t, n)) return;
    (va.set(n), i.uniformMatrix3fv(this.addr, !1, va), Ct(t, n));
  }
}
function Yh(i, e) {
  const t = this.cache,
    n = e.elements;
  if (n === void 0) {
    if (wt(t, e)) return;
    (i.uniformMatrix4fv(this.addr, !1, e), Ct(t, e));
  } else {
    if (wt(t, n)) return;
    (xa.set(n), i.uniformMatrix4fv(this.addr, !1, xa), Ct(t, n));
  }
}
function Kh(i, e) {
  const t = this.cache;
  t[0] !== e && (i.uniform1i(this.addr, e), (t[0] = e));
}
function Zh(i, e) {
  const t = this.cache;
  if (e.x !== void 0)
    (t[0] !== e.x || t[1] !== e.y) &&
      (i.uniform2i(this.addr, e.x, e.y), (t[0] = e.x), (t[1] = e.y));
  else {
    if (wt(t, e)) return;
    (i.uniform2iv(this.addr, e), Ct(t, e));
  }
}
function Jh(i, e) {
  const t = this.cache;
  if (e.x !== void 0)
    (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z) &&
      (i.uniform3i(this.addr, e.x, e.y, e.z),
      (t[0] = e.x),
      (t[1] = e.y),
      (t[2] = e.z));
  else {
    if (wt(t, e)) return;
    (i.uniform3iv(this.addr, e), Ct(t, e));
  }
}
function $h(i, e) {
  const t = this.cache;
  if (e.x !== void 0)
    (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z || t[3] !== e.w) &&
      (i.uniform4i(this.addr, e.x, e.y, e.z, e.w),
      (t[0] = e.x),
      (t[1] = e.y),
      (t[2] = e.z),
      (t[3] = e.w));
  else {
    if (wt(t, e)) return;
    (i.uniform4iv(this.addr, e), Ct(t, e));
  }
}
function Qh(i, e) {
  const t = this.cache;
  t[0] !== e && (i.uniform1ui(this.addr, e), (t[0] = e));
}
function jh(i, e) {
  const t = this.cache;
  if (e.x !== void 0)
    (t[0] !== e.x || t[1] !== e.y) &&
      (i.uniform2ui(this.addr, e.x, e.y), (t[0] = e.x), (t[1] = e.y));
  else {
    if (wt(t, e)) return;
    (i.uniform2uiv(this.addr, e), Ct(t, e));
  }
}
function ef(i, e) {
  const t = this.cache;
  if (e.x !== void 0)
    (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z) &&
      (i.uniform3ui(this.addr, e.x, e.y, e.z),
      (t[0] = e.x),
      (t[1] = e.y),
      (t[2] = e.z));
  else {
    if (wt(t, e)) return;
    (i.uniform3uiv(this.addr, e), Ct(t, e));
  }
}
function tf(i, e) {
  const t = this.cache;
  if (e.x !== void 0)
    (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z || t[3] !== e.w) &&
      (i.uniform4ui(this.addr, e.x, e.y, e.z, e.w),
      (t[0] = e.x),
      (t[1] = e.y),
      (t[2] = e.z),
      (t[3] = e.w));
  else {
    if (wt(t, e)) return;
    (i.uniform4uiv(this.addr, e), Ct(t, e));
  }
}
function Lr(i) {
  return (
    i.version === 0 && ((i.compareFunction = 519), (i.needsUpdate = !0)),
    i
  );
}
function nf(i, e, t) {
  const n = this.cache,
    r = t.allocateTextureUnit();
  n[0] !== r && (i.uniform1i(this.addr, r), (n[0] = r));
  let s;
  (this.type === i.SAMPLER_2D_SHADOW ? (s = Lr(oo)) : (s = ao),
    t.setTexture2D(e || s, r));
}
function rf(i, e, t) {
  const n = this.cache,
    r = t.allocateTextureUnit();
  (n[0] !== r && (i.uniform1i(this.addr, r), (n[0] = r)),
    t.setTexture3D(e || uo, r));
}
function sf(i, e, t) {
  const n = this.cache,
    r = t.allocateTextureUnit();
  n[0] !== r && (i.uniform1i(this.addr, r), (n[0] = r));
  let s;
  (this.type === i.SAMPLER_CUBE_SHADOW ? (s = Lr(lo)) : (s = ho),
    t.setTextureCube(e || s, r));
}
function af(i, e, t) {
  const n = this.cache,
    r = t.allocateTextureUnit();
  (n[0] !== r && (i.uniform1i(this.addr, r), (n[0] = r)),
    t.setTexture2DArray(e || co, r));
}
function of(i) {
  switch (i) {
    case 5126:
      return Hh;
    case 35664:
      return Vh;
    case 35665:
      return kh;
    case 35666:
      return Wh;
    case 35674:
      return Xh;
    case 35675:
      return qh;
    case 35676:
      return Yh;
    case 5124:
    case 35670:
      return Kh;
    case 35667:
    case 35671:
      return Zh;
    case 35668:
    case 35672:
      return Jh;
    case 35669:
    case 35673:
      return $h;
    case 5125:
      return Qh;
    case 36294:
      return jh;
    case 36295:
      return ef;
    case 36296:
      return tf;
    case 35678:
    case 36198:
    case 36298:
    case 36306:
    case 35682:
      return nf;
    case 35679:
    case 36299:
    case 36307:
      return rf;
    case 35680:
    case 36300:
    case 36308:
    case 36293:
      return sf;
    case 36289:
    case 36303:
    case 36311:
    case 36292:
      return af;
  }
}
function lf(i, e) {
  i.uniform1fv(this.addr, e);
}
function cf(i, e) {
  const t = Ti(e, this.size, 2);
  i.uniform2fv(this.addr, t);
}
function uf(i, e) {
  const t = Ti(e, this.size, 3);
  i.uniform3fv(this.addr, t);
}
function hf(i, e) {
  const t = Ti(e, this.size, 4);
  i.uniform4fv(this.addr, t);
}
function ff(i, e) {
  const t = Ti(e, this.size, 4);
  i.uniformMatrix2fv(this.addr, !1, t);
}
function df(i, e) {
  const t = Ti(e, this.size, 9);
  i.uniformMatrix3fv(this.addr, !1, t);
}
function pf(i, e) {
  const t = Ti(e, this.size, 16);
  i.uniformMatrix4fv(this.addr, !1, t);
}
function mf(i, e) {
  i.uniform1iv(this.addr, e);
}
function gf(i, e) {
  i.uniform2iv(this.addr, e);
}
function _f(i, e) {
  i.uniform3iv(this.addr, e);
}
function xf(i, e) {
  i.uniform4iv(this.addr, e);
}
function vf(i, e) {
  i.uniform1uiv(this.addr, e);
}
function Mf(i, e) {
  i.uniform2uiv(this.addr, e);
}
function Sf(i, e) {
  i.uniform3uiv(this.addr, e);
}
function Ef(i, e) {
  i.uniform4uiv(this.addr, e);
}
function yf(i, e, t) {
  const n = this.cache,
    r = e.length,
    s = Pr(t, r);
  wt(n, s) || (i.uniform1iv(this.addr, s), Ct(n, s));
  let a;
  this.type === i.SAMPLER_2D_SHADOW ? (a = Lr(oo)) : (a = ao);
  for (let o = 0; o !== r; ++o) t.setTexture2D(e[o] || a, s[o]);
}
function Tf(i, e, t) {
  const n = this.cache,
    r = e.length,
    s = Pr(t, r);
  wt(n, s) || (i.uniform1iv(this.addr, s), Ct(n, s));
  for (let a = 0; a !== r; ++a) t.setTexture3D(e[a] || uo, s[a]);
}
function Af(i, e, t) {
  const n = this.cache,
    r = e.length,
    s = Pr(t, r);
  wt(n, s) || (i.uniform1iv(this.addr, s), Ct(n, s));
  let a;
  this.type === i.SAMPLER_CUBE_SHADOW ? (a = Lr(lo)) : (a = ho);
  for (let o = 0; o !== r; ++o) t.setTextureCube(e[o] || a, s[o]);
}
function bf(i, e, t) {
  const n = this.cache,
    r = e.length,
    s = Pr(t, r);
  wt(n, s) || (i.uniform1iv(this.addr, s), Ct(n, s));
  for (let a = 0; a !== r; ++a) t.setTexture2DArray(e[a] || co, s[a]);
}
function Rf(i) {
  switch (i) {
    case 5126:
      return lf;
    case 35664:
      return cf;
    case 35665:
      return uf;
    case 35666:
      return hf;
    case 35674:
      return ff;
    case 35675:
      return df;
    case 35676:
      return pf;
    case 5124:
    case 35670:
      return mf;
    case 35667:
    case 35671:
      return gf;
    case 35668:
    case 35672:
      return _f;
    case 35669:
    case 35673:
      return xf;
    case 5125:
      return vf;
    case 36294:
      return Mf;
    case 36295:
      return Sf;
    case 36296:
      return Ef;
    case 35678:
    case 36198:
    case 36298:
    case 36306:
    case 35682:
      return yf;
    case 35679:
    case 36299:
    case 36307:
      return Tf;
    case 35680:
    case 36300:
    case 36308:
    case 36293:
      return Af;
    case 36289:
    case 36303:
    case 36311:
    case 36292:
      return bf;
  }
}
class wf {
  constructor(e, t, n) {
    ((this.id = e),
      (this.addr = n),
      (this.cache = []),
      (this.type = t.type),
      (this.setValue = of(t.type)));
  }
}
class Cf {
  constructor(e, t, n) {
    ((this.id = e),
      (this.addr = n),
      (this.cache = []),
      (this.type = t.type),
      (this.size = t.size),
      (this.setValue = Rf(t.type)));
  }
}
class Pf {
  constructor(e) {
    ((this.id = e), (this.seq = []), (this.map = {}));
  }
  setValue(e, t, n) {
    const r = this.seq;
    for (let s = 0, a = r.length; s !== a; ++s) {
      const o = r[s];
      o.setValue(e, t[o.id], n);
    }
  }
}
const is = /(\w+)(\])?(\[|\.)?/g;
function Sa(i, e) {
  (i.seq.push(e), (i.map[e.id] = e));
}
function Lf(i, e, t) {
  const n = i.name,
    r = n.length;
  for (is.lastIndex = 0; ;) {
    const s = is.exec(n),
      a = is.lastIndex;
    let o = s[1];
    const c = s[2] === "]",
      l = s[3];
    if ((c && (o = o | 0), l === void 0 || (l === "[" && a + 2 === r))) {
      Sa(t, l === void 0 ? new wf(o, i, e) : new Cf(o, i, e));
      break;
    } else {
      let d = t.map[o];
      (d === void 0 && ((d = new Pf(o)), Sa(t, d)), (t = d));
    }
  }
}
class Er {
  constructor(e, t) {
    ((this.seq = []), (this.map = {}));
    const n = e.getProgramParameter(t, e.ACTIVE_UNIFORMS);
    for (let a = 0; a < n; ++a) {
      const o = e.getActiveUniform(t, a),
        c = e.getUniformLocation(t, o.name);
      Lf(o, c, this);
    }
    const r = [],
      s = [];
    for (const a of this.seq)
      a.type === e.SAMPLER_2D_SHADOW ||
      a.type === e.SAMPLER_CUBE_SHADOW ||
      a.type === e.SAMPLER_2D_ARRAY_SHADOW
        ? r.push(a)
        : s.push(a);
    r.length > 0 && (this.seq = r.concat(s));
  }
  setValue(e, t, n, r) {
    const s = this.map[t];
    s !== void 0 && s.setValue(e, n, r);
  }
  setOptional(e, t, n) {
    const r = t[n];
    r !== void 0 && this.setValue(e, n, r);
  }
  static upload(e, t, n, r) {
    for (let s = 0, a = t.length; s !== a; ++s) {
      const o = t[s],
        c = n[o.id];
      c.needsUpdate !== !1 && o.setValue(e, c.value, r);
    }
  }
  static seqWithValue(e, t) {
    const n = [];
    for (let r = 0, s = e.length; r !== s; ++r) {
      const a = e[r];
      a.id in t && n.push(a);
    }
    return n;
  }
}
function Ea(i, e, t) {
  const n = i.createShader(e);
  return (i.shaderSource(n, t), i.compileShader(n), n);
}
const Df = 37297;
let Nf = 0;
function If(i, e) {
  const t = i.split(`
`),
    n = [],
    r = Math.max(e - 6, 0),
    s = Math.min(e + 6, t.length);
  for (let a = r; a < s; a++) {
    const o = a + 1;
    n.push(`${o === e ? ">" : " "} ${o}: ${t[a]}`);
  }
  return n.join(`
`);
}
const ya = new ze();
function Uf(i) {
  je._getMatrix(ya, je.workingColorSpace, i);
  const e = `mat3( ${ya.elements.map((t) => t.toFixed(4))} )`;
  switch (je.getTransfer(i)) {
    case Tr:
      return [e, "LinearTransferOETF"];
    case ot:
      return [e, "sRGBTransferOETF"];
    default:
      return (
        Fe("WebGLProgram: Unsupported color space: ", i),
        [e, "LinearTransferOETF"]
      );
  }
}
function Ta(i, e, t) {
  const n = i.getShaderParameter(e, i.COMPILE_STATUS),
    s = (i.getShaderInfoLog(e) || "").trim();
  if (n && s === "") return "";
  const a = /ERROR: 0:(\d+)/.exec(s);
  if (a) {
    const o = parseInt(a[1]);
    return (
      t.toUpperCase() +
      `

` +
      s +
      `

` +
      If(i.getShaderSource(e), o)
    );
  } else return s;
}
function Ff(i, e) {
  const t = Uf(e);
  return [
    `vec4 ${i}( vec4 value ) {`,
    `	return ${t[1]}( vec4( ${t[0]} * value.rgb, value.a ) );`,
    "}",
  ].join(`
`);
}
const Of = {
  1: "Linear",
  2: "Reinhard",
  3: "Cineon",
  4: "ACESFilmic",
  6: "AgX",
  7: "Neutral",
  5: "Custom",
};
function Bf(i, e) {
  const t = Of[e];
  return t === void 0
    ? (Fe("WebGLProgram: Unsupported toneMapping:", e),
      "vec3 " + i + "( vec3 color ) { return LinearToneMapping( color ); }")
    : "vec3 " + i + "( vec3 color ) { return " + t + "ToneMapping( color ); }";
}
const Mr = new O();
function Gf() {
  je.getLuminanceCoefficients(Mr);
  const i = Mr.x.toFixed(4),
    e = Mr.y.toFixed(4),
    t = Mr.z.toFixed(4);
  return [
    "float luminance( const in vec3 rgb ) {",
    `	const vec3 weights = vec3( ${i}, ${e}, ${t} );`,
    "	return dot( weights, rgb );",
    "}",
  ].join(`
`);
}
function zf(i) {
  return [
    i.extensionClipCullDistance
      ? "#extension GL_ANGLE_clip_cull_distance : require"
      : "",
    i.extensionMultiDraw ? "#extension GL_ANGLE_multi_draw : require" : "",
  ].filter(Bi).join(`
`);
}
function Hf(i) {
  const e = [];
  for (const t in i) {
    const n = i[t];
    n !== !1 && e.push("#define " + t + " " + n);
  }
  return e.join(`
`);
}
function Vf(i, e) {
  const t = {},
    n = i.getProgramParameter(e, i.ACTIVE_ATTRIBUTES);
  for (let r = 0; r < n; r++) {
    const s = i.getActiveAttrib(e, r),
      a = s.name;
    let o = 1;
    (s.type === i.FLOAT_MAT2 && (o = 2),
      s.type === i.FLOAT_MAT3 && (o = 3),
      s.type === i.FLOAT_MAT4 && (o = 4),
      (t[a] = {
        type: s.type,
        location: i.getAttribLocation(e, a),
        locationSize: o,
      }));
  }
  return t;
}
function Bi(i) {
  return i !== "";
}
function Aa(i, e) {
  const t =
    e.numSpotLightShadows + e.numSpotLightMaps - e.numSpotLightShadowsWithMaps;
  return i
    .replace(/NUM_SUN_LIGHTS/g, e.numSunLights)
    .replace(/NUM_DIR_LIGHTS/g, e.numDirLights)
    .replace(/NUM_SPOT_LIGHTS/g, e.numSpotLights)
    .replace(/NUM_SPOT_LIGHT_MAPS/g, e.numSpotLightMaps)
    .replace(/NUM_SPOT_LIGHT_COORDS/g, t)
    .replace(/NUM_RECT_AREA_LIGHTS/g, e.numRectAreaLights)
    .replace(/NUM_POINT_LIGHTS/g, e.numPointLights)
    .replace(/NUM_HEMI_LIGHTS/g, e.numHemiLights)
    .replace(/NUM_SUN_LIGHT_SHADOWS/g, e.numSunLightShadows)
    .replace(/NUM_DIR_LIGHT_SHADOWS/g, e.numDirLightShadows)
    .replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g, e.numSpotLightShadowsWithMaps)
    .replace(/NUM_SPOT_LIGHT_SHADOWS/g, e.numSpotLightShadows)
    .replace(/NUM_POINT_LIGHT_SHADOWS/g, e.numPointLightShadows)
    .replace(/NUM_LIGHT_PROBE_GRIDS/g, e.numLightProbeGrids);
}
function ba(i, e) {
  return i
    .replace(/NUM_CLIPPING_PLANES/g, e.numClippingPlanes)
    .replace(
      /UNION_CLIPPING_PLANES/g,
      e.numClippingPlanes - e.numClipIntersection,
    );
}
const kf = /^[ \t]*#include +<([\w\d./]+)>/gm;
function os(i) {
  return i.replace(kf, Wf);
}
function Wf(i, e) {
  const t = Ke[e];
  if (t === void 0)
    throw new Error("THREE.WebGLProgram: Can not resolve #include <" + e + ">");
  return os(t);
}
const Xf =
  /#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;
function Ra(i) {
  return i.replace(Xf, qf);
}
function qf(i, e, t, n) {
  let r = "";
  for (let s = parseInt(e); s < parseInt(t); s++)
    r += n
      .replace(/\[\s*i\s*\]/g, "[ " + s + " ]")
      .replace(/UNROLLED_LOOP_INDEX/g, s);
  return r;
}
function wa(i) {
  let e = `precision ${i.precision} float;
	precision ${i.precision} int;
	precision ${i.precision} sampler2D;
	precision ${i.precision} samplerCube;
	precision ${i.precision} sampler3D;
	precision ${i.precision} sampler2DArray;
	precision ${i.precision} sampler2DShadow;
	precision ${i.precision} samplerCubeShadow;
	precision ${i.precision} sampler2DArrayShadow;
	precision ${i.precision} isampler2D;
	precision ${i.precision} isampler3D;
	precision ${i.precision} isamplerCube;
	precision ${i.precision} isampler2DArray;
	precision ${i.precision} usampler2D;
	precision ${i.precision} usampler3D;
	precision ${i.precision} usamplerCube;
	precision ${i.precision} usampler2DArray;
	`;
  return (
    i.precision === "highp"
      ? (e += `
#define HIGH_PRECISION`)
      : i.precision === "mediump"
        ? (e += `
#define MEDIUM_PRECISION`)
        : i.precision === "lowp" &&
          (e += `
#define LOW_PRECISION`),
    e
  );
}
const Yf = { 1: "SHADOWMAP_TYPE_PCF", 3: "SHADOWMAP_TYPE_VSM" };
function Kf(i) {
  return Yf[i.shadowMapType] || "SHADOWMAP_TYPE_BASIC";
}
const Zf = { 302: "ENVMAP_MODE_REFRACTION" };
function Jf(i) {
  return i.envMap === !1
    ? "ENVMAP_MODE_REFLECTION"
    : Zf[i.envMapMode] || "ENVMAP_MODE_REFLECTION";
}
const $f = {
  0: "ENVMAP_BLENDING_MULTIPLY",
  1: "ENVMAP_BLENDING_MIX",
  2: "ENVMAP_BLENDING_ADD",
};
function Qf(i) {
  return i.envMap === !1
    ? "ENVMAP_BLENDING_NONE"
    : $f[i.combine] || "ENVMAP_BLENDING_NONE";
}
function jf(i, e, t, n) {
  const r = i.getContext(),
    s = t.defines;
  let a = t.vertexShader,
    o = t.fragmentShader;
  const c = Kf(t),
    l = t.envMapPMREM === !0 ? "ENVMAP_TYPE_PMREM" : "ENVMAP_TYPE_CUBE",
    u = Jf(t),
    d = Qf(t),
    h = zf(t),
    f = Hf(s),
    _ = r.createProgram();
  let T,
    m,
    p = t.glslVersion
      ? "#version " +
        t.glslVersion +
        `
`
      : "";
  (t.isRawShaderMaterial
    ? ((T = [
        "#define SHADER_TYPE " + t.shaderType,
        "#define SHADER_NAME " + t.shaderName,
        f,
      ].filter(Bi).join(`
`)),
      T.length > 0 &&
        (T += `
`),
      (m = [
        "#define SHADER_TYPE " + t.shaderType,
        "#define SHADER_NAME " + t.shaderName,
        f,
      ].filter(Bi).join(`
`)),
      m.length > 0 &&
        (m += `
`))
    : ((T = [
        wa(t),
        "#define SHADER_TYPE " + t.shaderType,
        "#define SHADER_NAME " + t.shaderName,
        f,
        t.extensionClipCullDistance ? "#define USE_CLIP_DISTANCE" : "",
        t.batching ? "#define USE_BATCHING" : "",
        t.batchingColor ? "#define USE_BATCHING_COLOR" : "",
        t.instancing ? "#define USE_INSTANCING" : "",
        t.instancingColor ? "#define USE_INSTANCING_COLOR" : "",
        t.instancingMorph ? "#define USE_INSTANCING_MORPH" : "",
        t.useFog && t.fog ? "#define USE_FOG" : "",
        t.useFog && t.fogExp2 ? "#define FOG_EXP2" : "",
        t.map ? "#define USE_MAP" : "",
        t.envMap ? "#define USE_ENVMAP" : "",
        t.envMap ? "#define " + u : "",
        t.lightMap ? "#define USE_LIGHTMAP" : "",
        t.aoMap ? "#define USE_AOMAP" : "",
        t.bumpMap ? "#define USE_BUMPMAP" : "",
        t.normalMap ? "#define USE_NORMALMAP" : "",
        t.normalMapObjectSpace ? "#define USE_NORMALMAP_OBJECTSPACE" : "",
        t.normalMapTangentSpace ? "#define USE_NORMALMAP_TANGENTSPACE" : "",
        t.displacementMap ? "#define USE_DISPLACEMENTMAP" : "",
        t.emissiveMap ? "#define USE_EMISSIVEMAP" : "",
        t.anisotropy ? "#define USE_ANISOTROPY" : "",
        t.anisotropyMap ? "#define USE_ANISOTROPYMAP" : "",
        t.clearcoatMap ? "#define USE_CLEARCOATMAP" : "",
        t.clearcoatRoughnessMap ? "#define USE_CLEARCOAT_ROUGHNESSMAP" : "",
        t.clearcoatNormalMap ? "#define USE_CLEARCOAT_NORMALMAP" : "",
        t.diffuseRoughnessMap ? "#define USE_DIFFUSE_ROUGHNESSMAP" : "",
        t.iridescenceMap ? "#define USE_IRIDESCENCEMAP" : "",
        t.iridescenceThicknessMap ? "#define USE_IRIDESCENCE_THICKNESSMAP" : "",
        t.specularMap ? "#define USE_SPECULARMAP" : "",
        t.specularColorMap ? "#define USE_SPECULAR_COLORMAP" : "",
        t.specularIntensityMap ? "#define USE_SPECULAR_INTENSITYMAP" : "",
        t.roughnessMap ? "#define USE_ROUGHNESSMAP" : "",
        t.metalnessMap ? "#define USE_METALNESSMAP" : "",
        t.alphaMap ? "#define USE_ALPHAMAP" : "",
        t.alphaHash ? "#define USE_ALPHAHASH" : "",
        t.transmission ? "#define USE_TRANSMISSION" : "",
        t.transmissionMap ? "#define USE_TRANSMISSIONMAP" : "",
        t.thicknessMap ? "#define USE_THICKNESSMAP" : "",
        t.sheenColorMap ? "#define USE_SHEEN_COLORMAP" : "",
        t.sheenRoughnessMap ? "#define USE_SHEEN_ROUGHNESSMAP" : "",
        t.mapUv ? "#define MAP_UV " + t.mapUv : "",
        t.alphaMapUv ? "#define ALPHAMAP_UV " + t.alphaMapUv : "",
        t.lightMapUv ? "#define LIGHTMAP_UV " + t.lightMapUv : "",
        t.aoMapUv ? "#define AOMAP_UV " + t.aoMapUv : "",
        t.emissiveMapUv ? "#define EMISSIVEMAP_UV " + t.emissiveMapUv : "",
        t.bumpMapUv ? "#define BUMPMAP_UV " + t.bumpMapUv : "",
        t.normalMapUv ? "#define NORMALMAP_UV " + t.normalMapUv : "",
        t.displacementMapUv
          ? "#define DISPLACEMENTMAP_UV " + t.displacementMapUv
          : "",
        t.metalnessMapUv ? "#define METALNESSMAP_UV " + t.metalnessMapUv : "",
        t.roughnessMapUv ? "#define ROUGHNESSMAP_UV " + t.roughnessMapUv : "",
        t.anisotropyMapUv
          ? "#define ANISOTROPYMAP_UV " + t.anisotropyMapUv
          : "",
        t.clearcoatMapUv ? "#define CLEARCOATMAP_UV " + t.clearcoatMapUv : "",
        t.clearcoatNormalMapUv
          ? "#define CLEARCOAT_NORMALMAP_UV " + t.clearcoatNormalMapUv
          : "",
        t.clearcoatRoughnessMapUv
          ? "#define CLEARCOAT_ROUGHNESSMAP_UV " + t.clearcoatRoughnessMapUv
          : "",
        t.diffuseRoughnessMapUv
          ? "#define DIFFUSE_ROUGHNESSMAP_UV " + t.diffuseRoughnessMapUv
          : "",
        t.iridescenceMapUv
          ? "#define IRIDESCENCEMAP_UV " + t.iridescenceMapUv
          : "",
        t.iridescenceThicknessMapUv
          ? "#define IRIDESCENCE_THICKNESSMAP_UV " + t.iridescenceThicknessMapUv
          : "",
        t.sheenColorMapUv
          ? "#define SHEEN_COLORMAP_UV " + t.sheenColorMapUv
          : "",
        t.sheenRoughnessMapUv
          ? "#define SHEEN_ROUGHNESSMAP_UV " + t.sheenRoughnessMapUv
          : "",
        t.specularMapUv ? "#define SPECULARMAP_UV " + t.specularMapUv : "",
        t.specularColorMapUv
          ? "#define SPECULAR_COLORMAP_UV " + t.specularColorMapUv
          : "",
        t.specularIntensityMapUv
          ? "#define SPECULAR_INTENSITYMAP_UV " + t.specularIntensityMapUv
          : "",
        t.transmissionMapUv
          ? "#define TRANSMISSIONMAP_UV " + t.transmissionMapUv
          : "",
        t.thicknessMapUv ? "#define THICKNESSMAP_UV " + t.thicknessMapUv : "",
        t.vertexTangents && t.flatShading === !1 ? "#define USE_TANGENT" : "",
        t.vertexNormals ? "#define HAS_NORMAL" : "",
        t.vertexColors ? "#define USE_COLOR" : "",
        t.vertexAlphas ? "#define USE_COLOR_ALPHA" : "",
        t.vertexUv1s ? "#define USE_UV1" : "",
        t.vertexUv2s ? "#define USE_UV2" : "",
        t.vertexUv3s ? "#define USE_UV3" : "",
        t.pointsUvs ? "#define USE_POINTS_UV" : "",
        t.flatShading ? "#define FLAT_SHADED" : "",
        t.skinning ? "#define USE_SKINNING" : "",
        t.morphTargets ? "#define USE_MORPHTARGETS" : "",
        t.morphNormals && t.flatShading === !1
          ? "#define USE_MORPHNORMALS"
          : "",
        t.morphColors ? "#define USE_MORPHCOLORS" : "",
        t.morphTargetsCount > 0
          ? "#define MORPHTARGETS_TEXTURE_STRIDE " + t.morphTextureStride
          : "",
        t.morphTargetsCount > 0
          ? "#define MORPHTARGETS_COUNT " + t.morphTargetsCount
          : "",
        t.doubleSided ? "#define DOUBLE_SIDED" : "",
        t.flipSided ? "#define FLIP_SIDED" : "",
        t.shadowMapEnabled ? "#define USE_SHADOWMAP" : "",
        t.shadowMapEnabled ? "#define " + c : "",
        t.sizeAttenuation ? "#define USE_SIZEATTENUATION" : "",
        t.numLightProbes > 0 ? "#define USE_LIGHT_PROBES" : "",
        t.logarithmicDepthBuffer ? "#define USE_LOGARITHMIC_DEPTH_BUFFER" : "",
        t.reversedDepthBuffer ? "#define USE_REVERSED_DEPTH_BUFFER" : "",
        "uniform mat4 modelMatrix;",
        "uniform mat4 modelViewMatrix;",
        "uniform mat4 projectionMatrix;",
        "uniform mat4 viewMatrix;",
        "uniform mat3 normalMatrix;",
        "uniform vec3 cameraPosition;",
        "uniform bool isOrthographic;",
        "#ifdef USE_INSTANCING",
        "	attribute mat4 instanceMatrix;",
        "#endif",
        "#ifdef USE_INSTANCING_COLOR",
        "	attribute vec3 instanceColor;",
        "#endif",
        "#ifdef USE_INSTANCING_MORPH",
        "	uniform sampler2D morphTexture;",
        "#endif",
        "attribute vec3 position;",
        "attribute vec3 normal;",
        "attribute vec2 uv;",
        "#ifdef USE_UV1",
        "	attribute vec2 uv1;",
        "#endif",
        "#ifdef USE_UV2",
        "	attribute vec2 uv2;",
        "#endif",
        "#ifdef USE_UV3",
        "	attribute vec2 uv3;",
        "#endif",
        "#ifdef USE_TANGENT",
        "	attribute vec4 tangent;",
        "#endif",
        "#if defined( USE_COLOR_ALPHA )",
        "	attribute vec4 color;",
        "#elif defined( USE_COLOR )",
        "	attribute vec3 color;",
        "#endif",
        "#ifdef USE_SKINNING",
        "	attribute vec4 skinIndex;",
        "	attribute vec4 skinWeight;",
        "#endif",
        `
`,
      ].filter(Bi).join(`
`)),
      (m = [
        wa(t),
        "#define SHADER_TYPE " + t.shaderType,
        "#define SHADER_NAME " + t.shaderName,
        f,
        t.useFog && t.fog ? "#define USE_FOG" : "",
        t.useFog && t.fogExp2 ? "#define FOG_EXP2" : "",
        t.alphaToCoverage ? "#define ALPHA_TO_COVERAGE" : "",
        t.map ? "#define USE_MAP" : "",
        t.matcap ? "#define USE_MATCAP" : "",
        t.envMap ? "#define USE_ENVMAP" : "",
        t.envMap ? "#define " + l : "",
        t.envMap ? "#define " + u : "",
        t.envMap ? "#define " + d : "",
        t.envMapPMREM ? "#define ENVMAP_MAX_LOD " + t.envMapMaxLod + ".0" : "",
        t.envMapPMREM ? "#define ENVMAP_SIZE " + t.envMapSize + ".0" : "",
        t.lightMap ? "#define USE_LIGHTMAP" : "",
        t.aoMap ? "#define USE_AOMAP" : "",
        t.bumpMap ? "#define USE_BUMPMAP" : "",
        t.normalMap ? "#define USE_NORMALMAP" : "",
        t.normalMapObjectSpace ? "#define USE_NORMALMAP_OBJECTSPACE" : "",
        t.normalMapTangentSpace ? "#define USE_NORMALMAP_TANGENTSPACE" : "",
        t.packedNormalMap ? "#define USE_PACKED_NORMALMAP" : "",
        t.emissiveMap ? "#define USE_EMISSIVEMAP" : "",
        t.anisotropy ? "#define USE_ANISOTROPY" : "",
        t.anisotropyMap ? "#define USE_ANISOTROPYMAP" : "",
        t.clearcoat ? "#define USE_CLEARCOAT" : "",
        t.clearcoatMap ? "#define USE_CLEARCOATMAP" : "",
        t.clearcoatRoughnessMap ? "#define USE_CLEARCOAT_ROUGHNESSMAP" : "",
        t.clearcoatNormalMap ? "#define USE_CLEARCOAT_NORMALMAP" : "",
        t.diffuseRoughness ? "#define USE_DIFFUSE_ROUGHNESS" : "",
        t.diffuseRoughnessMap ? "#define USE_DIFFUSE_ROUGHNESSMAP" : "",
        t.dispersion ? "#define USE_DISPERSION" : "",
        t.retroreflection ? "#define USE_RETROREFLECTION" : "",
        t.iridescence ? "#define USE_IRIDESCENCE" : "",
        t.iridescenceMap ? "#define USE_IRIDESCENCEMAP" : "",
        t.iridescenceThicknessMap ? "#define USE_IRIDESCENCE_THICKNESSMAP" : "",
        t.specularMap ? "#define USE_SPECULARMAP" : "",
        t.specularColorMap ? "#define USE_SPECULAR_COLORMAP" : "",
        t.specularIntensityMap ? "#define USE_SPECULAR_INTENSITYMAP" : "",
        t.roughnessMap ? "#define USE_ROUGHNESSMAP" : "",
        t.metalnessMap ? "#define USE_METALNESSMAP" : "",
        t.alphaMap ? "#define USE_ALPHAMAP" : "",
        t.alphaTest ? "#define USE_ALPHATEST" : "",
        t.alphaHash ? "#define USE_ALPHAHASH" : "",
        t.sheen ? "#define USE_SHEEN" : "",
        t.sheenColorMap ? "#define USE_SHEEN_COLORMAP" : "",
        t.sheenRoughnessMap ? "#define USE_SHEEN_ROUGHNESSMAP" : "",
        t.transmission ? "#define USE_TRANSMISSION" : "",
        t.transmissionMap ? "#define USE_TRANSMISSIONMAP" : "",
        t.thicknessMap ? "#define USE_THICKNESSMAP" : "",
        t.vertexTangents && t.flatShading === !1 ? "#define USE_TANGENT" : "",
        t.vertexColors || t.instancingColor ? "#define USE_COLOR" : "",
        t.vertexAlphas || t.batchingColor ? "#define USE_COLOR_ALPHA" : "",
        t.vertexUv1s ? "#define USE_UV1" : "",
        t.vertexUv2s ? "#define USE_UV2" : "",
        t.vertexUv3s ? "#define USE_UV3" : "",
        t.pointsUvs ? "#define USE_POINTS_UV" : "",
        t.gradientMap ? "#define USE_GRADIENTMAP" : "",
        t.flatShading ? "#define FLAT_SHADED" : "",
        t.doubleSided ? "#define DOUBLE_SIDED" : "",
        t.flipSided ? "#define FLIP_SIDED" : "",
        t.shadowMapEnabled ? "#define USE_SHADOWMAP" : "",
        t.shadowMapEnabled ? "#define " + c : "",
        t.premultipliedAlpha ? "#define PREMULTIPLIED_ALPHA" : "",
        t.numLightProbes > 0 ? "#define USE_LIGHT_PROBES" : "",
        t.decodeVideoTexture ? "#define DECODE_VIDEO_TEXTURE" : "",
        t.decodeVideoTextureEmissive
          ? "#define DECODE_VIDEO_TEXTURE_EMISSIVE"
          : "",
        t.logarithmicDepthBuffer ? "#define USE_LOGARITHMIC_DEPTH_BUFFER" : "",
        t.reversedDepthBuffer ? "#define USE_REVERSED_DEPTH_BUFFER" : "",
        "uniform mat4 viewMatrix;",
        "uniform vec3 cameraPosition;",
        "uniform bool isOrthographic;",
        t.toneMapping !== 0 ? "#define TONE_MAPPING" : "",
        t.toneMapping !== 0 ? Ke.tonemapping_pars_fragment : "",
        t.toneMapping !== 0 ? Bf("toneMapping", t.toneMapping) : "",
        t.dithering ? "#define DITHERING" : "",
        t.opaque ? "#define OPAQUE" : "",
        Ke.colorspace_pars_fragment,
        Ff("linearToOutputTexel", t.outputColorSpace),
        Gf(),
        t.useDepthPacking ? "#define DEPTH_PACKING " + t.depthPacking : "",
        `
`,
      ].filter(Bi).join(`
`))),
    (a = os(a)),
    (a = Aa(a, t)),
    (a = ba(a, t)),
    (o = os(o)),
    (o = Aa(o, t)),
    (o = ba(o, t)),
    (a = Ra(a)),
    (o = Ra(o)),
    t.isRawShaderMaterial !== !0 &&
      ((p = `#version 300 es
`),
      (T =
        [
          h,
          "#define attribute in",
          "#define varying out",
          "#define texture2D texture",
        ].join(`
`) +
        `
` +
        T),
      (m =
        [
          "#define varying in",
          t.glslVersion === Is
            ? ""
            : "layout(location = 0) out highp vec4 pc_fragColor;",
          t.glslVersion === Is ? "" : "#define gl_FragColor pc_fragColor",
          "#define gl_FragDepthEXT gl_FragDepth",
          "#define texture2D texture",
          "#define textureCube texture",
          "#define texture2DProj textureProj",
          "#define texture2DLodEXT textureLod",
          "#define texture2DProjLodEXT textureProjLod",
          "#define textureCubeLodEXT textureLod",
          "#define texture2DGradEXT textureGrad",
          "#define texture2DProjGradEXT textureProjGrad",
          "#define textureCubeGradEXT textureGrad",
        ].join(`
`) +
        `
` +
        m)));
  const S = p + T + a,
    b = p + m + o,
    M = Ea(r, r.VERTEX_SHADER, S),
    C = Ea(r, r.FRAGMENT_SHADER, b);
  (r.attachShader(_, M),
    r.attachShader(_, C),
    t.index0AttributeName !== void 0
      ? r.bindAttribLocation(_, 0, t.index0AttributeName)
      : t.hasPositionAttribute === !0 && r.bindAttribLocation(_, 0, "position"),
    r.linkProgram(_));
  function R(P) {
    if (i.debug.checkShaderErrors) {
      const G = r.getProgramInfoLog(_) || "",
        F = r.getShaderInfoLog(M) || "",
        q = r.getShaderInfoLog(C) || "",
        I = G.trim(),
        Y = F.trim(),
        J = q.trim();
      let X = !0,
        le = !0;
      if (r.getProgramParameter(_, r.LINK_STATUS) === !1)
        if (((X = !1), typeof i.debug.onShaderError == "function"))
          i.debug.onShaderError(r, _, M, C);
        else {
          const K = Ta(r, M, "vertex"),
            ie = Ta(r, C, "fragment");
          st(
            "WebGLProgram: Shader Error " +
              r.getError() +
              " - VALIDATE_STATUS " +
              r.getProgramParameter(_, r.VALIDATE_STATUS) +
              `

Material Name: ` +
              P.name +
              `
Material Type: ` +
              P.type +
              `

Program Info Log: ` +
              I +
              `
` +
              K +
              `
` +
              ie,
          );
        }
      else
        I !== ""
          ? Fe("WebGLProgram: Program Info Log:", I)
          : (Y === "" || J === "") && (le = !1);
      le &&
        (P.diagnostics = {
          runnable: X,
          programLog: I,
          vertexShader: { log: Y, prefix: T },
          fragmentShader: { log: J, prefix: m },
        });
    }
    (r.deleteShader(M), r.deleteShader(C), (g = new Er(r, _)), (y = Vf(r, _)));
  }
  let g;
  this.getUniforms = function () {
    return (g === void 0 && R(this), g);
  };
  let y;
  this.getAttributes = function () {
    return (y === void 0 && R(this), y);
  };
  let D = t.rendererExtensionParallelShaderCompile === !1;
  return (
    (this.isReady = function () {
      return (D === !1 && (D = r.getProgramParameter(_, Df)), D);
    }),
    (this.destroy = function () {
      (n.releaseStatesOfProgram(this),
        r.deleteProgram(_),
        (this.program = void 0));
    }),
    (this.type = t.shaderType),
    (this.name = t.shaderName),
    (this.id = Nf++),
    (this.cacheKey = e),
    (this.usedTimes = 1),
    (this.program = _),
    (this.vertexShader = M),
    (this.fragmentShader = C),
    this
  );
}
let ed = 0;
class td {
  constructor() {
    ((this.shaderCache = new Map()), (this.materialCache = new Map()));
  }
  update(e, t, n) {
    const r = this._getShaderCacheForMaterial(e);
    return (
      r.has(t) === !1 && (r.add(t), t.usedTimes++),
      r.has(n) === !1 && (r.add(n), n.usedTimes++),
      this
    );
  }
  remove(e) {
    const t = this.materialCache.get(e);
    for (const n of t)
      (n.usedTimes--, n.usedTimes === 0 && this.shaderCache.delete(n.code));
    return (this.materialCache.delete(e), this);
  }
  getVertexShaderStage(e) {
    return this._getShaderStage(e.vertexShader);
  }
  getFragmentShaderStage(e) {
    return this._getShaderStage(e.fragmentShader);
  }
  dispose() {
    (this.shaderCache.clear(), this.materialCache.clear());
  }
  _getShaderCacheForMaterial(e) {
    const t = this.materialCache;
    let n = t.get(e);
    return (n === void 0 && ((n = new Set()), t.set(e, n)), n);
  }
  _getShaderStage(e) {
    const t = this.shaderCache;
    let n = t.get(e);
    return (n === void 0 && ((n = new nd(e)), t.set(e, n)), n);
  }
}
class nd {
  constructor(e) {
    ((this.id = ed++), (this.code = e), (this.usedTimes = 0));
  }
}
function id(i) {
  return i === 1030 || i === 37490 || i === 36285;
}
function rd(i, e, t, n, r, s) {
  const a = new za(),
    o = new td(),
    c = new Set(),
    l = [],
    u = new Map(),
    d = n.logarithmicDepthBuffer,
    h = {
      MeshDepthMaterial: "depth",
      MeshDistanceMaterial: "distance",
      MeshNormalMaterial: "normal",
      MeshBasicMaterial: "basic",
      MeshLambertMaterial: "lambert",
      MeshPhongMaterial: "phong",
      MeshToonMaterial: "toon",
      MeshStandardMaterial: "physical",
      MeshPhysicalMaterial: "physical",
      MeshMatcapMaterial: "matcap",
      LineBasicMaterial: "basic",
      LineDashedMaterial: "dashed",
      PointsMaterial: "points",
      ShadowMaterial: "shadow",
      SpriteMaterial: "sprite",
    };
  function f(g) {
    return (c.add(g), g === 0 ? "uv" : `uv${g}`);
  }
  function _(g, y, D, P, G, F) {
    const q = P.fog,
      I = G.geometry,
      Y =
        g.isMeshStandardMaterial ||
        g.isMeshLambertMaterial ||
        g.isMeshPhongMaterial
          ? P.environment
          : null,
      J =
        g.isMeshStandardMaterial ||
        (g.isMeshLambertMaterial && !g.envMap) ||
        (g.isMeshPhongMaterial && !g.envMap),
      X = e.get(g.envMap || Y, J),
      le = h[g.type];
    let K = n.precision;
    g.precision !== null &&
      ((K = n.getMaxPrecision(g.precision)),
      K !== g.precision &&
        Fe(
          "WebGLProgram.getParameters:",
          g.precision,
          "not supported, using",
          K,
          "instead.",
        ));
    const ie =
        I.morphAttributes.position ||
        I.morphAttributes.normal ||
        I.morphAttributes.color,
      ae = ie !== void 0 ? ie.length : 0;
    let be = 0;
    (I.morphAttributes.position !== void 0 && (be = 1),
      I.morphAttributes.normal !== void 0 && (be = 2),
      I.morphAttributes.color !== void 0 && (be = 3));
    let Ue, j, Me, ye;
    if (le) {
      const xe = mn[le];
      ((Ue = xe.vertexShader), (j = xe.fragmentShader));
    } else {
      ((Ue = g.vertexShader), (j = g.fragmentShader));
      const xe = o.getVertexShaderStage(g),
        Ze = o.getFragmentShaderStage(g);
      (o.update(g, xe, Ze), (Me = xe.id), (ye = Ze.id));
    }
    const De = i.getRenderTarget(),
      Se = i.state.buffers.depth.getReversed(),
      Oe = G.isInstancedMesh === !0,
      _t = G.isBatchedMesh === !0,
      Ie = !!g.map,
      Ge = !!g.matcap,
      at = !!X,
      Ye = at && X.isPMREMTexture === !0,
      bt = !!g.aoMap,
      xt = !!g.lightMap,
      Pt = !!g.bumpMap && g.wireframe === !1,
      mt = !!g.normalMap,
      Ht = !!g.displacementMap,
      vt = !!g.emissiveMap,
      yt = !!g.metalnessMap,
      Gt = !!g.roughnessMap,
      ut = g.anisotropy > 0,
      B = g.clearcoat > 0,
      Vt = g.diffuseRoughness > 0,
      ft = g.dispersion > 0,
      ct = g.retroreflectivity > 0,
      ve = g.iridescence > 0,
      it = g.sheen > 0,
      Ne = g.transmission > 0,
      Be = ut && !!g.anisotropyMap,
      w = B && !!g.clearcoatMap,
      x = B && !!g.clearcoatNormalMap,
      H = B && !!g.clearcoatRoughnessMap,
      oe = Vt && !!g.diffuseRoughnessMap,
      ne = ve && !!g.iridescenceMap,
      fe = ve && !!g.iridescenceThicknessMap,
      he = it && !!g.sheenColorMap,
      $ = it && !!g.sheenRoughnessMap,
      Q = !!g.specularMap,
      de = !!g.specularColorMap,
      L = !!g.specularIntensityMap,
      ee = Ne && !!g.transmissionMap,
      Z = Ne && !!g.thicknessMap,
      pe = !!g.gradientMap,
      ue = !!g.alphaMap,
      me = g.alphaTest > 0,
      Re = !!g.alphaHash,
      Xe = !!g.extensions;
    let ce = 0;
    g.toneMapped &&
      (De === null || De.isXRRenderTarget === !0) &&
      (ce = i.toneMapping);
    const we = Ye
        ? X.isCompressedCubeTexture
          ? X.image[0].mipmaps
          : X.mipmaps
        : null,
      He = {
        shaderID: le,
        shaderType: g.type,
        shaderName: g.name,
        vertexShader: Ue,
        fragmentShader: j,
        defines: g.defines,
        customVertexShaderID: Me,
        customFragmentShaderID: ye,
        isRawShaderMaterial: g.isRawShaderMaterial === !0,
        glslVersion: g.glslVersion,
        precision: K,
        batching: _t,
        batchingColor: _t && G._colorsTexture !== null,
        instancing: Oe,
        instancingColor: Oe && G.instanceColor !== null,
        instancingMorph: Oe && G.morphTexture !== null,
        outputColorSpace:
          De === null
            ? i.outputColorSpace
            : De.isXRRenderTarget === !0
              ? De.texture.colorSpace
              : je.workingColorSpace,
        alphaToCoverage: !!g.alphaToCoverage,
        map: Ie,
        matcap: Ge,
        envMap: at,
        envMapMode: at && X.mapping,
        envMapPMREM: Ye,
        envMapMaxLod: Ye ? we.length - 1 : null,
        envMapSize: Ye ? we[0].width : null,
        aoMap: bt,
        lightMap: xt,
        bumpMap: Pt,
        normalMap: mt,
        displacementMap: Ht,
        emissiveMap: vt,
        normalMapObjectSpace: mt && g.normalMapType === 1,
        normalMapTangentSpace: mt && g.normalMapType === 0,
        packedNormalMap: mt && g.normalMapType === 0 && id(g.normalMap.format),
        metalnessMap: yt,
        roughnessMap: Gt,
        anisotropy: ut,
        anisotropyMap: Be,
        clearcoat: B,
        clearcoatMap: w,
        clearcoatNormalMap: x,
        clearcoatRoughnessMap: H,
        diffuseRoughness: Vt,
        diffuseRoughnessMap: oe,
        dispersion: ft,
        retroreflection: ct,
        iridescence: ve,
        iridescenceMap: ne,
        iridescenceThicknessMap: fe,
        sheen: it,
        sheenColorMap: he,
        sheenRoughnessMap: $,
        specularMap: Q,
        specularColorMap: de,
        specularIntensityMap: L,
        transmission: Ne,
        transmissionMap: ee,
        thicknessMap: Z,
        gradientMap: pe,
        opaque:
          g.transparent === !1 && g.blending === 1 && g.alphaToCoverage === !1,
        alphaMap: ue,
        alphaTest: me,
        alphaHash: Re,
        combine: g.combine,
        mapUv: Ie && f(g.map.channel),
        aoMapUv: bt && f(g.aoMap.channel),
        lightMapUv: xt && f(g.lightMap.channel),
        bumpMapUv: Pt && f(g.bumpMap.channel),
        normalMapUv: mt && f(g.normalMap.channel),
        displacementMapUv: Ht && f(g.displacementMap.channel),
        emissiveMapUv: vt && f(g.emissiveMap.channel),
        metalnessMapUv: yt && f(g.metalnessMap.channel),
        roughnessMapUv: Gt && f(g.roughnessMap.channel),
        anisotropyMapUv: Be && f(g.anisotropyMap.channel),
        clearcoatMapUv: w && f(g.clearcoatMap.channel),
        clearcoatNormalMapUv: x && f(g.clearcoatNormalMap.channel),
        clearcoatRoughnessMapUv: H && f(g.clearcoatRoughnessMap.channel),
        diffuseRoughnessMapUv: oe && f(g.diffuseRoughnessMap.channel),
        iridescenceMapUv: ne && f(g.iridescenceMap.channel),
        iridescenceThicknessMapUv: fe && f(g.iridescenceThicknessMap.channel),
        sheenColorMapUv: he && f(g.sheenColorMap.channel),
        sheenRoughnessMapUv: $ && f(g.sheenRoughnessMap.channel),
        specularMapUv: Q && f(g.specularMap.channel),
        specularColorMapUv: de && f(g.specularColorMap.channel),
        specularIntensityMapUv: L && f(g.specularIntensityMap.channel),
        transmissionMapUv: ee && f(g.transmissionMap.channel),
        thicknessMapUv: Z && f(g.thicknessMap.channel),
        alphaMapUv: ue && f(g.alphaMap.channel),
        vertexTangents: !!I.attributes.tangent && (mt || ut),
        vertexNormals: !!I.attributes.normal,
        vertexColors: g.vertexColors,
        vertexAlphas:
          g.vertexColors === !0 &&
          !!I.attributes.color &&
          I.attributes.color.itemSize === 4,
        pointsUvs: G.isPoints === !0 && !!I.attributes.uv && (Ie || ue),
        fog: !!q,
        useFog: g.fog === !0,
        fogExp2: !!q && q.isFogExp2,
        flatShading:
          g.wireframe === !1 &&
          (g.flatShading === !0 ||
            (I.attributes.normal === void 0 &&
              mt === !1 &&
              (g.isMeshLambertMaterial ||
                g.isMeshPhongMaterial ||
                g.isMeshStandardMaterial ||
                g.isMeshPhysicalMaterial))),
        sizeAttenuation: g.sizeAttenuation === !0,
        logarithmicDepthBuffer: d,
        reversedDepthBuffer: Se,
        skinning: G.isSkinnedMesh === !0,
        hasPositionAttribute: I.attributes.position !== void 0,
        morphTargets: I.morphAttributes.position !== void 0,
        morphNormals: I.morphAttributes.normal !== void 0,
        morphColors: I.morphAttributes.color !== void 0,
        morphTargetsCount: ae,
        morphTextureStride: be,
        numSunLights: y.sun.length,
        numDirLights: y.directional.length,
        numPointLights: y.point.length,
        numSpotLights: y.spot.length,
        numSpotLightMaps: y.spotLightMap.length,
        numRectAreaLights: y.rectArea.length,
        numHemiLights: y.hemi.length,
        numSunLightShadows: y.sunShadowMap.length,
        numDirLightShadows: y.directionalShadowMap.length,
        numPointLightShadows: y.pointShadowMap.length,
        numSpotLightShadows: y.spotShadowMap.length,
        numSpotLightShadowsWithMaps: y.numSpotLightShadowsWithMaps,
        numLightProbes: y.numLightProbes,
        numLightProbeGrids: F.filter((xe) => xe.texture !== null).length,
        numClippingPlanes: s.numPlanes,
        numClipIntersection: s.numIntersection,
        dithering: g.dithering,
        shadowMapEnabled: i.shadowMap.enabled && D.length > 0,
        shadowMapType: i.shadowMap.type,
        toneMapping: ce,
        decodeVideoTexture:
          Ie &&
          g.map.isVideoTexture === !0 &&
          je.getTransfer(g.map.colorSpace) === ot,
        decodeVideoTextureEmissive:
          vt &&
          g.emissiveMap.isVideoTexture === !0 &&
          je.getTransfer(g.emissiveMap.colorSpace) === ot,
        premultipliedAlpha: g.premultipliedAlpha,
        doubleSided: g.side === 2,
        flipSided: g.side === 1,
        useDepthPacking: g.depthPacking >= 0,
        depthPacking: g.depthPacking || 0,
        index0AttributeName: g.index0AttributeName,
        extensionClipCullDistance:
          Xe &&
          g.extensions.clipCullDistance === !0 &&
          t.has("WEBGL_clip_cull_distance"),
        extensionMultiDraw:
          ((Xe && g.extensions.multiDraw === !0) || _t) &&
          t.has("WEBGL_multi_draw"),
        rendererExtensionParallelShaderCompile: t.has(
          "KHR_parallel_shader_compile",
        ),
        customProgramCacheKey: g.customProgramCacheKey(),
      };
    return (
      (He.vertexUv1s = c.has(1)),
      (He.vertexUv2s = c.has(2)),
      (He.vertexUv3s = c.has(3)),
      c.clear(),
      He
    );
  }
  function T(g) {
    const y = [];
    if (
      (g.shaderID
        ? y.push(g.shaderID)
        : (y.push(g.customVertexShaderID), y.push(g.customFragmentShaderID)),
      g.defines !== void 0)
    )
      for (const D in g.defines) (y.push(D), y.push(g.defines[D]));
    return (
      g.isRawShaderMaterial === !1 &&
        (m(y, g), p(y, g), y.push(i.outputColorSpace)),
      y.push(g.customProgramCacheKey),
      y.join()
    );
  }
  function m(g, y) {
    (g.push(y.precision),
      g.push(y.outputColorSpace),
      g.push(y.envMapMode),
      g.push(y.envMapPMREM),
      g.push(y.envMapMaxLod),
      g.push(y.envMapSize),
      g.push(y.mapUv),
      g.push(y.alphaMapUv),
      g.push(y.lightMapUv),
      g.push(y.aoMapUv),
      g.push(y.bumpMapUv),
      g.push(y.normalMapUv),
      g.push(y.displacementMapUv),
      g.push(y.emissiveMapUv),
      g.push(y.metalnessMapUv),
      g.push(y.roughnessMapUv),
      g.push(y.anisotropyMapUv),
      g.push(y.clearcoatMapUv),
      g.push(y.clearcoatNormalMapUv),
      g.push(y.clearcoatRoughnessMapUv),
      g.push(y.diffuseRoughnessMapUv),
      g.push(y.iridescenceMapUv),
      g.push(y.iridescenceThicknessMapUv),
      g.push(y.sheenColorMapUv),
      g.push(y.sheenRoughnessMapUv),
      g.push(y.specularMapUv),
      g.push(y.specularColorMapUv),
      g.push(y.specularIntensityMapUv),
      g.push(y.transmissionMapUv),
      g.push(y.thicknessMapUv),
      g.push(y.combine),
      g.push(y.fogExp2),
      g.push(y.sizeAttenuation),
      g.push(y.morphTargetsCount),
      g.push(y.numSunLights),
      g.push(y.numDirLights),
      g.push(y.numPointLights),
      g.push(y.numSpotLights),
      g.push(y.numSpotLightMaps),
      g.push(y.numHemiLights),
      g.push(y.numRectAreaLights),
      g.push(y.numSunLightShadows),
      g.push(y.numDirLightShadows),
      g.push(y.numPointLightShadows),
      g.push(y.numSpotLightShadows),
      g.push(y.numSpotLightShadowsWithMaps),
      g.push(y.numLightProbes),
      g.push(y.numLightProbeGrids),
      g.push(y.shadowMapType),
      g.push(y.toneMapping),
      g.push(y.numClippingPlanes),
      g.push(y.numClipIntersection),
      g.push(y.depthPacking));
  }
  function p(g, y) {
    (a.disableAll(),
      y.instancing && a.enable(0),
      y.instancingColor && a.enable(1),
      y.instancingMorph && a.enable(2),
      y.matcap && a.enable(3),
      y.envMap && a.enable(4),
      y.normalMapObjectSpace && a.enable(5),
      y.normalMapTangentSpace && a.enable(6),
      y.clearcoat && a.enable(7),
      y.iridescence && a.enable(8),
      y.alphaTest && a.enable(9),
      y.vertexColors && a.enable(10),
      y.vertexAlphas && a.enable(11),
      y.vertexUv1s && a.enable(12),
      y.vertexUv2s && a.enable(13),
      y.vertexUv3s && a.enable(14),
      y.vertexTangents && a.enable(15),
      y.anisotropy && a.enable(16),
      y.alphaHash && a.enable(17),
      y.batching && a.enable(18),
      y.dispersion && a.enable(19),
      y.retroreflection && a.enable(24),
      y.diffuseRoughness && a.enable(25),
      y.batchingColor && a.enable(20),
      y.gradientMap && a.enable(21),
      y.packedNormalMap && a.enable(22),
      y.vertexNormals && a.enable(23),
      g.push(a.mask),
      a.disableAll(),
      y.fog && a.enable(0),
      y.useFog && a.enable(1),
      y.flatShading && a.enable(2),
      y.logarithmicDepthBuffer && a.enable(3),
      y.reversedDepthBuffer && a.enable(4),
      y.skinning && a.enable(5),
      y.morphTargets && a.enable(6),
      y.morphNormals && a.enable(7),
      y.morphColors && a.enable(8),
      y.premultipliedAlpha && a.enable(9),
      y.shadowMapEnabled && a.enable(10),
      y.doubleSided && a.enable(11),
      y.flipSided && a.enable(12),
      y.useDepthPacking && a.enable(13),
      y.dithering && a.enable(14),
      y.transmission && a.enable(15),
      y.sheen && a.enable(16),
      y.opaque && a.enable(17),
      y.pointsUvs && a.enable(18),
      y.decodeVideoTexture && a.enable(19),
      y.decodeVideoTextureEmissive && a.enable(20),
      y.alphaToCoverage && a.enable(21),
      y.numLightProbeGrids > 0 && a.enable(22),
      y.hasPositionAttribute && a.enable(23),
      g.push(a.mask));
  }
  function S(g) {
    const y = h[g.type];
    let D;
    if (y) {
      const P = mn[y];
      D = $a.clone(P.uniforms);
    } else D = g.uniforms;
    return D;
  }
  function b(g, y) {
    let D = u.get(y);
    return (
      D !== void 0
        ? ++D.usedTimes
        : ((D = new jf(i, y, g, r)), l.push(D), u.set(y, D)),
      D
    );
  }
  function M(g) {
    if (--g.usedTimes === 0) {
      const y = l.indexOf(g);
      ((l[y] = l[l.length - 1]), l.pop(), u.delete(g.cacheKey), g.destroy());
    }
  }
  function C(g) {
    o.remove(g);
  }
  function R() {
    o.dispose();
  }
  return {
    getParameters: _,
    getProgramCacheKey: T,
    getUniforms: S,
    acquireProgram: b,
    releaseProgram: M,
    releaseShaderCache: C,
    programs: l,
    dispose: R,
  };
}
function sd() {
  let i = new WeakMap();
  function e(a) {
    return i.has(a);
  }
  function t(a) {
    let o = i.get(a);
    return (o === void 0 && ((o = {}), i.set(a, o)), o);
  }
  function n(a) {
    i.delete(a);
  }
  function r(a, o, c) {
    i.get(a)[o] = c;
  }
  function s() {
    i = new WeakMap();
  }
  return { has: e, get: t, remove: n, update: r, dispose: s };
}
function ad(i, e) {
  return i.groupOrder !== e.groupOrder
    ? i.groupOrder - e.groupOrder
    : i.renderOrder !== e.renderOrder
      ? i.renderOrder - e.renderOrder
      : i.material.id !== e.material.id
        ? i.material.id - e.material.id
        : i.materialVariant !== e.materialVariant
          ? i.materialVariant - e.materialVariant
          : i.z !== e.z
            ? i.z - e.z
            : i.id - e.id;
}
function Ca(i, e) {
  return i.groupOrder !== e.groupOrder
    ? i.groupOrder - e.groupOrder
    : i.renderOrder !== e.renderOrder
      ? i.renderOrder - e.renderOrder
      : i.z !== e.z
        ? e.z - i.z
        : i.id - e.id;
}
function Pa() {
  const i = [];
  let e = 0;
  const t = [],
    n = [],
    r = [];
  function s() {
    ((e = 0), (t.length = 0), (n.length = 0), (r.length = 0));
  }
  function a(h) {
    let f = 0;
    return (h.isInstancedMesh && (f += 2), h.isSkinnedMesh && (f += 1), f);
  }
  function o(h, f, _, T, m, p) {
    let S = i[e];
    return (
      S === void 0
        ? ((S = {
            id: h.id,
            object: h,
            geometry: f,
            material: _,
            materialVariant: a(h),
            groupOrder: T,
            renderOrder: h.renderOrder,
            z: m,
            group: p,
          }),
          (i[e] = S))
        : ((S.id = h.id),
          (S.object = h),
          (S.geometry = f),
          (S.material = _),
          (S.materialVariant = a(h)),
          (S.groupOrder = T),
          (S.renderOrder = h.renderOrder),
          (S.z = m),
          (S.group = p)),
      e++,
      S
    );
  }
  function c(h, f, _, T, m, p, S) {
    S.reversedDepth === !0 && (m = -m);
    const b = o(h, f, _, T, m, p);
    _.transmission > 0
      ? n.push(b)
      : _.transparent === !0
        ? r.push(b)
        : t.push(b);
  }
  function l(h, f, _, T, m, p) {
    const S = o(h, f, _, T, m, p);
    _.transmission > 0
      ? n.unshift(S)
      : _.transparent === !0
        ? r.unshift(S)
        : t.unshift(S);
  }
  function u(h, f) {
    (t.length > 1 && t.sort(h || ad),
      n.length > 1 && n.sort(f || Ca),
      r.length > 1 && r.sort(f || Ca));
  }
  function d() {
    for (let h = e, f = i.length; h < f; h++) {
      const _ = i[h];
      if (_.id === null) break;
      ((_.id = null),
        (_.object = null),
        (_.geometry = null),
        (_.material = null),
        (_.group = null));
    }
  }
  return {
    opaque: t,
    transmissive: n,
    transparent: r,
    init: s,
    push: c,
    unshift: l,
    finish: d,
    sort: u,
  };
}
function od() {
  let i = new WeakMap();
  function e(n, r) {
    const s = i.get(n);
    let a;
    return (
      s === void 0
        ? ((a = new Pa()), i.set(n, [a]))
        : r >= s.length
          ? ((a = new Pa()), s.push(a))
          : (a = s[r]),
      a
    );
  }
  function t() {
    i = new WeakMap();
  }
  return { get: e, dispose: t };
}
function ld() {
  const i = {};
  return {
    get: function (e) {
      if (i[e.id] !== void 0) return i[e.id];
      let t;
      switch (e.type) {
        case "SunLight":
        case "DirectionalLight":
          t = { direction: new O(), color: new We() };
          break;
        case "SpotLight":
          t = {
            position: new O(),
            direction: new O(),
            color: new We(),
            distance: 0,
            coneCos: 0,
            penumbraCos: 0,
            decay: 0,
          };
          break;
        case "PointLight":
          t = { position: new O(), color: new We(), distance: 0, decay: 0 };
          break;
        case "HemisphereLight":
          t = { direction: new O(), skyColor: new We(), groundColor: new We() };
          break;
        case "RectAreaLight":
          t = {
            color: new We(),
            position: new O(),
            halfWidth: new O(),
            halfHeight: new O(),
          };
          break;
      }
      return ((i[e.id] = t), t);
    },
  };
}
function cd() {
  const i = {};
  return {
    get: function (e) {
      if (i[e.id] !== void 0) return i[e.id];
      let t;
      switch (e.type) {
        case "SunLight":
        case "DirectionalLight":
          t = {
            shadowIntensity: 1,
            shadowBias: 0,
            shadowNormalBias: 0,
            shadowRadius: 1,
            shadowMapSize: new Pe(),
          };
          break;
        case "SpotLight":
          t = {
            shadowIntensity: 1,
            shadowBias: 0,
            shadowNormalBias: 0,
            shadowRadius: 1,
            shadowMapSize: new Pe(),
          };
          break;
        case "PointLight":
          t = {
            shadowIntensity: 1,
            shadowBias: 0,
            shadowNormalBias: 0,
            shadowRadius: 1,
            shadowMapSize: new Pe(),
            shadowCameraNear: 1,
            shadowCameraFar: 1e3,
          };
          break;
      }
      return ((i[e.id] = t), t);
    },
  };
}
let ud = 0;
function hd(i, e) {
  return (
    (e.castShadow ? 2 : 0) -
    (i.castShadow ? 2 : 0) +
    (e.map ? 1 : 0) -
    (i.map ? 1 : 0)
  );
}
function fd(i) {
  const e = new ld(),
    t = cd(),
    n = {
      version: 0,
      hash: {
        sunLength: -1,
        directionalLength: -1,
        pointLength: -1,
        spotLength: -1,
        rectAreaLength: -1,
        hemiLength: -1,
        numSunShadows: -1,
        numDirectionalShadows: -1,
        numPointShadows: -1,
        numSpotShadows: -1,
        numSpotMaps: -1,
        numLightProbes: -1,
      },
      ambient: [0, 0, 0],
      probe: [],
      sun: [],
      sunShadow: [],
      sunShadowMap: [],
      sunShadowMatrix: [],
      sunShadowCascade: [],
      directional: [],
      directionalShadow: [],
      directionalShadowMap: [],
      directionalShadowMatrix: [],
      spot: [],
      spotLightMap: [],
      spotShadow: [],
      spotShadowMap: [],
      spotLightMatrix: [],
      rectArea: [],
      rectAreaLTC1: null,
      rectAreaLTC2: null,
      point: [],
      pointShadow: [],
      pointShadowMap: [],
      pointShadowMatrix: [],
      hemi: [],
      numSpotLightShadowsWithMaps: 0,
      numLightProbes: 0,
    };
  for (let l = 0; l < 9; l++) n.probe.push(new O());
  const r = new O(),
    s = new lt(),
    a = new lt();
  function o(l) {
    let u = 0,
      d = 0,
      h = 0;
    for (let F = 0; F < 9; F++) n.probe[F].set(0, 0, 0);
    let f = 0,
      _ = 0,
      T = 0,
      m = 0,
      p = 0,
      S = 0,
      b = 0,
      M = 0,
      C = 0,
      R = 0,
      g = 0,
      y = 0,
      D = 0,
      P = 0;
    l.sort(hd);
    for (let F = 0, q = l.length; F < q; F++) {
      const I = l[F],
        Y = I.color,
        J = I.intensity,
        X = I.distance;
      let le = null;
      if (
        (I.shadow &&
          I.shadow.map &&
          (I.shadow.map.texture.format === 1030
            ? (le = I.shadow.map.texture)
            : (le = I.shadow.map.depthTexture || I.shadow.map.texture)),
        I.isAmbientLight)
      )
        ((u += Y.r * J), (d += Y.g * J), (h += Y.b * J));
      else if (I.isLightProbe) {
        for (let K = 0; K < 9; K++)
          n.probe[K].addScaledVector(I.sh.coefficients[K], J);
        P++;
      } else if (I.isSunLight) {
        const K = e.get(I);
        if ((K.color.copy(I.color).multiplyScalar(I.intensity), I.castShadow)) {
          const ie = I.shadow,
            ae = t.get(I);
          ((ae.shadowIntensity = ie.intensity),
            (ae.shadowBias = ie.bias),
            (ae.shadowNormalBias = ie.normalBias),
            (ae.shadowRadius = ie.radius),
            ae.shadowMapSize.copy(ie.mapSize).multiply(ie.getFrameExtents()),
            (n.sunShadow[_] = ae),
            (n.sunShadowMap[_] = le));
          const be = ie.getViewportCount();
          for (let Ue = 0; Ue < be; Ue++)
            ((n.sunShadowMatrix[T + Ue] = ie.getMatrix(Ue)),
              (n.sunShadowCascade[T + Ue] = ie._cascadeData[Ue]));
          ((T += be), _++);
        }
        ((n.sun[f] = K), f++);
      } else if (I.isDirectionalLight) {
        const K = e.get(I);
        if ((K.color.copy(I.color).multiplyScalar(I.intensity), I.castShadow)) {
          const ie = I.shadow,
            ae = t.get(I);
          ((ae.shadowIntensity = ie.intensity),
            (ae.shadowBias = ie.bias),
            (ae.shadowNormalBias = ie.normalBias),
            (ae.shadowRadius = ie.radius),
            (ae.shadowMapSize = ie.mapSize),
            (n.directionalShadow[m] = ae),
            (n.directionalShadowMap[m] = le),
            (n.directionalShadowMatrix[m] = I.shadow.matrix),
            C++);
        }
        ((n.directional[m] = K), m++);
      } else if (I.isSpotLight) {
        const K = e.get(I);
        (K.position.setFromMatrixPosition(I.matrixWorld),
          K.color.copy(Y).multiplyScalar(J),
          (K.distance = X),
          (K.coneCos = Math.cos(I.angle)),
          (K.penumbraCos = Math.cos(I.angle * (1 - I.penumbra))),
          (K.decay = I.decay),
          (n.spot[S] = K));
        const ie = I.shadow;
        if (
          (I.map &&
            ((n.spotLightMap[y] = I.map),
            y++,
            ie.updateMatrices(I),
            I.castShadow && D++),
          (n.spotLightMatrix[S] = ie.matrix),
          I.castShadow)
        ) {
          const ae = t.get(I);
          ((ae.shadowIntensity = ie.intensity),
            (ae.shadowBias = ie.bias),
            (ae.shadowNormalBias = ie.normalBias),
            (ae.shadowRadius = ie.radius),
            (ae.shadowMapSize = ie.mapSize),
            (n.spotShadow[S] = ae),
            (n.spotShadowMap[S] = le),
            g++);
        }
        S++;
      } else if (I.isRectAreaLight) {
        const K = e.get(I);
        (K.color.copy(Y).multiplyScalar(J),
          K.halfWidth.set(I.width * 0.5, 0, 0),
          K.halfHeight.set(0, I.height * 0.5, 0),
          (n.rectArea[b] = K),
          b++);
      } else if (I.isPointLight) {
        const K = e.get(I);
        if (
          (K.color.copy(I.color).multiplyScalar(I.intensity),
          (K.distance = I.distance),
          (K.decay = I.decay),
          I.castShadow)
        ) {
          const ie = I.shadow,
            ae = t.get(I);
          ((ae.shadowIntensity = ie.intensity),
            (ae.shadowBias = ie.bias),
            (ae.shadowNormalBias = ie.normalBias),
            (ae.shadowRadius = ie.radius),
            (ae.shadowMapSize = ie.mapSize),
            (ae.shadowCameraNear = ie.camera.near),
            (ae.shadowCameraFar = ie.camera.far),
            (n.pointShadow[p] = ae),
            (n.pointShadowMap[p] = le),
            (n.pointShadowMatrix[p] = I.shadow.matrix),
            R++);
        }
        ((n.point[p] = K), p++);
      } else if (I.isHemisphereLight) {
        const K = e.get(I);
        (K.skyColor.copy(I.color).multiplyScalar(J),
          K.groundColor.copy(I.groundColor).multiplyScalar(J),
          (n.hemi[M] = K),
          M++);
      }
    }
    (b > 0 &&
      (i.has("OES_texture_float_linear") === !0
        ? ((n.rectAreaLTC1 = Ee.LTC_FLOAT_1), (n.rectAreaLTC2 = Ee.LTC_FLOAT_2))
        : ((n.rectAreaLTC1 = Ee.LTC_HALF_1), (n.rectAreaLTC2 = Ee.LTC_HALF_2))),
      (n.ambient[0] = u),
      (n.ambient[1] = d),
      (n.ambient[2] = h));
    const G = n.hash;
    (G.sunLength !== f ||
      G.directionalLength !== m ||
      G.pointLength !== p ||
      G.spotLength !== S ||
      G.rectAreaLength !== b ||
      G.hemiLength !== M ||
      G.numSunShadows !== _ ||
      G.numDirectionalShadows !== C ||
      G.numPointShadows !== R ||
      G.numSpotShadows !== g ||
      G.numSpotMaps !== y ||
      G.numLightProbes !== P) &&
      ((n.sun.length = f),
      (n.directional.length = m),
      (n.spot.length = S),
      (n.rectArea.length = b),
      (n.point.length = p),
      (n.hemi.length = M),
      (n.sunShadow.length = _),
      (n.sunShadowMap.length = _),
      (n.sunShadowMatrix.length = T),
      (n.sunShadowCascade.length = T),
      (n.directionalShadow.length = C),
      (n.directionalShadowMap.length = C),
      (n.directionalShadowMatrix.length = C),
      (n.pointShadow.length = R),
      (n.pointShadowMap.length = R),
      (n.pointShadowMatrix.length = R),
      (n.spotShadow.length = g),
      (n.spotShadowMap.length = g),
      (n.spotLightMatrix.length = g + y - D),
      (n.spotLightMap.length = y),
      (n.numSpotLightShadowsWithMaps = D),
      (n.numLightProbes = P),
      (G.sunLength = f),
      (G.directionalLength = m),
      (G.pointLength = p),
      (G.spotLength = S),
      (G.rectAreaLength = b),
      (G.hemiLength = M),
      (G.numSunShadows = _),
      (G.numDirectionalShadows = C),
      (G.numPointShadows = R),
      (G.numSpotShadows = g),
      (G.numSpotMaps = y),
      (G.numLightProbes = P),
      (n.version = ud++));
  }
  function c(l, u) {
    let d = 0,
      h = 0,
      f = 0,
      _ = 0,
      T = 0,
      m = 0;
    const p = u.matrixWorldInverse;
    for (let S = 0, b = l.length; S < b; S++) {
      const M = l[S];
      if (M.isSunLight) {
        const C = n.sun[d];
        (C.direction.setFromMatrixPosition(M.matrixWorld),
          C.direction.transformDirection(p),
          d++);
      } else if (M.isDirectionalLight) {
        const C = n.directional[h];
        (C.direction.setFromMatrixPosition(M.matrixWorld),
          r.setFromMatrixPosition(M.target.matrixWorld),
          C.direction.sub(r),
          C.direction.transformDirection(p),
          h++);
      } else if (M.isSpotLight) {
        const C = n.spot[_];
        (C.position.setFromMatrixPosition(M.matrixWorld),
          C.position.applyMatrix4(p),
          C.direction.setFromMatrixPosition(M.matrixWorld),
          r.setFromMatrixPosition(M.target.matrixWorld),
          C.direction.sub(r),
          C.direction.transformDirection(p),
          _++);
      } else if (M.isRectAreaLight) {
        const C = n.rectArea[T];
        (C.position.setFromMatrixPosition(M.matrixWorld),
          C.position.applyMatrix4(p),
          a.identity(),
          s.copy(M.matrixWorld),
          s.premultiply(p),
          a.extractRotation(s),
          C.halfWidth.set(M.width * 0.5, 0, 0),
          C.halfHeight.set(0, M.height * 0.5, 0),
          C.halfWidth.applyMatrix4(a),
          C.halfHeight.applyMatrix4(a),
          T++);
      } else if (M.isPointLight) {
        const C = n.point[f];
        (C.position.setFromMatrixPosition(M.matrixWorld),
          C.position.applyMatrix4(p),
          f++);
      } else if (M.isHemisphereLight) {
        const C = n.hemi[m];
        (C.direction.setFromMatrixPosition(M.matrixWorld),
          C.direction.transformDirection(p),
          m++);
      }
    }
  }
  return { setup: o, setupView: c, state: n };
}
function La(i) {
  const e = new fd(i),
    t = [],
    n = [],
    r = [];
  function s(d) {
    ((u.camera = d), (t.length = 0), (n.length = 0), (r.length = 0));
  }
  function a(d) {
    d.isLightProbeGrid ? r.push(d) : t.push(d);
  }
  function o(d) {
    n.push(d);
  }
  function c() {
    (e.setup(t), r.sort((d, h) => d.priority - h.priority || d.id - h.id));
  }
  function l(d) {
    e.setupView(t, d);
  }
  const u = {
    lightsArray: t,
    shadowsArray: n,
    lightProbeGridArray: r,
    camera: null,
    lights: e,
    transmissionRenderTarget: {},
    textureUnits: 0,
  };
  return {
    init: s,
    state: u,
    setupLights: c,
    setupLightsView: l,
    pushLight: a,
    pushShadow: o,
  };
}
function dd(i) {
  let e = new WeakMap();
  function t(r, s = 0) {
    const a = e.get(r);
    let o;
    return (
      a === void 0
        ? ((o = new La(i)), e.set(r, [o]))
        : s >= a.length
          ? ((o = new La(i)), a.push(o))
          : (o = a[s]),
      o
    );
  }
  function n() {
    e = new WeakMap();
  }
  return { get: t, dispose: n };
}
const pd = `void main() {
	gl_Position = vec4( position, 1.0 );
}`,
  md = `uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution ).rg;
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution ).r;
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( max( 0.0, squared_mean - mean * mean ) );
	gl_FragColor = vec4( mean, std_dev, 0.0, 1.0 );
}`,
  gd = [
    new O(1, 0, 0),
    new O(-1, 0, 0),
    new O(0, 1, 0),
    new O(0, -1, 0),
    new O(0, 0, 1),
    new O(0, 0, -1),
  ],
  _d = [
    new O(0, -1, 0),
    new O(0, -1, 0),
    new O(0, 0, 1),
    new O(0, 0, -1),
    new O(0, -1, 0),
    new O(0, -1, 0),
  ],
  Da = new lt(),
  Oi = new O(),
  rs = new O();
function xd(i, e, t) {
  let n = new Xi();
  const r = new Pe(),
    s = new Pe(),
    a = new pt(),
    o = new Rl(),
    c = new wl(),
    l = {},
    u = t.maxTextureSize,
    d = { 0: 1, 1: 0, 2: 2 },
    h = new On({
      defines: { VSM_SAMPLES: 8 },
      uniforms: {
        shadow_pass: { value: null },
        resolution: { value: new Pe() },
        radius: { value: 4 },
      },
      vertexShader: pd,
      fragmentShader: md,
    }),
    f = h.clone();
  f.defines.HORIZONTAL_PASS = 1;
  const _ = new Bt();
  _.setAttribute(
    "position",
    new Un(new Float32Array([-1, -1, 0.5, 3, -1, 0.5, -1, 3, 0.5]), 3),
  );
  const T = new dt(_, h),
    m = this;
  ((this.enabled = !1),
    (this.autoUpdate = !0),
    (this.needsUpdate = !1),
    (this.type = 1));
  let p = this.type;
  this.render = function (R, g, y) {
    if (
      m.enabled === !1 ||
      (m.autoUpdate === !1 && m.needsUpdate === !1) ||
      R.length === 0
    )
      return;
    this.type === 2 &&
      (Fe(
        "WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead.",
      ),
      (this.type = 1));
    const D = i.getRenderTarget(),
      P = i.getActiveCubeFace(),
      G = i.getActiveMipmapLevel(),
      F = i.state;
    (F.setBlending(0),
      F.buffers.depth.getReversed() === !0
        ? F.buffers.color.setClear(0, 0, 0, 0)
        : F.buffers.color.setClear(1, 1, 1, 1),
      F.buffers.depth.setTest(!0),
      F.setScissorTest(!1));
    const q = p !== this.type;
    q &&
      g.traverse(function (I) {
        I.material &&
          (Array.isArray(I.material)
            ? I.material.forEach((Y) => (Y.needsUpdate = !0))
            : (I.material.needsUpdate = !0));
      });
    for (let I = 0, Y = R.length; I < Y; I++) {
      const J = R[I],
        X = J.shadow;
      if (X === void 0) {
        Fe("WebGLShadowMap:", J, "has no shadow.");
        continue;
      }
      if (X.autoUpdate === !1 && X.needsUpdate === !1) continue;
      r.copy(X.mapSize);
      const le = X.getFrameExtents();
      (r.multiply(le),
        s.copy(X.mapSize),
        (r.x > u || r.y > u) &&
          (r.x > u &&
            ((s.x = Math.floor(u / le.x)),
            (r.x = s.x * le.x),
            (X.mapSize.x = s.x)),
          r.y > u &&
            ((s.y = Math.floor(u / le.y)),
            (r.y = s.y * le.y),
            (X.mapSize.y = s.y))));
      const K = i.state.buffers.depth.getReversed();
      if (((X.camera._reversedDepth = K), X.map === null || q === !0)) {
        if (
          (X.map !== null &&
            (X.map.depthTexture !== null &&
              (X.map.depthTexture.dispose(), (X.map.depthTexture = null)),
            X.map.dispose()),
          this.type === 3)
        ) {
          if (J.isPointLight) {
            Fe(
              "WebGLShadowMap: VSM shadow maps are not supported for PointLights. Use PCF or BasicShadowMap instead.",
            );
            continue;
          }
          ((X.map = new ln(r.x, r.y, {
            format: 1030,
            type: 1016,
            minFilter: 1006,
            magFilter: 1006,
            generateMipmaps: !1,
          })),
            (X.map.texture.name = J.name + ".shadowMap"),
            (X.map.depthTexture = new xi(r.x, r.y, 1015)),
            (X.map.depthTexture.name = J.name + ".shadowMapDepth"),
            (X.map.depthTexture.format = 1026),
            (X.map.depthTexture.compareFunction = null),
            (X.map.depthTexture.minFilter = 1003),
            (X.map.depthTexture.magFilter = 1003));
        } else
          (J.isPointLight
            ? ((X.map = new As(r.x)), (X.map.depthTexture = new Ya(r.x, 1014)))
            : ((X.map = new ln(r.x, r.y)),
              (X.map.depthTexture = new xi(r.x, r.y, 1014))),
            (X.map.depthTexture.name = J.name + ".shadowMap"),
            (X.map.depthTexture.format = 1026),
            this.type === 1
              ? ((X.map.depthTexture.compareFunction = K ? 518 : 515),
                (X.map.depthTexture.minFilter = 1006),
                (X.map.depthTexture.magFilter = 1006))
              : ((X.map.depthTexture.compareFunction = null),
                (X.map.depthTexture.minFilter = 1003),
                (X.map.depthTexture.magFilter = 1003)));
        X.camera.updateProjectionMatrix();
      }
      X.map.isWebGLCubeRenderTarget !== !0 &&
        (X.map.width !== r.x || X.map.height !== r.y) &&
        X.map.setSize(r.x, r.y);
      const ie = X.map.isWebGLCubeRenderTarget ? 6 : X.getViewportCount();
      J.isPointLight !== !0 && X.updateMatrices(J, y);
      const ae =
        (X.camera.layers.mask & 4294967294) !== 0 ? X.camera.layers : y.layers;
      for (let be = 0; be < ie; be++) {
        const Ue = X.getCamera(be);
        if (J.isPointLight) {
          const j = X.camera,
            Me = X.matrix,
            ye = J.distance || j.far;
          (ye !== j.far && ((j.far = ye), j.updateProjectionMatrix()),
            Oi.setFromMatrixPosition(J.matrixWorld),
            j.position.copy(Oi),
            rs.copy(j.position),
            rs.add(gd[be]),
            j.up.copy(_d[be]),
            j.lookAt(rs),
            j.updateMatrixWorld(),
            Me.makeTranslation(-Oi.x, -Oi.y, -Oi.z),
            Da.multiplyMatrices(j.projectionMatrix, j.matrixWorldInverse),
            X._frustum.setFromProjectionMatrix(
              Da,
              j.coordinateSystem,
              j.reversedDepth,
            ));
        }
        if (X.map.isWebGLCubeRenderTarget)
          (i.setRenderTarget(X.map, be), i.clear());
        else {
          be === 0 && (i.setRenderTarget(X.map), i.clear());
          const j = X.getViewport(be);
          (a.set(s.x * j.x, s.y * j.y, s.x * j.z, s.y * j.w), F.viewport(a));
        }
        ((n = X.getFrustum(be)), M(g, y, Ue, J, ae, this.type));
      }
      (X.isPointLightShadow !== !0 && this.type === 3 && S(X, y),
        (X.needsUpdate = !1));
    }
    ((p = this.type), (m.needsUpdate = !1), i.setRenderTarget(D, P, G));
  };
  function S(R, g) {
    const y = e.update(T);
    (h.defines.VSM_SAMPLES !== R.blurSamples &&
      ((h.defines.VSM_SAMPLES = R.blurSamples),
      (f.defines.VSM_SAMPLES = R.blurSamples),
      (h.needsUpdate = !0),
      (f.needsUpdate = !0)),
      R.mapPass === null
        ? (R.mapPass = new ln(r.x, r.y, { format: 1030, type: 1016 }))
        : (R.mapPass.width !== R.map.width ||
            R.mapPass.height !== R.map.height) &&
          R.mapPass.setSize(R.map.width, R.map.height),
      (h.uniforms.shadow_pass.value = R.map.depthTexture),
      h.uniforms.resolution.value.set(R.map.width, R.map.height),
      (h.uniforms.radius.value = R.radius),
      i.setRenderTarget(R.mapPass),
      i.clear(),
      i.renderBufferDirect(g, null, y, h, T, null),
      (f.uniforms.shadow_pass.value = R.mapPass.texture),
      f.uniforms.resolution.value.set(R.map.width, R.map.height),
      (f.uniforms.radius.value = R.radius),
      i.setRenderTarget(R.map),
      i.clear(),
      i.renderBufferDirect(g, null, y, f, T, null));
  }
  function b(R, g, y, D) {
    let P = null;
    const G =
      y.isPointLight === !0 ? R.customDistanceMaterial : R.customDepthMaterial;
    if (G !== void 0) P = G;
    else if (
      ((P = y.isPointLight === !0 ? c : o),
      (i.localClippingEnabled &&
        g.clipShadows === !0 &&
        Array.isArray(g.clippingPlanes) &&
        g.clippingPlanes.length !== 0) ||
        (g.displacementMap && g.displacementScale !== 0) ||
        (g.alphaMap && g.alphaTest > 0) ||
        (g.map && g.alphaTest > 0) ||
        g.alphaToCoverage === !0)
    ) {
      const F = P.uuid,
        q = g.uuid;
      let I = l[F];
      I === void 0 && ((I = {}), (l[F] = I));
      let Y = I[q];
      (Y === void 0 &&
        ((Y = P.clone()), (I[q] = Y), g.addEventListener("dispose", C)),
        (P = Y));
    }
    if (
      ((P.visible = g.visible),
      (P.wireframe = g.wireframe),
      D === 3
        ? (P.side = g.shadowSide !== null ? g.shadowSide : g.side)
        : (P.side = g.shadowSide !== null ? g.shadowSide : d[g.side]),
      (P.alphaMap = g.alphaMap),
      (P.alphaTest = g.alphaToCoverage === !0 ? 0.5 : g.alphaTest),
      (P.map = g.map),
      (P.clipShadows = g.clipShadows),
      (P.clippingPlanes = g.clippingPlanes),
      (P.clipIntersection = g.clipIntersection),
      (P.displacementMap = g.displacementMap),
      (P.displacementScale = g.displacementScale),
      (P.displacementBias = g.displacementBias),
      (P.wireframeLinewidth = g.wireframeLinewidth),
      (P.linewidth = g.linewidth),
      y.isPointLight === !0 && P.isMeshDistanceMaterial === !0)
    ) {
      const F = i.properties.get(P);
      F.light = y;
    }
    return P;
  }
  function M(R, g, y, D, P, G) {
    if (R.visible === !1) return;
    if (
      R.layers.test(P) &&
      (R.isMesh || R.isLine || R.isPoints) &&
      (R.castShadow || (R.receiveShadow && G === 3)) &&
      (!R.frustumCulled || R.intersectsFrustum(n))
    ) {
      R.modelViewMatrix.multiplyMatrices(y.matrixWorldInverse, R.matrixWorld);
      const I = e.update(R),
        Y = R.material;
      if (Array.isArray(Y)) {
        const J = I.groups;
        for (let X = 0, le = J.length; X < le; X++) {
          const K = J[X],
            ie = Y[K.materialIndex];
          if (ie && ie.visible) {
            const ae = b(R, ie, D, G);
            (R.onBeforeShadow(i, R, g, y, I, ae, K),
              i.renderBufferDirect(y, null, I, ae, R, K),
              R.onAfterShadow(i, R, g, y, I, ae, K));
          }
        }
      } else if (Y.visible) {
        const J = b(R, Y, D, G);
        (R.onBeforeShadow(i, R, g, y, I, J, null),
          i.renderBufferDirect(y, null, I, J, R, null),
          R.onAfterShadow(i, R, g, y, I, J, null));
      }
    }
    const q = R.children;
    for (let I = 0, Y = q.length; I < Y; I++) M(q[I], g, y, D, P, G);
  }
  function C(R) {
    R.target.removeEventListener("dispose", C);
    for (const y in l) {
      const D = l[y],
        P = R.target.uuid;
      P in D && (D[P].dispose(), delete D[P]);
    }
  }
}
function vd(i, e) {
  function t() {
    let L = !1;
    const ee = new pt();
    let Z = null;
    const pe = new pt(0, 0, 0, 0);
    return {
      setMask: function (ue) {
        Z !== ue && !L && (i.colorMask(ue, ue, ue, ue), (Z = ue));
      },
      setLocked: function (ue) {
        L = ue;
      },
      setClear: function (ue, me, Re, Xe, ce) {
        (ce === !0 && ((ue *= Xe), (me *= Xe), (Re *= Xe)),
          ee.set(ue, me, Re, Xe),
          pe.equals(ee) === !1 && (i.clearColor(ue, me, Re, Xe), pe.copy(ee)));
      },
      reset: function () {
        ((L = !1), (Z = null), pe.set(-1, 0, 0, 0));
      },
    };
  }
  function n() {
    let L = !1,
      ee = !1,
      Z = null,
      pe = null,
      ue = null;
    return {
      setReversed: function (me) {
        if (ee !== me) {
          const Re = e.get("EXT_clip_control");
          (me
            ? Re.clipControlEXT(Re.LOWER_LEFT_EXT, Re.ZERO_TO_ONE_EXT)
            : Re.clipControlEXT(Re.LOWER_LEFT_EXT, Re.NEGATIVE_ONE_TO_ONE_EXT),
            (ee = me));
          const Xe = ue;
          ((ue = null), this.setClear(Xe));
        }
      },
      getReversed: function () {
        return ee;
      },
      setTest: function (me) {
        me ? Se(i.DEPTH_TEST) : Oe(i.DEPTH_TEST);
      },
      setMask: function (me) {
        Z !== me && !L && (i.depthMask(me), (Z = me));
      },
      setFunc: function (me) {
        if ((ee && (me = Mo[me]), pe !== me)) {
          switch (me) {
            case 0:
              i.depthFunc(i.NEVER);
              break;
            case 1:
              i.depthFunc(i.ALWAYS);
              break;
            case 2:
              i.depthFunc(i.LESS);
              break;
            case 3:
              i.depthFunc(i.LEQUAL);
              break;
            case 4:
              i.depthFunc(i.EQUAL);
              break;
            case 5:
              i.depthFunc(i.GEQUAL);
              break;
            case 6:
              i.depthFunc(i.GREATER);
              break;
            case 7:
              i.depthFunc(i.NOTEQUAL);
              break;
            default:
              i.depthFunc(i.LEQUAL);
          }
          pe = me;
        }
      },
      setLocked: function (me) {
        L = me;
      },
      setClear: function (me) {
        ue !== me && ((ue = me), ee && (me = 1 - me), i.clearDepth(me));
      },
      reset: function () {
        ((L = !1), (Z = null), (pe = null), (ue = null), (ee = !1));
      },
    };
  }
  function r() {
    let L = !1,
      ee = null,
      Z = null,
      pe = null,
      ue = null,
      me = null,
      Re = null,
      Xe = null,
      ce = null;
    return {
      setTest: function (we) {
        L || (we ? Se(i.STENCIL_TEST) : Oe(i.STENCIL_TEST));
      },
      setMask: function (we) {
        ee !== we && !L && (i.stencilMask(we), (ee = we));
      },
      setFunc: function (we, He, xe) {
        (Z !== we || pe !== He || ue !== xe) &&
          (i.stencilFunc(we, He, xe), (Z = we), (pe = He), (ue = xe));
      },
      setOp: function (we, He, xe) {
        (me !== we || Re !== He || Xe !== xe) &&
          (i.stencilOp(we, He, xe), (me = we), (Re = He), (Xe = xe));
      },
      setLocked: function (we) {
        L = we;
      },
      setClear: function (we) {
        ce !== we && (i.clearStencil(we), (ce = we));
      },
      reset: function () {
        ((L = !1),
          (ee = null),
          (Z = null),
          (pe = null),
          (ue = null),
          (me = null),
          (Re = null),
          (Xe = null),
          (ce = null));
      },
    };
  }
  const s = new t(),
    a = new n(),
    o = new r();
  let c = {};
  const l = new WeakMap();
  let u = {},
    d = {},
    h = {},
    f = new WeakMap(),
    _ = [],
    T = null,
    m = !1,
    p = null,
    S = null,
    b = null,
    M = null,
    C = null,
    R = null,
    g = null,
    y = new We(0, 0, 0),
    D = 0,
    P = !1,
    G = null,
    F = null,
    q = null,
    I = null,
    Y = null;
  const J = i.getParameter(i.MAX_COMBINED_TEXTURE_IMAGE_UNITS);
  let X = !1,
    le = 0;
  const K = i.getParameter(i.VERSION);
  K.indexOf("WebGL") !== -1
    ? ((le = parseFloat(/^WebGL (\d)/.exec(K)[1])), (X = le >= 1))
    : K.indexOf("OpenGL ES") !== -1 &&
      ((le = parseFloat(/^OpenGL ES (\d)/.exec(K)[1])), (X = le >= 2));
  let ie = null,
    ae = {};
  const be = i.getParameter(i.SCISSOR_BOX),
    Ue = i.getParameter(i.VIEWPORT),
    j = new pt().fromArray(be),
    Me = new pt().fromArray(Ue);
  function ye(L, ee, Z, pe) {
    const ue = new Uint8Array(4),
      me = i.createTexture();
    (i.bindTexture(L, me),
      i.texParameteri(L, i.TEXTURE_MIN_FILTER, i.NEAREST),
      i.texParameteri(L, i.TEXTURE_MAG_FILTER, i.NEAREST));
    for (let Re = 0; Re < Z; Re++)
      L === i.TEXTURE_3D || L === i.TEXTURE_2D_ARRAY
        ? i.texImage3D(ee, 0, i.RGBA, 1, 1, pe, 0, i.RGBA, i.UNSIGNED_BYTE, ue)
        : i.texImage2D(
            ee + Re,
            0,
            i.RGBA,
            1,
            1,
            0,
            i.RGBA,
            i.UNSIGNED_BYTE,
            ue,
          );
    return me;
  }
  const De = {};
  ((De[i.TEXTURE_2D] = ye(i.TEXTURE_2D, i.TEXTURE_2D, 1)),
    (De[i.TEXTURE_CUBE_MAP] = ye(
      i.TEXTURE_CUBE_MAP,
      i.TEXTURE_CUBE_MAP_POSITIVE_X,
      6,
    )),
    (De[i.TEXTURE_2D_ARRAY] = ye(i.TEXTURE_2D_ARRAY, i.TEXTURE_2D_ARRAY, 1, 1)),
    (De[i.TEXTURE_3D] = ye(i.TEXTURE_3D, i.TEXTURE_3D, 1, 1)),
    s.setClear(0, 0, 0, 1),
    a.setClear(1),
    o.setClear(0),
    Se(i.DEPTH_TEST),
    a.setFunc(3),
    Pt(!1),
    mt(1),
    Se(i.CULL_FACE),
    bt(0));
  function Se(L) {
    u[L] !== !0 && (i.enable(L), (u[L] = !0));
  }
  function Oe(L) {
    u[L] !== !1 && (i.disable(L), (u[L] = !1));
  }
  function _t(L, ee) {
    return h[L] !== ee
      ? (i.bindFramebuffer(L, ee),
        (h[L] = ee),
        L === i.DRAW_FRAMEBUFFER && (h[i.FRAMEBUFFER] = ee),
        L === i.FRAMEBUFFER && (h[i.DRAW_FRAMEBUFFER] = ee),
        !0)
      : !1;
  }
  function Ie(L, ee) {
    let Z = _,
      pe = !1;
    if (L) {
      ((Z = f.get(ee)), Z === void 0 && ((Z = []), f.set(ee, Z)));
      const ue = L.textures;
      if (Z.length !== ue.length || Z[0] !== i.COLOR_ATTACHMENT0) {
        for (let me = 0, Re = ue.length; me < Re; me++)
          Z[me] = i.COLOR_ATTACHMENT0 + me;
        ((Z.length = ue.length), (pe = !0));
      }
    } else Z[0] !== i.BACK && ((Z[0] = i.BACK), (pe = !0));
    pe && i.drawBuffers(Z);
  }
  function Ge(L) {
    return T !== L ? (i.useProgram(L), (T = L), !0) : !1;
  }
  const at = {
    100: i.FUNC_ADD,
    101: i.FUNC_SUBTRACT,
    102: i.FUNC_REVERSE_SUBTRACT,
  };
  ((at[103] = i.MIN), (at[104] = i.MAX));
  const Ye = {
    200: i.ZERO,
    201: i.ONE,
    202: i.SRC_COLOR,
    204: i.SRC_ALPHA,
    210: i.SRC_ALPHA_SATURATE,
    208: i.DST_COLOR,
    206: i.DST_ALPHA,
    203: i.ONE_MINUS_SRC_COLOR,
    205: i.ONE_MINUS_SRC_ALPHA,
    209: i.ONE_MINUS_DST_COLOR,
    207: i.ONE_MINUS_DST_ALPHA,
    211: i.CONSTANT_COLOR,
    212: i.ONE_MINUS_CONSTANT_COLOR,
    213: i.CONSTANT_ALPHA,
    214: i.ONE_MINUS_CONSTANT_ALPHA,
  };
  function bt(L, ee, Z, pe, ue, me, Re, Xe, ce, we) {
    if (L === 0) {
      m === !0 && (Oe(i.BLEND), (m = !1));
      return;
    }
    if ((m === !1 && (Se(i.BLEND), (m = !0)), L !== 5)) {
      if (L !== p || we !== P) {
        if (
          ((S !== 100 || C !== 100) &&
            (i.blendEquation(i.FUNC_ADD), (S = 100), (C = 100)),
          we)
        )
          switch (L) {
            case 1:
              i.blendFuncSeparate(
                i.ONE,
                i.ONE_MINUS_SRC_ALPHA,
                i.ONE,
                i.ONE_MINUS_SRC_ALPHA,
              );
              break;
            case 2:
              i.blendFunc(i.ONE, i.ONE);
              break;
            case 3:
              i.blendFuncSeparate(i.ZERO, i.ONE_MINUS_SRC_COLOR, i.ZERO, i.ONE);
              break;
            case 4:
              i.blendFuncSeparate(
                i.DST_COLOR,
                i.ONE_MINUS_SRC_ALPHA,
                i.ZERO,
                i.ONE,
              );
              break;
            default:
              st("WebGLState: Invalid blending: ", L);
              break;
          }
        else
          switch (L) {
            case 1:
              i.blendFuncSeparate(
                i.SRC_ALPHA,
                i.ONE_MINUS_SRC_ALPHA,
                i.ONE,
                i.ONE_MINUS_SRC_ALPHA,
              );
              break;
            case 2:
              i.blendFuncSeparate(i.SRC_ALPHA, i.ONE, i.ONE, i.ONE);
              break;
            case 3:
              st(
                "WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true",
              );
              break;
            case 4:
              st(
                "WebGLState: MultiplyBlending requires material.premultipliedAlpha = true",
              );
              break;
            default:
              st("WebGLState: Invalid blending: ", L);
              break;
          }
        ((b = null),
          (M = null),
          (R = null),
          (g = null),
          y.set(0, 0, 0),
          (D = 0),
          (p = L),
          (P = we));
      }
      return;
    }
    ((ue = ue || ee),
      (me = me || Z),
      (Re = Re || pe),
      (ee !== S || ue !== C) &&
        (i.blendEquationSeparate(at[ee], at[ue]), (S = ee), (C = ue)),
      (Z !== b || pe !== M || me !== R || Re !== g) &&
        (i.blendFuncSeparate(Ye[Z], Ye[pe], Ye[me], Ye[Re]),
        (b = Z),
        (M = pe),
        (R = me),
        (g = Re)),
      (Xe.equals(y) === !1 || ce !== D) &&
        (i.blendColor(Xe.r, Xe.g, Xe.b, ce), y.copy(Xe), (D = ce)),
      (p = L),
      (P = !1));
  }
  function xt(L, ee) {
    L.side === 2 ? Oe(i.CULL_FACE) : Se(i.CULL_FACE);
    let Z = L.side === 1;
    (ee && (Z = !Z),
      Pt(Z),
      L.blending === 1 && L.transparent === !1
        ? bt(0)
        : bt(
            L.blending,
            L.blendEquation,
            L.blendSrc,
            L.blendDst,
            L.blendEquationAlpha,
            L.blendSrcAlpha,
            L.blendDstAlpha,
            L.blendColor,
            L.blendAlpha,
            L.premultipliedAlpha,
          ),
      a.setFunc(L.depthFunc),
      a.setTest(L.depthTest),
      a.setMask(L.depthWrite),
      s.setMask(L.colorWrite));
    const pe = L.stencilWrite;
    (o.setTest(pe),
      pe &&
        (o.setMask(L.stencilWriteMask),
        o.setFunc(L.stencilFunc, L.stencilRef, L.stencilFuncMask),
        o.setOp(L.stencilFail, L.stencilZFail, L.stencilZPass)),
      vt(L.polygonOffset, L.polygonOffsetFactor, L.polygonOffsetUnits),
      L.alphaToCoverage === !0
        ? Se(i.SAMPLE_ALPHA_TO_COVERAGE)
        : Oe(i.SAMPLE_ALPHA_TO_COVERAGE));
  }
  function Pt(L) {
    G !== L && (L ? i.frontFace(i.CW) : i.frontFace(i.CCW), (G = L));
  }
  function mt(L) {
    (L !== 0
      ? (Se(i.CULL_FACE),
        L !== F &&
          (L === 1
            ? i.cullFace(i.BACK)
            : L === 2
              ? i.cullFace(i.FRONT)
              : i.cullFace(i.FRONT_AND_BACK)))
      : Oe(i.CULL_FACE),
      (F = L));
  }
  function Ht(L) {
    L !== q && (X && i.lineWidth(L), (q = L));
  }
  function vt(L, ee, Z) {
    L
      ? (Se(i.POLYGON_OFFSET_FILL),
        (I !== ee || Y !== Z) &&
          ((I = ee),
          (Y = Z),
          a.getReversed() && ((ee = -ee), (Z = -Z)),
          i.polygonOffset(ee, Z)))
      : Oe(i.POLYGON_OFFSET_FILL);
  }
  function yt(L) {
    L ? Se(i.SCISSOR_TEST) : Oe(i.SCISSOR_TEST);
  }
  function Gt(L) {
    (L === void 0 && (L = i.TEXTURE0 + J - 1),
      ie !== L && (i.activeTexture(L), (ie = L)));
  }
  function ut(L, ee, Z) {
    Z === void 0 && (ie === null ? (Z = i.TEXTURE0 + J - 1) : (Z = ie));
    let pe = ae[Z];
    (pe === void 0 && ((pe = { type: void 0, texture: void 0 }), (ae[Z] = pe)),
      (pe.type !== L || pe.texture !== ee) &&
        (ie !== Z && (i.activeTexture(Z), (ie = Z)),
        i.bindTexture(L, ee || De[L]),
        (pe.type = L),
        (pe.texture = ee)));
  }
  function B() {
    const L = ae[ie];
    L !== void 0 &&
      L.type !== void 0 &&
      (i.bindTexture(L.type, null), (L.type = void 0), (L.texture = void 0));
  }
  function Vt() {
    try {
      i.compressedTexImage2D(...arguments);
    } catch (L) {
      st("WebGLState:", L);
    }
  }
  function ft() {
    try {
      i.compressedTexImage3D(...arguments);
    } catch (L) {
      st("WebGLState:", L);
    }
  }
  function ct() {
    try {
      i.texSubImage2D(...arguments);
    } catch (L) {
      st("WebGLState:", L);
    }
  }
  function ve() {
    try {
      i.texSubImage3D(...arguments);
    } catch (L) {
      st("WebGLState:", L);
    }
  }
  function it() {
    try {
      i.compressedTexSubImage2D(...arguments);
    } catch (L) {
      st("WebGLState:", L);
    }
  }
  function Ne() {
    try {
      i.compressedTexSubImage3D(...arguments);
    } catch (L) {
      st("WebGLState:", L);
    }
  }
  function Be() {
    try {
      i.texStorage2D(...arguments);
    } catch (L) {
      st("WebGLState:", L);
    }
  }
  function w() {
    try {
      i.texStorage3D(...arguments);
    } catch (L) {
      st("WebGLState:", L);
    }
  }
  function x() {
    try {
      i.texImage2D(...arguments);
    } catch (L) {
      st("WebGLState:", L);
    }
  }
  function H() {
    try {
      i.texImage3D(...arguments);
    } catch (L) {
      st("WebGLState:", L);
    }
  }
  function oe(L) {
    return d[L] !== void 0 ? d[L] : i.getParameter(L);
  }
  function ne(L, ee) {
    d[L] !== ee && (i.pixelStorei(L, ee), (d[L] = ee));
  }
  function fe(L) {
    j.equals(L) === !1 && (i.scissor(L.x, L.y, L.z, L.w), j.copy(L));
  }
  function he(L) {
    Me.equals(L) === !1 && (i.viewport(L.x, L.y, L.z, L.w), Me.copy(L));
  }
  function $(L, ee) {
    let Z = l.get(ee);
    Z === void 0 && ((Z = new WeakMap()), l.set(ee, Z));
    let pe = Z.get(L);
    pe === void 0 &&
      ((pe = i.getUniformBlockIndex(ee, L.name)),
      i.uniformBlockBinding(ee, pe, pe),
      Z.set(L, pe));
  }
  function Q(L, ee, Z) {
    const ue = l.get(ee).get(L);
    c[ue] !== Z && (i.bindBufferBase(i.UNIFORM_BUFFER, ue, Z), (c[ue] = Z));
  }
  function de() {
    (i.disable(i.BLEND),
      i.disable(i.CULL_FACE),
      i.disable(i.DEPTH_TEST),
      i.disable(i.POLYGON_OFFSET_FILL),
      i.disable(i.SCISSOR_TEST),
      i.disable(i.STENCIL_TEST),
      i.disable(i.SAMPLE_ALPHA_TO_COVERAGE),
      i.blendEquation(i.FUNC_ADD),
      i.blendFunc(i.ONE, i.ZERO),
      i.blendFuncSeparate(i.ONE, i.ZERO, i.ONE, i.ZERO),
      i.blendColor(0, 0, 0, 0),
      i.colorMask(!0, !0, !0, !0),
      i.clearColor(0, 0, 0, 0),
      i.depthMask(!0),
      i.depthFunc(i.LESS),
      a.setReversed(!1),
      i.clearDepth(1),
      i.stencilMask(4294967295),
      i.stencilFunc(i.ALWAYS, 0, 4294967295),
      i.stencilOp(i.KEEP, i.KEEP, i.KEEP),
      i.clearStencil(0),
      i.cullFace(i.BACK),
      i.frontFace(i.CCW),
      i.polygonOffset(0, 0),
      i.activeTexture(i.TEXTURE0),
      i.bindFramebuffer(i.FRAMEBUFFER, null),
      i.bindFramebuffer(i.DRAW_FRAMEBUFFER, null),
      i.bindFramebuffer(i.READ_FRAMEBUFFER, null),
      i.useProgram(null),
      i.lineWidth(1),
      i.scissor(0, 0, i.canvas.width, i.canvas.height),
      i.viewport(0, 0, i.canvas.width, i.canvas.height),
      i.pixelStorei(i.PACK_ALIGNMENT, 4),
      i.pixelStorei(i.UNPACK_ALIGNMENT, 4),
      i.pixelStorei(i.UNPACK_FLIP_Y_WEBGL, !1),
      i.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !1),
      i.pixelStorei(
        i.UNPACK_COLORSPACE_CONVERSION_WEBGL,
        i.BROWSER_DEFAULT_WEBGL,
      ),
      i.pixelStorei(i.PACK_ROW_LENGTH, 0),
      i.pixelStorei(i.PACK_SKIP_PIXELS, 0),
      i.pixelStorei(i.PACK_SKIP_ROWS, 0),
      i.pixelStorei(i.UNPACK_ROW_LENGTH, 0),
      i.pixelStorei(i.UNPACK_IMAGE_HEIGHT, 0),
      i.pixelStorei(i.UNPACK_SKIP_PIXELS, 0),
      i.pixelStorei(i.UNPACK_SKIP_ROWS, 0),
      i.pixelStorei(i.UNPACK_SKIP_IMAGES, 0),
      (u = {}),
      (d = {}),
      (ie = null),
      (ae = {}),
      (h = {}),
      (c = {}),
      (f = new WeakMap()),
      (_ = []),
      (T = null),
      (m = !1),
      (p = null),
      (S = null),
      (b = null),
      (M = null),
      (C = null),
      (R = null),
      (g = null),
      (y = new We(0, 0, 0)),
      (D = 0),
      (P = !1),
      (G = null),
      (F = null),
      (q = null),
      (I = null),
      (Y = null),
      j.set(0, 0, i.canvas.width, i.canvas.height),
      Me.set(0, 0, i.canvas.width, i.canvas.height),
      s.reset(),
      a.reset(),
      o.reset());
  }
  return {
    buffers: { color: s, depth: a, stencil: o },
    enable: Se,
    disable: Oe,
    bindFramebuffer: _t,
    drawBuffers: Ie,
    useProgram: Ge,
    setBlending: bt,
    setMaterial: xt,
    setFlipSided: Pt,
    setCullFace: mt,
    setLineWidth: Ht,
    setPolygonOffset: vt,
    setScissorTest: yt,
    activeTexture: Gt,
    bindTexture: ut,
    unbindTexture: B,
    compressedTexImage2D: Vt,
    compressedTexImage3D: ft,
    texImage2D: x,
    texImage3D: H,
    pixelStorei: ne,
    getParameter: oe,
    updateUBOMapping: $,
    uniformBlockBinding: Q,
    texStorage2D: Be,
    texStorage3D: w,
    texSubImage2D: ct,
    texSubImage3D: ve,
    compressedTexSubImage2D: it,
    compressedTexSubImage3D: Ne,
    scissor: fe,
    viewport: he,
    reset: de,
  };
}
function Md(i, e, t, n, r, s, a) {
  const o = e.has("WEBGL_multisampled_render_to_texture")
      ? e.get("WEBGL_multisampled_render_to_texture")
      : null,
    c =
      typeof navigator > "u" ? !1 : /OculusBrowser/g.test(navigator.userAgent),
    l = new Pe(),
    u = new WeakMap(),
    d = new Set();
  let h;
  const f = new WeakMap(),
    _ = new Set(),
    T = new FinalizationRegistry((w) => _.delete(w));
  let m = !1;
  try {
    m =
      typeof OffscreenCanvas < "u" &&
      new OffscreenCanvas(1, 1).getContext("2d") !== null;
  } catch {}
  function p(w, x) {
    return m ? new OffscreenCanvas(w, x) : ki("canvas");
  }
  function S(w, x, H) {
    let oe = 1;
    const ne = Be(w);
    if (
      ((ne.width > H || ne.height > H) &&
        (oe = H / Math.max(ne.width, ne.height)),
      oe < 1)
    )
      if (
        (typeof HTMLImageElement < "u" && w instanceof HTMLImageElement) ||
        (typeof HTMLCanvasElement < "u" && w instanceof HTMLCanvasElement) ||
        (typeof ImageBitmap < "u" && w instanceof ImageBitmap) ||
        (typeof VideoFrame < "u" && w instanceof VideoFrame)
      ) {
        const fe = Math.floor(oe * ne.width),
          he = Math.floor(oe * ne.height);
        h === void 0 && (h = p(fe, he));
        const $ = x ? p(fe, he) : h;
        return (
          ($.width = fe),
          ($.height = he),
          $.getContext("2d").drawImage(w, 0, 0, fe, he),
          Fe(
            "WebGLRenderer: Texture has been resized from (" +
              ne.width +
              "x" +
              ne.height +
              ") to (" +
              fe +
              "x" +
              he +
              ").",
          ),
          $
        );
      } else
        return (
          "data" in w &&
            Fe(
              "WebGLRenderer: Image in DataTexture is too big (" +
                ne.width +
                "x" +
                ne.height +
                ").",
            ),
          w
        );
    return w;
  }
  function b(w) {
    return w.generateMipmaps;
  }
  function M(w) {
    i.generateMipmap(w);
  }
  function C(w) {
    return w.isWebGLCubeRenderTarget
      ? i.TEXTURE_CUBE_MAP
      : w.isWebGL3DRenderTarget
        ? i.TEXTURE_3D
        : w.isWebGLArrayRenderTarget || w.isCompressedArrayTexture
          ? i.TEXTURE_2D_ARRAY
          : i.TEXTURE_2D;
  }
  function R(w, x, H, oe, ne, fe = !1) {
    if (w !== null) {
      if (i[w] !== void 0) return i[w];
      Fe(
        "WebGLRenderer: Attempt to use non-existing WebGL internal format '" +
          w +
          "'",
      );
    }
    let he;
    oe &&
      ((he = e.get("EXT_texture_norm16")),
      he ||
        Fe(
          "WebGLRenderer: Unable to use normalized textures without EXT_texture_norm16 extension",
        ));
    let $ = x;
    if (
      (x === i.RED &&
        (H === i.FLOAT && ($ = i.R32F),
        H === i.HALF_FLOAT && ($ = i.R16F),
        H === i.UNSIGNED_BYTE && ($ = i.R8),
        H === i.UNSIGNED_SHORT && he && ($ = he.R16_EXT),
        H === i.SHORT && he && ($ = he.R16_SNORM_EXT)),
      x === i.RED_INTEGER &&
        (H === i.UNSIGNED_BYTE && ($ = i.R8UI),
        H === i.UNSIGNED_SHORT && ($ = i.R16UI),
        H === i.UNSIGNED_INT && ($ = i.R32UI),
        H === i.BYTE && ($ = i.R8I),
        H === i.SHORT && ($ = i.R16I),
        H === i.INT && ($ = i.R32I)),
      x === i.RG &&
        (H === i.FLOAT && ($ = i.RG32F),
        H === i.HALF_FLOAT && ($ = i.RG16F),
        H === i.UNSIGNED_BYTE && ($ = i.RG8),
        H === i.UNSIGNED_SHORT && he && ($ = he.RG16_EXT),
        H === i.SHORT && he && ($ = he.RG16_SNORM_EXT)),
      x === i.RG_INTEGER &&
        (H === i.UNSIGNED_BYTE && ($ = i.RG8UI),
        H === i.UNSIGNED_SHORT && ($ = i.RG16UI),
        H === i.UNSIGNED_INT && ($ = i.RG32UI),
        H === i.BYTE && ($ = i.RG8I),
        H === i.SHORT && ($ = i.RG16I),
        H === i.INT && ($ = i.RG32I)),
      x === i.RGB_INTEGER &&
        (H === i.UNSIGNED_BYTE && ($ = i.RGB8UI),
        H === i.UNSIGNED_SHORT && ($ = i.RGB16UI),
        H === i.UNSIGNED_INT && ($ = i.RGB32UI),
        H === i.BYTE && ($ = i.RGB8I),
        H === i.SHORT && ($ = i.RGB16I),
        H === i.INT && ($ = i.RGB32I)),
      x === i.RGBA_INTEGER &&
        (H === i.UNSIGNED_BYTE && ($ = i.RGBA8UI),
        H === i.UNSIGNED_SHORT && ($ = i.RGBA16UI),
        H === i.UNSIGNED_INT && ($ = i.RGBA32UI),
        H === i.BYTE && ($ = i.RGBA8I),
        H === i.SHORT && ($ = i.RGBA16I),
        H === i.INT && ($ = i.RGBA32I)),
      x === i.RGB &&
        (H === i.UNSIGNED_SHORT && he && ($ = he.RGB16_EXT),
        H === i.SHORT && he && ($ = he.RGB16_SNORM_EXT),
        H === i.UNSIGNED_INT_5_9_9_9_REV && ($ = i.RGB9_E5),
        H === i.UNSIGNED_INT_10F_11F_11F_REV && ($ = i.R11F_G11F_B10F)),
      x === i.RGBA)
    ) {
      const Q = fe ? Tr : je.getTransfer(ne);
      (H === i.FLOAT && ($ = i.RGBA32F),
        H === i.HALF_FLOAT && ($ = i.RGBA16F),
        H === i.UNSIGNED_BYTE && ($ = Q === ot ? i.SRGB8_ALPHA8 : i.RGBA8),
        H === i.UNSIGNED_SHORT && he && ($ = he.RGBA16_EXT),
        H === i.SHORT && he && ($ = he.RGBA16_SNORM_EXT),
        H === i.UNSIGNED_SHORT_4_4_4_4 && ($ = i.RGBA4),
        H === i.UNSIGNED_SHORT_5_5_5_1 && ($ = i.RGB5_A1));
    }
    return (
      ($ === i.R16F ||
        $ === i.R32F ||
        $ === i.RG16F ||
        $ === i.RG32F ||
        $ === i.RGBA16F ||
        $ === i.RGBA32F) &&
        e.get("EXT_color_buffer_float"),
      $
    );
  }
  function g(w, x) {
    let H;
    return (
      w
        ? x === null || x === 1014 || x === 1020
          ? (H = i.DEPTH24_STENCIL8)
          : x === 1015
            ? (H = i.DEPTH32F_STENCIL8)
            : x === 1012 &&
              ((H = i.DEPTH24_STENCIL8),
              Fe(
                "DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.",
              ))
        : x === null || x === 1014 || x === 1020
          ? (H = i.DEPTH_COMPONENT24)
          : x === 1015
            ? (H = i.DEPTH_COMPONENT32F)
            : x === 1012 && (H = i.DEPTH_COMPONENT16),
      H
    );
  }
  function y(w, x) {
    return b(w) === !0 ||
      (w.isFramebufferTexture && w.minFilter !== 1003 && w.minFilter !== 1006)
      ? Math.log2(Math.max(x.width, x.height)) + 1
      : w.mipmaps.length > 0
        ? w.mipmaps.length
        : w.isCompressedTexture && Array.isArray(w.image)
          ? x.mipmaps.length
          : 1;
  }
  function D(w) {
    const x = new WeakRef(w);
    ((n.get(w).__ref = x), _.add(x), T.register(w, x, x));
  }
  function P(w) {
    const x = n.get(w).__ref;
    x !== void 0 && (_.delete(x), T.unregister(x));
  }
  function G(w) {
    q(w.target);
  }
  function F(w) {
    I(w.target);
  }
  function q(w) {
    (w.removeEventListener("dispose", G),
      P(w),
      J(w),
      w.isVideoTexture && u.delete(w),
      w.isHTMLTexture && d.delete(w));
  }
  function I(w) {
    (w.removeEventListener("dispose", F), P(w), le(w));
  }
  function Y() {
    for (const w of _) {
      const x = w.deref();
      x !== void 0 && (x.isRenderTarget === !0 ? I(x) : q(x));
    }
    (_.clear(), d.clear());
  }
  function J(w) {
    const x = n.get(w);
    if (x.__webglInit === void 0) return;
    const H = w.source,
      oe = f.get(H);
    if (oe) {
      const ne = oe[x.__cacheKey];
      (ne.usedTimes--,
        ne.usedTimes === 0 && X(w),
        Object.keys(oe).length === 0 && f.delete(H));
    }
    n.remove(w);
  }
  function X(w) {
    const x = n.get(w);
    i.deleteTexture(x.__webglTexture);
    const H = w.source,
      oe = f.get(H);
    (delete oe[x.__cacheKey], a.memory.textures--);
  }
  function le(w) {
    const x = n.get(w);
    x.__depthDisposeCallback && x.__depthDisposeCallback();
    const H = w.depthTexture;
    if ((H && H.renderTarget === w && q(H), w.isWebGLCubeRenderTarget))
      for (let ne = 0; ne < 6; ne++) {
        if (Array.isArray(x.__webglFramebuffer[ne]))
          for (let fe = 0; fe < x.__webglFramebuffer[ne].length; fe++)
            i.deleteFramebuffer(x.__webglFramebuffer[ne][fe]);
        else i.deleteFramebuffer(x.__webglFramebuffer[ne]);
        x.__webglDepthbuffer && i.deleteRenderbuffer(x.__webglDepthbuffer[ne]);
      }
    else {
      if (Array.isArray(x.__webglFramebuffer))
        for (let ne = 0; ne < x.__webglFramebuffer.length; ne++)
          i.deleteFramebuffer(x.__webglFramebuffer[ne]);
      else i.deleteFramebuffer(x.__webglFramebuffer);
      if (
        (x.__webglDepthbuffer && i.deleteRenderbuffer(x.__webglDepthbuffer),
        x.__webglMultisampledFramebuffer &&
          i.deleteFramebuffer(x.__webglMultisampledFramebuffer),
        x.__webglColorRenderbuffer)
      )
        for (let ne = 0; ne < x.__webglColorRenderbuffer.length; ne++)
          x.__webglColorRenderbuffer[ne] &&
            i.deleteRenderbuffer(x.__webglColorRenderbuffer[ne]);
      x.__webglDepthRenderbuffer &&
        i.deleteRenderbuffer(x.__webglDepthRenderbuffer);
    }
    const oe = w.textures;
    for (let ne = 0, fe = oe.length; ne < fe; ne++) {
      const he = n.get(oe[ne]);
      (he.__webglTexture &&
        (i.deleteTexture(he.__webglTexture), a.memory.textures--),
        n.remove(oe[ne]));
    }
    n.remove(w);
  }
  let K = 0;
  function ie() {
    K = 0;
  }
  function ae() {
    return K;
  }
  function be(w) {
    K = w;
  }
  function Ue() {
    const w = K;
    return (
      w >= r.maxTextures &&
        Fe(
          "WebGLTextures: Trying to use " +
            (w + 1) +
            " texture units while this GPU supports only " +
            r.maxTextures,
        ),
      (K += 1),
      w
    );
  }
  function j(w) {
    const x = [];
    return (
      x.push(w.wrapS),
      x.push(w.wrapT),
      x.push(w.wrapR || 0),
      x.push(w.magFilter),
      x.push(w.minFilter),
      x.push(w.anisotropy),
      x.push(w.internalFormat),
      x.push(w.format),
      x.push(w.type),
      x.push(w.generateMipmaps),
      x.push(w.mipmapsAutoUpdate),
      x.push(w.premultiplyAlpha),
      x.push(w.flipY),
      x.push(w.unpackAlignment),
      x.push(w.colorSpace),
      x.join()
    );
  }
  function Me(w, x) {
    const H = n.get(w);
    if (
      (w.isVideoTexture && it(w),
      w.isRenderTargetTexture === !1 &&
        w.isExternalTexture !== !0 &&
        w.version > 0 &&
        H.__version !== w.version)
    ) {
      const oe = w.image;
      if (oe === null)
        Fe("WebGLRenderer: Texture marked for update but no image data found.");
      else if (oe.complete === !1)
        Fe("WebGLRenderer: Texture marked for update but image is incomplete");
      else {
        xt(H, w, x);
        return;
      }
    } else
      w.isExternalTexture &&
        (H.__webglTexture = w.sourceTexture ? w.sourceTexture : null);
    t.bindTexture(i.TEXTURE_2D, H.__webglTexture, i.TEXTURE0 + x);
  }
  function ye(w, x) {
    const H = n.get(w);
    if (
      w.isRenderTargetTexture === !1 &&
      w.version > 0 &&
      H.__version !== w.version
    ) {
      xt(H, w, x);
      return;
    } else
      w.isExternalTexture &&
        (H.__webglTexture = w.sourceTexture ? w.sourceTexture : null);
    t.bindTexture(i.TEXTURE_2D_ARRAY, H.__webglTexture, i.TEXTURE0 + x);
  }
  function De(w, x) {
    const H = n.get(w);
    if (
      w.isRenderTargetTexture === !1 &&
      w.version > 0 &&
      H.__version !== w.version
    ) {
      xt(H, w, x);
      return;
    }
    t.bindTexture(i.TEXTURE_3D, H.__webglTexture, i.TEXTURE0 + x);
  }
  function Se(w, x) {
    const H = n.get(w);
    if (w.version > 0 && H.__version !== w.version) {
      Pt(H, w, x);
      return;
    }
    t.bindTexture(i.TEXTURE_CUBE_MAP, H.__webglTexture, i.TEXTURE0 + x);
  }
  const Oe = { 1e3: i.REPEAT, 1001: i.CLAMP_TO_EDGE, 1002: i.MIRRORED_REPEAT },
    _t = {
      1003: i.NEAREST,
      1004: i.NEAREST_MIPMAP_NEAREST,
      1005: i.NEAREST_MIPMAP_LINEAR,
      1006: i.LINEAR,
      1007: i.LINEAR_MIPMAP_NEAREST,
      1008: i.LINEAR_MIPMAP_LINEAR,
    },
    Ie = {
      512: i.NEVER,
      519: i.ALWAYS,
      513: i.LESS,
      515: i.LEQUAL,
      514: i.EQUAL,
      518: i.GEQUAL,
      516: i.GREATER,
      517: i.NOTEQUAL,
    };
  function Ge(w, x) {
    if (
      (x.type === 1015 &&
        e.has("OES_texture_float_linear") === !1 &&
        (x.magFilter === 1006 ||
          x.magFilter === 1007 ||
          x.magFilter === 1005 ||
          x.magFilter === 1008 ||
          x.minFilter === 1006 ||
          x.minFilter === 1007 ||
          x.minFilter === 1005 ||
          x.minFilter === 1008) &&
        Fe(
          "WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device.",
        ),
      i.texParameteri(w, i.TEXTURE_WRAP_S, Oe[x.wrapS]),
      i.texParameteri(w, i.TEXTURE_WRAP_T, Oe[x.wrapT]),
      (w === i.TEXTURE_3D || w === i.TEXTURE_2D_ARRAY) &&
        i.texParameteri(w, i.TEXTURE_WRAP_R, Oe[x.wrapR]),
      i.texParameteri(w, i.TEXTURE_MAG_FILTER, _t[x.magFilter]),
      i.texParameteri(w, i.TEXTURE_MIN_FILTER, _t[x.minFilter]),
      x.compareFunction &&
        (i.texParameteri(w, i.TEXTURE_COMPARE_MODE, i.COMPARE_REF_TO_TEXTURE),
        i.texParameteri(w, i.TEXTURE_COMPARE_FUNC, Ie[x.compareFunction])),
      e.has("EXT_texture_filter_anisotropic") === !0)
    ) {
      if (
        x.magFilter === 1003 ||
        (x.minFilter !== 1005 && x.minFilter !== 1008) ||
        (x.type === 1015 && e.has("OES_texture_float_linear") === !1)
      )
        return;
      if (x.anisotropy > 1 || n.get(x).__currentAnisotropy) {
        const H = e.get("EXT_texture_filter_anisotropic");
        (i.texParameterf(
          w,
          H.TEXTURE_MAX_ANISOTROPY_EXT,
          Math.min(x.anisotropy, r.getMaxAnisotropy()),
        ),
          (n.get(x).__currentAnisotropy = x.anisotropy));
      }
    }
  }
  function at(w, x) {
    let H = !1;
    w.__webglInit === void 0 &&
      ((w.__webglInit = !0), x.addEventListener("dispose", G), D(x));
    const oe = x.source;
    let ne = f.get(oe);
    ne === void 0 && ((ne = {}), f.set(oe, ne));
    const fe = j(x);
    if (fe !== w.__cacheKey) {
      (ne[fe] === void 0 &&
        ((ne[fe] = { texture: i.createTexture(), usedTimes: 0 }),
        a.memory.textures++,
        (H = !0)),
        ne[fe].usedTimes++);
      const he = ne[w.__cacheKey];
      (he !== void 0 &&
        (ne[w.__cacheKey].usedTimes--, he.usedTimes === 0 && X(x)),
        (w.__cacheKey = fe),
        (w.__webglTexture = ne[fe].texture));
    }
    return H;
  }
  function Ye(w, x, H) {
    return Math.floor(Math.floor(w / H) / x);
  }
  function bt(w, x, H, oe) {
    const fe = w.updateRanges;
    if (fe.length === 0)
      t.texSubImage2D(i.TEXTURE_2D, 0, 0, 0, x.width, x.height, H, oe, x.data);
    else {
      fe.sort((L, ee) => L.start - ee.start);
      let he = 0;
      for (let L = 1; L < fe.length; L++) {
        const ee = fe[he],
          Z = fe[L],
          pe = ee.start + ee.count,
          ue = Ye(Z.start, x.width, 4),
          me = Ye(ee.start, x.width, 4);
        Z.start <= pe + 1 &&
        ue === me &&
        Ye(Z.start + Z.count - 1, x.width, 4) === ue
          ? (ee.count = Math.max(ee.count, Z.start + Z.count - ee.start))
          : (++he, (fe[he] = Z));
      }
      fe.length = he + 1;
      const $ = t.getParameter(i.UNPACK_ROW_LENGTH),
        Q = t.getParameter(i.UNPACK_SKIP_PIXELS),
        de = t.getParameter(i.UNPACK_SKIP_ROWS);
      t.pixelStorei(i.UNPACK_ROW_LENGTH, x.width);
      for (let L = 0, ee = fe.length; L < ee; L++) {
        const Z = fe[L],
          pe = Math.floor(Z.start / 4),
          ue = Math.ceil(Z.count / 4),
          me = pe % x.width,
          Re = Math.floor(pe / x.width),
          Xe = ue,
          ce = 1;
        (t.pixelStorei(i.UNPACK_SKIP_PIXELS, me),
          t.pixelStorei(i.UNPACK_SKIP_ROWS, Re),
          t.texSubImage2D(i.TEXTURE_2D, 0, me, Re, Xe, ce, H, oe, x.data));
      }
      (w.clearUpdateRanges(),
        t.pixelStorei(i.UNPACK_ROW_LENGTH, $),
        t.pixelStorei(i.UNPACK_SKIP_PIXELS, Q),
        t.pixelStorei(i.UNPACK_SKIP_ROWS, de));
    }
  }
  function xt(w, x, H) {
    let oe = i.TEXTURE_2D;
    ((x.isDataArrayTexture || x.isCompressedArrayTexture) &&
      (oe = i.TEXTURE_2D_ARRAY),
      x.isData3DTexture && (oe = i.TEXTURE_3D));
    const ne = at(w, x),
      fe = x.source;
    t.bindTexture(oe, w.__webglTexture, i.TEXTURE0 + H);
    const he = n.get(fe);
    if (fe.version !== he.__version || ne === !0) {
      if (
        (t.activeTexture(i.TEXTURE0 + H),
        (typeof ImageBitmap < "u" && x.image instanceof ImageBitmap) === !1)
      ) {
        const ce = je.getPrimaries(je.workingColorSpace),
          we = x.colorSpace === "" ? null : je.getPrimaries(x.colorSpace),
          He =
            x.colorSpace === "" || ce === we ? i.NONE : i.BROWSER_DEFAULT_WEBGL;
        (t.pixelStorei(i.UNPACK_FLIP_Y_WEBGL, x.flipY),
          t.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL, x.premultiplyAlpha),
          t.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL, He));
      }
      t.pixelStorei(i.UNPACK_ALIGNMENT, x.unpackAlignment);
      let Q = S(x.image, !1, r.maxTextureSize);
      Q = Ne(x, Q);
      const de = s.convert(x.format, x.colorSpace),
        L = s.convert(x.type);
      let ee = R(
        x.internalFormat,
        de,
        L,
        x.normalized,
        x.colorSpace,
        x.isVideoTexture,
      );
      Ge(oe, x);
      let Z;
      const pe = x.mipmaps,
        ue = x.isVideoTexture !== !0,
        me = he.__version === void 0 || ne === !0,
        Re = fe.dataReady,
        Xe = y(x, Q);
      if (x.isDepthTexture)
        ((ee = g(x.format === 1027, x.type)),
          me &&
            (ue
              ? t.texStorage2D(i.TEXTURE_2D, 1, ee, Q.width, Q.height)
              : t.texImage2D(
                  i.TEXTURE_2D,
                  0,
                  ee,
                  Q.width,
                  Q.height,
                  0,
                  de,
                  L,
                  null,
                )));
      else if (x.isDataTexture)
        if (pe.length > 0) {
          ue &&
            me &&
            t.texStorage2D(i.TEXTURE_2D, Xe, ee, pe[0].width, pe[0].height);
          for (let ce = 0, we = pe.length; ce < we; ce++)
            ((Z = pe[ce]),
              ue
                ? Re &&
                  t.texSubImage2D(
                    i.TEXTURE_2D,
                    ce,
                    0,
                    0,
                    Z.width,
                    Z.height,
                    de,
                    L,
                    Z.data,
                  )
                : t.texImage2D(
                    i.TEXTURE_2D,
                    ce,
                    ee,
                    Z.width,
                    Z.height,
                    0,
                    de,
                    L,
                    Z.data,
                  ));
          x.generateMipmaps = !1;
        } else
          ue
            ? (me && t.texStorage2D(i.TEXTURE_2D, Xe, ee, Q.width, Q.height),
              Re && bt(x, Q, de, L))
            : t.texImage2D(
                i.TEXTURE_2D,
                0,
                ee,
                Q.width,
                Q.height,
                0,
                de,
                L,
                Q.data,
              );
      else if (x.isCompressedTexture)
        if (x.isCompressedArrayTexture) {
          ue &&
            me &&
            t.texStorage3D(
              i.TEXTURE_2D_ARRAY,
              Xe,
              ee,
              pe[0].width,
              pe[0].height,
              Q.depth,
            );
          for (let ce = 0, we = pe.length; ce < we; ce++)
            if (((Z = pe[ce]), x.format !== 1023))
              if (de !== null)
                if (ue) {
                  if (Re)
                    if (x.layerUpdates.size > 0) {
                      const He = ha(Z.width, Z.height, x.format, x.type);
                      for (const xe of x.layerUpdates) {
                        const Ze = Z.data.subarray(
                          (xe * He) / Z.data.BYTES_PER_ELEMENT,
                          ((xe + 1) * He) / Z.data.BYTES_PER_ELEMENT,
                        );
                        t.compressedTexSubImage3D(
                          i.TEXTURE_2D_ARRAY,
                          ce,
                          0,
                          0,
                          xe,
                          Z.width,
                          Z.height,
                          1,
                          de,
                          Ze,
                        );
                      }
                    } else
                      t.compressedTexSubImage3D(
                        i.TEXTURE_2D_ARRAY,
                        ce,
                        0,
                        0,
                        0,
                        Z.width,
                        Z.height,
                        Q.depth,
                        de,
                        Z.data,
                      );
                } else
                  t.compressedTexImage3D(
                    i.TEXTURE_2D_ARRAY,
                    ce,
                    ee,
                    Z.width,
                    Z.height,
                    Q.depth,
                    0,
                    Z.data,
                    0,
                    0,
                  );
              else
                Fe(
                  "WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()",
                );
            else
              ue
                ? Re &&
                  t.texSubImage3D(
                    i.TEXTURE_2D_ARRAY,
                    ce,
                    0,
                    0,
                    0,
                    Z.width,
                    Z.height,
                    Q.depth,
                    de,
                    L,
                    Z.data,
                  )
                : t.texImage3D(
                    i.TEXTURE_2D_ARRAY,
                    ce,
                    ee,
                    Z.width,
                    Z.height,
                    Q.depth,
                    0,
                    de,
                    L,
                    Z.data,
                  );
          x.layerUpdates.size > 0 && x.clearLayerUpdates();
        } else {
          ue &&
            me &&
            t.texStorage2D(i.TEXTURE_2D, Xe, ee, pe[0].width, pe[0].height);
          for (let ce = 0, we = pe.length; ce < we; ce++)
            ((Z = pe[ce]),
              x.format !== 1023
                ? de !== null
                  ? ue
                    ? Re &&
                      t.compressedTexSubImage2D(
                        i.TEXTURE_2D,
                        ce,
                        0,
                        0,
                        Z.width,
                        Z.height,
                        de,
                        Z.data,
                      )
                    : t.compressedTexImage2D(
                        i.TEXTURE_2D,
                        ce,
                        ee,
                        Z.width,
                        Z.height,
                        0,
                        Z.data,
                      )
                  : Fe(
                      "WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()",
                    )
                : ue
                  ? Re &&
                    t.texSubImage2D(
                      i.TEXTURE_2D,
                      ce,
                      0,
                      0,
                      Z.width,
                      Z.height,
                      de,
                      L,
                      Z.data,
                    )
                  : t.texImage2D(
                      i.TEXTURE_2D,
                      ce,
                      ee,
                      Z.width,
                      Z.height,
                      0,
                      de,
                      L,
                      Z.data,
                    ));
        }
      else if (x.isDataArrayTexture)
        if (ue) {
          if (
            (me &&
              t.texStorage3D(
                i.TEXTURE_2D_ARRAY,
                Xe,
                ee,
                Q.width,
                Q.height,
                Q.depth,
              ),
            Re)
          )
            if (x.layerUpdates.size > 0) {
              const ce = ha(Q.width, Q.height, x.format, x.type);
              for (const we of x.layerUpdates) {
                const He = Q.data.subarray(
                  (we * ce) / Q.data.BYTES_PER_ELEMENT,
                  ((we + 1) * ce) / Q.data.BYTES_PER_ELEMENT,
                );
                t.texSubImage3D(
                  i.TEXTURE_2D_ARRAY,
                  0,
                  0,
                  0,
                  we,
                  Q.width,
                  Q.height,
                  1,
                  de,
                  L,
                  He,
                );
              }
              x.clearLayerUpdates();
            } else
              t.texSubImage3D(
                i.TEXTURE_2D_ARRAY,
                0,
                0,
                0,
                0,
                Q.width,
                Q.height,
                Q.depth,
                de,
                L,
                Q.data,
              );
        } else
          t.texImage3D(
            i.TEXTURE_2D_ARRAY,
            0,
            ee,
            Q.width,
            Q.height,
            Q.depth,
            0,
            de,
            L,
            Q.data,
          );
      else if (x.isData3DTexture)
        ue
          ? (me &&
              t.texStorage3D(i.TEXTURE_3D, Xe, ee, Q.width, Q.height, Q.depth),
            Re &&
              t.texSubImage3D(
                i.TEXTURE_3D,
                0,
                0,
                0,
                0,
                Q.width,
                Q.height,
                Q.depth,
                de,
                L,
                Q.data,
              ))
          : t.texImage3D(
              i.TEXTURE_3D,
              0,
              ee,
              Q.width,
              Q.height,
              Q.depth,
              0,
              de,
              L,
              Q.data,
            );
      else if (x.isFramebufferTexture) {
        if (me)
          if (ue) t.texStorage2D(i.TEXTURE_2D, Xe, ee, Q.width, Q.height);
          else {
            let ce = Q.width,
              we = Q.height;
            for (let He = 0; He < Xe; He++)
              (t.texImage2D(i.TEXTURE_2D, He, ee, ce, we, 0, de, L, null),
                (ce >>= 1),
                (we >>= 1));
          }
      } else if (x.isHTMLTexture) {
        if ("texElementImage2D" in i) {
          const ce = i.canvas;
          if (
            (ce.hasAttribute("layoutsubtree") ||
              ce.setAttribute("layoutsubtree", "true"),
            Q.parentNode !== ce)
          ) {
            (ce.appendChild(Q),
              d.add(x),
              (ce.onpaint = (we) => {
                const He = we.changedElements;
                for (const xe of d)
                  He.includes(xe.image) && (xe.needsUpdate = !0);
              }),
              ce.requestPaint());
            return;
          }
          if (i.texElementImage2D.length === 3)
            i.texElementImage2D(i.TEXTURE_2D, i.RGBA8, Q);
          else {
            const He = i.RGBA,
              xe = i.RGBA,
              Ze = i.UNSIGNED_BYTE;
            i.texElementImage2D(i.TEXTURE_2D, 0, He, xe, Ze, Q);
          }
          (i.texParameteri(i.TEXTURE_2D, i.TEXTURE_MIN_FILTER, i.LINEAR),
            i.texParameteri(i.TEXTURE_2D, i.TEXTURE_WRAP_S, i.CLAMP_TO_EDGE),
            i.texParameteri(i.TEXTURE_2D, i.TEXTURE_WRAP_T, i.CLAMP_TO_EDGE));
        }
      } else if (pe.length > 0) {
        if (ue && me) {
          const ce = Be(pe[0]);
          t.texStorage2D(i.TEXTURE_2D, Xe, ee, ce.width, ce.height);
        }
        for (let ce = 0, we = pe.length; ce < we; ce++)
          ((Z = pe[ce]),
            ue
              ? Re && t.texSubImage2D(i.TEXTURE_2D, ce, 0, 0, de, L, Z)
              : t.texImage2D(i.TEXTURE_2D, ce, ee, de, L, Z));
        x.generateMipmaps = !1;
      } else if (ue) {
        if (me) {
          const ce = Be(Q);
          t.texStorage2D(i.TEXTURE_2D, Xe, ee, ce.width, ce.height);
        }
        Re && t.texSubImage2D(i.TEXTURE_2D, 0, 0, 0, de, L, Q);
      } else t.texImage2D(i.TEXTURE_2D, 0, ee, de, L, Q);
      (b(x) && x.mipmapsAutoUpdate === !0 && M(oe),
        (he.__version = fe.version),
        x.onUpdate && x.onUpdate(x));
    }
    w.__version = x.version;
  }
  function Pt(w, x, H) {
    if (x.image.length !== 6) return;
    const oe = at(w, x),
      ne = x.source;
    t.bindTexture(i.TEXTURE_CUBE_MAP, w.__webglTexture, i.TEXTURE0 + H);
    const fe = n.get(ne);
    if (ne.version !== fe.__version || oe === !0) {
      t.activeTexture(i.TEXTURE0 + H);
      const he = je.getPrimaries(je.workingColorSpace),
        $ = x.colorSpace === "" ? null : je.getPrimaries(x.colorSpace),
        Q = x.colorSpace === "" || he === $ ? i.NONE : i.BROWSER_DEFAULT_WEBGL;
      (t.pixelStorei(i.UNPACK_FLIP_Y_WEBGL, x.flipY),
        t.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL, x.premultiplyAlpha),
        t.pixelStorei(i.UNPACK_ALIGNMENT, x.unpackAlignment),
        t.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL, Q));
      const de = x.isCompressedTexture || x.image[0].isCompressedTexture,
        L = x.image[0] && x.image[0].isDataTexture,
        ee = [];
      for (let xe = 0; xe < 6; xe++)
        (!de && !L
          ? (ee[xe] = S(x.image[xe], !0, r.maxCubemapSize))
          : (ee[xe] = L ? x.image[xe].image : x.image[xe]),
          (ee[xe] = Ne(x, ee[xe])));
      const Z = ee[0],
        pe = s.convert(x.format, x.colorSpace),
        ue = s.convert(x.type);
      let me = R(x.internalFormat, pe, ue, x.normalized, x.colorSpace);
      const Re = x.isVideoTexture !== !0,
        Xe = fe.__version === void 0 || oe === !0,
        ce = ne.dataReady;
      let we = y(x, Z);
      Ge(i.TEXTURE_CUBE_MAP, x);
      let He;
      if (x.isDepthTexture) {
        if (((me = g(x.format === 1027, x.type)), Xe))
          if (Re) t.texStorage2D(i.TEXTURE_CUBE_MAP, 1, me, Z.width, Z.height);
          else
            for (let xe = 0; xe < 6; xe++)
              t.texImage2D(
                i.TEXTURE_CUBE_MAP_POSITIVE_X + xe,
                0,
                me,
                Z.width,
                Z.height,
                0,
                pe,
                ue,
                null,
              );
      } else if (de) {
        Re &&
          Xe &&
          t.texStorage2D(i.TEXTURE_CUBE_MAP, we, me, Z.width, Z.height);
        for (let xe = 0; xe < 6; xe++) {
          He = ee[xe].mipmaps;
          for (let Ze = 0; Ze < He.length; Ze++) {
            const Mt = He[Ze];
            x.format !== 1023
              ? pe !== null
                ? Re
                  ? ce &&
                    t.compressedTexSubImage2D(
                      i.TEXTURE_CUBE_MAP_POSITIVE_X + xe,
                      Ze,
                      0,
                      0,
                      Mt.width,
                      Mt.height,
                      pe,
                      Mt.data,
                    )
                  : t.compressedTexImage2D(
                      i.TEXTURE_CUBE_MAP_POSITIVE_X + xe,
                      Ze,
                      me,
                      Mt.width,
                      Mt.height,
                      0,
                      Mt.data,
                    )
                : Fe(
                    "WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()",
                  )
              : Re
                ? ce &&
                  t.texSubImage2D(
                    i.TEXTURE_CUBE_MAP_POSITIVE_X + xe,
                    Ze,
                    0,
                    0,
                    Mt.width,
                    Mt.height,
                    pe,
                    ue,
                    Mt.data,
                  )
                : t.texImage2D(
                    i.TEXTURE_CUBE_MAP_POSITIVE_X + xe,
                    Ze,
                    me,
                    Mt.width,
                    Mt.height,
                    0,
                    pe,
                    ue,
                    Mt.data,
                  );
          }
        }
      } else {
        if (((He = x.mipmaps), Re && Xe)) {
          He.length > 0 && we++;
          const xe = Be(ee[0]);
          t.texStorage2D(i.TEXTURE_CUBE_MAP, we, me, xe.width, xe.height);
        }
        for (let xe = 0; xe < 6; xe++)
          if (L) {
            Re
              ? ce &&
                t.texSubImage2D(
                  i.TEXTURE_CUBE_MAP_POSITIVE_X + xe,
                  0,
                  0,
                  0,
                  ee[xe].width,
                  ee[xe].height,
                  pe,
                  ue,
                  ee[xe].data,
                )
              : t.texImage2D(
                  i.TEXTURE_CUBE_MAP_POSITIVE_X + xe,
                  0,
                  me,
                  ee[xe].width,
                  ee[xe].height,
                  0,
                  pe,
                  ue,
                  ee[xe].data,
                );
            for (let Ze = 0; Ze < He.length; Ze++) {
              const Qt = He[Ze].image[xe].image;
              Re
                ? ce &&
                  t.texSubImage2D(
                    i.TEXTURE_CUBE_MAP_POSITIVE_X + xe,
                    Ze + 1,
                    0,
                    0,
                    Qt.width,
                    Qt.height,
                    pe,
                    ue,
                    Qt.data,
                  )
                : t.texImage2D(
                    i.TEXTURE_CUBE_MAP_POSITIVE_X + xe,
                    Ze + 1,
                    me,
                    Qt.width,
                    Qt.height,
                    0,
                    pe,
                    ue,
                    Qt.data,
                  );
            }
          } else {
            Re
              ? ce &&
                t.texSubImage2D(
                  i.TEXTURE_CUBE_MAP_POSITIVE_X + xe,
                  0,
                  0,
                  0,
                  pe,
                  ue,
                  ee[xe],
                )
              : t.texImage2D(
                  i.TEXTURE_CUBE_MAP_POSITIVE_X + xe,
                  0,
                  me,
                  pe,
                  ue,
                  ee[xe],
                );
            for (let Ze = 0; Ze < He.length; Ze++) {
              const Mt = He[Ze];
              Re
                ? ce &&
                  t.texSubImage2D(
                    i.TEXTURE_CUBE_MAP_POSITIVE_X + xe,
                    Ze + 1,
                    0,
                    0,
                    pe,
                    ue,
                    Mt.image[xe],
                  )
                : t.texImage2D(
                    i.TEXTURE_CUBE_MAP_POSITIVE_X + xe,
                    Ze + 1,
                    me,
                    pe,
                    ue,
                    Mt.image[xe],
                  );
            }
          }
      }
      (b(x) && x.mipmapsAutoUpdate === !0 && M(i.TEXTURE_CUBE_MAP),
        (fe.__version = ne.version),
        x.onUpdate && x.onUpdate(x));
    }
    w.__version = x.version;
  }
  function mt(w, x, H, oe, ne, fe) {
    const he = s.convert(H.format, H.colorSpace),
      $ = s.convert(H.type),
      Q = R(H.internalFormat, he, $, H.normalized, H.colorSpace),
      de = n.get(x),
      L = n.get(H);
    if (((L.__renderTarget = x), !de.__hasExternalTextures)) {
      const ee = Math.max(1, x.width >> fe),
        Z = Math.max(1, x.height >> fe);
      ne === i.TEXTURE_3D || ne === i.TEXTURE_2D_ARRAY
        ? t.texImage3D(ne, fe, Q, ee, Z, x.depth, 0, he, $, null)
        : t.texImage2D(ne, fe, Q, ee, Z, 0, he, $, null);
    }
    (t.bindFramebuffer(i.FRAMEBUFFER, w),
      ve(x)
        ? o.framebufferTexture2DMultisampleEXT(
            i.FRAMEBUFFER,
            oe,
            ne,
            L.__webglTexture,
            0,
            ct(x),
          )
        : (ne === i.TEXTURE_2D ||
            (ne >= i.TEXTURE_CUBE_MAP_POSITIVE_X &&
              ne <= i.TEXTURE_CUBE_MAP_NEGATIVE_Z)) &&
          i.framebufferTexture2D(i.FRAMEBUFFER, oe, ne, L.__webglTexture, fe),
      t.bindFramebuffer(i.FRAMEBUFFER, null));
  }
  function Ht(w, x, H) {
    if ((i.bindRenderbuffer(i.RENDERBUFFER, w), x.depthBuffer)) {
      const oe = x.depthTexture,
        ne = oe && oe.isDepthTexture ? oe.type : null,
        fe = g(x.stencilBuffer, ne),
        he = x.stencilBuffer ? i.DEPTH_STENCIL_ATTACHMENT : i.DEPTH_ATTACHMENT;
      (ve(x)
        ? o.renderbufferStorageMultisampleEXT(
            i.RENDERBUFFER,
            ct(x),
            fe,
            x.width,
            x.height,
          )
        : H
          ? i.renderbufferStorageMultisample(
              i.RENDERBUFFER,
              ct(x),
              fe,
              x.width,
              x.height,
            )
          : i.renderbufferStorage(i.RENDERBUFFER, fe, x.width, x.height),
        i.framebufferRenderbuffer(i.FRAMEBUFFER, he, i.RENDERBUFFER, w));
    } else {
      const oe = x.textures;
      for (let ne = 0; ne < oe.length; ne++) {
        const fe = oe[ne],
          he = s.convert(fe.format, fe.colorSpace),
          $ = s.convert(fe.type),
          Q = R(fe.internalFormat, he, $, fe.normalized, fe.colorSpace);
        ve(x)
          ? o.renderbufferStorageMultisampleEXT(
              i.RENDERBUFFER,
              ct(x),
              Q,
              x.width,
              x.height,
            )
          : H
            ? i.renderbufferStorageMultisample(
                i.RENDERBUFFER,
                ct(x),
                Q,
                x.width,
                x.height,
              )
            : i.renderbufferStorage(i.RENDERBUFFER, Q, x.width, x.height);
      }
    }
    i.bindRenderbuffer(i.RENDERBUFFER, null);
  }
  function vt(w, x, H) {
    const oe = x.isWebGLCubeRenderTarget === !0;
    if (
      (t.bindFramebuffer(i.FRAMEBUFFER, w),
      !(x.depthTexture && x.depthTexture.isDepthTexture))
    )
      throw new Error(
        "THREE.WebGLTextures: renderTarget.depthTexture must be an instance of THREE.DepthTexture.",
      );
    const ne = n.get(x.depthTexture);
    ne.__renderTarget = x;
    const fe = oe ? x.depthTexture.image[0] : x.depthTexture.image;
    ((!ne.__webglTexture || fe.width !== x.width || fe.height !== x.height) &&
      ((fe.width = x.width),
      (fe.height = x.height),
      (x.depthTexture.needsUpdate = !0)),
      oe ? Se(x.depthTexture, 0) : Me(x.depthTexture, 0));
    const he = ne.__webglTexture,
      $ = ct(x),
      Q = oe ? i.TEXTURE_CUBE_MAP_POSITIVE_X + H : i.TEXTURE_2D,
      de =
        x.depthTexture.format === 1027
          ? i.DEPTH_STENCIL_ATTACHMENT
          : i.DEPTH_ATTACHMENT;
    if (x.depthTexture.format === 1026)
      ve(x)
        ? o.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER, de, Q, he, 0, $)
        : i.framebufferTexture2D(i.FRAMEBUFFER, de, Q, he, 0);
    else if (x.depthTexture.format === 1027)
      ve(x)
        ? o.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER, de, Q, he, 0, $)
        : i.framebufferTexture2D(i.FRAMEBUFFER, de, Q, he, 0);
    else throw new Error("THREE.WebGLTextures: Unknown depthTexture format.");
  }
  function yt(w) {
    const x = n.get(w),
      H = w.isWebGLCubeRenderTarget === !0;
    if (x.__boundDepthTexture !== w.depthTexture) {
      const oe = w.depthTexture;
      if ((x.__depthDisposeCallback && x.__depthDisposeCallback(), oe)) {
        const ne = () => {
          (delete x.__boundDepthTexture,
            delete x.__depthDisposeCallback,
            oe.removeEventListener("dispose", ne));
        };
        (oe.addEventListener("dispose", ne), (x.__depthDisposeCallback = ne));
      }
      x.__boundDepthTexture = oe;
    }
    if (w.depthTexture && !x.__autoAllocateDepthBuffer)
      if (H) for (let oe = 0; oe < 6; oe++) vt(x.__webglFramebuffer[oe], w, oe);
      else
        w.texture.mipmaps.length > 0
          ? vt(x.__webglFramebuffer[0], w, 0)
          : vt(x.__webglFramebuffer, w, 0);
    else if (H) {
      x.__webglDepthbuffer = [];
      for (let oe = 0; oe < 6; oe++)
        if (
          (t.bindFramebuffer(i.FRAMEBUFFER, x.__webglFramebuffer[oe]),
          x.__webglDepthbuffer[oe] === void 0)
        )
          ((x.__webglDepthbuffer[oe] = i.createRenderbuffer()),
            Ht(x.__webglDepthbuffer[oe], w, !1));
        else {
          const ne = w.stencilBuffer
              ? i.DEPTH_STENCIL_ATTACHMENT
              : i.DEPTH_ATTACHMENT,
            fe = x.__webglDepthbuffer[oe];
          (i.bindRenderbuffer(i.RENDERBUFFER, fe),
            i.framebufferRenderbuffer(i.FRAMEBUFFER, ne, i.RENDERBUFFER, fe));
        }
    } else if (
      (w.texture.mipmaps.length > 0
        ? t.bindFramebuffer(i.FRAMEBUFFER, x.__webglFramebuffer[0])
        : t.bindFramebuffer(i.FRAMEBUFFER, x.__webglFramebuffer),
      x.__webglDepthbuffer === void 0)
    )
      ((x.__webglDepthbuffer = i.createRenderbuffer()),
        Ht(x.__webglDepthbuffer, w, !1));
    else {
      const ne = w.stencilBuffer
          ? i.DEPTH_STENCIL_ATTACHMENT
          : i.DEPTH_ATTACHMENT,
        fe = x.__webglDepthbuffer;
      (i.bindRenderbuffer(i.RENDERBUFFER, fe),
        i.framebufferRenderbuffer(i.FRAMEBUFFER, ne, i.RENDERBUFFER, fe));
    }
    t.bindFramebuffer(i.FRAMEBUFFER, null);
  }
  function Gt(w, x, H) {
    const oe = n.get(w);
    (x !== void 0 &&
      mt(
        oe.__webglFramebuffer,
        w,
        w.texture,
        i.COLOR_ATTACHMENT0,
        i.TEXTURE_2D,
        0,
      ),
      H !== void 0 && yt(w));
  }
  function ut(w) {
    const x = w.texture,
      H = n.get(w),
      oe = n.get(x);
    (w.addEventListener("dispose", F), D(w));
    const ne = w.textures,
      fe = w.isWebGLCubeRenderTarget === !0,
      he = ne.length > 1;
    if (
      (he ||
        (oe.__webglTexture === void 0 &&
          (oe.__webglTexture = i.createTexture()),
        (oe.__version = x.version),
        a.memory.textures++),
      fe)
    ) {
      H.__webglFramebuffer = [];
      for (let $ = 0; $ < 6; $++)
        if (x.mipmaps.length > 0) {
          H.__webglFramebuffer[$] = [];
          for (let Q = 0; Q < x.mipmaps.length; Q++)
            H.__webglFramebuffer[$][Q] = i.createFramebuffer();
        } else H.__webglFramebuffer[$] = i.createFramebuffer();
    } else {
      if (x.mipmaps.length > 0) {
        H.__webglFramebuffer = [];
        for (let $ = 0; $ < x.mipmaps.length; $++)
          H.__webglFramebuffer[$] = i.createFramebuffer();
      } else H.__webglFramebuffer = i.createFramebuffer();
      if (he)
        for (let $ = 0, Q = ne.length; $ < Q; $++) {
          const de = n.get(ne[$]);
          de.__webglTexture === void 0 &&
            ((de.__webglTexture = i.createTexture()), a.memory.textures++);
        }
      if (w.samples > 0 && ve(w) === !1) {
        ((H.__webglMultisampledFramebuffer = i.createFramebuffer()),
          (H.__webglColorRenderbuffer = []),
          t.bindFramebuffer(i.FRAMEBUFFER, H.__webglMultisampledFramebuffer));
        for (let $ = 0; $ < ne.length; $++) {
          const Q = ne[$];
          ((H.__webglColorRenderbuffer[$] = i.createRenderbuffer()),
            i.bindRenderbuffer(i.RENDERBUFFER, H.__webglColorRenderbuffer[$]));
          const de = s.convert(Q.format, Q.colorSpace),
            L = s.convert(Q.type),
            ee = R(
              Q.internalFormat,
              de,
              L,
              Q.normalized,
              Q.colorSpace,
              w.isXRRenderTarget === !0,
            ),
            Z = ct(w);
          (i.renderbufferStorageMultisample(
            i.RENDERBUFFER,
            Z,
            ee,
            w.width,
            w.height,
          ),
            i.framebufferRenderbuffer(
              i.FRAMEBUFFER,
              i.COLOR_ATTACHMENT0 + $,
              i.RENDERBUFFER,
              H.__webglColorRenderbuffer[$],
            ));
        }
        (i.bindRenderbuffer(i.RENDERBUFFER, null),
          w.depthBuffer &&
            ((H.__webglDepthRenderbuffer = i.createRenderbuffer()),
            Ht(H.__webglDepthRenderbuffer, w, !0)),
          t.bindFramebuffer(i.FRAMEBUFFER, null));
      }
    }
    if (fe) {
      (t.bindTexture(i.TEXTURE_CUBE_MAP, oe.__webglTexture),
        Ge(i.TEXTURE_CUBE_MAP, x));
      for (let $ = 0; $ < 6; $++)
        if (x.mipmaps.length > 0)
          for (let Q = 0; Q < x.mipmaps.length; Q++)
            mt(
              H.__webglFramebuffer[$][Q],
              w,
              x,
              i.COLOR_ATTACHMENT0,
              i.TEXTURE_CUBE_MAP_POSITIVE_X + $,
              Q,
            );
        else
          mt(
            H.__webglFramebuffer[$],
            w,
            x,
            i.COLOR_ATTACHMENT0,
            i.TEXTURE_CUBE_MAP_POSITIVE_X + $,
            0,
          );
      (b(x)
        ? M(i.TEXTURE_CUBE_MAP)
        : x.mipmaps.length > 0 &&
          i.texParameteri(
            i.TEXTURE_CUBE_MAP,
            i.TEXTURE_MAX_LEVEL,
            x.mipmaps.length - 1,
          ),
        t.unbindTexture());
    } else if (he) {
      for (let $ = 0, Q = ne.length; $ < Q; $++) {
        const de = ne[$],
          L = n.get(de);
        let ee = i.TEXTURE_2D;
        ((w.isWebGL3DRenderTarget || w.isWebGLArrayRenderTarget) &&
          (ee = w.isWebGL3DRenderTarget ? i.TEXTURE_3D : i.TEXTURE_2D_ARRAY),
          t.bindTexture(ee, L.__webglTexture),
          Ge(ee, de),
          mt(H.__webglFramebuffer, w, de, i.COLOR_ATTACHMENT0 + $, ee, 0),
          b(de) && M(ee));
      }
      t.unbindTexture();
    } else {
      let $ = i.TEXTURE_2D;
      if (
        ((w.isWebGL3DRenderTarget || w.isWebGLArrayRenderTarget) &&
          ($ = w.isWebGL3DRenderTarget ? i.TEXTURE_3D : i.TEXTURE_2D_ARRAY),
        t.bindTexture($, oe.__webglTexture),
        Ge($, x),
        x.mipmaps.length > 0)
      )
        for (let Q = 0; Q < x.mipmaps.length; Q++)
          mt(H.__webglFramebuffer[Q], w, x, i.COLOR_ATTACHMENT0, $, Q);
      else mt(H.__webglFramebuffer, w, x, i.COLOR_ATTACHMENT0, $, 0);
      (b(x)
        ? M($)
        : x.mipmaps.length > 0 &&
          i.texParameteri($, i.TEXTURE_MAX_LEVEL, x.mipmaps.length - 1),
        t.unbindTexture());
    }
    w.depthBuffer && yt(w);
  }
  function B(w) {
    const x = w.textures;
    for (let H = 0, oe = x.length; H < oe; H++) {
      const ne = x[H];
      if (b(ne) && ne.mipmapsAutoUpdate === !0) {
        const fe = C(w),
          he = n.get(ne).__webglTexture;
        (t.bindTexture(fe, he), M(fe), t.unbindTexture());
      }
    }
  }
  const Vt = [];
  function ft(w) {
    if (w.samples > 0) {
      if (ve(w) === !1) {
        const x = w.textures,
          H = w.width,
          oe = w.height;
        let ne = i.COLOR_BUFFER_BIT;
        const fe = w.stencilBuffer
            ? i.DEPTH_STENCIL_ATTACHMENT
            : i.DEPTH_ATTACHMENT,
          he = n.get(w),
          $ = x.length > 1;
        if ($)
          for (let de = 0; de < x.length; de++)
            (t.bindFramebuffer(
              i.FRAMEBUFFER,
              he.__webglMultisampledFramebuffer,
            ),
              i.framebufferRenderbuffer(
                i.FRAMEBUFFER,
                i.COLOR_ATTACHMENT0 + de,
                i.RENDERBUFFER,
                null,
              ),
              t.bindFramebuffer(i.FRAMEBUFFER, he.__webglFramebuffer),
              i.framebufferTexture2D(
                i.DRAW_FRAMEBUFFER,
                i.COLOR_ATTACHMENT0 + de,
                i.TEXTURE_2D,
                null,
                0,
              ));
        (t.bindFramebuffer(
          i.READ_FRAMEBUFFER,
          he.__webglMultisampledFramebuffer,
        ),
          w.texture.mipmaps.length > 0
            ? t.bindFramebuffer(i.DRAW_FRAMEBUFFER, he.__webglFramebuffer[0])
            : t.bindFramebuffer(i.DRAW_FRAMEBUFFER, he.__webglFramebuffer));
        for (let de = 0; de < x.length; de++) {
          if (
            (w.resolveDepthBuffer &&
              (w.depthBuffer && (ne |= i.DEPTH_BUFFER_BIT),
              w.stencilBuffer &&
                w.resolveStencilBuffer &&
                (ne |= i.STENCIL_BUFFER_BIT)),
            $)
          ) {
            i.framebufferRenderbuffer(
              i.READ_FRAMEBUFFER,
              i.COLOR_ATTACHMENT0,
              i.RENDERBUFFER,
              he.__webglColorRenderbuffer[de],
            );
            const L = n.get(x[de]).__webglTexture;
            i.framebufferTexture2D(
              i.DRAW_FRAMEBUFFER,
              i.COLOR_ATTACHMENT0,
              i.TEXTURE_2D,
              L,
              0,
            );
          }
          (i.blitFramebuffer(0, 0, H, oe, 0, 0, H, oe, ne, i.NEAREST),
            c === !0 &&
              ((Vt.length = 0),
              Vt.push(i.COLOR_ATTACHMENT0 + de),
              w.depthBuffer &&
                w.storeMultisampledDepthBuffer === !1 &&
                Vt.push(fe),
              i.invalidateFramebuffer(i.READ_FRAMEBUFFER, Vt)));
        }
        if (
          (t.bindFramebuffer(i.READ_FRAMEBUFFER, null),
          t.bindFramebuffer(i.DRAW_FRAMEBUFFER, null),
          $)
        )
          for (let de = 0; de < x.length; de++) {
            (t.bindFramebuffer(
              i.FRAMEBUFFER,
              he.__webglMultisampledFramebuffer,
            ),
              i.framebufferRenderbuffer(
                i.FRAMEBUFFER,
                i.COLOR_ATTACHMENT0 + de,
                i.RENDERBUFFER,
                he.__webglColorRenderbuffer[de],
              ));
            const L = n.get(x[de]).__webglTexture;
            (t.bindFramebuffer(i.FRAMEBUFFER, he.__webglFramebuffer),
              i.framebufferTexture2D(
                i.DRAW_FRAMEBUFFER,
                i.COLOR_ATTACHMENT0 + de,
                i.TEXTURE_2D,
                L,
                0,
              ));
          }
        t.bindFramebuffer(
          i.DRAW_FRAMEBUFFER,
          he.__webglMultisampledFramebuffer,
        );
      } else if (w.depthBuffer && w.storeMultisampledDepthBuffer === !1 && c) {
        const x = w.stencilBuffer
          ? i.DEPTH_STENCIL_ATTACHMENT
          : i.DEPTH_ATTACHMENT;
        i.invalidateFramebuffer(i.DRAW_FRAMEBUFFER, [x]);
      }
    }
  }
  function ct(w) {
    return Math.min(r.maxSamples, w.samples);
  }
  function ve(w) {
    const x = n.get(w);
    return (
      w.samples > 0 &&
      e.has("WEBGL_multisampled_render_to_texture") === !0 &&
      x.__useRenderToTexture !== !1
    );
  }
  function it(w) {
    const x = a.render.frame;
    u.get(w) !== x && (u.set(w, x), w.update());
  }
  function Ne(w, x) {
    const H = w.colorSpace,
      oe = w.format,
      ne = w.type;
    return (
      w.isCompressedTexture === !0 ||
        w.isVideoTexture === !0 ||
        (H !== yr &&
          H !== "" &&
          (je.getTransfer(H) === ot
            ? (oe !== 1023 || ne !== 1009) &&
              Fe(
                "WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType.",
              )
            : st("WebGLTextures: Unsupported texture color space:", H))),
      x
    );
  }
  function Be(w) {
    return (
      typeof HTMLImageElement < "u" && w instanceof HTMLImageElement
        ? ((l.width = w.naturalWidth || w.width),
          (l.height = w.naturalHeight || w.height))
        : typeof VideoFrame < "u" && w instanceof VideoFrame
          ? ((l.width = w.displayWidth), (l.height = w.displayHeight))
          : ((l.width = w.width), (l.height = w.height)),
      l
    );
  }
  ((this.allocateTextureUnit = Ue),
    (this.resetTextureUnits = ie),
    (this.getTextureUnits = ae),
    (this.setTextureUnits = be),
    (this.setTexture2D = Me),
    (this.setTexture2DArray = ye),
    (this.setTexture3D = De),
    (this.setTextureCube = Se),
    (this.rebindTextures = Gt),
    (this.setupRenderTarget = ut),
    (this.updateRenderTargetMipmap = B),
    (this.updateMultisampleRenderTarget = ft),
    (this.setupDepthRenderbuffer = yt),
    (this.setupFrameBufferTexture = mt),
    (this.useMultisampledRTT = ve),
    (this.dispose = Y));
}
function Sd(i, e) {
  function t(n, r = "") {
    let s;
    const a = je.getTransfer(r);
    if (n === 1009) return i.UNSIGNED_BYTE;
    if (n === 1017) return i.UNSIGNED_SHORT_4_4_4_4;
    if (n === 1018) return i.UNSIGNED_SHORT_5_5_5_1;
    if (n === 35902) return i.UNSIGNED_INT_5_9_9_9_REV;
    if (n === 35899) return i.UNSIGNED_INT_10F_11F_11F_REV;
    if (n === 1010) return i.BYTE;
    if (n === 1011) return i.SHORT;
    if (n === 1012) return i.UNSIGNED_SHORT;
    if (n === 1013) return i.INT;
    if (n === 1014) return i.UNSIGNED_INT;
    if (n === 1015) return i.FLOAT;
    if (n === 1016) return i.HALF_FLOAT;
    if (n === 1021) return i.ALPHA;
    if (n === 1022) return i.RGB;
    if (n === 1023) return i.RGBA;
    if (n === 1026) return i.DEPTH_COMPONENT;
    if (n === 1027) return i.DEPTH_STENCIL;
    if (n === 1028) return i.RED;
    if (n === 1029) return i.RED_INTEGER;
    if (n === 1030) return i.RG;
    if (n === 1031) return i.RG_INTEGER;
    if (n === 1033) return i.RGBA_INTEGER;
    if (n === 33776 || n === 33777 || n === 33778 || n === 33779)
      if (a === ot)
        if (((s = e.get("WEBGL_compressed_texture_s3tc_srgb")), s !== null)) {
          if (n === 33776) return s.COMPRESSED_SRGB_S3TC_DXT1_EXT;
          if (n === 33777) return s.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;
          if (n === 33778) return s.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;
          if (n === 33779) return s.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT;
        } else return null;
      else if (((s = e.get("WEBGL_compressed_texture_s3tc")), s !== null)) {
        if (n === 33776) return s.COMPRESSED_RGB_S3TC_DXT1_EXT;
        if (n === 33777) return s.COMPRESSED_RGBA_S3TC_DXT1_EXT;
        if (n === 33778) return s.COMPRESSED_RGBA_S3TC_DXT3_EXT;
        if (n === 33779) return s.COMPRESSED_RGBA_S3TC_DXT5_EXT;
      } else return null;
    if (n === 35840 || n === 35841 || n === 35842 || n === 35843)
      if (((s = e.get("WEBGL_compressed_texture_pvrtc")), s !== null)) {
        if (n === 35840) return s.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;
        if (n === 35841) return s.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;
        if (n === 35842) return s.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;
        if (n === 35843) return s.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG;
      } else return null;
    if (
      n === 36196 ||
      n === 37492 ||
      n === 37496 ||
      n === 37488 ||
      n === 37489 ||
      n === 37490 ||
      n === 37491
    )
      if (((s = e.get("WEBGL_compressed_texture_etc")), s !== null)) {
        if (n === 36196 || n === 37492)
          return a === ot ? s.COMPRESSED_SRGB8_ETC2 : s.COMPRESSED_RGB8_ETC2;
        if (n === 37496)
          return a === ot
            ? s.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC
            : s.COMPRESSED_RGBA8_ETC2_EAC;
        if (n === 37488) return s.COMPRESSED_R11_EAC;
        if (n === 37489) return s.COMPRESSED_SIGNED_R11_EAC;
        if (n === 37490) return s.COMPRESSED_RG11_EAC;
        if (n === 37491) return s.COMPRESSED_SIGNED_RG11_EAC;
      } else return null;
    if (
      n === 37808 ||
      n === 37809 ||
      n === 37810 ||
      n === 37811 ||
      n === 37812 ||
      n === 37813 ||
      n === 37814 ||
      n === 37815 ||
      n === 37816 ||
      n === 37817 ||
      n === 37818 ||
      n === 37819 ||
      n === 37820 ||
      n === 37821
    )
      if (((s = e.get("WEBGL_compressed_texture_astc")), s !== null)) {
        if (n === 37808)
          return a === ot
            ? s.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR
            : s.COMPRESSED_RGBA_ASTC_4x4_KHR;
        if (n === 37809)
          return a === ot
            ? s.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR
            : s.COMPRESSED_RGBA_ASTC_5x4_KHR;
        if (n === 37810)
          return a === ot
            ? s.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR
            : s.COMPRESSED_RGBA_ASTC_5x5_KHR;
        if (n === 37811)
          return a === ot
            ? s.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR
            : s.COMPRESSED_RGBA_ASTC_6x5_KHR;
        if (n === 37812)
          return a === ot
            ? s.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR
            : s.COMPRESSED_RGBA_ASTC_6x6_KHR;
        if (n === 37813)
          return a === ot
            ? s.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR
            : s.COMPRESSED_RGBA_ASTC_8x5_KHR;
        if (n === 37814)
          return a === ot
            ? s.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR
            : s.COMPRESSED_RGBA_ASTC_8x6_KHR;
        if (n === 37815)
          return a === ot
            ? s.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR
            : s.COMPRESSED_RGBA_ASTC_8x8_KHR;
        if (n === 37816)
          return a === ot
            ? s.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR
            : s.COMPRESSED_RGBA_ASTC_10x5_KHR;
        if (n === 37817)
          return a === ot
            ? s.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR
            : s.COMPRESSED_RGBA_ASTC_10x6_KHR;
        if (n === 37818)
          return a === ot
            ? s.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR
            : s.COMPRESSED_RGBA_ASTC_10x8_KHR;
        if (n === 37819)
          return a === ot
            ? s.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR
            : s.COMPRESSED_RGBA_ASTC_10x10_KHR;
        if (n === 37820)
          return a === ot
            ? s.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR
            : s.COMPRESSED_RGBA_ASTC_12x10_KHR;
        if (n === 37821)
          return a === ot
            ? s.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR
            : s.COMPRESSED_RGBA_ASTC_12x12_KHR;
      } else return null;
    if (n === 36492 || n === 36494 || n === 36495)
      if (((s = e.get("EXT_texture_compression_bptc")), s !== null)) {
        if (n === 36492)
          return a === ot
            ? s.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT
            : s.COMPRESSED_RGBA_BPTC_UNORM_EXT;
        if (n === 36494) return s.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;
        if (n === 36495) return s.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT;
      } else return null;
    if (n === 36283 || n === 36284 || n === 36285 || n === 36286)
      if (((s = e.get("EXT_texture_compression_rgtc")), s !== null)) {
        if (n === 36283) return s.COMPRESSED_RED_RGTC1_EXT;
        if (n === 36284) return s.COMPRESSED_SIGNED_RED_RGTC1_EXT;
        if (n === 36285) return s.COMPRESSED_RED_GREEN_RGTC2_EXT;
        if (n === 36286) return s.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT;
      } else return null;
    return n === 1020 ? i.UNSIGNED_INT_24_8 : i[n] !== void 0 ? i[n] : null;
  }
  return { convert: t };
}
const Ed = `
void main() {

	gl_Position = vec4( position, 1.0 );

}`,
  yd = `
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`;
class Td {
  constructor() {
    ((this.texture = null),
      (this.mesh = null),
      (this.depthNear = 0),
      (this.depthFar = 0));
  }
  init(e, t) {
    if (this.texture === null) {
      const n = new Ka(e.texture);
      ((e.depthNear !== t.depthNear || e.depthFar !== t.depthFar) &&
        ((this.depthNear = e.depthNear), (this.depthFar = e.depthFar)),
        (this.texture = n));
    }
  }
  getMesh(e) {
    if (this.texture !== null && this.mesh === null) {
      const t = e.cameras[0].viewport,
        n = new On({
          vertexShader: Ed,
          fragmentShader: yd,
          uniforms: {
            depthColor: { value: this.texture },
            depthWidth: { value: t.z },
            depthHeight: { value: t.w },
          },
        });
      this.mesh = new dt(new Fn(20, 20), n);
    }
    return this.mesh;
  }
  reset() {
    ((this.texture = null), (this.mesh = null));
  }
  getDepthTexture() {
    return this.texture;
  }
}
class Ad extends qn {
  constructor(e, t) {
    super();
    const n = this;
    let r = null,
      s = 1,
      a = null,
      o = "local-floor",
      c = 1,
      l = null,
      u = null,
      d = null,
      h = null,
      f = null,
      _ = null;
    const T = typeof XRWebGLBinding < "u",
      m = new Td(),
      p = {},
      S = t.getContextAttributes();
    let b = null,
      M = null;
    const C = [],
      R = [],
      g = new Pe();
    let y = null,
      D = null;
    const P = new an();
    P.viewport = new pt();
    const G = new an();
    G.viewport = new pt();
    const F = [P, G],
      q = new Fl();
    let I = null,
      Y = null;
    ((this.cameraAutoUpdate = !0),
      (this.enabled = !1),
      (this.isPresenting = !1),
      (this.getController = function (j) {
        let Me = C[j];
        return (
          Me === void 0 && ((Me = new Or()), (C[j] = Me)),
          Me.getTargetRaySpace()
        );
      }),
      (this.getControllerGrip = function (j) {
        let Me = C[j];
        return (
          Me === void 0 && ((Me = new Or()), (C[j] = Me)),
          Me.getGripSpace()
        );
      }),
      (this.getHand = function (j) {
        let Me = C[j];
        return (
          Me === void 0 && ((Me = new Or()), (C[j] = Me)),
          Me.getHandSpace()
        );
      }));
    function J(j) {
      const Me = R.indexOf(j.inputSource);
      if (Me === -1) return;
      const ye = C[Me];
      ye !== void 0 &&
        (ye.update(j.inputSource, j.frame, l || a),
        ye.dispatchEvent({ type: j.type, data: j.inputSource }));
    }
    function X() {
      (r.removeEventListener("select", J),
        r.removeEventListener("selectstart", J),
        r.removeEventListener("selectend", J),
        r.removeEventListener("squeeze", J),
        r.removeEventListener("squeezestart", J),
        r.removeEventListener("squeezeend", J),
        r.removeEventListener("end", X),
        r.removeEventListener("inputsourceschange", le));
      for (let j = 0; j < C.length; j++) {
        const Me = R[j];
        Me !== null && ((R[j] = null), C[j].disconnect(Me));
      }
      ((I = null), (Y = null), m.reset());
      for (const j in p) delete p[j];
      if (
        (e.setRenderTarget(b),
        (f = null),
        (h = null),
        (d = null),
        (r = null),
        (M = null),
        Ue.stop(),
        (n.isPresenting = !1),
        e.setPixelRatio(y),
        e.setSize(g.width, g.height, !1),
        D !== null)
      ) {
        const j = D.camera;
        ((j.fov = D.fov),
          (j.zoom = D.zoom),
          j.updateProjectionMatrix(),
          (D = null));
      }
      n.dispatchEvent({ type: "sessionend" });
    }
    ((this.setFramebufferScaleFactor = function (j) {
      ((s = j),
        n.isPresenting === !0 &&
          Fe(
            "WebXRManager: Cannot change framebuffer scale while presenting.",
          ));
    }),
      (this.setReferenceSpaceType = function (j) {
        ((o = j),
          n.isPresenting === !0 &&
            Fe(
              "WebXRManager: Cannot change reference space type while presenting.",
            ));
      }),
      (this.getReferenceSpace = function () {
        return l || a;
      }),
      (this.setReferenceSpace = function (j) {
        l = j;
      }),
      (this.getBaseLayer = function () {
        return h !== null ? h : f;
      }),
      (this.getBinding = function () {
        return (d === null && T && (d = new XRWebGLBinding(r, t)), d);
      }),
      (this.getFrame = function () {
        return _;
      }),
      (this.getSession = function () {
        return r;
      }),
      (this.setSession = async function (j) {
        if (((r = j), r !== null)) {
          if (
            ((b = e.getRenderTarget()),
            r.addEventListener("select", J),
            r.addEventListener("selectstart", J),
            r.addEventListener("selectend", J),
            r.addEventListener("squeeze", J),
            r.addEventListener("squeezestart", J),
            r.addEventListener("squeezeend", J),
            r.addEventListener("end", X),
            r.addEventListener("inputsourceschange", le),
            S.xrCompatible !== !0 && (await t.makeXRCompatible()),
            (y = e.getPixelRatio()),
            e.getSize(g),
            T && "createProjectionLayer" in XRWebGLBinding.prototype)
          ) {
            let ye = null,
              De = null,
              Se = null;
            S.depth &&
              ((Se = S.stencil ? t.DEPTH24_STENCIL8 : t.DEPTH_COMPONENT24),
              (ye = S.stencil ? 1027 : 1026),
              (De = S.stencil ? 1020 : 1014));
            const Oe = {
              colorFormat: t.RGBA8,
              depthFormat: Se,
              scaleFactor: s,
            };
            ((d = this.getBinding()),
              (h = d.createProjectionLayer(Oe)),
              r.updateRenderState({ layers: [h] }),
              e.setPixelRatio(1),
              e.setSize(h.textureWidth, h.textureHeight, !1),
              (M = new ln(h.textureWidth, h.textureHeight, {
                format: 1023,
                type: 1009,
                depthTexture: new xi(
                  h.textureWidth,
                  h.textureHeight,
                  De,
                  void 0,
                  void 0,
                  void 0,
                  void 0,
                  void 0,
                  void 0,
                  ye,
                ),
                stencilBuffer: S.stencil,
                colorSpace: e.outputColorSpace,
                samples: S.antialias ? 4 : 0,
                resolveDepthBuffer: h.ignoreDepthValues === !1,
                resolveStencilBuffer: h.ignoreDepthValues === !1,
                storeMultisampledDepthBuffer: h.ignoreDepthValues === !1,
                storeMultisampledStencilBuffer: h.ignoreDepthValues === !1,
              })));
          } else {
            const ye = {
              antialias: S.antialias,
              alpha: !0,
              depth: S.depth,
              stencil: S.stencil,
              framebufferScaleFactor: s,
            };
            ((f = new XRWebGLLayer(r, t, ye)),
              r.updateRenderState({ baseLayer: f }),
              e.setPixelRatio(1),
              e.setSize(f.framebufferWidth, f.framebufferHeight, !1),
              (M = new ln(f.framebufferWidth, f.framebufferHeight, {
                format: 1023,
                type: 1009,
                colorSpace: e.outputColorSpace,
                stencilBuffer: S.stencil,
                resolveDepthBuffer: f.ignoreDepthValues === !1,
                resolveStencilBuffer: f.ignoreDepthValues === !1,
                storeMultisampledDepthBuffer: f.ignoreDepthValues === !1,
                storeMultisampledStencilBuffer: f.ignoreDepthValues === !1,
              })));
          }
          ((M.isXRRenderTarget = !0),
            this.setFoveation(c),
            (l = null),
            (a = await r.requestReferenceSpace(o)),
            Ue.setContext(r),
            Ue.start(),
            (n.isPresenting = !0),
            n.dispatchEvent({ type: "sessionstart" }));
        }
      }),
      (this.getEnvironmentBlendMode = function () {
        if (r !== null) return r.environmentBlendMode;
      }),
      (this.getDepthTexture = function () {
        return m.getDepthTexture();
      }));
    function le(j) {
      for (let Me = 0; Me < j.removed.length; Me++) {
        const ye = j.removed[Me],
          De = R.indexOf(ye);
        De >= 0 && ((R[De] = null), C[De].disconnect(ye));
      }
      for (let Me = 0; Me < j.added.length; Me++) {
        const ye = j.added[Me];
        let De = R.indexOf(ye);
        if (De === -1) {
          for (let Oe = 0; Oe < C.length; Oe++)
            if (Oe >= R.length) {
              (R.push(ye), (De = Oe));
              break;
            } else if (R[Oe] === null) {
              ((R[Oe] = ye), (De = Oe));
              break;
            }
          if (De === -1) break;
        }
        const Se = C[De];
        Se && Se.connect(ye);
      }
    }
    function K(j, Me) {
      (Me === null
        ? j.matrixWorld.copy(j.matrix)
        : j.matrixWorld.multiplyMatrices(Me.matrixWorld, j.matrix),
        j.matrixWorldInverse.copy(j.matrixWorld).invert());
    }
    this.updateCamera = function (j) {
      if (r === null) return;
      let Me = j.near,
        ye = j.far;
      (m.texture !== null &&
        (m.depthNear > 0 && (Me = m.depthNear),
        m.depthFar > 0 && (ye = m.depthFar)),
        (q.near = G.near = P.near = Me),
        (q.far = G.far = P.far = ye),
        (I !== q.near || Y !== q.far) &&
          (r.updateRenderState({ depthNear: q.near, depthFar: q.far }),
          (I = q.near),
          (Y = q.far)),
        (q.layers.mask = j.layers.mask | 6),
        (P.layers.mask = q.layers.mask & -5),
        (G.layers.mask = q.layers.mask & -3));
      const De = j.parent,
        Se = q.cameras;
      K(q, De);
      for (let Oe = 0; Oe < Se.length; Oe++) K(Se[Oe], De);
      (q.projectionMatrix.copy(P.projectionMatrix),
        q.projectionMatrixInverse.copy(P.projectionMatrixInverse),
        D === null &&
          j.isPerspectiveCamera &&
          (D = { camera: j, fov: j.fov, zoom: j.zoom }),
        ie(j, q, De));
    };
    function ie(j, Me, ye) {
      (ye === null
        ? j.matrix.copy(Me.matrixWorld)
        : (j.matrix.copy(ye.matrixWorld),
          j.matrix.invert(),
          j.matrix.multiply(Me.matrixWorld)),
        j.matrix.decompose(j.position, j.quaternion, j.scale),
        j.updateMatrixWorld(!0),
        j.projectionMatrix.copy(Me.projectionMatrix),
        j.projectionMatrixInverse.copy(Me.projectionMatrixInverse),
        j.isPerspectiveCamera &&
          ((j.fov = Wi * 2 * Math.atan(1 / j.projectionMatrix.elements[5])),
          (j.zoom = 1)));
    }
    ((this.getCamera = function () {
      return q;
    }),
      (this.getFoveation = function () {
        if (!(h === null && f === null)) return c;
      }),
      (this.setFoveation = function (j) {
        ((c = j),
          h !== null && (h.fixedFoveation = j),
          f !== null && f.fixedFoveation !== void 0 && (f.fixedFoveation = j));
      }),
      (this.hasDepthSensing = function () {
        return m.texture !== null;
      }),
      (this.getDepthSensingMesh = function () {
        return m.getMesh(q);
      }),
      (this.getCameraTexture = function (j) {
        return p[j];
      }));
    let ae = null;
    function be(j, Me) {
      if (((u = Me.getViewerPose(l || a)), (_ = Me), u !== null)) {
        const ye = u.views;
        f !== null &&
          (e.setRenderTargetFramebuffer(M, f.framebuffer),
          e.setRenderTarget(M));
        let De = !1;
        ye.length !== q.cameras.length && ((q.cameras.length = 0), (De = !0));
        for (let Ie = 0; Ie < ye.length; Ie++) {
          const Ge = ye[Ie];
          let at = null;
          if (f !== null) at = f.getViewport(Ge);
          else {
            const bt = d.getViewSubImage(h, Ge);
            ((at = bt.viewport),
              Ie === 0 &&
                (e.setRenderTargetTextures(
                  M,
                  bt.colorTexture,
                  bt.depthStencilTexture,
                ),
                e.setRenderTarget(M)));
          }
          let Ye = F[Ie];
          (Ye === void 0 &&
            ((Ye = new an()),
            Ye.layers.enable(Ie),
            (Ye.viewport = new pt()),
            (F[Ie] = Ye)),
            Ye.matrix.fromArray(Ge.transform.matrix),
            Ye.matrix.decompose(Ye.position, Ye.quaternion, Ye.scale),
            Ye.projectionMatrix.fromArray(Ge.projectionMatrix),
            Ye.projectionMatrixInverse.copy(Ye.projectionMatrix).invert(),
            Ye.viewport.set(at.x, at.y, at.width, at.height),
            Ie === 0 &&
              (q.matrix.copy(Ye.matrix),
              q.matrix.decompose(q.position, q.quaternion, q.scale)),
            De === !0 && q.cameras.push(Ye));
        }
        const Se = r.enabledFeatures;
        if (
          Se &&
          Se.includes("depth-sensing") &&
          r.depthUsage == "gpu-optimized" &&
          T
        ) {
          d = n.getBinding();
          const Ie = d.getDepthInformation(ye[0]);
          Ie && Ie.isValid && Ie.texture && m.init(Ie, r.renderState);
        }
        if (Se && Se.includes("camera-access") && T) {
          (e.state.unbindTexture(), (d = n.getBinding()));
          for (let Ie = 0; Ie < ye.length; Ie++) {
            const Ge = ye[Ie].camera;
            if (Ge) {
              let at = p[Ge];
              at || ((at = new Ka()), (p[Ge] = at));
              const Ye = d.getCameraImage(Ge);
              at.sourceTexture = Ye;
            }
          }
        }
      }
      for (let ye = 0; ye < C.length; ye++) {
        const De = R[ye],
          Se = C[ye];
        De !== null && Se !== void 0 && Se.update(De, Me, l || a);
      }
      (ae && ae(j, Me),
        Me.detectedPlanes &&
          n.dispatchEvent({ type: "planesdetected", data: Me }),
        (_ = null));
    }
    const Ue = new no();
    (Ue.setAnimationLoop(be),
      (this.setAnimationLoop = function (j) {
        ae = j;
      }),
      (this.dispose = function () {}));
  }
}
const bd = new lt(),
  fo = new ze();
fo.set(-1, 0, 0, 0, 1, 0, 0, 0, 1);
function Rd(i, e) {
  function t(m, p) {
    (m.matrixAutoUpdate === !0 && m.updateMatrix(), p.value.copy(m.matrix));
  }
  function n(m, p) {
    (p.color.getRGB(m.fogColor.value, Ja(i)),
      p.isFog
        ? ((m.fogNear.value = p.near), (m.fogFar.value = p.far))
        : p.isFogExp2 && (m.fogDensity.value = p.density));
  }
  function r(m, p, S, b, M) {
    p.isNodeMaterial
      ? (p.uniformsNeedUpdate = !1)
      : p.isMeshBasicMaterial
        ? s(m, p)
        : p.isMeshLambertMaterial
          ? (s(m, p), p.envMap && (m.envMapIntensity.value = p.envMapIntensity))
          : p.isMeshToonMaterial
            ? (s(m, p), d(m, p))
            : p.isMeshPhongMaterial
              ? (s(m, p),
                u(m, p),
                p.envMap && (m.envMapIntensity.value = p.envMapIntensity))
              : p.isMeshStandardMaterial
                ? (s(m, p), h(m, p), p.isMeshPhysicalMaterial && f(m, p, M))
                : p.isMeshMatcapMaterial
                  ? (s(m, p), _(m, p))
                  : p.isMeshDepthMaterial
                    ? s(m, p)
                    : p.isMeshDistanceMaterial
                      ? (s(m, p), T(m, p))
                      : p.isMeshNormalMaterial
                        ? s(m, p)
                        : p.isLineBasicMaterial
                          ? (a(m, p), p.isLineDashedMaterial && o(m, p))
                          : p.isPointsMaterial
                            ? c(m, p, S, b)
                            : p.isSpriteMaterial
                              ? l(m, p)
                              : p.isShadowMaterial
                                ? (m.color.value.copy(p.color),
                                  (m.opacity.value = p.opacity))
                                : p.isShaderMaterial &&
                                  (p.uniformsNeedUpdate = !1);
  }
  function s(m, p) {
    ((m.opacity.value = p.opacity),
      p.color && m.diffuse.value.copy(p.color),
      p.emissive &&
        m.emissive.value.copy(p.emissive).multiplyScalar(p.emissiveIntensity),
      p.map && ((m.map.value = p.map), t(p.map, m.mapTransform)),
      p.alphaMap &&
        ((m.alphaMap.value = p.alphaMap), t(p.alphaMap, m.alphaMapTransform)),
      p.bumpMap &&
        ((m.bumpMap.value = p.bumpMap),
        t(p.bumpMap, m.bumpMapTransform),
        (m.bumpScale.value = p.bumpScale),
        p.side === 1 && (m.bumpScale.value *= -1)),
      p.normalMap &&
        ((m.normalMap.value = p.normalMap),
        t(p.normalMap, m.normalMapTransform),
        m.normalScale.value.copy(p.normalScale),
        p.side === 1 && m.normalScale.value.negate()),
      p.displacementMap &&
        ((m.displacementMap.value = p.displacementMap),
        t(p.displacementMap, m.displacementMapTransform),
        (m.displacementScale.value = p.displacementScale),
        (m.displacementBias.value = p.displacementBias)),
      p.emissiveMap &&
        ((m.emissiveMap.value = p.emissiveMap),
        t(p.emissiveMap, m.emissiveMapTransform)),
      p.specularMap &&
        ((m.specularMap.value = p.specularMap),
        t(p.specularMap, m.specularMapTransform)),
      p.alphaTest > 0 && (m.alphaTest.value = p.alphaTest));
    const S = e.get(p),
      b = S.envMap,
      M = S.envMapRotation;
    (b &&
      ((m.envMap.value = b),
      m.envMapRotation.value
        .setFromMatrix4(bd.makeRotationFromEuler(M))
        .transpose(),
      b.isCubeTexture &&
        b.isRenderTargetTexture === !1 &&
        m.envMapRotation.value.premultiply(fo),
      (m.reflectivity.value = p.reflectivity),
      (m.ior.value = p.ior),
      (m.refractionRatio.value = p.refractionRatio)),
      p.lightMap &&
        ((m.lightMap.value = p.lightMap),
        (m.lightMapIntensity.value = p.lightMapIntensity),
        t(p.lightMap, m.lightMapTransform)),
      p.aoMap &&
        ((m.aoMap.value = p.aoMap),
        (m.aoMapIntensity.value = p.aoMapIntensity),
        t(p.aoMap, m.aoMapTransform)));
  }
  function a(m, p) {
    (m.diffuse.value.copy(p.color),
      (m.opacity.value = p.opacity),
      p.map && ((m.map.value = p.map), t(p.map, m.mapTransform)));
  }
  function o(m, p) {
    ((m.dashSize.value = p.dashSize),
      (m.totalSize.value = p.dashSize + p.gapSize),
      (m.scale.value = p.scale));
  }
  function c(m, p, S, b) {
    (m.diffuse.value.copy(p.color),
      (m.opacity.value = p.opacity),
      (m.size.value = p.size * S),
      (m.scale.value = b * 0.5),
      p.map && ((m.map.value = p.map), t(p.map, m.uvTransform)),
      p.alphaMap &&
        ((m.alphaMap.value = p.alphaMap), t(p.alphaMap, m.alphaMapTransform)),
      p.alphaTest > 0 && (m.alphaTest.value = p.alphaTest));
  }
  function l(m, p) {
    (m.diffuse.value.copy(p.color),
      (m.opacity.value = p.opacity),
      (m.rotation.value = p.rotation),
      p.map && ((m.map.value = p.map), t(p.map, m.mapTransform)),
      p.alphaMap &&
        ((m.alphaMap.value = p.alphaMap), t(p.alphaMap, m.alphaMapTransform)),
      p.alphaTest > 0 && (m.alphaTest.value = p.alphaTest));
  }
  function u(m, p) {
    (m.specular.value.copy(p.specular),
      (m.shininess.value = Math.max(p.shininess, 1e-4)));
  }
  function d(m, p) {
    p.gradientMap && (m.gradientMap.value = p.gradientMap);
  }
  function h(m, p) {
    ((m.metalness.value = p.metalness),
      p.metalnessMap &&
        ((m.metalnessMap.value = p.metalnessMap),
        t(p.metalnessMap, m.metalnessMapTransform)),
      (m.roughness.value = p.roughness),
      p.roughnessMap &&
        ((m.roughnessMap.value = p.roughnessMap),
        t(p.roughnessMap, m.roughnessMapTransform)),
      p.envMap && (m.envMapIntensity.value = p.envMapIntensity));
  }
  function f(m, p, S) {
    ((m.ior.value = p.ior),
      p.diffuseRoughness > 0 &&
        ((m.diffuseRoughness.value = p.diffuseRoughness),
        p.diffuseRoughnessMap &&
          ((m.diffuseRoughnessMap.value = p.diffuseRoughnessMap),
          t(p.diffuseRoughnessMap, m.diffuseRoughnessMapTransform))),
      p.sheen > 0 &&
        (m.sheenColor.value.copy(p.sheenColor).multiplyScalar(p.sheen),
        (m.sheenRoughness.value = p.sheenRoughness),
        p.sheenColorMap &&
          ((m.sheenColorMap.value = p.sheenColorMap),
          t(p.sheenColorMap, m.sheenColorMapTransform)),
        p.sheenRoughnessMap &&
          ((m.sheenRoughnessMap.value = p.sheenRoughnessMap),
          t(p.sheenRoughnessMap, m.sheenRoughnessMapTransform))),
      p.clearcoat > 0 &&
        ((m.clearcoat.value = p.clearcoat),
        (m.clearcoatRoughness.value = p.clearcoatRoughness),
        p.clearcoatMap &&
          ((m.clearcoatMap.value = p.clearcoatMap),
          t(p.clearcoatMap, m.clearcoatMapTransform)),
        p.clearcoatRoughnessMap &&
          ((m.clearcoatRoughnessMap.value = p.clearcoatRoughnessMap),
          t(p.clearcoatRoughnessMap, m.clearcoatRoughnessMapTransform)),
        p.clearcoatNormalMap &&
          ((m.clearcoatNormalMap.value = p.clearcoatNormalMap),
          t(p.clearcoatNormalMap, m.clearcoatNormalMapTransform),
          m.clearcoatNormalScale.value.copy(p.clearcoatNormalScale),
          p.side === 1 && m.clearcoatNormalScale.value.negate())),
      p.dispersion > 0 && (m.dispersion.value = p.dispersion),
      p.retroreflectivity > 0 &&
        (m.retroreflectivity.value = p.retroreflectivity),
      p.iridescence > 0 &&
        ((m.iridescence.value = p.iridescence),
        (m.iridescenceIOR.value = p.iridescenceIOR),
        (m.iridescenceThicknessMinimum.value = p.iridescenceThicknessMinimum),
        (m.iridescenceThicknessMaximum.value = p.iridescenceThicknessMaximum),
        p.iridescenceMap &&
          ((m.iridescenceMap.value = p.iridescenceMap),
          t(p.iridescenceMap, m.iridescenceMapTransform)),
        p.iridescenceThicknessMap &&
          ((m.iridescenceThicknessMap.value = p.iridescenceThicknessMap),
          t(p.iridescenceThicknessMap, m.iridescenceThicknessMapTransform))),
      p.transmission > 0 &&
        ((m.transmission.value = p.transmission),
        (m.transmissionSamplerMap.value = S.texture),
        m.transmissionSamplerSize.value.set(S.width, S.height),
        p.transmissionMap &&
          ((m.transmissionMap.value = p.transmissionMap),
          t(p.transmissionMap, m.transmissionMapTransform)),
        (m.thickness.value = p.thickness),
        p.thicknessMap &&
          ((m.thicknessMap.value = p.thicknessMap),
          t(p.thicknessMap, m.thicknessMapTransform)),
        (m.attenuationDistance.value = p.attenuationDistance),
        m.attenuationColor.value.copy(p.attenuationColor)),
      p.anisotropy > 0 &&
        (m.anisotropyVector.value.set(
          p.anisotropy * Math.cos(p.anisotropyRotation),
          p.anisotropy * Math.sin(p.anisotropyRotation),
        ),
        p.anisotropyMap &&
          ((m.anisotropyMap.value = p.anisotropyMap),
          t(p.anisotropyMap, m.anisotropyMapTransform))),
      (m.specularIntensity.value = p.specularIntensity),
      m.specularColor.value.copy(p.specularColor),
      p.specularColorMap &&
        ((m.specularColorMap.value = p.specularColorMap),
        t(p.specularColorMap, m.specularColorMapTransform)),
      p.specularIntensityMap &&
        ((m.specularIntensityMap.value = p.specularIntensityMap),
        t(p.specularIntensityMap, m.specularIntensityMapTransform)));
  }
  function _(m, p) {
    p.matcap && (m.matcap.value = p.matcap);
  }
  function T(m, p) {
    const S = e.get(p).light;
    (m.referencePosition.value.setFromMatrixPosition(S.matrixWorld),
      (m.nearDistance.value = S.shadow.camera.near),
      (m.farDistance.value = S.shadow.camera.far));
  }
  return { refreshFogUniforms: n, refreshMaterialUniforms: r };
}
function wd(i, e, t, n) {
  let r = {},
    s = {};
  function a(S, b) {
    const M = b.program;
    n.uniformBlockBinding(S, M, r[S.id]);
  }
  function o(S, b) {
    let M = r[S.id];
    M === void 0 &&
      (_(S), (M = c(S)), (r[S.id] = M), S.addEventListener("dispose", m));
    const C = b.program;
    n.updateUBOMapping(S, C);
    const R = e.render.frame;
    s[S.id] !== R && (l(S), (s[S.id] = R));
  }
  function c(S) {
    const b = i.createBuffer(),
      M = S.__size,
      C = S.usage;
    return (
      i.bindBuffer(i.UNIFORM_BUFFER, b),
      i.bufferData(i.UNIFORM_BUFFER, M, C),
      i.bindBuffer(i.UNIFORM_BUFFER, null),
      b
    );
  }
  function l(S) {
    const b = r[S.id],
      M = S.uniforms,
      C = S.__cache;
    i.bindBuffer(i.UNIFORM_BUFFER, b);
    for (let R = 0, g = M.length; R < g; R++) {
      const y = M[R];
      if (Array.isArray(y))
        for (let D = 0, P = y.length; D < P; D++) u(y[D], R, D, C);
      else u(y, R, 0, C);
    }
    i.bindBuffer(i.UNIFORM_BUFFER, null);
  }
  function u(S, b, M, C) {
    if (h(S, b, M, C) === !0) {
      const R = S.__offset,
        g = S.value;
      if (Array.isArray(g)) {
        let y = 0;
        for (let D = 0; D < g.length; D++) {
          const P = g[D],
            G = T(P, !0);
          (d(P, S.__data, y),
            (y += G.storage / Float32Array.BYTES_PER_ELEMENT));
        }
      } else d(g, S.__data, 0);
      i.bufferSubData(i.UNIFORM_BUFFER, R, S.__data);
    }
  }
  function d(S, b, M) {
    typeof S == "number" || typeof S == "boolean"
      ? (b[M] = S)
      : S.isMatrix3
        ? ((b[M] = S.elements[0]),
          (b[M + 1] = S.elements[1]),
          (b[M + 2] = S.elements[2]),
          (b[M + 3] = 0),
          (b[M + 4] = S.elements[3]),
          (b[M + 5] = S.elements[4]),
          (b[M + 6] = S.elements[5]),
          (b[M + 7] = 0),
          (b[M + 8] = S.elements[6]),
          (b[M + 9] = S.elements[7]),
          (b[M + 10] = S.elements[8]),
          (b[M + 11] = 0))
        : ArrayBuffer.isView(S)
          ? b.set(S.subarray(0, b.length - M), M)
          : S.toArray(b, M);
  }
  function h(S, b, M, C) {
    const R = S.value,
      g = b + "_" + M;
    if (Array.isArray(R)) {
      C[g] === void 0 && (C[g] = []);
      const y = C[g];
      let D = !1;
      for (let P = 0; P < R.length; P++) f(R[P], y, P) === !0 && (D = !0);
      return D;
    }
    return f(R, C, g);
  }
  function f(S, b, M) {
    if (b[M] === void 0)
      return (
        typeof S == "number" || typeof S == "boolean"
          ? (b[M] = S)
          : ArrayBuffer.isView(S)
            ? (b[M] = S.slice())
            : (b[M] = S.clone()),
        !0
      );
    {
      const C = b[M];
      if (typeof S == "number" || typeof S == "boolean") {
        if (C !== S) return ((b[M] = S), !0);
      } else {
        if (ArrayBuffer.isView(S)) return !0;
        if (C.equals(S) === !1) return (C.copy(S), !0);
      }
    }
    return !1;
  }
  function _(S) {
    const b = S.uniforms;
    let M = 0;
    const C = 16;
    for (let g = 0, y = b.length; g < y; g++) {
      const D = Array.isArray(b[g]) ? b[g] : [b[g]];
      for (let P = 0, G = D.length; P < G; P++) {
        const F = D[P],
          q = Array.isArray(F.value) ? F.value : [F.value],
          I = Array.isArray(b[g]) || Array.isArray(F.value);
        let Y = M;
        for (let X = 0, le = q.length; X < le; X++) {
          const K = q[X],
            ie = T(K, I),
            ae = M % C,
            be = ae % ie.boundary,
            Ue = ae + be;
          ((M += be),
            Ue !== 0 && C - Ue < ie.storage && (M += C - Ue),
            X === 0 && (Y = M),
            (M += ie.storage));
        }
        const J =
          F.type === "int"
            ? Int32Array
            : F.type === "uint"
              ? Uint32Array
              : Float32Array;
        ((F.__data = new J((M - Y) / Float32Array.BYTES_PER_ELEMENT)),
          (F.__offset = Y));
      }
    }
    const R = M % C;
    return (R > 0 && (M += C - R), (S.__size = M), (S.__cache = {}), this);
  }
  function T(S, b) {
    const M = { boundary: 0, storage: 0 };
    return (
      typeof S == "number" || typeof S == "boolean"
        ? ((M.boundary = 4), (M.storage = 4))
        : S.isVector2
          ? ((M.boundary = 8), (M.storage = 8))
          : S.isVector3 || S.isColor
            ? ((M.boundary = 16), (M.storage = 12))
            : S.isVector4
              ? ((M.boundary = 16), (M.storage = 16))
              : S.isMatrix3
                ? ((M.boundary = 16), (M.storage = 48))
                : S.isMatrix4
                  ? ((M.boundary = 16), (M.storage = 64))
                  : S.isTexture
                    ? Fe(
                        "WebGLRenderer: Texture samplers can not be part of an uniforms group.",
                      )
                    : ArrayBuffer.isView(S)
                      ? ((M.boundary = 16), (M.storage = S.byteLength))
                      : Fe("WebGLRenderer: Unsupported uniform value type.", S),
      b === !0 &&
        ((M.boundary = 16), (M.storage = Math.ceil(M.storage / 16) * 16)),
      M
    );
  }
  function m(S) {
    const b = S.target;
    (b.removeEventListener("dispose", m),
      i.deleteBuffer(r[b.id]),
      delete r[b.id],
      delete s[b.id]);
  }
  function p() {
    for (const S in r) i.deleteBuffer(r[S]);
    ((r = {}), (s = {}));
  }
  return { bind: a, update: o, dispose: p };
}
const Cd = new Uint16Array([
  12469, 15057, 12620, 14925, 13266, 14620, 13807, 14376, 14323, 13990, 14545,
  13625, 14713, 13328, 14840, 12882, 14931, 12528, 14996, 12233, 15039, 11829,
  15066, 11525, 15080, 11295, 15085, 10976, 15082, 10705, 15073, 10495, 13880,
  14564, 13898, 14542, 13977, 14430, 14158, 14124, 14393, 13732, 14556, 13410,
  14702, 12996, 14814, 12596, 14891, 12291, 14937, 11834, 14957, 11489, 14958,
  11194, 14943, 10803, 14921, 10506, 14893, 10278, 14858, 9960, 14484, 14039,
  14487, 14025, 14499, 13941, 14524, 13740, 14574, 13468, 14654, 13106, 14743,
  12678, 14818, 12344, 14867, 11893, 14889, 11509, 14893, 11180, 14881, 10751,
  14852, 10428, 14812, 10128, 14765, 9754, 14712, 9466, 14764, 13480, 14764,
  13475, 14766, 13440, 14766, 13347, 14769, 13070, 14786, 12713, 14816, 12387,
  14844, 11957, 14860, 11549, 14868, 11215, 14855, 10751, 14825, 10403, 14782,
  10044, 14729, 9651, 14666, 9352, 14599, 9029, 14967, 12835, 14966, 12831,
  14963, 12804, 14954, 12723, 14936, 12564, 14917, 12347, 14900, 11958, 14886,
  11569, 14878, 11247, 14859, 10765, 14828, 10401, 14784, 10011, 14727, 9600,
  14660, 9289, 14586, 8893, 14508, 8533, 15111, 12234, 15110, 12234, 15104,
  12216, 15092, 12156, 15067, 12010, 15028, 11776, 14981, 11500, 14942, 11205,
  14902, 10752, 14861, 10393, 14812, 9991, 14752, 9570, 14682, 9252, 14603,
  8808, 14519, 8445, 14431, 8145, 15209, 11449, 15208, 11451, 15202, 11451,
  15190, 11438, 15163, 11384, 15117, 11274, 15055, 10979, 14994, 10648, 14932,
  10343, 14871, 9936, 14803, 9532, 14729, 9218, 14645, 8742, 14556, 8381, 14461,
  8020, 14365, 7603, 15273, 10603, 15272, 10607, 15267, 10619, 15256, 10631,
  15231, 10614, 15182, 10535, 15118, 10389, 15042, 10167, 14963, 9787, 14883,
  9447, 14800, 9115, 14710, 8665, 14615, 8318, 14514, 7911, 14411, 7507, 14279,
  7198, 15314, 9675, 15313, 9683, 15309, 9712, 15298, 9759, 15277, 9797, 15229,
  9773, 15166, 9668, 15084, 9487, 14995, 9274, 14898, 8910, 14800, 8539, 14697,
  8234, 14590, 7790, 14479, 7409, 14367, 7067, 14178, 6621, 15337, 8619, 15337,
  8631, 15333, 8677, 15325, 8769, 15305, 8871, 15264, 8940, 15202, 8909, 15119,
  8775, 15022, 8565, 14916, 8328, 14804, 8009, 14688, 7614, 14569, 7287, 14448,
  6888, 14321, 6483, 14088, 6171, 15350, 7402, 15350, 7419, 15347, 7480, 15340,
  7613, 15322, 7804, 15287, 7973, 15229, 8057, 15148, 8012, 15046, 7846, 14933,
  7611, 14810, 7357, 14682, 7069, 14552, 6656, 14421, 6316, 14251, 5948, 14007,
  5528, 15356, 5942, 15356, 5977, 15353, 6119, 15348, 6294, 15332, 6551, 15302,
  6824, 15249, 7044, 15171, 7122, 15070, 7050, 14949, 6861, 14818, 6611, 14679,
  6349, 14538, 6067, 14398, 5651, 14189, 5311, 13935, 4958, 15359, 4123, 15359,
  4153, 15356, 4296, 15353, 4646, 15338, 5160, 15311, 5508, 15263, 5829, 15188,
  6042, 15088, 6094, 14966, 6001, 14826, 5796, 14678, 5543, 14527, 5287, 14377,
  4985, 14133, 4586, 13869, 4257, 15360, 1563, 15360, 1642, 15358, 2076, 15354,
  2636, 15341, 3350, 15317, 4019, 15273, 4429, 15203, 4732, 15105, 4911, 14981,
  4932, 14836, 4818, 14679, 4621, 14517, 4386, 14359, 4156, 14083, 3795, 13808,
  3437, 15360, 122, 15360, 137, 15358, 285, 15355, 636, 15344, 1274, 15322,
  2177, 15281, 2765, 15215, 3223, 15120, 3451, 14995, 3569, 14846, 3567, 14681,
  3466, 14511, 3305, 14344, 3121, 14037, 2800, 13753, 2467, 15360, 0, 15360, 1,
  15359, 21, 15355, 89, 15346, 253, 15325, 479, 15287, 796, 15225, 1148, 15133,
  1492, 15008, 1749, 14856, 1882, 14685, 1886, 14506, 1783, 14324, 1608, 13996,
  1398, 13702, 1183,
]);
let fn = null;
function Pd() {
  return (
    fn === null &&
      ((fn = new Wa(Cd, 16, 16, 1030, 1016)),
      (fn.name = "DFG_LUT"),
      (fn.minFilter = 1006),
      (fn.magFilter = 1006),
      (fn.wrapS = 1001),
      (fn.wrapT = 1001),
      (fn.generateMipmaps = !1),
      (fn.needsUpdate = !0)),
    fn
  );
}
class Ld {
  constructor(e = {}) {
    const {
      canvas: t = xo(),
      context: n = null,
      depth: r = !0,
      stencil: s = !1,
      alpha: a = !1,
      antialias: o = !1,
      premultipliedAlpha: c = !0,
      preserveDrawingBuffer: l = !1,
      powerPreference: u = "default",
      failIfMajorPerformanceCaveat: d = !1,
      reversedDepthBuffer: h = !1,
      outputBufferType: f = 1009,
    } = e;
    this.isWebGLRenderer = !0;
    let _;
    if (n !== null) {
      if (
        typeof WebGLRenderingContext < "u" &&
        n instanceof WebGLRenderingContext
      )
        throw new Error(
          "THREE.WebGLRenderer: WebGL 1 is not supported since r163.",
        );
      _ = n.getContextAttributes().alpha;
    } else _ = a;
    const T = f,
      m = new Set([1033, 1031, 1029]),
      p = new Set([1009, 1014, 1012, 1020, 1017, 1018]),
      S = new Uint32Array(4),
      b = new Int32Array(4),
      M = { textures: [], min: [], max: [], resolution: [] };
    let C = null,
      R = null;
    const g = [],
      y = [];
    let D = null;
    ((this.domElement = t),
      (this.debug = {
        checkShaderErrors: !0,
        diagnostics: { keywords: !1 },
        onShaderError: null,
      }),
      (this.autoClear = !0),
      (this.autoClearColor = !0),
      (this.autoClearDepth = !0),
      (this.autoClearStencil = !0),
      (this.sortObjects = !0),
      (this.clippingPlanes = []),
      (this.localClippingEnabled = !1),
      (this.toneMapping = 0),
      (this.toneMappingExposure = 1),
      (this.transmissionResolutionScale = 1));
    const P = this;
    let G = !1,
      F = null,
      q = null,
      I = null,
      Y = null;
    this._outputColorSpace = Yt;
    let J = 0,
      X = 0,
      le = null,
      K = -1,
      ie = null;
    const ae = new pt(),
      be = new pt();
    let Ue = null;
    const j = new We(0);
    let Me = 0,
      ye = t.width,
      De = t.height,
      Se = 1,
      Oe = null,
      _t = null;
    const Ie = new pt(0, 0, ye, De),
      Ge = new pt(0, 0, ye, De);
    let at = !1;
    const Ye = new Xi(),
      bt = new ps();
    let xt = !1,
      Pt = !1;
    const mt = new lt(),
      Ht = new O(),
      vt = new pt(),
      yt = {
        background: null,
        fog: null,
        environment: null,
        overrideMaterial: null,
        isScene: !0,
      };
    let Gt = !1;
    function ut() {
      return le === null ? Se : 1;
    }
    let B = n;
    function Vt(v, U) {
      return t.getContext(v, U);
    }
    let ft,
      ct,
      ve,
      it,
      Ne,
      Be,
      w,
      x,
      H,
      oe,
      ne,
      fe,
      he,
      $,
      Q,
      de,
      L,
      ee,
      Z,
      pe,
      ue,
      me,
      Re;
    try {
      const v = {
        alpha: !0,
        depth: r,
        stencil: s,
        antialias: o,
        premultipliedAlpha: c,
        preserveDrawingBuffer: l,
        powerPreference: u,
        failIfMajorPerformanceCaveat: d,
      };
      if (
        ("setAttribute" in t && t.setAttribute("data-engine", "three.js r187"),
        t.addEventListener("webglcontextlost", we, !1),
        t.addEventListener("webglcontextrestored", He, !1),
        t.addEventListener("webglcontextcreationerror", xe, !1),
        B === null)
      ) {
        const U = "webgl2";
        if (((B = Vt(U, v)), B === null))
          throw Vt(U)
            ? new Error(
                "THREE.WebGLRenderer: Error creating WebGL context with your selected attributes.",
              )
            : new Error("THREE.WebGLRenderer: Error creating WebGL context.");
      }
      Xe();
    } catch (v) {
      throw (
        t.removeEventListener("webglcontextlost", we, !1),
        t.removeEventListener("webglcontextrestored", He, !1),
        t.removeEventListener("webglcontextcreationerror", xe, !1),
        st("WebGLRenderer: " + v.message),
        v
      );
    }
    function Xe() {
      ((ft = new Nh(B)),
        ft.init(),
        (ue = new Sd(B, ft)),
        (ct = new Eh(B, ft, e, ue)),
        (ve = new vd(B, ft)),
        ct.reversedDepthBuffer && h && ve.buffers.depth.setReversed(!0),
        (q = B.createFramebuffer()),
        (I = B.createFramebuffer()),
        (Y = B.createFramebuffer()),
        (it = new Fh(B)),
        (Ne = new sd()),
        (Be = new Md(B, ft, ve, Ne, ct, ue, it)),
        (w = new Dh(P)),
        (x = new Bl(B)),
        (me = new Mh(B, x)),
        (H = new Ih(B, x, it, me)),
        (oe = new Bh(B, H, x, me, it)),
        (ee = new Oh(B, ct, Be)),
        (Q = new yh(Ne)),
        (ne = new rd(P, w, ft, ct, me, Q)),
        (fe = new Rd(P, Ne)),
        (he = new od()),
        ($ = new dd(ft)),
        (L = new vh(P, w, ve, oe, _, c)),
        (de = new xd(P, oe, ct)),
        (Re = new wd(B, it, ct, ve)),
        (Z = new Sh(B, ft, it)),
        (pe = new Uh(B, ft, it)),
        (it.programs = ne.programs),
        (P.capabilities = ct),
        (P.extensions = ft),
        (P.properties = Ne),
        (P.renderLists = he),
        (P.shadowMap = de),
        (P.state = ve),
        (P.info = it));
    }
    T !== 1009 && (D = new zh(T, t.width, t.height, o, r, s));
    const ce = new Ad(P, B);
    ((this.xr = ce),
      (this.getContext = function () {
        return B;
      }),
      (this.getContextAttributes = function () {
        return B.getContextAttributes();
      }),
      (this.forceContextLoss = function () {
        const v = ft.get("WEBGL_lose_context");
        v && v.loseContext();
      }),
      (this.forceContextRestore = function () {
        const v = ft.get("WEBGL_lose_context");
        v && v.restoreContext();
      }),
      (this.getPixelRatio = function () {
        return Se;
      }),
      (this.setPixelRatio = function (v) {
        v !== void 0 && ((Se = v), this.setSize(ye, De, !1));
      }),
      (this.getSize = function (v) {
        return v.set(ye, De);
      }),
      (this.setSize = function (v, U, k = !0) {
        if (ce.isPresenting) {
          Fe("WebGLRenderer: Can't change size while VR device is presenting.");
          return;
        }
        ((ye = v),
          (De = U),
          (t.width = Math.floor(v * Se)),
          (t.height = Math.floor(U * Se)),
          k === !0 && ((t.style.width = v + "px"), (t.style.height = U + "px")),
          D !== null && D.setSize(t.width, t.height),
          this.setViewport(0, 0, v, U));
      }),
      (this.getDrawingBufferSize = function (v) {
        return v.set(ye * Se, De * Se).floor();
      }),
      (this.setDrawingBufferSize = function (v, U, k) {
        ((ye = v),
          (De = U),
          (Se = k),
          (t.width = Math.floor(v * k)),
          (t.height = Math.floor(U * k)),
          this.setViewport(0, 0, v, U));
      }),
      (this.setEffects = function (v) {
        if (T === 1009) {
          st(
            "WebGLRenderer: setEffects() requires outputBufferType set to HalfFloatType or FloatType.",
          );
          return;
        }
        if (v) {
          for (let U = 0; U < v.length; U++)
            if (v[U].isOutputPass === !0) {
              Fe(
                "WebGLRenderer: OutputPass is not needed in setEffects(). Tone mapping and color space conversion are applied automatically.",
              );
              break;
            }
        }
        D.setEffects(v || []);
      }),
      (this.getCurrentViewport = function (v) {
        return v.copy(ae);
      }),
      (this.getViewport = function (v) {
        return v.copy(Ie);
      }),
      (this.setViewport = function (v, U, k, E) {
        (v.isVector4 ? Ie.set(v.x, v.y, v.z, v.w) : Ie.set(v, U, k, E),
          ve.viewport(ae.copy(Ie).multiplyScalar(ut()).round()));
      }),
      (this.getScissor = function (v) {
        return v.copy(Ge);
      }),
      (this.setScissor = function (v, U, k, E) {
        (v.isVector4 ? Ge.set(v.x, v.y, v.z, v.w) : Ge.set(v, U, k, E),
          ve.scissor(be.copy(Ge).multiplyScalar(ut()).round()));
      }),
      (this.getScissorTest = function () {
        return at;
      }),
      (this.setScissorTest = function (v) {
        ve.setScissorTest((at = v));
      }),
      (this.setOpaqueSort = function (v) {
        Oe = v;
      }),
      (this.setTransparentSort = function (v) {
        _t = v;
      }),
      (this.getClearColor = function (v) {
        return v.copy(L.getClearColor());
      }),
      (this.setClearColor = function () {
        L.setClearColor(...arguments);
      }),
      (this.getClearAlpha = function () {
        return L.getClearAlpha();
      }),
      (this.setClearAlpha = function () {
        L.setClearAlpha(...arguments);
      }),
      (this.clear = function (v = !0, U = !0, k = !0) {
        let E = 0;
        if (v) {
          let A = !1;
          if (le !== null) {
            const N = le.texture.format;
            A = m.has(N);
          }
          if (A) {
            const N = le.texture.type,
              W = p.has(N),
              z = L.getClearColor(),
              V = L.getClearAlpha(),
              te = z.r,
              se = z.g,
              ge = z.b;
            W
              ? ((S[0] = te),
                (S[1] = se),
                (S[2] = ge),
                (S[3] = V),
                B.clearBufferuiv(B.COLOR, 0, S))
              : ((b[0] = te),
                (b[1] = se),
                (b[2] = ge),
                (b[3] = V),
                B.clearBufferiv(B.COLOR, 0, b));
          } else E |= B.COLOR_BUFFER_BIT;
        }
        (U && ((E |= B.DEPTH_BUFFER_BIT), this.state.buffers.depth.setMask(!0)),
          k &&
            ((E |= B.STENCIL_BUFFER_BIT),
            this.state.buffers.stencil.setMask(4294967295)),
          E !== 0 && B.clear(E));
      }),
      (this.clearColor = function () {
        this.clear(!0, !1, !1);
      }),
      (this.clearDepth = function () {
        this.clear(!1, !0, !1);
      }),
      (this.clearStencil = function () {
        this.clear(!1, !1, !0);
      }),
      (this.setNodesHandler = function (v) {
        (v.setRenderer(this), (F = v));
      }),
      (this.dispose = function () {
        (t.removeEventListener("webglcontextlost", we, !1),
          t.removeEventListener("webglcontextrestored", He, !1),
          t.removeEventListener("webglcontextcreationerror", xe, !1),
          L.dispose(),
          he.dispose(),
          $.dispose(),
          Be.dispose(),
          Ne.dispose(),
          w.dispose(),
          oe.dispose(),
          H.dispose(),
          me.dispose(),
          Re.dispose(),
          ne.dispose(),
          ce.dispose(),
          ce.removeEventListener("sessionstart", Jn),
          ce.removeEventListener("sessionend", Ai),
          cn.stop());
      }));
    function we(v) {
      (v.preventDefault(), Fs("WebGLRenderer: Context Lost."), (G = !0));
    }
    function He() {
      (Fs("WebGLRenderer: Context Restored."), (G = !1));
      const v = it.autoReset,
        U = de.enabled,
        k = de.autoUpdate,
        E = de.needsUpdate,
        A = de.type;
      (Xe(),
        (it.autoReset = v),
        (de.enabled = U),
        (de.autoUpdate = k),
        (de.needsUpdate = E),
        (de.type = A));
    }
    function xe(v) {
      st(
        "WebGLRenderer: A WebGL context could not be created. Reason: ",
        v.statusMessage,
      );
    }
    function Ze(v) {
      const U = v.target;
      (U.removeEventListener("dispose", Ze), Mt(U));
    }
    function Mt(v) {
      (Qt(v), Ne.remove(v));
    }
    function Qt(v) {
      const U = Ne.get(v).programs;
      U !== void 0 &&
        (U.forEach(function (k) {
          ne.releaseProgram(k);
        }),
        v.isShaderMaterial && ne.releaseShaderCache(v));
    }
    this.renderBufferDirect = function (v, U, k, E, A, N) {
      U === null && (U = yt);
      const W = A.isMesh && A.matrixWorld.determinantAffine() < 0,
        z = wi(v, U, k, E, A);
      ve.setMaterial(E, W);
      let V = k.index,
        te = 1;
      if (E.wireframe === !0) {
        if (((V = H.getWireframeAttribute(k)), V === void 0)) return;
        te = 2;
      }
      const se = k.drawRange,
        ge = k.attributes.position;
      let re = se.start * te,
        Te = (se.start + se.count) * te;
      (N !== null &&
        ((re = Math.max(re, N.start * te)),
        (Te = Math.min(Te, (N.start + N.count) * te))),
        V !== null
          ? ((re = Math.max(re, 0)), (Te = Math.min(Te, V.count)))
          : ge != null &&
            ((re = Math.max(re, 0)), (Te = Math.min(Te, ge.count))));
      const $e = Te - re;
      if ($e < 0 || $e === 1 / 0) return;
      me.setup(A, E, z, k, V);
      let Ve,
        ke = Z;
      if (
        (V !== null && ((Ve = x.get(V)), (ke = pe), ke.setIndex(Ve)), A.isMesh)
      )
        E.wireframe === !0
          ? (ve.setLineWidth(E.wireframeLinewidth * ut()), ke.setMode(B.LINES))
          : ke.setMode(B.TRIANGLES);
      else if (A.isLine) {
        let Le = E.linewidth;
        (Le === void 0 && (Le = 1),
          ve.setLineWidth(Le * ut()),
          A.isLineSegments
            ? ke.setMode(B.LINES)
            : A.isLineLoop
              ? ke.setMode(B.LINE_LOOP)
              : ke.setMode(B.LINE_STRIP));
      } else
        A.isPoints
          ? ke.setMode(B.POINTS)
          : A.isSprite && ke.setMode(B.TRIANGLES);
      if (A.isBatchedMesh)
        if (ft.get("WEBGL_multi_draw"))
          ke.renderMultiDraw(
            A._multiDrawStarts,
            A._multiDrawCounts,
            A._multiDrawCount,
          );
        else {
          const Le = A._multiDrawStarts,
            _e = A._multiDrawCounts,
            Qe = A._multiDrawCount,
            Ce = V ? x.get(V).bytesPerElement : 1,
            ht = Ne.get(E).currentProgram.getUniforms();
          for (let nt = 0; nt < Qe; nt++)
            (ht.setValue(B, "_gl_DrawID", nt), ke.render(Le[nt] / Ce, _e[nt]));
        }
      else if (A.isInstancedMesh) ke.renderInstances(re, $e, A.count);
      else if (k.isInstancedBufferGeometry) {
        const Le = k._maxInstanceCount !== void 0 ? k._maxInstanceCount : 1 / 0,
          _e = Math.min(k.instanceCount, Le);
        ke.renderInstances(re, $e, _e);
      } else ke.render(re, $e);
    };
    function Kn(v, U, k, E) {
      (F !== null && v.isNodeMaterial && F.setObject(E, v),
        xt === !0 && Q.setState(v, k, !1),
        v.transparent === !0 && v.side === 2 && v.forceSinglePass === !1
          ? ((v.side = 1),
            (v.needsUpdate = !0),
            zn(v, U, E),
            (v.side = 0),
            (v.needsUpdate = !0),
            zn(v, U, E),
            (v.side = 2))
          : zn(v, U, E));
    }
    ((this.compile = function (v, U, k = null) {
      (k === null && (k = v),
        F !== null && F.renderStart(v, U, k),
        (R = $.get(k)),
        R.init(U),
        y.push(R),
        k.traverseVisible(function (A) {
          A.isLight &&
            A.layers.test(U.layers) &&
            (R.pushLight(A), A.castShadow && R.pushShadow(A));
        }),
        v !== k &&
          v.traverseVisible(function (A) {
            A.isLight &&
              A.layers.test(U.layers) &&
              (R.pushLight(A), A.castShadow && R.pushShadow(A));
          }),
        R.setupLights(),
        F !== null && F.updateLights(R.state.lightsArray),
        (Pt = this.localClippingEnabled),
        (xt = Q.init(this.clippingPlanes, Pt)),
        xt === !0 && Q.setGlobalState(this.clippingPlanes, U),
        F !== null && de.render(R.state.shadowsArray, k, U));
      const E = new Set();
      return (
        v.traverse(function (A) {
          if (!(A.isMesh || A.isPoints || A.isLine || A.isSprite)) return;
          const N = A.material;
          if (N)
            if (Array.isArray(N))
              for (let W = 0; W < N.length; W++) {
                const z = N[W];
                (Kn(z, k, U, A), E.add(z));
              }
            else (Kn(N, k, U, A), E.add(N));
        }),
        (R = y.pop()),
        F !== null && F.renderEnd(),
        E
      );
    }),
      (this.compileAsync = function (v, U, k = null) {
        const E = this.compile(v, U, k);
        return new Promise((A) => {
          function N() {
            if (
              (E.forEach(function (W) {
                const V = Ne.get(W).currentProgram;
                (V === void 0 || V.isReady()) && E.delete(W);
              }),
              E.size === 0)
            ) {
              A(v);
              return;
            }
            setTimeout(N, 10);
          }
          ft.get("KHR_parallel_shader_compile") !== null
            ? N()
            : setTimeout(N, 10);
        });
      }));
    let Zn = null;
    function Zi(v) {
      Zn && Zn(v);
    }
    function Jn() {
      cn.stop();
    }
    function Ai() {
      cn.start();
    }
    const cn = new no();
    (cn.setAnimationLoop(Zi),
      typeof self < "u" && cn.setContext(self),
      (this.setAnimationLoop = function (v) {
        ((Zn = v), ce.setAnimationLoop(v), v === null ? cn.stop() : cn.start());
      }),
      ce.addEventListener("sessionstart", Jn),
      ce.addEventListener("sessionend", Ai),
      (this.render = function (v, U) {
        if (U !== void 0 && U.isCamera !== !0) {
          st(
            "WebGLRenderer.render: camera is not an instance of THREE.Camera.",
          );
          return;
        }
        if (G === !0) return;
        F !== null && F.renderStart(v, U);
        const k = ce.enabled === !0 && ce.isPresenting === !0,
          E = D !== null && (le === null || k) && D.begin(P, le);
        if (
          (v.matrixWorldAutoUpdate === !0 && v.updateMatrixWorld(),
          U.parent === null &&
            U.matrixWorldAutoUpdate === !0 &&
            U.updateMatrixWorld(),
          ce.enabled === !0 &&
            ce.isPresenting === !0 &&
            (D === null || D.isCompositing() === !1) &&
            (ce.cameraAutoUpdate === !0 && ce.updateCamera(U),
            (U = ce.getCamera())),
          v.isScene === !0 && v.onBeforeRender(P, v, U, le),
          (R = $.get(v, y.length)),
          R.init(U),
          (R.state.textureUnits = Be.getTextureUnits()),
          y.push(R),
          mt.multiplyMatrices(U.projectionMatrix, U.matrixWorldInverse),
          U.isArrayCamera
            ? bt.setFromArrayCamera(U)
            : Ye.setFromProjectionMatrix(mt, 2e3, U.reversedDepth),
          (Pt = this.localClippingEnabled),
          (xt = Q.init(this.clippingPlanes, Pt)),
          (C = he.get(v, g.length)),
          C.init(),
          g.push(C),
          this.info.render.frame++,
          ce.enabled === !0 && ce.isPresenting === !0)
        ) {
          const W = P.xr.getDepthSensingMesh();
          W !== null && $n(W, U, -1 / 0, P.sortObjects);
        }
        ($n(v, U, 0, P.sortObjects),
          C.finish(),
          F !== null && F.updateLights(R.state.lightsArray),
          P.sortObjects === !0 && C.sort(Oe, _t),
          (Gt =
            ce.enabled === !1 ||
            ce.isPresenting === !1 ||
            ce.hasDepthSensing() === !1),
          Gt && L.addToRenderList(C, v),
          this.info.autoReset === !0 && this.info.reset(),
          xt === !0 && Q.beginShadows());
        const A = R.state.shadowsArray;
        if (
          (de.render(A, v, U),
          xt === !0 && Q.endShadows(),
          (E && D.hasRenderPass()) === !1)
        ) {
          const W = C.opaque,
            z = C.transmissive;
          if ((R.setupLights(), U.isArrayCamera)) {
            const V = U.cameras;
            if (z.length > 0)
              for (let te = 0, se = V.length; te < se; te++) {
                const ge = V[te];
                bi(W, z, v, ge);
              }
            Gt && L.render(v);
            for (let te = 0, se = V.length; te < se; te++) {
              const ge = V[te];
              Bn(C, v, ge, ge.viewport);
            }
          } else
            (z.length > 0 && bi(W, z, v, U), Gt && L.render(v), Bn(C, v, U));
        }
        (le !== null &&
          X === 0 &&
          (Be.updateMultisampleRenderTarget(le),
          Be.updateRenderTargetMipmap(le)),
          E && D.end(P),
          v.isScene === !0 && v.onAfterRender(P, v, U),
          me.resetDefaultState(),
          (K = -1),
          (ie = null),
          y.pop(),
          y.length > 0
            ? ((R = y[y.length - 1]),
              Be.setTextureUnits(R.state.textureUnits),
              xt === !0 && Q.setGlobalState(P.clippingPlanes, R.state.camera))
            : (R = null),
          g.pop(),
          g.length > 0 ? (C = g[g.length - 1]) : (C = null),
          F !== null && F.renderEnd());
      }));
    function $n(v, U, k, E) {
      if (v.visible === !1) return;
      if (v.layers.test(U.layers)) {
        if (v.isGroup) k = v.renderOrder;
        else if (v.isLOD) v.autoUpdate === !0 && v.update(U);
        else if (v.isLight) (R.pushLight(v), v.castShadow && R.pushShadow(v));
        else if (v.isSprite) {
          const W = U.isArrayCamera ? bt : Ye;
          if (!v.frustumCulled || v.intersectsFrustum(W)) {
            E && vt.setFromMatrixPosition(v.matrixWorld).applyMatrix4(mt);
            const z = oe.update(v),
              V = v.material;
            V.visible && C.push(v, z, V, k, vt.z, null, U);
          }
        } else if (v.isMesh || v.isLine || v.isPoints) {
          const W = U.isArrayCamera ? bt : Ye;
          if (!v.frustumCulled || v.intersectsFrustum(W)) {
            const z = oe.update(v),
              V = v.material;
            if (
              (E &&
                (v.boundingSphere !== void 0
                  ? (v.boundingSphere === null && v.computeBoundingSphere(),
                    vt.copy(v.boundingSphere.center))
                  : (z.boundingSphere === null && z.computeBoundingSphere(),
                    vt.copy(z.boundingSphere.center)),
                vt.applyMatrix4(v.matrixWorld).applyMatrix4(mt)),
              Array.isArray(V))
            ) {
              const te = z.groups;
              for (let se = 0, ge = te.length; se < ge; se++) {
                const re = te[se],
                  Te = V[re.materialIndex];
                Te && Te.visible && C.push(v, z, Te, k, vt.z, re, U);
              }
            } else V.visible && C.push(v, z, V, k, vt.z, null, U);
          }
        }
      }
      const N = v.children;
      for (let W = 0, z = N.length; W < z; W++) $n(N[W], U, k, E);
    }
    function Bn(v, U, k, E) {
      const { opaque: A, transmissive: N, transparent: W } = v;
      (R.setupLightsView(k),
        xt === !0 && Q.setGlobalState(P.clippingPlanes, k),
        E && ve.viewport(ae.copy(E)),
        A.length > 0 && Qn(A, U, k),
        N.length > 0 && Qn(N, U, k),
        W.length > 0 && Qn(W, U, k),
        ve.buffers.depth.setTest(!0),
        ve.buffers.depth.setMask(!0),
        ve.buffers.color.setMask(!0),
        ve.setPolygonOffset(!1));
    }
    function bi(v, U, k, E) {
      if ((k.isScene === !0 ? k.overrideMaterial : null) !== null) return;
      if (R.state.transmissionRenderTarget[E.id] === void 0) {
        const re =
          ft.has("EXT_color_buffer_half_float") ||
          ft.has("EXT_color_buffer_float");
        R.state.transmissionRenderTarget[E.id] = new ln(1, 1, {
          generateMipmaps: !0,
          type: re ? 1016 : 1009,
          minFilter: 1008,
          samples: Math.max(4, ct.samples),
          stencilBuffer: s,
          resolveDepthBuffer: !1,
          resolveStencilBuffer: !1,
          storeMultisampledDepthBuffer: !1,
          storeMultisampledStencilBuffer: !1,
          colorSpace: je.workingColorSpace,
        });
      }
      const N = R.state.transmissionRenderTarget[E.id],
        W = E.viewport || ae;
      N.setSize(
        W.z * P.transmissionResolutionScale,
        W.w * P.transmissionResolutionScale,
      );
      const z = P.getRenderTarget(),
        V = P.getActiveCubeFace(),
        te = P.getActiveMipmapLevel();
      (P.setRenderTarget(N),
        P.getClearColor(j),
        (Me = P.getClearAlpha()),
        Me < 1 && P.setClearColor(16777215, 0.5),
        P.clear(),
        Gt && L.render(k));
      const se = P.toneMapping;
      P.toneMapping = 0;
      const ge = E.viewport;
      if (
        (E.viewport !== void 0 && (E.viewport = void 0),
        R.setupLightsView(E),
        xt === !0 && Q.setGlobalState(P.clippingPlanes, E),
        Qn(v, k, E),
        Be.updateMultisampleRenderTarget(N),
        Be.updateRenderTargetMipmap(N),
        ft.has("WEBGL_multisampled_render_to_texture") === !1)
      ) {
        let re = !1;
        for (let Te = 0, $e = U.length; Te < $e; Te++) {
          const Ve = U[Te],
            { object: ke, geometry: Le, material: _e, group: Qe } = Ve;
          if (_e.side === 2 && ke.layers.test(E.layers)) {
            const Ce = _e.side;
            ((_e.side = 1),
              (_e.needsUpdate = !0),
              Ji(ke, k, E, Le, _e, Qe),
              (_e.side = Ce),
              (_e.needsUpdate = !0),
              (re = !0));
          }
        }
        re === !0 &&
          (Be.updateMultisampleRenderTarget(N), Be.updateRenderTargetMipmap(N));
      }
      (P.setRenderTarget(z, V, te),
        P.setClearColor(j, Me),
        ge !== void 0 && (E.viewport = ge),
        (P.toneMapping = se));
    }
    function Qn(v, U, k) {
      const E = U.isScene === !0 ? U.overrideMaterial : null;
      for (let A = 0, N = v.length; A < N; A++) {
        const W = v[A],
          { object: z, geometry: V, group: te } = W;
        let se = W.material;
        (se.allowOverride === !0 && E !== null && (se = E),
          z.layers.test(k.layers) && Ji(z, U, k, V, se, te));
      }
    }
    function Ji(v, U, k, E, A, N) {
      (F !== null && A.isNodeMaterial && F.setObject(v, A),
        v.onBeforeRender(P, U, k, E, A, N),
        v.modelViewMatrix.multiplyMatrices(k.matrixWorldInverse, v.matrixWorld),
        v.normalMatrix.getNormalMatrix(v.modelViewMatrix),
        A.onBeforeRender(P, U, k, E, v, N),
        A.transparent === !0 && A.side === 2 && A.forceSinglePass === !1
          ? ((A.side = 1),
            (A.needsUpdate = !0),
            P.renderBufferDirect(k, U, E, A, v, N),
            (A.side = 0),
            (A.needsUpdate = !0),
            P.renderBufferDirect(k, U, E, A, v, N),
            (A.side = 2))
          : P.renderBufferDirect(k, U, E, A, v, N),
        v.onAfterRender(P, U, k, E, A, N));
    }
    function Gn(v) {
      let U = 0;
      for (const k of v) k.texture !== null && U++;
      return U;
    }
    function zn(v, U, k) {
      U.isScene !== !0 && (U = yt);
      const E = Ne.get(v),
        A = R.state.lights,
        N = R.state.shadowsArray,
        W = A.state.version,
        z = ne.getParameters(v, A.state, N, U, k, R.state.lightProbeGridArray),
        V = ne.getProgramCacheKey(z);
      let te = E.programs;
      ((E.environment =
        v.isMeshStandardMaterial ||
        v.isMeshLambertMaterial ||
        v.isMeshPhongMaterial
          ? U.environment
          : null),
        (E.fog = U.fog));
      const se =
        v.isMeshStandardMaterial ||
        (v.isMeshLambertMaterial && !v.envMap) ||
        (v.isMeshPhongMaterial && !v.envMap);
      ((E.envMap = w.get(v.envMap || E.environment, se)),
        (E.envMapRotation =
          E.environment !== null && v.envMap === null
            ? U.environmentRotation
            : v.envMapRotation),
        te === void 0 &&
          (v.addEventListener("dispose", Ze),
          (te = new Map()),
          (E.programs = te),
          (E.programVariants = new Map())));
      let ge = te.get(V);
      if (ge !== void 0) {
        if (E.currentProgram === ge && E.lightsStateVersion === W)
          return (jn(v, z), ge);
      } else
        ((z.uniforms = ne.getUniforms(v)),
          F !== null && v.isNodeMaterial && F.build(v, k, z),
          v.onBeforeCompile(z, P),
          (ge = ne.acquireProgram(z, V)),
          te.set(V, ge),
          (E.uniforms = z.uniforms));
      const re = E.uniforms;
      return (
        ((!v.isShaderMaterial && !v.isRawShaderMaterial) ||
          v.clipping === !0) &&
          (re.clippingPlanes = Q.uniform),
        jn(v, z),
        (E.needsLights = jt(v)),
        (E.lightsStateVersion = W),
        E.needsLights &&
          ((re.ambientLightColor.value = A.state.ambient),
          (re.lightProbe.value = A.state.probe),
          (re.sunLights.value = A.state.sun),
          (re.sunLightShadows.value = A.state.sunShadow),
          (re.directionalLights.value = A.state.directional),
          (re.directionalLightShadows.value = A.state.directionalShadow),
          (re.spotLights.value = A.state.spot),
          (re.spotLightShadows.value = A.state.spotShadow),
          (re.rectAreaLights.value = A.state.rectArea),
          (re.ltc_1.value = A.state.rectAreaLTC1),
          (re.ltc_2.value = A.state.rectAreaLTC2),
          (re.pointLights.value = A.state.point),
          (re.pointLightShadows.value = A.state.pointShadow),
          (re.hemisphereLights.value = A.state.hemi),
          (re.sunShadowMatrix.value = A.state.sunShadowMatrix),
          (re.sunShadowCascade.value = A.state.sunShadowCascade),
          (re.directionalShadowMatrix.value = A.state.directionalShadowMatrix),
          (re.spotLightMatrix.value = A.state.spotLightMatrix),
          (re.spotLightMap.value = A.state.spotLightMap),
          (re.pointShadowMatrix.value = A.state.pointShadowMatrix)),
        (E.numLightProbeGrids = Gn(R.state.lightProbeGridArray)),
        (E.currentProgram = ge),
        (E.uniformsList = null),
        ge
      );
    }
    function wn(v, U, k, E, A) {
      const N = Ne.get(v),
        W = N.currentProgram.id + "," + E + "," + A;
      let z = N.programVariants.get(W);
      return (
        z === void 0
          ? ((z = zn(v, U, k)), N.programVariants.set(W, z))
          : ((N.currentProgram = z),
            (N.uniformsList = null),
            (N.outputColorSpace = E),
            (N.toneMapping = A)),
        z
      );
    }
    function Ri(v) {
      if (v.uniformsList === null) {
        const U = v.currentProgram.getUniforms();
        v.uniformsList = Er.seqWithValue(U.seq, v.uniforms);
      }
      return v.uniformsList;
    }
    function jn(v, U) {
      const k = Ne.get(v);
      ((k.outputColorSpace = U.outputColorSpace),
        (k.batching = U.batching),
        (k.batchingColor = U.batchingColor),
        (k.instancing = U.instancing),
        (k.instancingColor = U.instancingColor),
        (k.instancingMorph = U.instancingMorph),
        (k.skinning = U.skinning),
        (k.morphTargets = U.morphTargets),
        (k.morphNormals = U.morphNormals),
        (k.morphColors = U.morphColors),
        (k.morphTargetsCount = U.morphTargetsCount),
        (k.numClippingPlanes = U.numClippingPlanes),
        (k.numIntersection = U.numClipIntersection),
        (k.vertexAlphas = U.vertexAlphas),
        (k.vertexTangents = U.vertexTangents),
        (k.toneMapping = U.toneMapping));
    }
    function wi(v, U, k, E, A) {
      (U.isScene !== !0 && (U = yt), Be.resetTextureUnits());
      const N = U.fog,
        W =
          E.isMeshStandardMaterial ||
          E.isMeshLambertMaterial ||
          E.isMeshPhongMaterial
            ? U.environment
            : null,
        z =
          le === null
            ? P.outputColorSpace
            : le.isXRRenderTarget === !0
              ? le.texture.colorSpace
              : je.workingColorSpace,
        V =
          E.isMeshStandardMaterial ||
          (E.isMeshLambertMaterial && !E.envMap) ||
          (E.isMeshPhongMaterial && !E.envMap),
        te = w.get(E.envMap || W, V),
        se =
          E.vertexColors === !0 &&
          !!k.attributes.color &&
          k.attributes.color.itemSize === 4,
        ge = !!k.attributes.tangent && (!!E.normalMap || E.anisotropy > 0),
        re = !!k.morphAttributes.position,
        Te = !!k.morphAttributes.normal,
        $e = !!k.morphAttributes.color;
      let Ve = 0;
      E.toneMapped &&
        (le === null || le.isXRRenderTarget === !0) &&
        (Ve = P.toneMapping);
      const ke =
          k.morphAttributes.position ||
          k.morphAttributes.normal ||
          k.morphAttributes.color,
        Le = ke !== void 0 ? ke.length : 0,
        _e = Ne.get(E),
        Qe = R.state.lights;
      if (xt === !0 && (Pt === !0 || v !== ie)) {
        const rt = v === ie && E.id === K;
        Q.setState(E, v, rt);
      }
      let Ce = !1,
        ht = !1;
      E.version === _e.__version
        ? (_e.needsLights && _e.lightsStateVersion !== Qe.state.version) ||
          (A.isBatchedMesh && _e.batching === !1) ||
          (!A.isBatchedMesh && _e.batching === !0) ||
          (A.isBatchedMesh &&
            _e.batchingColor === !0 &&
            A._colorsTexture === null) ||
          (A.isBatchedMesh &&
            _e.batchingColor === !1 &&
            A._colorsTexture !== null) ||
          (A.isInstancedMesh && _e.instancing === !1) ||
          (!A.isInstancedMesh && _e.instancing === !0) ||
          (A.isSkinnedMesh && _e.skinning === !1) ||
          (!A.isSkinnedMesh && _e.skinning === !0) ||
          (A.isInstancedMesh &&
            _e.instancingColor === !0 &&
            A.instanceColor === null) ||
          (A.isInstancedMesh &&
            _e.instancingColor === !1 &&
            A.instanceColor !== null) ||
          (A.isInstancedMesh &&
            _e.instancingMorph === !0 &&
            A.morphTexture === null) ||
          (A.isInstancedMesh &&
            _e.instancingMorph === !1 &&
            A.morphTexture !== null) ||
          _e.envMap !== te ||
          (E.fog === !0 && _e.fog !== N) ||
          (_e.numClippingPlanes !== void 0 &&
            (_e.numClippingPlanes !== Q.numPlanes ||
              _e.numIntersection !== Q.numIntersection)) ||
          _e.vertexAlphas !== se ||
          _e.vertexTangents !== ge ||
          _e.morphTargets !== re ||
          _e.morphNormals !== Te ||
          _e.morphColors !== $e ||
          _e.morphTargetsCount !== Le ||
          _e.numLightProbeGrids !== Gn(R.state.lightProbeGridArray)
          ? (Ce = !0)
          : (_e.outputColorSpace !== z || _e.toneMapping !== Ve) && (ht = !0)
        : ((Ce = !0), (_e.__version = E.version));
      let nt = _e.currentProgram;
      (Ce === !0 || ht === !0) &&
        ((nt = ht === !0 ? wn(E, U, A, z, Ve) : zn(E, U, A)),
        F && E.isNodeMaterial && F.onUpdateProgram(E, nt, _e));
      let kt = !1,
        It = !1,
        en = !1;
      const qe = nt.getUniforms(),
        Tt = _e.uniforms;
      if (
        (ve.useProgram(nt.program) && ((kt = !0), (It = !0), (en = !0)),
        E.id !== K && ((K = E.id), (It = !0)),
        kt || ie !== v)
      ) {
        (ve.buffers.depth.getReversed() &&
          v.reversedDepth !== !0 &&
          ((v._reversedDepth = !0), v.updateProjectionMatrix()),
          qe.setValue(B, "projectionMatrix", v.projectionMatrix),
          qe.setValue(B, "viewMatrix", v.matrixWorldInverse));
        const St = qe.map.cameraPosition;
        (St !== void 0 &&
          St.setValue(B, Ht.setFromMatrixPosition(v.matrixWorld)),
          ct.logarithmicDepthBuffer &&
            qe.setValue(
              B,
              "logDepthBufFC",
              2 / (Math.log(v.far + 1) / Math.LN2),
            ),
          (E.isMeshPhongMaterial ||
            E.isMeshToonMaterial ||
            E.isMeshLambertMaterial ||
            E.isMeshBasicMaterial ||
            E.isMeshStandardMaterial ||
            E.isShaderMaterial) &&
            qe.setValue(B, "isOrthographic", v.isOrthographicCamera === !0),
          ie !== v && ((ie = v), (It = !0), (en = !0)));
      }
      if (
        (_e.needsLights &&
          (Qe.state.sunShadowMap.length > 0 &&
            qe.setValue(B, "sunShadowMap", Qe.state.sunShadowMap, Be),
          Qe.state.directionalShadowMap.length > 0 &&
            qe.setValue(
              B,
              "directionalShadowMap",
              Qe.state.directionalShadowMap,
              Be,
            ),
          Qe.state.spotShadowMap.length > 0 &&
            qe.setValue(B, "spotShadowMap", Qe.state.spotShadowMap, Be),
          Qe.state.pointShadowMap.length > 0 &&
            qe.setValue(B, "pointShadowMap", Qe.state.pointShadowMap, Be)),
        A.isSkinnedMesh)
      ) {
        (qe.setOptional(B, A, "bindMatrix"),
          qe.setOptional(B, A, "bindMatrixInverse"));
        const rt = A.skeleton;
        rt &&
          (rt.boneTexture === null && rt.computeBoneTexture(),
          qe.setValue(B, "boneTexture", rt.boneTexture, Be));
      }
      A.isBatchedMesh &&
        (qe.setOptional(B, A, "batchingTexture"),
        qe.setValue(B, "batchingTexture", A._matricesTexture, Be),
        qe.setOptional(B, A, "batchingIdTexture"),
        qe.setValue(B, "batchingIdTexture", A._indirectTexture, Be),
        qe.setOptional(B, A, "batchingColorTexture"),
        A._colorsTexture !== null &&
          qe.setValue(B, "batchingColorTexture", A._colorsTexture, Be));
      const Wt = k.morphAttributes;
      if (
        ((Wt.position !== void 0 ||
          Wt.normal !== void 0 ||
          Wt.color !== void 0) &&
          ee.update(A, k, nt),
        (It || _e.receiveShadow !== A.receiveShadow) &&
          ((_e.receiveShadow = A.receiveShadow),
          qe.setValue(B, "receiveShadow", A.receiveShadow)),
        (E.isMeshStandardMaterial ||
          E.isMeshLambertMaterial ||
          E.isMeshPhongMaterial) &&
          E.envMap === null &&
          U.environment !== null &&
          (Tt.envMapIntensity.value = U.environmentIntensity),
        Tt.dfgLUT !== void 0 && (Tt.dfgLUT.value = Pd()),
        It)
      ) {
        if (
          (qe.setValue(B, "toneMappingExposure", P.toneMappingExposure),
          _e.needsLights && gn(Tt, en),
          N && E.fog === !0 && fe.refreshFogUniforms(Tt, N),
          fe.refreshMaterialUniforms(
            Tt,
            E,
            Se,
            De,
            R.state.transmissionRenderTarget[v.id],
          ),
          _e.needsLights && _e.numLightProbeGrids > 0)
        ) {
          const rt = M;
          let St = 0;
          for (const et of R.state.lightProbeGridArray)
            et.texture !== null &&
              ((rt.textures[St] = et.texture),
              (rt.min[St] = et.boundingBox.min),
              (rt.max[St] = et.boundingBox.max),
              (rt.resolution[St] = et.resolution),
              St++);
          for (const et in rt) rt[et].length = St;
          ((Tt.probesSH.value = rt.textures),
            (Tt.probesMin.value = rt.min),
            (Tt.probesMax.value = rt.max),
            (Tt.probesResolution.value = rt.resolution));
        }
        Er.upload(B, Ri(_e), Tt, Be);
      }
      if (
        (E.isShaderMaterial &&
          E.uniformsNeedUpdate === !0 &&
          (Er.upload(B, Ri(_e), Tt, Be), (E.uniformsNeedUpdate = !1)),
        E.isSpriteMaterial && qe.setValue(B, "center", A.center),
        qe.setValue(B, "modelViewMatrix", A.modelViewMatrix),
        qe.setValue(B, "normalMatrix", A.normalMatrix),
        qe.setValue(B, "modelMatrix", A.matrixWorld),
        E.uniformsGroups !== void 0)
      ) {
        const rt = E.uniformsGroups;
        for (let St = 0, et = rt.length; St < et; St++) {
          const gt = rt[St];
          (Re.update(gt, nt), Re.bind(gt, nt));
        }
      }
      return nt;
    }
    function gn(v, U) {
      ((v.ambientLightColor.needsUpdate = U),
        (v.lightProbe.needsUpdate = U),
        (v.sunLights.needsUpdate = U),
        (v.sunLightShadows.needsUpdate = U),
        (v.directionalLights.needsUpdate = U),
        (v.directionalLightShadows.needsUpdate = U),
        (v.pointLights.needsUpdate = U),
        (v.pointLightShadows.needsUpdate = U),
        (v.spotLights.needsUpdate = U),
        (v.spotLightShadows.needsUpdate = U),
        (v.rectAreaLights.needsUpdate = U),
        (v.hemisphereLights.needsUpdate = U));
    }
    function jt(v) {
      return (
        v.isMeshLambertMaterial ||
        v.isMeshToonMaterial ||
        v.isMeshPhongMaterial ||
        v.isMeshStandardMaterial ||
        v.isShadowMaterial ||
        (v.isShaderMaterial && v.lights === !0)
      );
    }
    ((this.getActiveCubeFace = function () {
      return J;
    }),
      (this.getActiveMipmapLevel = function () {
        return X;
      }),
      (this.getRenderTarget = function () {
        return le;
      }),
      (this.setRenderTargetTextures = function (v, U, k) {
        const E = Ne.get(v);
        ((E.__autoAllocateDepthBuffer = v.resolveDepthBuffer === !1),
          E.__autoAllocateDepthBuffer === !1 && (E.__useRenderToTexture = !1),
          (Ne.get(v.texture).__webglTexture = U),
          (Ne.get(v.depthTexture).__webglTexture = E.__autoAllocateDepthBuffer
            ? void 0
            : k),
          (E.__hasExternalTextures = !0));
      }),
      (this.setRenderTargetFramebuffer = function (v, U) {
        const k = Ne.get(v);
        ((k.__webglFramebuffer = U),
          (k.__useDefaultFramebuffer = U === void 0));
      }),
      (this.setRenderTarget = function (v, U = 0, k = 0) {
        ((le = v), (J = U), (X = k));
        let E = null,
          A = !1,
          N = !1;
        if (v) {
          const z = Ne.get(v);
          if (z.__useDefaultFramebuffer !== void 0) {
            (ve.bindFramebuffer(B.FRAMEBUFFER, z.__webglFramebuffer),
              ae.copy(v.viewport),
              be.copy(v.scissor),
              (Ue = v.scissorTest),
              ve.viewport(ae),
              ve.scissor(be),
              ve.setScissorTest(Ue),
              (K = -1));
            return;
          } else if (z.__webglFramebuffer === void 0) Be.setupRenderTarget(v);
          else if (z.__hasExternalTextures)
            Be.rebindTextures(
              v,
              Ne.get(v.texture).__webglTexture,
              Ne.get(v.depthTexture).__webglTexture,
            );
          else if (v.depthBuffer) {
            const se = v.depthTexture;
            if (z.__boundDepthTexture !== se) {
              if (
                se !== null &&
                Ne.has(se) &&
                (v.width !== se.image.width || v.height !== se.image.height)
              )
                throw new Error(
                  "THREE.WebGLRenderer: Attached DepthTexture is initialized to the incorrect size.",
                );
              Be.setupDepthRenderbuffer(v);
            }
          }
          const V = v.texture;
          (V.isData3DTexture ||
            V.isDataArrayTexture ||
            V.isCompressedArrayTexture) &&
            (N = !0);
          const te = Ne.get(v).__webglFramebuffer;
          (v.isWebGLCubeRenderTarget
            ? (Array.isArray(te[U]) ? (E = te[U][k]) : (E = te[U]), (A = !0))
            : v.samples > 0 && Be.useMultisampledRTT(v) === !1
              ? (E = Ne.get(v).__webglMultisampledFramebuffer)
              : Array.isArray(te)
                ? (E = te[k])
                : (E = te),
            ae.copy(v.viewport),
            be.copy(v.scissor),
            (Ue = v.scissorTest));
        } else
          (ae.copy(Ie).multiplyScalar(Se).floor(),
            be.copy(Ge).multiplyScalar(Se).floor(),
            (Ue = at));
        if (
          (k !== 0 && (E = q),
          ve.bindFramebuffer(B.FRAMEBUFFER, E) && ve.drawBuffers(v, E),
          ve.viewport(ae),
          ve.scissor(be),
          ve.setScissorTest(Ue),
          A)
        ) {
          const z = Ne.get(v.texture);
          B.framebufferTexture2D(
            B.FRAMEBUFFER,
            B.COLOR_ATTACHMENT0,
            B.TEXTURE_CUBE_MAP_POSITIVE_X + U,
            z.__webglTexture,
            k,
          );
        } else if (N) {
          const z = U;
          for (let V = 0; V < v.textures.length; V++) {
            const te = Ne.get(v.textures[V]);
            B.framebufferTextureLayer(
              B.FRAMEBUFFER,
              B.COLOR_ATTACHMENT0 + V,
              te.__webglTexture,
              k,
              z,
            );
          }
        } else if (v !== null && k !== 0) {
          const z = Ne.get(v.texture);
          B.framebufferTexture2D(
            B.FRAMEBUFFER,
            B.COLOR_ATTACHMENT0,
            B.TEXTURE_2D,
            z.__webglTexture,
            k,
          );
        }
        K = -1;
      }));
    function Kt(v) {
      const U = Ne.get(v);
      return (
        (U.__readFormat !== v.format || U.__readType !== v.type) &&
          ((U.__readFormat = v.format),
          (U.__readType = v.type),
          (U.__formatReadable = ct.textureFormatReadable(v.format)),
          (U.__typeReadable = ct.textureTypeReadable(v.type))),
        U
      );
    }
    ((this.readRenderTargetPixels = function (v, U, k, E, A, N, W, z = 0) {
      if (!(v && v.isWebGLRenderTarget)) {
        st(
          "WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.",
        );
        return;
      }
      let V = Ne.get(v).__webglFramebuffer;
      if (
        (v.isWebGLCubeRenderTarget &&
          W !== void 0 &&
          ((V = V[W]), Array.isArray(V) && (V = V[0])),
        V)
      ) {
        ve.bindFramebuffer(B.FRAMEBUFFER, V);
        try {
          const te = v.textures[z],
            se = te.format,
            ge = te.type;
          v.textures.length > 1 && B.readBuffer(B.COLOR_ATTACHMENT0 + z);
          const re = Kt(te);
          if (re.__formatReadable === !1) {
            st(
              "WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.",
            );
            return;
          }
          if (re.__typeReadable === !1) {
            st(
              "WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.",
            );
            return;
          }
          U >= 0 &&
            U <= v.width - E &&
            k >= 0 &&
            k <= v.height - A &&
            B.readPixels(U, k, E, A, ue.convert(se), ue.convert(ge), N);
        } finally {
          const te = le !== null ? Ne.get(le).__webglFramebuffer : null;
          ve.bindFramebuffer(B.FRAMEBUFFER, te);
        }
      }
    }),
      (this.readRenderTargetPixelsAsync = async function (
        v,
        U,
        k,
        E,
        A,
        N,
        W,
        z = 0,
      ) {
        if (!(v && v.isWebGLRenderTarget))
          throw new Error(
            "THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.",
          );
        let V = Ne.get(v).__webglFramebuffer;
        if (
          (v.isWebGLCubeRenderTarget &&
            W !== void 0 &&
            ((V = V[W]), Array.isArray(V) && (V = V[0])),
          V)
        )
          if (U >= 0 && U <= v.width - E && k >= 0 && k <= v.height - A) {
            ve.bindFramebuffer(B.FRAMEBUFFER, V);
            const te = v.textures[z],
              se = te.format,
              ge = te.type;
            v.textures.length > 1 && B.readBuffer(B.COLOR_ATTACHMENT0 + z);
            const re = Kt(te);
            if (re.__formatReadable === !1)
              throw new Error(
                "THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.",
              );
            if (re.__typeReadable === !1)
              throw new Error(
                "THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.",
              );
            const Te = B.createBuffer();
            (B.bindBuffer(B.PIXEL_PACK_BUFFER, Te),
              B.bufferData(B.PIXEL_PACK_BUFFER, N.byteLength, B.STREAM_READ),
              B.readPixels(U, k, E, A, ue.convert(se), ue.convert(ge), 0),
              B.bindBuffer(B.PIXEL_PACK_BUFFER, null));
            const $e = le !== null ? Ne.get(le).__webglFramebuffer : null;
            ve.bindFramebuffer(B.FRAMEBUFFER, $e);
            const Ve = B.fenceSync(B.SYNC_GPU_COMMANDS_COMPLETE, 0);
            return (
              B.flush(),
              await vo(B, Ve, 4),
              B.bindBuffer(B.PIXEL_PACK_BUFFER, Te),
              B.getBufferSubData(B.PIXEL_PACK_BUFFER, 0, N),
              B.bindBuffer(B.PIXEL_PACK_BUFFER, null),
              B.deleteBuffer(Te),
              B.deleteSync(Ve),
              N
            );
          } else
            throw new Error(
              "THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.",
            );
      }),
      (this.copyFramebufferToTexture = function (v, U = null, k = 0) {
        const E = Math.pow(2, -k),
          A = Math.floor(v.image.width * E),
          N = Math.floor(v.image.height * E),
          W = U !== null ? U.x : 0,
          z = U !== null ? U.y : 0;
        (Be.setTexture2D(v, 0),
          B.copyTexSubImage2D(B.TEXTURE_2D, k, 0, 0, W, z, A, N),
          ve.unbindTexture());
      }),
      (this.copyTextureToTexture = function (
        v,
        U,
        k = null,
        E = null,
        A = 0,
        N = 0,
      ) {
        let W, z, V, te, se, ge, re, Te, $e;
        const Ve = v.isCompressedTexture ? v.mipmaps[N] : v.image;
        if (k !== null)
          ((W = k.max.x - k.min.x),
            (z = k.max.y - k.min.y),
            (V = k.isBox3 ? k.max.z - k.min.z : 1),
            (te = k.min.x),
            (se = k.min.y),
            (ge = k.isBox3 ? k.min.z : 0));
        else {
          const qe = Math.pow(2, -A);
          ((W = Math.floor(Ve.width * qe)),
            (z = Math.floor(Ve.height * qe)),
            v.isDataArrayTexture
              ? (V = Ve.depth)
              : v.isData3DTexture
                ? (V = Math.floor(Ve.depth * qe))
                : (V = 1),
            (te = 0),
            (se = 0),
            (ge = 0));
        }
        E !== null
          ? ((re = E.x), (Te = E.y), ($e = E.z))
          : ((re = 0), (Te = 0), ($e = 0));
        const ke = ue.convert(U.format),
          Le = ue.convert(U.type);
        let _e;
        (U.isData3DTexture
          ? (Be.setTexture3D(U, 0), (_e = B.TEXTURE_3D))
          : U.isDataArrayTexture || U.isCompressedArrayTexture
            ? (Be.setTexture2DArray(U, 0), (_e = B.TEXTURE_2D_ARRAY))
            : (Be.setTexture2D(U, 0), (_e = B.TEXTURE_2D)),
          ve.activeTexture(B.TEXTURE0),
          ve.pixelStorei(B.UNPACK_FLIP_Y_WEBGL, U.flipY),
          ve.pixelStorei(B.UNPACK_PREMULTIPLY_ALPHA_WEBGL, U.premultiplyAlpha),
          ve.pixelStorei(B.UNPACK_ALIGNMENT, U.unpackAlignment));
        const Qe = ve.getParameter(B.UNPACK_ROW_LENGTH),
          Ce = ve.getParameter(B.UNPACK_IMAGE_HEIGHT),
          ht = ve.getParameter(B.UNPACK_SKIP_PIXELS),
          nt = ve.getParameter(B.UNPACK_SKIP_ROWS),
          kt = ve.getParameter(B.UNPACK_SKIP_IMAGES);
        (ve.pixelStorei(B.UNPACK_ROW_LENGTH, Ve.width),
          ve.pixelStorei(B.UNPACK_IMAGE_HEIGHT, Ve.height),
          ve.pixelStorei(B.UNPACK_SKIP_PIXELS, te),
          ve.pixelStorei(B.UNPACK_SKIP_ROWS, se),
          ve.pixelStorei(B.UNPACK_SKIP_IMAGES, ge));
        const It = v.isDataArrayTexture || v.isData3DTexture,
          en = U.isDataArrayTexture || U.isData3DTexture;
        if (v.isDepthTexture) {
          const qe = Ne.get(v),
            Tt = Ne.get(U),
            Wt = Ne.get(qe.__renderTarget),
            rt = Ne.get(Tt.__renderTarget);
          (ve.bindFramebuffer(B.READ_FRAMEBUFFER, Wt.__webglFramebuffer),
            ve.bindFramebuffer(B.DRAW_FRAMEBUFFER, rt.__webglFramebuffer));
          for (let St = 0; St < V; St++)
            (It &&
              (B.framebufferTextureLayer(
                B.READ_FRAMEBUFFER,
                B.COLOR_ATTACHMENT0,
                Ne.get(v).__webglTexture,
                A,
                ge + St,
              ),
              B.framebufferTextureLayer(
                B.DRAW_FRAMEBUFFER,
                B.COLOR_ATTACHMENT0,
                Ne.get(U).__webglTexture,
                N,
                $e + St,
              )),
              B.blitFramebuffer(
                te,
                se,
                te + W,
                se + z,
                re,
                Te,
                re + W,
                Te + z,
                B.DEPTH_BUFFER_BIT,
                B.NEAREST,
              ));
          (ve.bindFramebuffer(B.READ_FRAMEBUFFER, null),
            ve.bindFramebuffer(B.DRAW_FRAMEBUFFER, null));
        } else if (A !== 0 || v.isRenderTargetTexture || Ne.has(v)) {
          const qe = Ne.get(v),
            Tt = Ne.get(U);
          (ve.bindFramebuffer(B.READ_FRAMEBUFFER, I),
            ve.bindFramebuffer(B.DRAW_FRAMEBUFFER, Y));
          for (let Wt = 0; Wt < V; Wt++)
            (It
              ? B.framebufferTextureLayer(
                  B.READ_FRAMEBUFFER,
                  B.COLOR_ATTACHMENT0,
                  qe.__webglTexture,
                  A,
                  ge + Wt,
                )
              : B.framebufferTexture2D(
                  B.READ_FRAMEBUFFER,
                  B.COLOR_ATTACHMENT0,
                  B.TEXTURE_2D,
                  qe.__webglTexture,
                  A,
                ),
              en
                ? B.framebufferTextureLayer(
                    B.DRAW_FRAMEBUFFER,
                    B.COLOR_ATTACHMENT0,
                    Tt.__webglTexture,
                    N,
                    $e + Wt,
                  )
                : B.framebufferTexture2D(
                    B.DRAW_FRAMEBUFFER,
                    B.COLOR_ATTACHMENT0,
                    B.TEXTURE_2D,
                    Tt.__webglTexture,
                    N,
                  ),
              A !== 0
                ? B.blitFramebuffer(
                    te,
                    se,
                    te + W,
                    se + z,
                    re,
                    Te,
                    re + W,
                    Te + z,
                    B.COLOR_BUFFER_BIT,
                    B.NEAREST,
                  )
                : en
                  ? B.copyTexSubImage3D(_e, N, re, Te, $e + Wt, te, se, W, z)
                  : B.copyTexSubImage2D(_e, N, re, Te, te, se, W, z));
          (ve.bindFramebuffer(B.READ_FRAMEBUFFER, null),
            ve.bindFramebuffer(B.DRAW_FRAMEBUFFER, null));
        } else
          en
            ? v.isDataTexture || v.isData3DTexture
              ? B.texSubImage3D(_e, N, re, Te, $e, W, z, V, ke, Le, Ve.data)
              : U.isCompressedArrayTexture
                ? B.compressedTexSubImage3D(
                    _e,
                    N,
                    re,
                    Te,
                    $e,
                    W,
                    z,
                    V,
                    ke,
                    Ve.data,
                  )
                : B.texSubImage3D(_e, N, re, Te, $e, W, z, V, ke, Le, Ve)
            : v.isDataTexture
              ? B.texSubImage2D(B.TEXTURE_2D, N, re, Te, W, z, ke, Le, Ve.data)
              : v.isCompressedTexture
                ? B.compressedTexSubImage2D(
                    B.TEXTURE_2D,
                    N,
                    re,
                    Te,
                    Ve.width,
                    Ve.height,
                    ke,
                    Ve.data,
                  )
                : B.texSubImage2D(B.TEXTURE_2D, N, re, Te, W, z, ke, Le, Ve);
        (ve.pixelStorei(B.UNPACK_ROW_LENGTH, Qe),
          ve.pixelStorei(B.UNPACK_IMAGE_HEIGHT, Ce),
          ve.pixelStorei(B.UNPACK_SKIP_PIXELS, ht),
          ve.pixelStorei(B.UNPACK_SKIP_ROWS, nt),
          ve.pixelStorei(B.UNPACK_SKIP_IMAGES, kt),
          N === 0 &&
            U.generateMipmaps === !0 &&
            U.mipmapsAutoUpdate === !0 &&
            B.generateMipmap(_e),
          ve.unbindTexture());
      }),
      (this.initRenderTarget = function (v) {
        Ne.get(v).__webglFramebuffer === void 0 && Be.setupRenderTarget(v);
      }),
      (this.initTexture = function (v) {
        (v.isCubeTexture
          ? Be.setTextureCube(v, 0)
          : v.isData3DTexture
            ? Be.setTexture3D(v, 0)
            : v.isDataArrayTexture || v.isCompressedArrayTexture
              ? Be.setTexture2DArray(v, 0)
              : Be.setTexture2D(v, 0),
          ve.unbindTexture());
      }),
      (this.resetState = function () {
        ((J = 0), (X = 0), (le = null), ve.reset(), me.reset());
      }),
      typeof __THREE_DEVTOOLS__ < "u" &&
        __THREE_DEVTOOLS__.dispatchEvent(
          new CustomEvent("observe", { detail: this }),
        ));
  }
  get coordinateSystem() {
    return 2e3;
  }
  get outputColorSpace() {
    return this._outputColorSpace;
  }
  set outputColorSpace(e) {
    this._outputColorSpace = e;
    const t = this.getContext();
    ((t.drawingBufferColorSpace = je._getDrawingBufferColorSpace(e)),
      (t.unpackColorSpace = je._getUnpackColorSpace()));
  }
}
class Ki extends dt {
  constructor(e, t = {}) {
    (super(e),
      (this.isReflector = !0),
      (this.type = "Reflector"),
      (this.forceUpdate = !1),
      (this._reflectionCameras = new WeakMap()));
    const n = this,
      r = t.color !== void 0 ? new We(t.color) : new We(8355711),
      s = t.textureWidth || 512,
      a = t.textureHeight || 512,
      o = t.clipBias || 0,
      c = t.shader || Ki.ReflectorShader,
      l = t.multisample !== void 0 ? t.multisample : 4,
      u = new yn(),
      d = new O(),
      h = new O(),
      f = new O(),
      _ = new lt(),
      T = new O(0, 0, -1),
      m = new pt(),
      p = new O(),
      S = new O(),
      b = new pt(),
      M = new lt(),
      C = new ln(s, a, { samples: l, type: 1016 }),
      R = new On({
        name: c.name !== void 0 ? c.name : "unspecified",
        uniforms: $a.clone(c.uniforms),
        fragmentShader: c.fragmentShader,
        vertexShader: c.vertexShader,
      });
    ((R.uniforms.tDiffuse.value = C.texture),
      (R.uniforms.color.value = r),
      (R.uniforms.textureMatrix.value = M),
      (this.material = R),
      (this.onBeforeRender = function (g, y, D) {
        const P = this.getReflectionCamera(D);
        if (
          (h.setFromMatrixPosition(n.matrixWorld),
          f.setFromMatrixPosition(D.matrixWorld),
          _.extractRotation(n.matrixWorld),
          d.set(0, 0, 1),
          d.applyMatrix4(_),
          p.subVectors(h, f),
          p.dot(d) > 0 === !0 && this.forceUpdate === !1)
        )
          return;
        (p.reflect(d).negate(),
          p.add(h),
          _.extractRotation(D.matrixWorld),
          T.set(0, 0, -1),
          T.applyMatrix4(_),
          T.add(f),
          S.subVectors(h, T),
          S.reflect(d).negate(),
          S.add(h),
          P.position.copy(p),
          P.up.set(0, 1, 0),
          P.up.applyMatrix4(_),
          P.up.reflect(d),
          P.lookAt(S),
          (P.far = D.far),
          P.updateMatrixWorld(),
          P.projectionMatrix.copy(D.projectionMatrix),
          (P.projectionMatrix.elements[8] *= -1),
          (P.projectionMatrix.elements[12] *= -1),
          M.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1),
          M.multiply(P.projectionMatrix),
          M.multiply(P.matrixWorldInverse),
          M.multiply(n.matrixWorld),
          u.setFromNormalAndCoplanarPoint(d, h),
          u.applyMatrix4(P.matrixWorldInverse),
          m.set(u.normal.x, u.normal.y, u.normal.z, u.constant));
        const F = P.projectionMatrix;
        (P.isOrthographicCamera
          ? ((b.x = (Math.sign(m.x) + F.elements[8]) / F.elements[0]),
            (b.y = (Math.sign(m.y) + F.elements[9]) / F.elements[5]),
            (b.z = -D.far),
            (b.w = 1))
          : ((b.x = (Math.sign(m.x) + F.elements[8]) / F.elements[0]),
            (b.y = (Math.sign(m.y) + F.elements[9]) / F.elements[5]),
            (b.z = -1),
            (b.w = (1 + F.elements[10]) / F.elements[14])),
          m.multiplyScalar(2 / m.dot(b)),
          (F.elements[2] = m.x),
          (F.elements[6] = m.y),
          P.isOrthographicCamera
            ? ((F.elements[10] = m.z - o), (F.elements[14] = m.w - 1))
            : ((F.elements[10] = m.z + 1 - o), (F.elements[14] = m.w)),
          (n.visible = !1));
        const q = g.getRenderTarget(),
          I = g.xr.enabled,
          Y = g.shadowMap.autoUpdate;
        ((g.xr.enabled = !1),
          (g.shadowMap.autoUpdate = !1),
          g.setRenderTarget(C),
          g.state.buffers.depth.setMask(!0),
          g.autoClear === !1 && g.clear(),
          g.render(y, P),
          (g.xr.enabled = I),
          (g.shadowMap.autoUpdate = Y),
          g.setRenderTarget(q));
        const J = D.viewport;
        (J !== void 0 && g.state.viewport(J),
          (n.visible = !0),
          (this.forceUpdate = !1));
      }),
      (this.getRenderTarget = function () {
        return C;
      }),
      (this.dispose = function () {
        (C.dispose(), n.material.dispose());
      }),
      (this.getReflectionCamera = function (g) {
        let y = this._reflectionCameras.get(g);
        return (
          y === void 0 && ((y = g.clone()), this._reflectionCameras.set(g, y)),
          y
        );
      }));
  }
}
Ki.ReflectorShader = {
  name: "ReflectorShader",
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
  },
  vertexShader: `
		uniform mat4 textureMatrix;
		varying vec4 vUv;

		#include <common>
		#include <logdepthbuf_pars_vertex>

		void main() {

			vUv = textureMatrix * vec4( position, 1.0 );

			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

			#include <logdepthbuf_vertex>

		}`,
  fragmentShader: `
		uniform vec3 color;
		uniform sampler2D tDiffuse;
		varying vec4 vUv;

		#include <logdepthbuf_pars_fragment>

		float blendOverlay( float base, float blend ) {

			return( base < 0.5 ? ( 2.0 * base * blend ) : ( 1.0 - 2.0 * ( 1.0 - base ) * ( 1.0 - blend ) ) );

		}

		vec3 blendOverlay( vec3 base, vec3 blend ) {

			return vec3( blendOverlay( base.r, blend.r ), blendOverlay( base.g, blend.g ), blendOverlay( base.b, blend.b ) );

		}

		void main() {

			#include <logdepthbuf_fragment>

			vec4 base = texture2DProj( tDiffuse, vUv );
			gl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );

			#include <tonemapping_fragment>
			#include <colorspace_fragment>

		}`,
};
const po = [
  [8.2, 3.1, 0.008],
  [-4.8, 12, 0.005],
  [15, -8, 0.003],
  [24, 21, 0.0018],
  [-21, 38, 0.0012],
].map(([i, e, t]) => {
  const n = Math.hypot(i, e);
  return new pt(i, e, t, Math.sqrt(9.81 * n * Math.tanh(1.45 * n)));
});
function Dd(i, e, t) {
  let n = 0.14,
    r = 0,
    s = 0;
  for (const a of po) {
    const o = a.x * i + a.y * e - a.w * t,
      c = a.z * Math.cos(o);
    ((n += a.z * Math.sin(o)), (r += a.x * c), (s += a.y * c));
  }
  return { height: n, dx: r, dz: s };
}
const Na = `
uniform float seconds;
uniform vec4 waves[5];
vec3 water(vec2 p){
  vec3 value=vec3(0.);
  for(int i=0;i<5;i++){
    vec4 w=waves[i];
    float phase=dot(p,w.xy)-seconds*w.w;
    value+=w.z*vec3(sin(phase),w.xy*cos(phase));
  }
  return value;
}
`,
  Nd = {
    name: "PoolSurface",
    uniforms: {
      ...Ki.ReflectorShader.uniforms,
      seconds: { value: 0 },
      waves: { value: po },
      floorMap: { value: null },
      detail: { value: 1 }, cloud: { value: 0 },
    },
    vertexShader:
      Na +
      `
 uniform mat4 textureMatrix;
 uniform float detail;
 varying vec4 reflection;
 varying vec2 floorUV;
 varying vec3 worldPoint;
 void main(){
   vec3 point=position;
   worldPoint=(modelMatrix*vec4(point,1.)).xyz;
   point.z+=water(worldPoint.xz).x*detail;
   worldPoint.y+=point.z;
   floorUV=uv;
   reflection=textureMatrix*vec4(point,1.);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
 }`,
    fragmentShader:
      Na +
      `
 uniform sampler2D floorMap,tDiffuse; uniform float cloud;
 uniform vec3 color;
 uniform float detail;
 varying vec4 reflection;
 varying vec2 floorUV;
 varying vec3 worldPoint;
 void main(){
   vec2 slope=water(worldPoint.xz).yz;
   vec3 N=normalize(vec3(-slope.x,1.,-slope.y));
   vec3 V=normalize(cameraPosition-worldPoint);
   float cosTheta=clamp(dot(N,V),0.,1.);
   float fresnel=0.0204+0.9796*pow(1.-cosTheta,5.);
   vec3 below=refract(-V,N,1./1.333);
   vec2 shift=below.xz*vec2(.13,-.19)*detail;
   vec2 shore=abs(floorUV-.5)*2.;
   float edge=max(shore.x,shore.y);
   vec2 sampleUV=floorUV+shift*(1.-smoothstep(.66,1.,edge));
   vec3 base=texture2D(floorMap,sampleUV).rgb;
   base*=mix(1.,.58,smoothstep(.88,1.,edge));
   // Sunlight focused by the changing surface and broken reflections
   // from the garden captured from the mirrored camera.
   float focus=sin(dot(slope,vec2(29.,16.)));
   base*=1.+detail*.13*focus;
   vec2 mirrored=reflection.xy/reflection.w+slope*.09;
   vec3 reflected=texture2D(tDiffuse,clamp(mirrored,.002,.998)).rgb;
   vec3 result=mix(base,reflected,detail*min(.95,fresnel+.14));
   vec3 sunlight=normalize(vec3(-.52,.62,-.59));
   float glint=pow(max(dot(reflect(-sunlight,N),V),0.),240.);
   result+=vec3(1.,.92,.73)*2.7*glint*detail;
   vec3 distant=texture2D(floorMap,floorUV).rgb*color;
   float sediment = 1.-smoothstep(.17,2.1,length((worldPoint.xz-vec2(1.65,-20.9))*vec2(.94,1.1)+slope*1.12));
   result=mix(result,vec3(.56,.70,.59),sediment*cloud*.82);
   gl_FragColor=vec4(mix(distant,result,detail),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }`,
  };
function Id(i, e, t, n) {
  const r = new Fn(9.16, 5.32, 112, 64),
    s = new dt(r, new Dt({ map: t, color: 13233136 }));
  ((s.rotation.x = -Math.PI / 2), s.position.set(-1, 0.14, -19), i.add(s));
  let a;
  e.extensions &&
    ((a = new Ki(r, {
      textureWidth: 640,
      textureHeight: 416,
      multisample: 0,
      clipBias: 0.002,
      shader: Nd,
    })),
    e.extensions.has("EXT_color_buffer_float") ||
      (a.getRenderTarget().texture.type = 1009),
    (a.material.uniforms.floorMap.value = t),
    (a.material.uniforms.color.value = s.material.color),
    a.rotation.copy(s.rotation),
    a.position.copy(s.position),
    i.add(a));
  const o = new Bt();
  (o.setAttribute(
    "position",
    new tt(
      [
        -0.55, 0.01, 0, -0.19, 0.08, 0.23, 0.24, 0.06, 0.18, 0.57, 0.02, 0,
        0.18, 0.08, -0.21, -0.23, 0.05, -0.18, 0, 0, 0,
      ],
      3,
    ),
  ),
    o.setAttribute(
      "uv",
      new tt([0, 0.5, 0.2, 1, 0.7, 0.9, 1, 0.5, 0.7, 0.1, 0.2, 0, 0.5, 0.5], 2),
    ),
    o.setIndex([0, 1, 6, 1, 2, 6, 2, 3, 6, 3, 4, 6, 4, 5, 6, 5, 0, 6]),
    o.computeVertexNormals());
  const c = new Xa(o, new dn({ side: 2 }), 36),
    l = [13332767, 9062439, 8669221, 14656052, 6977573],
    u = Array.from(
      { length: c.count },
      (h, f) => (
        c.setColorAt(f, new We(l[f % l.length])),
        {
          x: f < 19 ? 0.5 + n() * 2.55 : -5.1 + n() * 7.85,
          z: f < 19 ? -16.66 - n() * 2.5 : -16.68 - n() * 4.54,
          phase: n() * 6.28,
          size: 0.085 + n() * 0.125,
        }
      ),
    );
  ((c.frustumCulled = !1), i.add(c));
  const d = new Rt();
  return (h, f, _,phase,cloud,leaves) => {
    const T = a ? 1 - Nt.smoothstep(f, 12, 27) : 0,
      m = T > 0;
    ((s.visible = !m),
      s.material.color.set(13233136).multiplyScalar(1 - 0.91 * _),
      a &&
        ((a.visible = m),
        (a.material.uniforms.cloud.value = cloud ?? (phase==="clear" ? 0 : 1), a.material.uniforms.seconds.value = h),
        (a.material.uniforms.detail.value = T)),
      (c.visible = f < 34 && (leaves ?? Number(phase==="before")) > .01),
      c.visible &&
        (u.forEach(({ x: p, z: S, size: b, phase: M }, C) => {
          const R = p + 0.072 * Math.cos(h * 0.52 + M),
            g = S + 0.055 * Math.sin(h * 0.45 + M),
            { height: y, dx: D, dz: P } = Dd(R, g, h);
          (d.position.set(R, 0.148 + (y - 0.14) * T, g),
            d.rotation.set(
              -P * T,
              M + 0.16 * Math.sin(h * 0.3 + M),
              D * T,
              "ZXY",
            ),
            d.scale.setScalar(b*(leaves??1)),
            d.updateMatrix(),
            c.setMatrixAt(C, d.matrix));
        }),
        (c.instanceMatrix.needsUpdate = !0)));
  };
}
const ss = [
    [12, 24, 50, 0, 12, 5, 0.28],
    [5.7, 4.35, 23, 0, 4.2, 0, 0],
    [2.5, 3, 16, 1, 2.8, 1, 0],
    [-8, 78, 63, 0, 5, 16, 1],
    [4, 65, 71, 5, 5, 15, 1],
    [35, 85, 93, 24, 5, 14, 1.28],
    [12, 43, 50, 5, 4, 13, 0.58],
    [-6.2, 2.1, 24, 0.6, 1.55, 13.6, 0],
    [4, 5.1, -11.9, 0.5, 0.34, -19.65, 0],
    [2.85, 2.15, -14.76, 1.34, 0.24, -20.5, 0],
    [1.7, 2.95, -13.6, 1.05, 0.3, -20.26, 0],
    [3.7, 1.25, -11.55, 3, 0.44, -14.45, 0],
    [10, 110, 104, 5, 7, 8, 1.2],
  ].map(([i, e, t, n, r, s, a]) => {
    const o = new O(i, e, t),
      c = new O(n, r, s);
    return { eye: o, look: c, wide: a, distance: o.distanceTo(c) };
  }),
  bs = Nt.smoothstep;
function Ia(i, e, t) {
  const n = e <= 760 && t > 560,
    r = Math.max(1, ((n ? 0.47 : 1.23) * t) / e),
    s = (n ? 40 : 37) * r,
    a = (n ? 28 : 20.2) * r,
    o = bs(i, 0, 0.86),
    c = s * Math.pow(a / s, o),
    l = (s - c) / (s - a),
    u = new O(
      Nt.lerp(10.906, 4.6, l),
      Nt.lerp(2.01 + 0.403 * s, (n ? 10.2 : 4.8) + (r - 1) * 11, l),
      c,
    ),
    d = new O(
      Nt.lerp(n ? 0.64 : 1.6, n ? -0.2 : 1.48, o),
      Nt.lerp(6.56, 4.05, o),
      -3.55 * (1 - o),
    );
  return { eye: u, look: d, phone: n, wide: 0.28 * (1 - o) };
}
function Ud(i) {
  return 0.12 + 0.48 * (i - 12) * bs(i, 12, 30);
}
function mo(i, e, t) {
  if (i <= 1) return Ia(i, e, t);
  if (i < 2) {
    const m = Ia(1, e, t),
      p = mo(2, e, t),
      S = bs(i, 1, 2);
    return { ...m, eye: m.eye.lerp(p.eye, S), look: m.look.lerp(p.look, S) };
  }
  const n = Math.min(ss.length - 2, Math.floor(i)),
    r = ss[n],
    s = ss[n + 1],
    a = Nt.smoothstep(i, n, n + 1),
    o = s.distance / r.distance,
    c = Math.abs(1 - o) < 0.001 ? a : (Math.pow(o, a) - 1) / (o - 1),
    l = r.eye.clone().lerp(s.eye, c),
    u = r.look.clone().lerp(s.look, c),
    d = Nt.lerp(r.wide, s.wide, a),
    h = e <= 760 && t > 560,
    f = e / t,
    _ = h
      ? Math.max(1, (0.55 + 0.24 * d) / f)
      : Math.max(1, (1.16 + 0.46 * d) / f);
  if (n === 7) {
    const m = Math.sin(Math.PI * a);
    ((l.z -= 4.1 * m * m + 5.6 * a * m), (u.z -= 7 * m * m + 5.6 * a * m));
    const p = Math.atan2(
        r.eye.y - r.look.y,
        Math.hypot(r.eye.x - r.look.x, r.eye.z - r.look.z),
      ),
      S = Math.atan2(
        s.eye.y - s.look.y,
        Math.hypot(s.eye.x - s.look.x, s.eye.z - s.look.z),
      );
    l.y =
      u.y +
      Math.hypot(l.x - u.x, l.z - u.z) * Math.tan(Nt.lerp(p, S, a) + 0.85 * m);
  }
  if (n === 11) {
    ((l.z = Nt.lerp(r.eye.z, s.eye.z, Math.pow(c, 1.88))),
      (l.y += Math.sin(c * Math.PI) * 6));
    const m = 3.8 * Math.sin(a * Math.PI) ** 2;
    ((l.z -= m), (u.z -= m * 1.62));
  }
  const T = n >= 6 ? Nt.smoothstep(l.y, 8, 38) : 1;
  return (
    l
      .sub(u)
      .multiplyScalar(1 + (_ - 1) * T)
      .add(u),
    l.z > 26 && (l.z = 26 + (l.z - 26) * Nt.smoothstep(l.y, 9, 23)),
    { eye: l, look: u, phone: h, wide: d }
  );
}
const Rr = new xs([
  new O(28, 0, 14.5),
  new O(17, 0, 14.35),
  new O(7, 0, 13.8),
  new O(0.5, 0, 13.62),
]);
Rr.arcLengthDivisions = 1200;
const ls = Rr.getLength(),
  go = 2.9,
  wr = Math.sqrt((2 * ls) / go),
  cs = 0.355;
function Fd(i) {
  const e = wr - Nt.clamp(i, 0, wr),
    t = ls - 0.5 * go * e ** 2,
    n = Nt.clamp(t / ls, 0, 1),
    r = Rr.getTangentAt(n);
  return {
    position: Rr.getPointAt(n),
    yaw: Math.atan2(-r.z, r.x),
    roll: -t / cs,
    pitch: -0.009 * Nt.smoothstep(e, 0, 0.5),
    stopped: e === 0,
  };
}
function Od() {
  let i;
  return (e, t, n = !1) => {
    const r = Nt.smoothstep(e, 6.45, 6.77) * (1 - Nt.smoothstep(e, 7.18, 7.45));
    return r <= 0.001
      ? ((i = void 0), null)
      : (i ?? (i = t - wr + (e > 7 || n ? 0 : 2.9)),
        { opacity: r, pose: Fd(n ? wr : t - i) });
  };
}
const qt = (...i) => new O(...i);
async function Bd(i) {
  const e = new Ld({
      canvas: i,
      antialias: !0,
      alpha: !1,
      powerPreference: "high-performance",
    }),
    t = new Zo(),
    n = new an(48, 1, 0.08, 1200);
  t.fog = new ds(5270643, 30, 100);
  let r = 533;
  const s = () => (r = (r * 16807) % 2147483647) / 2147483647,
    a = new Qa(),
    o = new Promise((E, A) => {
      ((a.onLoad = E), (a.onError = A));
    }),
    c = new Ll(a);
  function l(E) {
    const A = c.load("/" + E + ".webp");
    return ((A.colorSpace = Yt), (A.anisotropy = 4), A);
  }
  const u = l("sunset");
  t.background = u;
  const d = new Ul(16768940, 2.1);
  d.position.set(-28, 29, 20);
  const h = new Dl(14018047, 9734282, 1.18);
  (t.add(d, h),
    d.position.multiplyScalar(3),
    (d.castShadow = !0),
    Object.assign(d.shadow.camera, {
      left: -62,
      right: 62,
      top: 58,
      bottom: -58,
      near: 1,
      far: 205,
    }),
    d.shadow.camera.updateProjectionMatrix(),
    d.shadow.mapSize.set(2048, 2048),
    (d.shadow.normalBias = 0.035),
    (d.shadow.bias = -2e-4),
    (e.shadowMap.enabled = !0),
    (e.shadowMap.type = 1),
    (e.shadowMap.autoUpdate = !1),
    (e.shadowMap.needsUpdate = !0));
  const f = new yi(),
    _ = new Fn(),
    T = new Es(1, 12, 8),
    m = new Map(),
    p = new Rt(),
    S = (E) => new Dt({ color: E });
  function b(E, A, N, W, z, V, te, se, ge = 0, re = 0) {
    m.has(A) || m.set(A, new Map());
    const Te = m.get(A);
    (Te.has(E) || Te.set(E, []),
      p.position.set(N, W, z),
      p.scale.set(V, te, se),
      p.rotation.set(re, ge, 0, "YXZ"),
      p.updateMatrix(),
      Te.get(E).push(p.matrix.clone()));
  }
  const M = (...E) => b(f, ...E);
  function C(E) {
    const A = document.createElement("canvas");
    ((A.width = A.height = 256), E(A.getContext("2d")));
    const N = new al(A);
    return ((N.colorSpace = Yt), (N.anisotropy = 4), N);
  }
  const R = C((E) => {
      const A = E.createRadialGradient(128, 128, 0, 128, 128, 128);
      for (const [N, W] of [
        [0, "#fff"],
        [0.17, "#ffffff88"],
        [0.5, "#ffffff25"],
        [1, "#ffffff00"],
      ])
        A.addColorStop(N, W);
      ((E.fillStyle = A), E.fillRect(0, 0, 256, 256));
    }),
    g = new Dt({
      map: R,
      transparent: !0,
      depthWrite: !1,
      color: 16760165,
      blending: 2,
    }),
    y = S(16769448),
    D = 1976109,
    P = 13090480,
    G = new Dt({
      map: R,
      transparent: !0,
      depthWrite: !1,
      color: 134164,
      opacity: 0.93,
    }),
    F = (E, A, N, W, z, V = 0.045) =>
      b(_, E, A, V, N, W, z, 1, 0, -Math.PI / 2);
  function q(E, A, N, W = 16777215) {
    const z = l(E);
    return (
      (z.wrapS = z.wrapT = 1e3),
      z.repeat.set(A, N),
      new dn({ map: z, color: W, side: 2 })
    );
  }
  const I = q("grass", 191, 191, 12899764),
    Y = q("road", 49, 2, 10198951),
    J = q("roof", 2.5, 2, 10132906),
    X = q("concrete", 1, 1, 15131356),
    le = new Dt({ map: l("facades"), side: 2 }),
    K = new Dt({
      map: l("nature"),
      color: 12238520,
      alphaTest: 0.844,
      side: 2,
    }),
    ie = new Dt({ map: l("grove"), alphaTest: 0.5, side: 2, color: 7768453 }),
    ae = [
      [10, 0, 421, 885],
      [440, 0, 837, 885],
    ],
    be = [
      [6, 8, 770, 704],
      [786, 0, 1429, 710],
      [1450, 180, 2172, 676],
    ];
  function Ue(E, A, N) {
    const [W, z, V, te] = E,
      se = new Fn(),
      ge = se.attributes.uv;
    for (let re = 0; re < 4; re++)
      ge.setXY(
        re,
        (W + ge.getX(re) * (V - W)) / A,
        1 - (te - ge.getY(re) * (te - z)) / N,
      );
    return se;
  }
  const j = new Dt({
      map: l("crown"),
      color: 660515,
      transparent: !0,
      depthWrite: !1,
      opacity: 0.23,
    }),
    Me = Ue([7, 6, 665, 606], 1262, 1246);
  function ye(E, A, N, W) {
    b(Me, j, E, W, A, N, N * 0.84, 1, 0.55, -Math.PI / 2);
  }
  const De = be.map((E) => Ue(E, 2172, 724)),
    Se = ae.map((E) => Ue(E, 1774, 887)),
    Oe = new Dt({
      map: l("crown"),
      transparent: !0,
      alphaTest: 0.01,
      color: 9546141,
      side: 2,
    }),
    _t = [
      [6, 5, 668, 610],
      [684, 8, 1254, 598],
      [5, 625, 626, 1240],
      [645, 625, 1258, 1241],
    ].map(([E, A, N, W]) => {
      const z = new Fn(1, 1, 10, 10),
        { position: V, uv: te } = z.attributes;
      for (let se = 0; se < V.count; se++) {
        const ge = te.getX(se),
          re = te.getY(se);
        (V.setZ(
          se,
          0.25 * Math.max(0, 1 - 4 * ((ge - 0.5) ** 2 + (re - 0.5) ** 2)),
        ),
          te.setXY(
            se,
            (E + ge * (N - E)) / 1262,
            1 - (W - re * (W - A)) / 1246,
          ));
      }
      return z;
    });
  let Ie = 719;
  const Ge = () => (Ie = (Ie * 48271) % 2147483647) / 2147483647,
    at = new pn(0.61, 1, 1, 8),
    Ye = new dn({ map: l("cedar"), color: 7364688 }),
    bt = [
      [12, 9, 744, 498],
      [751, 5, 1528, 496],
      [10, 516, 742, 1014],
      [754, 510, 1524, 1019],
    ].map((E) => Ue(E, 1536, 1024)),
    xt = l("branches"),
    Pt = [8358776, 11252893, 14010013].map(
      (E) => new Dt({ map: xt, alphaTest: 0.48, side: 2, color: E }),
    ),
    mt = qt(0, 1, 0);
  function Ht(E, A, N) {
    const W = A.clone().sub(E),
      z = E.clone().lerp(A, 0.5);
    (b(at, Ye, z.x, z.y, z.z, N, W.length() + 0.035, N),
      p.quaternion.setFromUnitVectors(mt, W.normalize()),
      p.updateMatrix(),
      m.get(Ye).get(at).at(-1).copy(p.matrix));
  }
  function vt(E, A, N, W) {
    const z = qt(E, 0, A),
      V = qt(E + N * (Ge() - 0.5) * 0.041, N * (0.21 + 0.08 * Ge()), A),
      te = N * (W % 2 ? 0.34 : 0.43);
    Ht(z, V, N * 0.025);
    const se = Ge() * Math.PI * 2;
    for (let ge = 0; ge < 12; ge++) {
      const re = ge * 2.39996 + se,
        Te = ge / 12,
        $e = te * (0.78 + 0.35 * Ge()) * Math.sqrt(1 - Te),
        Ve = E + Math.cos(re) * $e,
        ke = A + Math.sin(re) * $e,
        Le = N * (0.49 + 0.4 * Te + 0.09 * (Ge() - 0.5)),
        _e = qt(
          E + (Ve - E) * (0.36 + 0.3 * Ge()),
          Le * (0.52 + 0.31 * Ge()),
          A + (ke - A) * 0.43,
        ),
        Qe = qt(Ve, Le, ke);
      (Ht(V.clone().lerp(z, Ge() * 0.21), _e, N * (0.008 + 0.006 * Ge())),
        Ht(_e, Qe, N * 0.006));
      for (let Ce = 0; Ce < 4; Ce++) {
        const ht = re + Ce * 1.61,
          nt = te * (0.84 + 0.44 * Ge()),
          kt = Ve + Math.sin(ht) * te * 0.21,
          It = ke + Math.cos(ht) * te * 0.24,
          en = Le + (Ge() - 0.5) * N * 0.126,
          qe = Te < 0.29 || Ce === 0 ? 0 : Te > 0.67 && Ce > 1 ? 2 : 1;
        b(
          bt[Math.floor(4 * Ge())],
          Pt[qe],
          kt,
          en,
          It,
          nt,
          nt * 0.78,
          1,
          Ce === 0 ? re : (Ce - 2) * 1.06 + Ge() * 0.45,
          Ce === 0 ? -1.3 : -0.45 + Ge() * 0.71,
        );
      }
    }
  }
  function yt(E, A, N, W) {
    if (
      (Math.abs(E) < 70 && A < 12 && A >= -36) ||
      (Math.abs(E) < 21 && A > 23 && A < 32)
    ) {
      (vt(E, A, N * (0.88 + 0.16 * Ge()), W),
        F(G, E + 1, A - 0.5, N * 1.55, N * 1.25, 0.071),
        F(G, E, A, N * 0.57, N * 0.35, 0.074));
      return;
    }
    const z = W > 1,
      V = N * (z ? 0.46 : W === 0 ? 1.1 : 0.92),
      te = z ? Se[W - 2] : De[W];
    for (const se of z ? [0, 1.55] : [0])
      b(te, z ? ie : K, E, N * 0.5 - 0.06, A, V, N, 1, se + 0.04);
    (b(_t[W], Oe, E, N * 0.725, A, V, V, N, 0, -Math.PI / 2),
      F(G, E + 1.4, A - 1, V * 1.9, V * 1.4, 0.071),
      F(G, E, A, V * 0.68, V * 0.42, 0.074));
  }
  function Gt(E, A, N) {
    for (const W of [0]) b(De[2], K, E, N * 0.31, A, N, N * 0.71, 1, W);
    F(G, E, A, N * 2, N * 1.4, 0.075);
  }
  (F(I, 0, 0, 920, 920, 0), F(Y, 0, 16, 238, 8, 0.04));
  for (let E = 0; E < 380; E++) {
    const A = E * 2.4,
      N = 54 + s() * 46,
      W = N * Math.cos(A),
      z = 16 + N * Math.sin(A);
    Math.abs(z - 16) > 9 &&
      (W < 44 || W > 79 || z > 27 || z < -18) &&
      yt(W, z, 7 + s() * 12, E % 4);
  }
  function ut(E, A, N, W) {
    const z = new Bt();
    (z.setAttribute("position", new tt(N.flat(), 3)),
      z.setAttribute(
        "uv",
        new tt(
          (
            W || [
              [0, 0],
              [1, 0],
              [1, 1],
              [0, 1],
            ]
          ).flat(),
          2,
        ),
      ),
      z.setIndex(N.length === 3 ? [0, 1, 2] : [0, 1, 2, 0, 2, 3]),
      z.computeVertexNormals(),
      A === J &&
        z.attributes.normal.getY(0) < 0 &&
        (z.setIndex([0, 2, 1, 0, 3, 2]), z.computeVertexNormals()));
    const V = new dt(z, A);
    return ((V.castShadow = V.receiveShadow = !0), E.add(V), V);
  }
  function B(E, A, N, W, z, V, te, se) {
    const ge = new dt(f, typeof A == "number" ? new dn({ color: A }) : A);
    return (
      ge.position.set(N, W, z),
      ge.scale.set(V, te, se),
      (ge.castShadow = ge.receiveShadow = !0),
      E.add(ge),
      ge
    );
  }
  const Vt = [
      [17, 521, 240, 155, 169, 366, 110, 370, 15196375],
      [641, 521, 247, 790, 164, 1011, 167, 1014, 10249286],
      [7, 1146, 850, 158, 773, 378, 752, 379, 9343356],
      [637, 1146, 860, 0, 0, 1070, 712, 992, 4279383],
    ],
    ft = Ue([315, 237, 420, 314], 1254, 1254),
    ct = new Dt({ map: l("garden"), alphaTest: 0.43, side: 2 }),
    ve = [
      [3, 5, 498, 430],
      [502, 9, 1019, 424],
      [1020, 145, 1534, 380],
      [4, 470, 486, 993],
      [522, 572, 1080, 976],
      [1104, 418, 1534, 997],
    ].map((E) => Ue(E, 1536, 1024));
  function it(E, A, N, W, z = 0) {
    const V = W * [1.15, 1.21, 2.15, 0.96, 1.44, 0.75][E];
    (b(ve[E], ct, A, W * 0.49, N, V, W, 1, z),
      F(G, A + 0.11, N - 0.05, V * 1.8, V * 0.98, 0.078));
  }
  const Ne = new dn({ color: 5256486, map: l("cedar") }),
    Be = new gi(1, 32);
  function w(E, A, N, W) {
    b(Be, Ne, E, 0.034, A, N, W, 1, 0, -Math.PI / 2);
  }
  const x = new pn(0.13, 0.13, 0.47, 16, 1, !1, 0, Math.PI),
    H = new dt(_, new Dt({ map: l("woods"), fog: !1 }));
  t.add(H);
  const oe = new dn({ color: 4474441, side: 2 }),
    ne = new dn({ color: 14800316, side: 2 });
  function fe(E, A, N, W, z, V) {
    const te = W - z,
      se = [A, W, 0],
      ge = [N, W, 0],
      re = [N, te, V],
      Te = [A, te, V],
      $e = ([Qe, Ce, ht]) => [Qe, Ce - 0.12, ht],
      [Ve, ke, Le, _e] = [se, ge, re, Te].map($e);
    return (
      ut(
        E,
        J,
        [se, ge, re, Te],
        [
          [0, 0],
          [0.56, 0],
          [0.56, 0.19],
          [0, 0.19],
        ],
      ),
      ut(E, oe, [Te, re, Le, _e]),
      ut(E, oe, [se, Te, _e, Ve]),
      ut(E, oe, [re, ge, ke, Le]),
      ut(E, ne, [Ve, ke, Le, _e]),
      te - 0.12
    );
  }
  function he(E, A, N, W = !1) {
    const [z, V, te, se, ge, re, Te, $e, Ve] = Vt[N],
      ke = W ? -1 : 1,
      Le = new Tn();
    (Le.position.set(E, 0.1, A), (Le.rotation.y = W ? Math.PI : 0), t.add(Le));
    const _e = 14.4,
      Qe = _e / 590,
      Ce = (V - te) * 0.021,
      ht = (Ae) => (Ae - z) * Qe - _e / 2,
      nt = (Ae) => (V - Ae) * 0.021,
      kt = (Ae, Et, Zt, Xt, un) =>
        ut(
          Le,
          le,
          [
            [ht(Ae), nt(Xt) - 0.017, un],
            [ht(Et), nt(Xt) - 0.017, un],
            [ht(Et), nt(Zt) + 0.025, un],
            [ht(Ae), nt(Zt) + 0.025, un],
          ],
          [
            [Ae, Xt],
            [Et, Xt],
            [Et, Zt],
            [Ae, Zt],
          ].map(([$i, Qi]) => [$i / 1254, 1 - Qi / 1254]),
        );
    B(Le, Ve, 0, Ce / 2, -4.9, _e, Ce, 9.8);
    const It = z + 278,
      en = se ? nt(V - 190) : Ce;
    (B(Le, Ve, ht(z + 139), en / 2, 0.96, 278 * Qe, en, 1.92),
      B(Le, P, 0, 0.016, -3.6, 14.48, 0.25, 11.4),
      kt(z + 2, It, se ? V - 190 : te, V - 2, 1.94),
      se && kt(z + 2, It, te, V - 190, 0.04),
      kt(It, z + 587, te, V - 1, 0.025));
    for (const Ae of [-1, 1])
      for (let Et = 0; Et < 2; Et++)
        for (const Zt of [1.75, Ce - 1.29]) {
          const Xt = new dt(ft, le);
          ((Xt.rotation.y = (Ae * Math.PI) / 2),
            Xt.position.set(Ae * 7.21, Zt, -2.7 - 4 * Et),
            Xt.scale.set(1.46, 1.38, 1),
            Le.add(Xt));
        }
    const qe = Ce + 2.57;
    for (const Ae of [0.56, -10.25])
      (ut(Le, J, [
        [-7.46, Ce, Ae],
        [7.46, Ce, Ae],
        [7.46, qe, -4.2],
        [-7.46, qe, -4.2],
      ]),
        B(Le, 15329241, 0, Ce - 0.089, Ae, 14.95, 0.13, 0.12));
    for (const Ae of [-7.19, 7.19])
      ut(Le, new dn({ color: Ve, side: 2 }), [
        [Ae, Ce, -10.24],
        [Ae, Ce, 0.56],
        [Ae, qe, -4.2],
      ]);
    function Tt(Ae, Et, Zt, Xt, un) {
      const $i = Ae - Zt,
        Qi = Ae + Zt,
        Cn = [ht(Ae), nt(Et), un],
        Ci = [ht($i), nt(Xt), un],
        Pi = [ht(Qi), nt(Xt), un];
      (ut(
        Le,
        le,
        [Ci, Pi, Cn],
        [
          [$i, Xt],
          [Qi, Xt],
          [Ae, Et],
        ].map(([_n, Ls]) => [_n / 1254, 1 - Ls / 1254]),
      ),
        un > 2 &&
          ut(Le, ne, [Ci, Pi, [Pi[0], Pi[1], 1.94], [Ci[0], Ci[1], 1.94]]));
      for (const _n of [Ci, Pi]) {
        ut(Le, J, [_n, Cn, [Cn[0], Cn[1], -2.5], [_n[0], _n[1], -2.5]]);
        const Ds = Cn[0] - _n[0],
          Ns = Cn[1] - _n[1];
        B(
          Le,
          16773854,
          (Cn[0] + _n[0]) * 0.5,
          (Cn[1] + _n[1]) * 0.5,
          un + 0.04,
          Math.hypot(Ds, Ns) + 0.15,
          0.135,
          0.15,
        ).rotation.z = Math.atan2(Ns, Ds);
      }
    }
    se && Tt(se, ge, 141, V - 190, 2.28);
    const Wt = [108, 76, 95, 164][N];
    (Tt(re, Te, Wt, te, 0.685),
      B(Le, 15394263, ht(re), Ce + 0.08, 0.61, Wt * 2 * Qe, 0.25, 0.26),
      se || fe(Le, -7.3, -0.42, Ce + 0.19, 0.18, 2.35));
    const rt = ht($e),
      St = fe(Le, -0.415, 7.38, nt(V - 191), 0.47, 2.36) + 0.1;
    for (const Ae of [-0.12, rt + 1.52, 6.86])
      (B(Le, 16248285, Ae, St / 2, 1.98, 0.17, St, 0.17),
        B(Le, P, Ae, 0.36, 1.98, 0.33, 0.72, 0.33));
    (B(Le, X, 3.38, 0.09, 1.08, 7.84, 0.18, 2.45),
      B(Le, X, rt, 0.015, 2.6, 2.35, 0.17, 0.63),
      B(Le, 5785920, -5.4, qe - 0.4, -6.3, 0.93, 2.35, 1.13),
      B(Le, D, -5.4, qe + 0.78, -6.3, 1.08, 0.14, 1.28));
    const et = (Ae) => A + ke * Ae,
      gt = (Ae) => E + ke * Ae,
      Hn = W ? A - 20 : 12 - A;
    F(G, E, et(-1), 35, 25, 0.058);
    for (let Ae = 0; Ae < 5; Ae++)
      F(G, gt(-6 + 3 * Ae), et(0.55), 10, 10, 0.092);
    F(G, gt(-0.29), et(Hn - 0.56), 1.65, 1.6, 0.11);
    for (let Ae = 0; Ae < 5; Ae++) {
      const Et = (Hn - 1.8) / 5;
      F(X, gt(-3.86), et(1.8 + (Ae + 0.5) * Et), 5.33, Et - 0.016, 0.085);
    }
    F(X, gt(rt), et((Hn + 1) / 2), 1.24, Hn - 4, 0.081);
    for (let Ae = 0; Ae < 14; Ae++)
      F(X, gt(Ae * 1.71 - 11.12), et(Hn - 2.1), 1.698, 1.36, 0.091);
    for (const [Ae, Et] of [
      [-9.27, 5.46],
      [5.41, 13.18],
    ])
      M(12500145, gt(Ae), 0.065, et(Hn), Et, 0.13, 0.22);
    const ei = gt(-0.29),
      ti = et(Hn - 0.58);
    (M(4798245, ei, 0.57, ti, 0.113, 1.14, 0.113),
      M(D, ei, 1.15, ti, 0.26, 0.19, 0.47),
      b(x, D, ei, 1.22, ti, 1, 1, 1, 0, Math.PI / 2),
      M(12992041, ei + 0.148, 1.23, ti, 0.035, 0.13, 0.08));
    for (const Ae of [rt + 1.32, rt + 2.68, 6.7, -0.56])
      Gt(gt(Ae), et(2.8), 1.4 + s() * 0.55);
    (w(gt(5.65), et(3.3), 3.2, 1.42), w(gt(-8.42), et(3.6), 1.72, 2.02));
    for (let Ae = 0; Ae < 6; Ae++)
      (it(
        (Ae + N) % 3,
        gt(3.11 + Ae * 0.94),
        et(3.8 + 0.22 * Math.sin(Ae)),
        0.61 + 0.16 * Math.cos(Ae + N),
      ),
        it(Ae % 2 ? 4 : 0, gt(-8.25 + Ae * 0.19), et(2.48 + Ae * 0.51), 0.81));
    (it(3, gt(7.6), et(3.69), 3.1 + N * 0.46),
      it(5, gt(-7.65), et(1.17), 3.05),
      ye(gt(-7.6), et(5.6), 10, 0.107),
      ye(gt(8.2), et(2.5), 8, 0.112),
      F(g, gt(rt), et(2.5), 8.1, 7.8, 0.21));
    for (const Ae of [-6.94, -0.52, rt + 1.52]) {
      const Et = gt(Ae),
        Zt = et(Ae > 0 ? 2.135 : 2.075);
      (M(D, Et, 2.26, Zt, 0.165, 0.365, 0.13),
        M(y, Et, 2.26, Zt + ke * 0.085, 0.112, 0.24, 0.054),
        b(_, g, Et, 2.26, Zt + ke * 0.14, 3.25, 3.25, 1, W ? Math.PI : 0),
        F(g, Et, et(3.25), 5.2, 5.2, 0.129));
    }
    (it(0, ei - 0.46, ti, 0.53),
      it(N % 2 ? 1 : 4, ei + 0.49, ti, 0.47),
      yt(gt(-9.9), et(4), 8.6 + s() * 2, N % 2),
      yt(gt(9), et(-7), 11, (N % 2) + 2),
      yt(gt(E === 0 && !W ? -9 : -5), et(-13), 13, N % 2));
    for (let Ae = 0; Ae < 3; Ae++) Gt(gt(-7.7), et(2 + Ae * 1.3), 1.8);
  }
  (he(0, 0, 0),
    he(-24, -1, 1),
    he(24, 1.2, 2),
    he(0, 32, 3, !0),
    he(-24, 33, 2, !0),
    he(24, 32, 1, !0),
    he(62, 0, 3));
  for (const [E, A, N] of [
    [-38, -16, 13],
    [-29, -21, 16],
    [-18, -26, 12],
    [-13, -24, 11],
    [15, -24, 15],
    [22, -19, 14],
    [33, -15, 16],
    [41, -18, 9],
  ])
    vt(E, A, N, 1);
  for (let E = 0; E < 15; E++)
    yt(42 + s() * 5, -14 + s() * 21, 6 + s() * 6, E % 4);
  const $ = new pn(0.061, 0.089, 4.9, 12),
    Q = new pn(0.14, 0.19, 0.47, 12);
  for (let E = -3; E <= 3; E++) {
    const A = E % 2 ? 1 : -1,
      N = 12 + E * 24,
      W = 16 + A * 4.87;
    (b($, D, N, 2.45, W, 1, 1, 1),
      b(Q, D, N, 0.235, W, 1, 1, 1),
      M(D, N, 4.94, W - A * 0.52, 0.09, 0.085, 1.14),
      M(D, N, 4.86, W - A * 1.06, 0.4, 0.14, 0.8),
      M(y, N, 4.774, W - A * 1.06, 0.36, 0.045, 0.75),
      b(_, g, N, 4.78, W - A * 1.06, 4.2, 4.2, 1),
      F(g, N, W - A * 1.95, 15.8, 16.5, 0.115));
  }
  const de = q("cedar", 1.25, 1, 13351594),
    L = q("limestone", 3.5, 2.1, 15066335),
    ee = q("privet", 1, 1, 10400391),
    Z = q("limestone", 0.42, 0.24, 16447466),
    pe = 1204855,
    ue = new bl({ color: 12897999, specular: 16777215, shininess: 75 });
  for (let E = 0; E < 10; E++) {
    const A = E * 2 - 9;
    (M(de, A, 1.08, -25, 1.998, 2.16, 0.12),
      M(7950907, A - 1, 1.11, -24.88, 0.14, 2.22, 0.14),
      M(9855813, A, 2.18, -25, 2, 0.08, 0.16));
    for (let N = 0; N < 2; N++) {
      const W = A - 0.48 + N,
        z = 0.83 + s() * 0.56;
      (b(T, ee, W, z * 0.55, -24.13, 0.76, z * 0.61, 0.59),
        it(
          [4, 2, 0, 4, 1][(2 * E + N) % 5],
          W,
          -23.37,
          0.54 + s() * 0.33,
          0.23,
        ));
    }
    (it(5, A + s(), -26.12, 3.8 + s() * 3.9, 0.14),
      E % 3 === 1 && yt(A, -30, 9 + s() * 5, E % 2));
  }
  for (const E of [-1, 1])
    for (let A = 0; A < 8; A++) {
      const N = -10 - A * 2;
      (M(de, E * 10, 1.08, N, 2, 2.16, 0.13, Math.PI / 2),
        M(7950907, E * 9.87, 1.11, N + 0.94, 0.14, 2.22, 0.14),
        it(5, E * 9.12, N, 2.4 + s() * 2.4, -E * 1.04),
        it(A % 3, E * 8.36, N + 0.4, 1, -E * 1.04));
    }
  (it(3, 6.7, -22.8, 4.75, -0.19),
    it(3, -7.4, -22.4, 4.2, 0.4),
    M(L, -1, 0.04, -19, 12.3, 0.14, 7.95),
    ye(-5.9, -21.8, 8.5, 0.125),
    ye(5.2, -18.4, 7.2, 0.127));
  const me = Id(t, e, l("lagoon"), s);
  for (const E of [-1, 1]) {
    (M(pe, -1, 0.173, -19 + E * 2.7, 9.35, 0.128, 0.09),
      M(pe, -1 + E * 4.62, 0.173, -19, 0.1, 0.128, 5.36));
    for (let A = 0; A < 16; A++)
      M(Z, -5.65 + A * 0.62, 0.242, -19 + E * 2.82, 0.615, 0.105, 0.38);
    for (let A = 0; A < 9; A++)
      M(Z, -1 + E * 4.77, 0.242, -21.34 + A * 0.585, 0.38, 0.105, 0.58);
  }
  for (const E of [1.36, 1.93]) {
    const A = new xs([
        qt(E, 0.12, -22.18),
        qt(E, 0.81, -22.12),
        qt(E, 0.99, -21.92),
        qt(E, 0.98, -21.62),
        qt(E, 0.8, -21.39),
        qt(E, 0.119, -21.32),
      ]),
      N = new dt(new Ar(A, 32, 0.027, 10), ue);
    ((N.castShadow = !0),
      t.add(N),
      b(new pn(0.091, 0.104, 0.045, 20), ue, E, 0.13, -22.18, 1, 1, 1));
  }
  (M(ue, 1.645, 0.196, -21.32, 0.58, 0.04, 0.132),
    M(D, 1.645, 0.221, -21.32, 0.52, 0.02, 0.106));
  const Re = 16117727;
  for (const E of [-6.69, -5.04]) {
    (M(D, E, 0.295, -14.34, 1.04, 0.11, 2.28),
      M(Re, E, 0.405, -14.68, 1, 0.14, 1.54),
      M(D, E, 0.57, -13.61, 1.02, 0.11, 0.94, 0, -0.62),
      M(Re, E, 0.68, -13.65, 1, 0.13, 0.98, 0, -0.62),
      M(5535348, E, 0.497, -15.02, 1.035, 0.036, 0.57));
    for (const A of [-0.93, 0.93]) M(D, E, 0.14, -14.34 + A, 0.96, 0.28, 0.08);
  }
  const Xe = new ms(0.004, 0.067, 3);
  for (let E = 0; E < 1850; E++) {
    const A = 3 + (s() - 0.5) * 6.5,
      N = -13.46 + (s() - 0.5) * 3.04;
    Math.hypot(A - 3, N + 14.45) < 0.155 ||
      b(
        Xe,
        [6782001, 3492128, 9675846][E % 3],
        A,
        0.018,
        N,
        1,
        0.5 + 0.8 * s(),
        1,
        s() * 6,
        s() - 0.5,
      );
  }
  const ce = new pn(1, 1, 1, 36);
  (b(ce, 16251641, 3, 0.32, -14.45, 0.13, 0.65, 0.13),
    b(ce, S(7274442), 3, 0.59, -14.45, 0.136, 0.038, 0.136),
    b(ce, 1780788, 3, 0.675, -14.45, 0.134, 0.067, 0.134));
  const we = new dt(
    new Ss(0.32, 0.33, 64),
    new Dt({ transparent: !0, color: 9699295 }),
  );
  ((we.rotation.x = -Math.PI / 2),
    we.position.set(3, 0.026, -14.45),
    t.add(we));
  const He = S(16764291);
  for (let E = -4; E <= 4; E++)
    if (!(Math.abs(E) < 2)) {
      (F(Y, 0, E * 32 + 23, 304, 6, 0.04),
        F(X, 0, E * 32 + 19.4, 304, 1.1, 0.052));
      for (let A = -6; A <= 6; A++) {
        const N = A * 23,
          W = E * 32 + 11 + 1.35 * Math.sin(A * 21 + E);
        (F(X, N - 3, W + 6.1, 4.8, 5.8, 0.056),
          F(G, N + 2, W, 26, 19, 0.065),
          F(g, N - 3, W + 6.3, 11, 10, 0.09),
          yt(N + 8.5, W + 5, 7 + s() * 4, (A + E + 12) % 4),
          M(10263443, N, 2.6, W, 13, 5.2, 10));
        for (const z of [-1, 1])
          M(D, N, 6.4, W + z * 2.63, 13.7, 0.28, 6, 0, z * 0.44);
        for (let z = -2; z < 3; z++)
          M(He, N + 2.4 * z, 3.6, W + 5.02, 1.3, 1.45, 0.05);
      }
    }
  for (const [E, A] of m) {
    const N = typeof E == "number" ? new dn({ color: E }) : E;
    for (const [W, z] of A) {
      const V = new Xa(W, N, z.length);
      (z.forEach((te, se) => V.setMatrixAt(se, te)),
        (V.castShadow =
          W === f ||
          N === K ||
          N === ct ||
          N === ie ||
          N === Ye ||
          Pt.includes(N)),
        (V.receiveShadow = N.isMeshLambertMaterial),
        t.add(V));
    }
  }
  const xe = new Tn(),
    Ze = new Tn(),
    Mt = [];
  (xe.add(Ze), t.add(xe));
  const Qt = new Dt({ map: l("van"), side: 2 }),
    Kn = (E) => (E - 495) * 0.0076,
    Zn = (E) => (311 - E) * 0.0084,
    Zi = (E, A) => [E / 990, 1 - A / 660],
    Jn = [
      [83, 135, 100, 0.94],
      [93, 60, 102, 0.97],
      [108, 12, 112, 0.97],
      [117, 6, 122, 0.97],
      [651, 8, 650, 0.97],
      [674, 12, 673, 0.97],
      [707, 28, 707, 0.98],
      [738, 52, 738, 0.98],
      [816, 134, 820, 1],
      [855, 140, 853, 0.995],
      [903, 160, 907, 0.97],
      [912, 214, 915, 0.93],
    ],
    Ai = [251, 818];
  for (const E of [-1, 1]) {
    const A = (z, V, te = 1) => [Kn(z), Zn(V), te * E],
      N = (z, V, te, se) =>
        ut(
          Ze,
          Qt,
          [z, V, te, se].map((ge) => A(...ge)),
          [z, V, te, se].map((ge) => Zi(...ge)),
        );
    for (let z = 1; z < Jn.length; z++) {
      const [V, te] = Jn[z - 1],
        [se, ge] = Jn[z],
        re = Math.max(148, te),
        Te = Math.max(148, ge),
        $e = (Ve) => 0.98 - 0.16 * Math.max(0, (146 - Ve) / 146);
      (N([V, te, $e(te)], [se, ge, $e(ge)], [se, Te, 0.99], [V, re, 0.99]),
        N([V, re, 0.99], [se, Te, 0.99], [se, 215, 1], [V, 215, 1]),
        se <= 738 &&
          ut(Ze, new Dt({ color: 15198437, side: 2 }), [
            A(V, te, $e(te)),
            A(se, ge, $e(ge)),
            A(se, ge, 0),
            A(V, te, 0),
          ]));
    }
    const W = (z) => {
      const V = Math.min(...Ai.map((te) => Math.abs(z - te)));
      return 267 - Math.sqrt(Math.max(0, 55 ** 2 - V ** 2));
    };
    for (let z = 82; z < 914; z += 8)
      N([z, 214], [z + 8, 214], [z + 8, W(z + 8)], [z, W(z)]);
    (B(Ze, D, 2.02, 1.4, E * 1.089, 0.17, 0.063, 0.28),
      B(Ze, D, 2.05, 1.53, E * 1.22, 0.15, 0.35, 0.15),
      B(Ze, 11190982, 1.964, 1.53, E * 1.22, 0.012, 0.285, 0.115));
    for (const z of Ai) {
      const V = new Tn();
      V.position.set(Kn(z), 0.395, E * 0.91);
      const te = new dt(new pn(cs, cs, 0.235, 40), new dn({ color: 1448219 }));
      ((te.rotation.x = Math.PI / 2), V.add(te));
      const se = new gi(0.358, 48),
        ge = se.attributes.uv;
      for (let Te = 0; Te < ge.count; Te++)
        ge.setXY(
          Te,
          (z + (ge.getX(Te) - 0.5) * 91) / 990,
          1 - (263 - (ge.getY(Te) - 0.5) * 92) / 660,
        );
      const re = new dt(se, Qt);
      ((re.position.z = 0.12 * E), V.add(re), Mt.push(V), xe.add(V));
    }
  }
  function cn(E, A, N) {
    const W = ([V, te, se], ge) => [Kn(V), Zn(te), ge * se],
      z = ([, , V, te], se) => Zi(A + se * V * N, te);
    for (let V = 1; V < E.length; V++) {
      const te = E[V - 1],
        se = E[V];
      ut(
        Ze,
        Qt,
        [W(te, -1), W(te, 1), W(se, 1), W(se, -1)],
        [z(te, -1), z(te, 1), z(se, 1), z(se, -1)],
      );
    }
  }
  (cn(
    [
      [738, 52, 0.88, 369],
      [816, 134, 0.99, 458],
      [855, 140, 1, 473],
      [903, 160, 1, 497],
      [912, 214, 1, 549],
      [914, 267, 1, 611],
    ],
    279,
    138,
  ),
    cn(
      [
        [117, 6, 0.82, 322],
        [108, 12, 0.84, 336],
        [93, 60, 0.9, 388],
        [83, 135, 0.97, 456],
        [82, 267, 1, 601],
      ],
      700,
      135,
    ),
    B(Ze, 1383455, 0, 0.43, 0, 6.18, 0.16, 1.78));
  const $n = new Dt({
      map: C((E) => {
        const A = E.createRadialGradient(128, 128, 0, 128, 128, 128);
        (A.addColorStop(0, "#000"),
          A.addColorStop(0.53, "#000e"),
          A.addColorStop(1, "#0000"),
          (E.fillStyle = A),
          E.fillRect(0, 0, 256, 256));
      }),
      transparent: !0,
      depthWrite: !1,
      opacity: 0.96,
    }),
    Bn = new dt(_, $n);
  ((Bn.rotation.x = -Math.PI / 2),
    Bn.scale.set(10, 4.4, 1),
    (Bn.position.y = 0.057),
    xe.add(Bn));
  const bi = new Set();
  xe.traverse((E) => {
    E.isMesh &&
      ((E.castShadow = !1), (E.material.transparent = !0), bi.add(E.material));
  });
  const Qn = Od();
  function Ji(E, A, N) {
    const W = Qn(A, E, N);
    if (((xe.visible = !!W), !W)) return;
    const { pose: z, opacity: V } = W;
    for (const te of bi) te.opacity = V * (te === $n ? 0.96 : 1);
    (xe.position.copy(z.position),
      (xe.rotation.y = z.yaw),
      Mt.forEach((te) => (te.rotation.z = z.roll)),
      (Ze.rotation.z = z.pitch));
  }
  const Gn = [
      [0, 9.6, 0],
      [-24, 9, -1],
      [24, 9, 1],
      [24, 9, 32],
      [0, 9, 32],
      [-24, 9, 33],
      [62, 9, 0],
      ...[2,-2].flatMap(row => [-1,0,1,-2,2,-3,3].map(col => [col*23,8.8,row*32+11+1.35*Math.sin(col*21+row)])),
    ].map((E) => qt(...E)),
    zn = Gn.map((E) => {
      const A = new Tn(),
        N = new dt(new ys(0.98, 0.115, 8, 48), S(9633755)),
        W = new dt(new gi(0.85, 32), S(474422)),
        z = new dt(new gi(0.42, 24), S(13303786));
      z.position.z = 0.04;
      for (const V of [N, W, z])
        ((V.material.depthTest = !1),
          (V.material.transparent = !0),
          (V.renderOrder = 4));
      return (
        A.position.copy(E),
        (z.renderOrder = 5),
        A.add(N, W, z),
        t.add(A),
        A
      );
    }),
    wn = new dt(new Ms(1.18), S(16772537));
  t.add(wn);
  const Ri = [];
  function jn(E, A) {
    const N = E.clone().lerp(A, 0.5);
    N.y += 8;
    const W = new vs(E, N, A),
      z = new dt(
        new Ar(W, 44, 0.077, 5),
        new Dt({ color: 7864285, transparent: !0, opacity: 0.85 }),
      ),
      V = new dt(T, S(16515063));
    (t.add(z, V), Ri.push({ curve: W, line: z, packet: V }));
  }
  const wi = qt(0, 11, 16);
  for (let E = 0; E < Gn.length; E++) jn(Gn[E], wi);
  const gn = wn.clone();
  (gn.position.set(42, 17, 16),
    t.add(gn));
  const fullScreen=i.parentElement?.classList.contains("world") ?? true;
  let jt, Kt, v;
  function U() {
    ((jt = i.parentElement?.clientWidth || innerWidth),
      (Kt = i.parentElement?.clientHeight || innerHeight),
      (v = jt <= 760 && Kt > 560),
      e.setPixelRatio(
        Math.min(devicePixelRatio, 1.42, 1850 / Math.max(jt, Kt)),
      ),
      e.setSize(jt, Kt, !1),
      (u.repeat.x = Math.min(1, jt / Kt / 2.5)),
      (u.offset.x = 0.68 * (1 - u.repeat.x)));
  }
  (U(), addEventListener("resize", U));
  const k = Nt.smoothstep;
  return (
    await o,
    function (A, N, W, state) {
      let { eye: z, look: V, wide: te } = mo(A, jt, Kt);
      // Move directly from the selected group to the provider at the curb.
      if (state.arrival>0 && state.arrival<1) {
        const street=mo(7,jt,Kt), aerial=mo(4,jt,Kt), f=state.arrival;
        const d0=aerial.eye.distanceTo(aerial.look), d1=street.eye.distanceTo(street.look);
        const u=(1-Math.pow(d1/d0,f))/(1-d1/d0);
        z.copy(aerial.eye).lerp(street.eye,u);
        V.copy(aerial.look).lerp(street.look,u);
        te=aerial.wide*(1-f);
      }
      // The camera arcs away from the backyard before revealing the surrounding streets.
      if (state.rise>0) {
        const end=mo(12,jt,Kt), start=mo(10,jt,Kt), mix=state.rise;
        z.copy(start.eye).lerp(end.eye,mix); z.y+=Math.sin(mix*Math.PI)*22;
        V.copy(start.look).lerp(end.look,mix);te=end.wide*mix;
      }
      if (state.zoom>0) {
        z.sub(V).multiplyScalar(1+state.zoom*.84).add(V);
        V.x-=state.zoom*4;
      }
      (n.position.copy(z),
        n.lookAt(V),
        (n.fov = v ? 65 : 46),
        (n.near = Ud(z.y)),
        n.setViewOffset(jt, Kt, fullScreen ? (v ? 0 : -jt * .186) : (jt<=830 ? 0 : -jt*.215),
          fullScreen ? (v ? Kt*.18 : 0) : (jt<=830 ? Kt*.09 : 0), jt, Kt),
        n.updateMatrixWorld(),
        (H.visible = A < 1.5),
        H.scale.set(220, 73.33, 1),
        H.position.set(v ? -44 : -41, z.y - 6, -35));
      const se = V.distanceTo(z),
        ge = Math.asin((z.y - V.y) / se);
      ((u.repeat.y = 0.95),
        (u.offset.y =
          0.162 -
          0.95 *
            ((v ? 0.68 : 0.5) +
              Math.tan(ge) / (2 * Math.tan((n.fov * Math.PI) / 360)))),
        (Oe.opacity = k(ge, 0.4, 0.78)));
      const re = state.dusk;
      ((g.opacity = 0.09 + 0.91 * re),
        y.color.set(16770492).multiplyScalar(0.62 + 1.8 * re),
        (j.opacity = 0.23 * (1 - re)),
        He.color.set(6576721).lerp(new We(16764291), re),
        (t.backgroundIntensity = 0.92 - 0.74 * re),
        t.fog.color
          .set(2833227)
          .lerp(new We(5533303), k(ge, 0.3, 0.64))
          .lerp(new We(663606), re),
        (t.fog.near = se + te * 18 + 12 * (1 - k(ge, 0.32, 0.7))),
        (t.fog.far = t.fog.near + 48 + te * 24),
        (h.intensity = 1.78 - 1.25 * re),
        (d.intensity = 2.26 - 2.15 * re),
        le.color.setRGB(1 - 0.54 * re, 1 - 0.69 * re, 1 - 0.79 * re),
        ie.color.set(7768453).multiplyScalar(1 - 0.82 * re),
        K.color.set(12238520).multiplyScalar(1 - 0.82 * re),
        Oe.color.set(11319707).multiplyScalar(1 - 0.82 * re),
        ct.color.set(14013894).multiplyScalar(1 - 0.84 * re),
        Pt.forEach((_e, Qe) =>
          _e.color
            .set([8358776, 11252893, 14010013][Qe])
            .multiplyScalar(1 - 0.88 * re),
        ),
        me(N, se, re, state.water,state.cloud,state.leaves),
        (we.material.opacity =
          0),
        we.scale.setScalar(1 + 0.15 * Math.sin(N * 2.1)),
        Ji(N, A, W));
      const Ve=state.network, ke=v?1.65:1;
      const Le=Gn.map((_,index) => Ve*state.strength[index]);
      if (
        (zn.forEach((_e, Qe) => {
          ((_e.visible = Le[Qe] > 0.001),
            _e.quaternion.copy(n.quaternion),
            _e.scale.setScalar(Le[Qe] * ke * Math.min(1.72, se * 0.014)));
        }),
        Ri.forEach(({ line: _e, curve: Qe, packet: Ce }, ht) => {
          const nt = Ve * Le[ht]; _e.material.color.set(state.tint); zn[ht].children[0].material.color.set(state.tint);
          ((_e.visible = nt > 0.001), (_e.material.opacity = 0.88 * nt));
          const kt = (N * 0.19 + ht * 0.37) % 1,
            It = nt * k(kt, 0, 0.12) * (1 - k(kt, 0.52, 0.65));
          ((Ce.visible = It > 0.001),
            Ce.visible &&
              (Qe.getPoint(k(kt, 0, 0.65), Ce.position),
              Ce.scale.setScalar(0.35 * It * ke)));
        }),
        (wn.visible = Ve > 0.001),
        wn.position.copy(wi),
        (gn.visible = false),
        gn.scale.setScalar(Le[6] * ke),
        (gn.rotation.y = N * 0.55),
        wn.scale.setScalar(Ve * ke),
        (wn.rotation.y = N * 0.55),
        e.render(t, n),
        A < 0.93)
      )
        return [
          [1.3, 8.7, -3],
          [-24, 8.2, -4],
          [24, 8.4, -2],
        ].map((_e) => {
          const Qe = qt(..._e).project(n);
          return [((1 + Qe.x) * jt) / 2, ((1 - Qe.y) * Kt) / 2];
        });
      if(A>=8 && A<=10){
        const mark=qt(1.65,.14,-20.9).project(n);
        return {pool:[(1+mark.x)/2,(1-mark.y)/2]};
      }
    }
  );
}
export { Bd as world };
