import { useEffect, useRef } from "react";

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

function mix(c1, c2, t) {
  return `rgb(${Math.round(lerp(c1[0], c2[0], t))},${Math.round(
    lerp(c1[1], c2[1], t)
  )},${Math.round(lerp(c1[2], c2[2], t))})`;
}
function normalize(x, y, z) {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
}

/* ------------------------------------------------------------------ */
/* Bouquet geometry (local space, y grows downward, unit ~ px @900)     */
/* ------------------------------------------------------------------ */
const PAPER_TOP_Y = 10; // opening of the wrap
const PAPER_TIP_Y = 310; // gathered stems
const PAPER_TOP_R = 205;
const PAPER_TIP_R = 42;

const paperRadiusAtY = (y) => {
  const t = clamp((y - PAPER_TOP_Y) / (PAPER_TIP_Y - PAPER_TOP_Y), 0, 1);
  return PAPER_TIP_R + (PAPER_TOP_R - PAPER_TIP_R) * Math.pow(1 - t, 0.72);
};

const LIGHT = normalize(-0.5, 0.78, 0.6); // key light: upper-left, toward camera (y-up frame)
const LIGHT_H = normalize(-0.62, 0, 0.5);

/* Rose cluster: fluffy spherical blooms piled into a dome over the wrap */
const BLOOMS = [
  { x: 0, y: -190, z: 0, r: 95 },
  { x: -125, y: -120, z: 20, r: 80 },
  { x: 125, y: -120, z: -15, r: 80 },
  { x: -70, y: -105, z: -70, r: 70 },
  { x: 70, y: -100, z: 65, r: 70 },
  { x: -15, y: -140, z: 62, r: 72 },
  { x: 20, y: -148, z: -55, r: 72 },
  { x: -165, y: -30, z: 40, r: 62 },
  { x: 165, y: -32, z: -30, r: 62 },
  { x: 0, y: -58, z: 8, r: 88 },
];

const ROSE_DEEP = [116, 6, 24];
const ROSE_DEEP2 = [104, 4, 20];
const ROSE_BRIGHT = [255, 70, 84];
const ROSE_BRIGHT2 = [255, 52, 60];
const PAPER_DARK = [138, 146, 170];
const PAPER_BRIGHT = [255, 255, 255];
const GOLD_DEEP = [150, 104, 40];
const GOLD_BRIGHT = [255, 226, 150];

function newParticle(x, y, z, color, alpha, size) {
  // Swirl-in state: particles fly in on a wide orbit, then settle on target.
  return {
    x, y, z,
    c: color,
    a: alpha,
    s: size,
    ph: rnd(0, TAU), // float / twinkle phase
    // formation flight
    delay: rnd(0, 1250),
    sr: rnd(520, 950), // flight radius
    sa: rnd(0, TAU), // start angle on the orbit
    ss: rnd(0.6, 1.6) * (Math.random() < 0.5 ? -1 : 1), // orbit speed
    dy: rnd(-0.45, 0.45), // vertical component of the flight vector
    // per-frame cached projection
    sx: 0, sy: 0, w: 0, al: 0, zv: 0,
  };
}

function respinFlight(p) {
  p.delay = rnd(0, 1250);
  p.sr = rnd(520, 950);
  p.sa = rnd(0, TAU);
  p.ss = rnd(0.6, 1.6) * (Math.random() < 0.5 ? -1 : 1);
  p.dy = rnd(-0.45, 0.45);
}

function buildParticles() {
  const pts = [];

  /* --- 1. Roses: fibonacci-sphere point clouds, lit like petals ------- */
  for (const b of BLOOMS) {
    const count = Math.round(b.r * 3.1);
    const deep = Math.random() < 0.5 ? ROSE_DEEP : ROSE_DEEP2;
    const bright = Math.random() < 0.5 ? ROSE_BRIGHT : ROSE_BRIGHT2;
    const petalPhase = rnd(0, TAU);
    for (let i = 0; i < count; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / count); // 0..PI (y-up)
      const th = TAU * i * 0.61803398875;
      const sinPhi = Math.sin(phi);
      const nx = sinPhi * Math.cos(th);
      const ny = Math.cos(phi);
      const nz = sinPhi * Math.sin(th);
      const rr = b.r * rnd(0.97, 1.05);
      const x = b.x + nx * rr;
      const y = b.y - ny * rr; // canvas y is downward
      const z = b.z + nz * rr;
      let lightAmt = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2];
      lightAmt = clamp(lightAmt, 0, 1);
      // petal banding: concentric shading that reads as folded petals
      lightAmt = clamp(
        lightAmt * 0.8 + 0.18 * Math.sin(phi * 7 + petalPhase) + rnd(-0.05, 0.05),
        0,
        1
      );
      const c = mix(deep, bright, lightAmt);
      pts.push(newParticle(x, y, z, c, 0.9, rnd(1.2, 2.6)));
    }
  }

  /* --- 2. Translucent paper wrap: rings of white dithered dots -------- */
  const RINGS = 34;
  for (let i = 0; i < RINGS; i++) {
    const t = i / (RINGS - 1);
    const y = lerp(PAPER_TOP_Y, PAPER_TIP_Y, t);
    const r = paperRadiusAtY(y);
    const count = Math.max(16, Math.round(r / 2.1));
    const wrinkleSeed = rnd(0, TAU);
    for (let j = 0; j < count; j++) {
      const a = (j / count) * TAU + rnd(-0.03, 0.03) + t * 0.16; // spiral seam
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const rr = r * rnd(0.985, 1.015);
      const x = ca * rr;
      const z = sa * rr;
      const nDotL = ca * LIGHT_H[0] + sa * LIGHT_H[2];
      let lightAmt =
        0.26 +
        0.5 * Math.max(0, nDotL) +
        0.09 * Math.sin(a * 9 + t * 5 + wrinkleSeed) + // creases / wrinkles
        0.16 * Math.max(0, z / (r || 1)) + // camera-facing boost
        rnd(0, 0.07);
      lightAmt = clamp(lightAmt, 0, 1);
      const c = mix(PAPER_DARK, PAPER_BRIGHT, lightAmt);
      const alpha = (0.5 + 0.28 * lightAmt) * (1 - 0.3 * t); // fades near the tip
      pts.push(newParticle(x, y, z, c, alpha, rnd(1.1, 2.3)));
    }
  }

  /* --- 2b. Paper rim (opening edge) ---------------------------------- */
  for (let j = 0; j < 170; j++) {
    const a = (j / 170) * TAU;
    const rr = PAPER_TOP_R * rnd(0.99, 1.01);
    pts.push(
      newParticle(
        Math.cos(a) * rr,
        PAPER_TOP_Y + rnd(-2, 2),
        Math.sin(a) * rr,
        mix(PAPER_DARK, PAPER_BRIGHT, rnd(0.72, 1)),
        0.82,
        rnd(1.2, 2.2)
      )
    );
  }

  /* --- 3. Golden ribbon band around the wrap ------------------------- */
  const bandCenterY = 172;
  for (let y = bandCenterY - 16; y <= bandCenterY + 16; y += 4.5) {
    const r = paperRadiusAtY(y) + 3;
    const count = Math.max(30, Math.round(r * 1.7));
    for (let j = 0; j < count; j++) {
      const a = (j / count) * TAU + rnd(-0.02, 0.02);
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const nDotL = ca * LIGHT_H[0] + sa * LIGHT_H[2];
      const lightAmt = clamp(0.3 + 0.6 * Math.max(0, nDotL) + rnd(0, 0.1), 0, 1);
      pts.push(
        newParticle(
          ca * r,
          y + rnd(-1.5, 1.5),
          sa * r,
          mix(GOLD_DEEP, GOLD_BRIGHT, lightAmt),
          0.95,
          rnd(1.4, 2.6)
        )
      );
    }
  }

  /* --- 4. Bow: knot, two loops, two tails ----------------------------- */
  const bowZ = paperRadiusAtY(bandCenterY) + 8;
  // knot
  for (let i = 0; i < 70; i++) {
    const u = rnd(0, TAU);
    const v = Math.acos(rnd(-1, 1));
    const rr = rnd(4, 14);
    pts.push(
      newParticle(
        Math.sin(v) * Math.cos(u) * rr,
        bandCenterY + Math.cos(v) * rr * 0.8,
        bowZ + Math.sin(v) * Math.sin(u) * rr * 0.7,
        mix(GOLD_DEEP, GOLD_BRIGHT, rnd(0.5, 1)),
        0.95,
        rnd(1.3, 2.4)
      )
    );
  }
  // loops (two nested outlines each, drawn in the x-y plane facing camera)
  const loop = (cx, tiltDir) => {
    for (const scale of [1, 0.68]) {
      const rx = 46 * scale;
      const ry = 27 * scale;
      const n = Math.round(95 * scale);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        let lx = Math.cos(a) * rx;
        let ly = Math.sin(a) * ry;
        const rot = tiltDir * 0.5; // tilt each loop outward
        const x = cx + lx * Math.cos(rot) - ly * Math.sin(rot) * tiltDir;
        const y = bandCenterY + lx * Math.sin(rot) * tiltDir + ly * Math.cos(rot);
        pts.push(
          newParticle(
            x,
            y,
            bowZ + Math.sin(a) * 5 * scale,
            mix(GOLD_DEEP, GOLD_BRIGHT, rnd(0.35, 1)),
            0.95,
            rnd(1.3, 2.4)
          )
        );
      }
    }
  };
  loop(-62, -1);
  loop(62, 1);
  // tails
  for (const dir of [-1, 1]) {
    const len = 95;
    const n = 46;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const wob = Math.sin(t * 6 + dir) * 6;
      pts.push(
        newParticle(
          dir * (8 + t * 26) + wob * 0.4,
          bandCenterY + 14 + t * len,
          bowZ - t * 14,
          mix(GOLD_DEEP, GOLD_BRIGHT, rnd(0.3, 0.9) * (1 - 0.3 * t)),
          0.9,
          rnd(1.2, 2.2)
        )
      );
    }
  }

  return pts;
}

/* Starlight sparkles: twinkle around the finished bouquet ------------ */
function buildSparkles(particles) {
  const list = [];
  for (let i = 0; i < 150; i++) {
    const p = particles[(Math.random() * particles.length) | 0];
    list.push({
      x: p.x + rnd(-9, 9),
      y: p.y + rnd(-9, 9),
      z: p.z + rnd(-9, 9),
      ph: rnd(0, TAU),
      sp: rnd(1.5, 4),
      gold: Math.random() < 0.45,
      size: rnd(1.6, 3.4),
      // cached projection
      sx: 0, sy: 0,
    });
  }
  return list;
}

/* Background stars: slow-drifting white motes ------------------------ */
function buildStars() {
  const list = [];
  for (let i = 0; i < 230; i++) {
    list.push({
      x: Math.random(),
      y: Math.random(),
      s: rnd(0.7, 2),
      ph: rnd(0, TAU),
      sp: rnd(0.4, 1.6),
      drift: rnd(2, 9),
    });
  }
  return list;
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */
const FORM_MS = 3500; // bouquet fully assembles within ~3.5s
const SETTLE_MS = 2200; // per-particle flight duration
const SCENE_Y_SHIFT = -40; // recentre bouquet vertically

export default function RoseScene() {
  const canvasRef = useRef(null);
  const replayRef = useRef(() => {});

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    let W = 0;
    let H = 0;
    let dpr = 1;

    const particles = buildParticles();
    const sparkles = buildSparkles(particles);
    const stars = buildStars();

    let t0 = performance.now();

    const replay = () => {
      for (const p of particles) respinFlight(p);
      for (const s of sparkles) s.ph = rnd(0, TAU);
      t0 = performance.now();
    };
    replayRef.current = replay;

    /* --- pointer / touch: gentle orbit ------------------------------- */
    const rot = { yaw: 0, pitch: 0, yawT: 0, pitchT: 0 };
    const onPoint = (e) => {
      const cx = e.touches ? e.touches[0].clientX : e.clientX;
      const cy = e.touches ? e.touches[0].clientY : e.clientY;
      rot.yawT = clamp(((cx / W) - 0.5) * 1.1, -0.55, 0.55);
      rot.pitchT = clamp(((cy / H) - 0.5) * 0.7, -0.3, 0.3);
    };
    const onLeave = () => {
      rot.yawT = 0;
      rot.pitchT = 0;
    };
    window.addEventListener("pointermove", onPoint);
    window.addEventListener("touchmove", onPoint, { passive: true });
    window.addEventListener("pointerleave", onLeave);

    /* --- resize ------------------------------------------------------ */
    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    /* --- main loop ---------------------------------------------------- */
    let raf = 0;
    const frame = (now) => {
      const elapsed = now - t0;
      const globalP = clamp(elapsed / FORM_MS, 0, 1);
      const openEase = easeOutCubic(globalP);

      // eased interactive rotation + slow idle sway
      rot.yaw += (rot.yawT - rot.yaw) * 0.055;
      rot.pitch += (rot.pitchT - rot.pitch) * 0.055;
      const yaw = (1 - openEase) * 2.4 + Math.sin(now * 0.00025) * 0.07 + rot.yaw;
      const pitch = Math.sin(now * 0.00019) * 0.045 + rot.pitch;
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const cp = Math.cos(pitch);
      const sp = Math.sin(pitch);

      const S = (Math.min(W, H) / 830) * 1.12;
      const cx = W / 2;
      const cyy = H / 2;

      /* background */
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, W, H);

      // stars
      ctx.fillStyle = "#ffffff";
      for (const st of stars) {
        const tw = 0.25 + 0.75 * Math.max(0, Math.sin(now * 0.001 * st.sp + st.ph));
        ctx.globalAlpha = 0.14 + 0.5 * tw;
        const px = ((st.x * W) + Math.sin(now * 0.00008 + st.ph) * st.drift + W) % W;
        const py = ((st.y * H) + Math.cos(now * 0.00006 + st.ph) * st.drift * 0.6 + H) % H;
        ctx.fillRect(px, py, st.s, st.s);
      }

      // soft ambient glow behind the bouquet once it forms
      if (globalP > 0.05) {
        const g = ctx.createRadialGradient(cx, cyy - 120 * S, 10, cx, cyy - 120 * S, 420 * S);
        g.addColorStop(0, `rgba(255,40,64,${0.075 * openEase})`);
        g.addColorStop(0.55, `rgba(120,10,30,${0.04 * openEase})`);
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.globalAlpha = 1;
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }

      /* particles */
      for (const p of particles) {
        const pl = clamp((elapsed - p.delay) / SETTLE_MS, 0, 1);
        const e = easeOutCubic(pl);
        const sw = (1 - e) * p.sr;
        const ang = p.sa + now * 0.0012 * p.ss;
        const ox = Math.cos(ang) * sw;
        const oz = Math.sin(ang) * sw * 0.85;
        const oy = p.dy * sw * 0.5;
        const bob = e * Math.sin(now * 0.0011 + p.ph) * 7;

        const lx = p.x + ox;
        const ly = p.y + oy + bob + SCENE_Y_SHIFT;
        const lz = p.z + oz;

        // yaw around Y, then pitch around X
        const X1 = lx * cy - lz * sy;
        const Z1 = lx * sy + lz * cy;
        const Y2 = ly * cp - Z1 * sp;
        const Z2 = ly * sp + Z1 * cp;

        const persp = 900 / (900 + Z2);
        p.sx = cx + X1 * persp * S;
        p.sy = cyy + Y2 * persp * S;
        p.w = p.s * persp * (0.4 + 0.6 * e);
        p.al = p.a * (0.35 + 0.65 * persp) * (0.22 + 0.78 * e);
        p.zv = Z2;
      }
      particles.sort((a, b) => b.zv - a.zv);

      for (const p of particles) {
        ctx.globalAlpha = p.al;
        ctx.fillStyle = p.c;
        ctx.fillRect(p.sx, p.sy, p.w, p.w);
      }

      /* sparkles around the finished bouquet */
      if (globalP > 0.55) {
        const vis = clamp((globalP - 0.55) / 0.45, 0, 1);
        for (const s of sparkles) {
          const lx = s.x;
          const ly = s.y + SCENE_Y_SHIFT + Math.sin(now * 0.0013 + s.ph) * 6;
          const lz = s.z;
          const X1 = lx * cy - lz * sy;
          const Z1 = lx * sy + lz * cy;
          const Y2 = ly * cp - Z1 * sp;
          const Z2 = ly * sp + Z1 * cp;
          const persp = 900 / (900 + Z2);
          s.sx = cx + X1 * persp * S;
          s.sy = cyy + Y2 * persp * S;
          const tw = Math.max(0, Math.sin(now * 0.001 * s.sp + s.ph));
          const a = Math.pow(tw, 3) * vis;
          if (a < 0.02) continue;
          const arm = s.size * (0.6 + 1.6 * tw);
          ctx.globalAlpha = a;
          ctx.fillStyle = s.gold ? "#ffe9a8" : "#ffffff";
          ctx.fillRect(s.sx - arm, s.sy - 0.75, arm * 2, 1.5);
          ctx.fillRect(s.sx - 0.75, s.sy - arm, 1.5, arm * 2);
          ctx.globalAlpha = a * 0.9;
          ctx.fillRect(s.sx - 1, s.sy - 1, 2, 2);
        }
      }

      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPoint);
      window.removeEventListener("touchmove", onPoint);
      window.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <div className="scene">
      <canvas ref={canvasRef} aria-label="ช่อกุหลาบแสงดาว" />
      <button
        className="replay"
        onClick={() => replayRef.current()}
        aria-label="เล่นซ้ำ"
        title="เล่นซ้ำ"
      >
        ⟳ เล่นซ้ำ
      </button>
    </div>
  );
}
