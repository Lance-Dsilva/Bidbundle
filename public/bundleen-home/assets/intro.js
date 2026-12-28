const Pe = (e, t, n) => Math.max(t, Math.min(n, e)),
  C = (e, t, n) => e + (t - e) * n;
function h(e, t, n) {
  const o = Pe((e - t) / (n - t), 0, 1);
  return o * o * (3 - 2 * o);
}
function Qe(e, t, n) {
  const o = e <= 760 && t > 560,
    s = t <= 560,
    a = t <= 720 || o,
    i = h(n, 1.12, 1.94),
    l = h(n, 0.48, 0.86),
    b = h(n, 2.10, 2.88),
    m = o ? t * 0.61 : t,
    x = o ? 800 / 940 : 1672 / 941,
    k = 1 + 0.064 * h(n, 0.45, 1.22) + 0.17 * i,
    f = Math.max(e, m * x) * k,
    O = f / x,
    T = (e - f) * (o ? 0.44 : C(0.617, 0.7, h(e / t, 0.72, 1.3))),
    F = (m - O) * (o ? 0.49 : 0.45),
    te = T + f * (o ? 0.331 : 0.638),
    ne = F + O * 0.583,
    Y = a ? 502 : 624,
    _ = Math.min(
      o ? e * 0.76 : e * 0.4,
      ((o ? 0.575 : 0.766) * 320 * t) / Y,
      425,
    ),
    D = s ? Math.min((e * 0.4) / 320, (t - 110) / Y) : _ / 320,
    L = o ? e * 0.5 : e * 0.704,
    G = s ? t * .5 : t * (o ? 0.506 : 0.51);
  return {
    phone: o,
    compact: s,
    modelHeight: Y,
    enter: l,
    leave: b,
    lift: i,
    x: T,
    y: F,
    width: f,
    height: O,
    sourceX: te,
    sourceY: ne,
    scale: D,
    cx: L,
    cy: G,
    mugX: o ? 0.204 : 0.579,
  };
}
const ce = "Count me in for weekly pool care.";
function Ve(e) {
  const t = Math.min(ce.length, Math.floor(5 + Math.max(e, 0) / 48)),
    n =
      e < 1600
        ? "compose"
        : e < 1910
          ? "sent"
          : e < 2680
            ? "thinking"
            : "answered";
  return { phase: n, draft: n === "compose" ? ce.slice(0, t) : "", n: t };
}
const Je = (e) => e >= 0.86 && e <= 2.25;
function Ke(e) {
  const t = (u) => e.querySelector(u),
    n = t(".interior"),
    o = t("#kitchen"),
    s = t("#typing"),
    a = t(".cast"),
    i = t(".lead"),
    l = [...e.querySelectorAll(".neighbor")],
    b = t(".device-stage"),
    m = t(".handset"),
    x = t(".composer span"),
    k = t(".incoming"),
    f = t(".outgoing"),
    O = t("#steam"),
    T = t(".keys");
  ((f.textContent = ce),
    (t(".metal").innerHTML = Array.from(
      { length: 13 },
      (u, r) =>
        '<i style="transform:translateZ(' +
        (r - 12) +
        "px);inset:" +
        0.035 * (r - 6) ** 2 +
        'px"></i>',
    ).join("")),
    (T.innerHTML =
      ["QWERTYUIOP", "ASDFGHJKL", "↑ZXCVBNM⌫"]
        .map(
          (u) =>
            "<div>" +
            Array.from(u, (r) => "<span>" + r + "</span>").join("") +
            "</div>",
        )
        .join("") +
      "<div><span>123</span><span>space</span><span>return</span></div>"));
  const F = [...T.querySelectorAll("span")],
    te = F.map((u) => u.textContent),
    ne = [..."1234567890-/:;$&@?!↑.,+*#()⌫", "ABC", "space", "return"];
  let Y = !1;
  (e.addEventListener("pointermove", (u) => {
    b.hidden ||
      u.pointerType !== "mouse" ||
      (m.style.setProperty("--yaw", (u.clientX / innerWidth - 0.5) * 8 + "deg"),
      m.style.setProperty(
        "--pitch",
        (0.5 - u.clientY / innerHeight) * 5 + "deg",
      ));
  }),
    (t("#sunbeams").innerHTML = Array.from(
      { length: 20 },
      (u, r) =>
        '<i style="left:' +
        (((r * 31) % 47) + 51) +
        "%;top:" +
        (((r * 43) % 61) + 7) +
        "%;animation-delay:-" +
        r * 0.79 +
        's"></i>',
    ).join("")));
  let _, D, L, G;
  function Oe(u) {
    var w;
    const r = Ve(u);
    if (
      (D !== r.phase &&
        ((D = r.phase), (b.dataset.phase = D), (k.hidden = D !== "answered")),
      G !== r.n || x.textContent !== r.draft)
    ) {
      ((G = r.n),
        (x.textContent = r.draft),
        L == null || L.classList.remove("pressed"));
      const E = (w = r.draft.at(-1)) == null ? void 0 : w.toUpperCase(),
        v = !!E && /[0-9$?]/.test(E);
      (Y !== v &&
        ((Y = v), F.forEach((U, p) => (U.textContent = (Y ? ne : te)[p]))),
        (L = F.find((U) => U.textContent === (E === " " ? "space" : E))),
        L == null || L.classList.add("pressed"));
    }
  }
  function pe(u, r, w, E, v, U, p = 0) {
    ((u.style.opacity = U),
      (u.style.transform = "translate3d(" + r + "px," + w + "px,0)"),
      u.style.setProperty("--size", v + "px"));
    const y = u.querySelector("span");
    ((y.style.height = Math.hypot(E - w, p) + "px"),
      (y.style.transform = "rotate(" + Math.atan2(-p, E - w) + "rad)"));
  }
  return function (r, w, E, v, U) {
    if (
      (r < 1.42 && (_ = void 0),
      r >= 1.78 &&
        r <= 2.62 &&
        (_ ?? (_ = w), (r > 2 || E) && (_ = w - 3000)),
      r >= 1.24 && r < 2.62 && Oe(_ === void 0 ? 0 : w - _),
      !U ||
        ((a.hidden = r >= 1.58),
        (b.hidden = r <= 1.24 || r >= 2.62),
        (n.hidden = r <= 0.48 || r >= 2.88),
        r >= 2.88))
    )
      return;
    const p = innerWidth,
      y = innerHeight,
      {
        phone: Z,
        modelHeight: ye,
        enter: oe,
        leave: Te,
        lift: Q,
        x: Ye,
        y: _e,
        width: De,
        height: ge,
        sourceX: V,
        sourceY: re,
        scale: Ue,
        cx: Xe,
        cy: je,
        mugX: Fe,
      } = Qe(p, y, r),
      A = Pe(Math.min(y * 0.071, p * 0.12), 36, 72);
    if (!a.hidden) {
      const M = Math.max(p, y * 1.6);
      a.classList.toggle("matched", r === 0 && !!v && !E);
      const $ = (p - M) * (p >= 761 ? 0.68 : 0.5),
        J = Z ? Math.max(y, (p * 780) / 360) : M / 1.6,
        N =
          (v == null ? void 0 : v[0]) ??
          (Z
            ? [
                p * (0.52 + 0.084 * h(r, 0, 0.86)),
                y * 0.5 - J * (0.213 + 0.094 * h(r, 0, 0.86)),
              ]
            : [
                $ + M * (0.679 + 0.016 * h(r, 0, 0.86)),
                y * 0.5 - J * (0.055 + 0.183 * h(r, 0, 0.86)),
              ]),
        P = h(r, 0.26, 0.92),
        xe = Math.max(N[1] - A * 1.75, y * 0.112 + A * 0.56),
        $e = C(Math.max(N[1], xe + A * 0.72), re, P),
        ve = Math.max(Z ? A * 0.75 : p * 0.52, V - A * 0.77),
        Ie = C(N[0], ve, P),
        Re = C(xe, re - A * 1.33, P);
      (pe(
        i,
        Ie,
        Re,
        $e,
        A * (1 - 0.16 * P),
        1 - h(r, 1.24, 1.54),
        (V - ve) * P,
      ),
        l.forEach((Ne, se) => {
          const [ae, Me] = (v == null ? void 0 : v[se + 1]) ?? [
              $ + M * (se ? 1.124 : 0.308),
              y * 0.425,
            ],
            We = Z
              ? 0
              : (1 - h(r, 0, 0.28)) *
                h(ae / p, 0.05, 0.11) *
                (1 - h(ae / p, 0.94, 0.99));
          pe(
            Ne,
            ae,
            Math.min(Me - A * 2, y * (se ? 0.3 : 0.182)),
            Me,
            A * 0.64,
            We * 0.78,
          );
        }));
    }
    if (
      (n.hidden ||
        ((n.style.opacity = 1 - Te),
        (n.style.maskImage =
          oe < 1
            ? "linear-gradient(98deg, transparent " +
              (113 - 158 * oe) +
              "%, black " +
              (158 - 158 * oe) +
              "%)"
            : "none"),
        (o.style.width = De + "px"),
        (o.style.height = ge + "px"),
        (o.style.transform = "translate3d(" + Ye + "px," + _e + "px,0)"),
        (O.style.left = Fe * 100 + "%"),
        (s.style.opacity = h(r, 1.45, 1.86)),
        (s.style.transform = "scale(" + (1.04 + 0.08 * Q) + ")"),
        (n.style.filter =
          Q > 0
            ? "blur(" + Q * 7 + "px) brightness(" + (1 - Q * 0.44) + ")"
            : "none")),
      !b.hidden)
    ) {
      const M = h(r, 1.24, 1.94),
        $ = h(r, 2.05, 2.62),
        J = C(V, Xe, M),
        N = C(re, je, M) - $ * y * 0.088,
        P = C((ge * 0.126) / ye, Ue, M) * (1 - 0.18 * $);
      ((b.style.opacity = h(r, 1.24, 1.52) * (1 - h(r, 2.08, 2.56))),
        (m.style.transform =
          "translate3d(" +
          (J - 160) +
          "px," +
          (N - ye * 0.5) +
          "px,0) perspective(1500px) scale3d(" +
          [P, P, P].join(",") +
          ") rotateZ(" +
          C(-17, 1.8, M) +
          "deg) rotateY(" +
          (-68 + 60 * M + $ * 14) +
          "deg) rotateX(" +
          (9 - 6 * M) +
          "deg)"));
    }
  };
}
const d = (e) => document.querySelector(e),
  H = [...document.querySelectorAll("section")],
  q = matchMedia("(prefers-reduced-motion: reduce)");
let g;
d("#sound").onclick = async () => {
  if (g) g.state === "running" ? await g.suspend() : await g.resume();
  else {
    g = new AudioContext();
    for (const e of [146.83, 220, 293.66, 369.99]) {
      const t = g.createOscillator(),
        n = g.createGain(),
        o = g.createOscillator(),
        s = g.createGain();
      ((t.frequency.value = e),
        (o.frequency.value = e / 2600),
        (s.gain.value = 0.008),
        (n.gain.value = 0.009),
        o.connect(s).connect(n.gain),
        t.connect(n).connect(g.destination),
        t.start(),
        o.start());
    }
    await g.resume();
  }
  ((d("#sound").ariaPressed = g.state === "running"),
    (d("#sound span").textContent =
      g.state === "running" ? "Sound on" : "Sound off"));
};

const he = matchMedia("(max-width:760px) and (min-height:561px)");
const Ee = Array.from({ length: 4 }, () => {
  const e = document.createElement("div");
  return (d("#flight").append(e), e);
});
let Ae;
function Ce(e, t = !1) {
  const n = he.matches ? "/mobile/" : "/",
    o = !q.matches && !document.body.classList.contains("quiet") && e > 0.009 && e < 1;
  (t || o) &&
    !q.matches &&
    Ae !== n &&
    (Ee.forEach(
      (a, i) =>
        (a.style.backgroundImage = "url(" + n + "entry-" + i + ".webp)"),
    ),
    (Ae = n));
  const s = Math.min(47, Math.max(0, Math.round(e / 0.018) - 1));
  Ee.forEach((a, i) => {
    if (!o || i > Math.floor(s / 12)) {
      a.style.opacity = 0;
      return;
    }
    const l = Math.min(11, s - i * 12);
    ((a.style.backgroundPosition =
      ((l % 4) * 100) / 3 + "% " + Math.floor(l / 4) * 50 + "%"),
      (a.style.opacity = 1));
  });
}

export const introduction=Ke(document);export { Ce as flight };
