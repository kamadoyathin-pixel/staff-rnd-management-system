import { useEffect, useRef } from "react";

/**
 * ParticleLoader
 *
 * Props:
 *   message (string) - text shown below the animation. Default: "Loading..."
 *   variant (string) - optional. One of: "mark" | "ring" | "pixels" | "network"
 *
 *   mark     Your logo with drifting squares and a light sweep across the K.
 *   ring     Your logo inside a ring of squares that chase each other.
 *   pixels   A grid of rounded squares (the logo's motif) pulsing in a wave.
 *   network  A drifting research-collaboration network with a pulsing hub.
 *
 * To change the look app-wide without touching any other file,
 * edit DEFAULT_VARIANT below.
 *
 * Self-contained: styles are injected here, the logo is drawn as inline vector
 * shapes (no image file), no external dependencies.
 */

const DEFAULT_VARIANT = "mark";
const VARIANTS = ["mark", "ring", "pixels", "network"];

/* ------------------------------------------------------------------ */
/* Logo geometry (traced from the KCE logo, viewBox "100 45 900 770") */
/* ------------------------------------------------------------------ */
const LOGO_VIEWBOX = "100 45 900 770";
const LOGO_K_PATH =
  "M480 345Q480 298 527 298H607Q655 298 655 345V420Q655 445 678 445Q695 443 705 428L775 333Q805 290 840 290H895Q935 292 962 318Q982 340 962 345L860 478Q828 520 842 540Q860 570 878 595L975 725Q995 745 982 762Q965 785 925 785H835Q805 785 785 755L705 645Q692 625 675 625Q655 628 655 670V750Q655 797 607 797H527Q480 797 480 750V665Q480 615 527 615H595Q640 612 640 570V525Q640 480 595 478H525Q480 478 480 435Z";
const LOGO_SQUARES = [
  { x: 365, y: 55, c: "teal" },
  { x: 108, y: 316, c: "orange" },
  { x: 340, y: 476, c: "teal" },
];

let uidCounter = 0;
const nextUid = () => `plk${++uidCounter}`;

const CSS = `
.particle-loader.pl-root {
  --pl-orange: #c96627;
  --pl-teal: #2c5364;
  --pl-bg-from: #ffffff;
  --pl-bg-to: #ffffff;
  --pl-border: rgba(24, 48, 60, 0.10);
  --pl-shadow: 0 1px 2px rgba(16, 32, 44, 0.05), 0 14px 34px -14px rgba(16, 32, 44, 0.20);
  --pl-text: #34454e;
  --pl-track: rgba(44, 83, 100, 0.12);

  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  width: min(100%, 240px);
  margin: 0 auto;
  padding: 18px 20px 22px;
  border-radius: 16px;
  border: 1px solid var(--pl-border);
  background: linear-gradient(180deg, var(--pl-bg-from), var(--pl-bg-to));
  box-shadow: var(--pl-shadow);
  animation: pl-fade-in 320ms ease-out both;
}

@media (prefers-color-scheme: dark) {
  .particle-loader.pl-root {
    --pl-orange: #e0793a;
    --pl-teal: #5f9bb4;
    --pl-bg-from: #ffffff;
    --pl-bg-to: #ffffff;
    --pl-border: rgba(255, 255, 255, 0.08);
    --pl-shadow: 0 1px 2px rgba(0, 0, 0, 0.4), 0 14px 34px -14px rgba(0, 0, 0, 0.65);
    --pl-text: #c3d0d6;
    --pl-track: rgba(95, 155, 180, 0.18);
  }
}

.particle-loader.pl-root .pl-stage {
  position: relative;
  width: 100%;
  aspect-ratio: 13 / 7;
}

.particle-loader.pl-root .pl-stage--network {
  -webkit-mask-image: radial-gradient(ellipse at center, #000 52%, transparent 100%);
  mask-image: radial-gradient(ellipse at center, #000 52%, transparent 100%);
}

.particle-loader.pl-root .pl-canvas,
.particle-loader.pl-root .pl-svg {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
}

.particle-loader.pl-root .pl-message {
  margin: 0;
  padding: 0;
  max-width: 100%;
  font-family: inherit;
  font-size: 0.875rem;
  font-weight: 500;
  line-height: 1.4;
  letter-spacing: 0.01em;
  text-align: center;
  color: var(--pl-text);
  overflow-wrap: anywhere;
}

.particle-loader.pl-root .pl-bar {
  position: relative;
  width: 96px;
  height: 3px;
  border-radius: 999px;
  background: var(--pl-track);
  overflow: hidden;
}

.particle-loader.pl-root .pl-bar > span {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: 40%;
  border-radius: inherit;
  background: linear-gradient(90deg, var(--pl-teal), var(--pl-orange));
  animation: pl-slide 1.5s cubic-bezier(0.45, 0, 0.25, 1) infinite;
}

/* shared SVG helpers */
.particle-loader.pl-root .pl-fill-orange { fill: var(--pl-orange); }
.particle-loader.pl-root .pl-fill-teal   { fill: var(--pl-teal); }
.particle-loader.pl-root .pl-fb {
  transform-box: fill-box;
  transform-origin: center;
}

/* ---- variant: mark ---- */
.particle-loader.pl-root .pl-sat {
  animation: pl-drift 2.4s ease-in-out infinite;
}
.particle-loader.pl-root .pl-sat-1 { animation-delay: -0.8s; }
.particle-loader.pl-root .pl-sat-2 { animation-delay: -1.6s; }
.particle-loader.pl-root .pl-sheen {
  animation: pl-sweep 2.6s cubic-bezier(0.4, 0, 0.2, 1) infinite;
}
.particle-loader.pl-root .pl-k {
  animation: pl-breathe 2.6s ease-in-out infinite;
}

/* ---- variant: pixels ---- */
.particle-loader.pl-root .pl-cell {
  opacity: 0.2;
  animation: pl-wave 1.8s ease-in-out infinite;
}

/* ---- variant: ring ---- */
.particle-loader.pl-root .pl-chase {
  opacity: 0.18;
  animation: pl-chase 1.5s linear infinite;
}

@keyframes pl-slide {
  0%   { transform: translateX(-100%); }
  100% { transform: translateX(250%); }
}
@keyframes pl-fade-in {
  from { opacity: 0; }
  to   { opacity: 1; }
}
@keyframes pl-drift {
  0%, 100% { transform: translate(0, 0) scale(1);       opacity: 1; }
  50%      { transform: translate(-10px, 8px) scale(0.9); opacity: 0.55; }
}
@keyframes pl-sweep {
  0%   { transform: translateX(-340px); }
  60%, 100% { transform: translateX(1100px); }
}
@keyframes pl-breathe {
  0%, 100% { opacity: 1; }
  50%      { opacity: 0.88; }
}
@keyframes pl-wave {
  0%, 100% { opacity: 0.2; transform: scale(0.7); fill: var(--pl-teal); }
  40%      { opacity: 1;   transform: scale(1);   fill: var(--pl-orange); }
  70%      { opacity: 0.45; transform: scale(0.85); fill: var(--pl-teal); }
}
@keyframes pl-chase {
  0%   { opacity: 1;    fill: var(--pl-orange); }
  12%  { opacity: 0.85; fill: var(--pl-teal); }
  100% { opacity: 0.18; fill: var(--pl-teal); }
}

@media (prefers-reduced-motion: reduce) {
  .particle-loader.pl-root { animation: none; }
  .particle-loader.pl-root .pl-bar > span { animation: none; left: 30%; width: 40%; }
  .particle-loader.pl-root .pl-sat,
  .particle-loader.pl-root .pl-sheen,
  .particle-loader.pl-root .pl-k,
  .particle-loader.pl-root .pl-cell,
  .particle-loader.pl-root .pl-chase { animation: none; }
  .particle-loader.pl-root .pl-sheen { display: none; }
  .particle-loader.pl-root .pl-cell { opacity: 0.6; transform: scale(0.85); }
  .particle-loader.pl-root .pl-chase { opacity: 0.5; }
}
`;

/* ------------------------------------------------------------------ */
/* Variant: mark                                                       */
/* ------------------------------------------------------------------ */
function MarkVariant() {
  const idRef = useRef(null);
  if (!idRef.current) idRef.current = nextUid();
  const clipId = `${idRef.current}-clip`;
  const gradId = `${idRef.current}-grad`;

  return (
    <svg className="pl-svg" viewBox={LOGO_VIEWBOX} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <defs>
        <clipPath id={clipId}>
          <path d={LOGO_K_PATH} />
        </clipPath>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {LOGO_SQUARES.map((s, i) => (
        <g key={i} className={`pl-sat pl-sat-${i} pl-fb`}>
          <rect
            x={s.x}
            y={s.y}
            width="150"
            height="150"
            rx="34"
            className={s.c === "teal" ? "pl-fill-teal" : "pl-fill-orange"}
          />
        </g>
      ))}

      <path d={LOGO_K_PATH} className="pl-fill-orange pl-k" />
      <g clipPath={`url(#${clipId})`}>
        <rect className="pl-sheen" x="0" y="280" width="320" height="530" fill={`url(#${gradId})`} />
      </g>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Variant: ring                                                       */
/* ------------------------------------------------------------------ */
function RingVariant() {
  const COUNT = 12;
  const squares = Array.from({ length: COUNT }, (_, i) => i);
  return (
    <svg className="pl-svg" viewBox="0 0 160 160" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      {squares.map((i) => (
        <rect
          key={i}
          className="pl-chase pl-fill-teal"
          x="74"
          y="14"
          width="12"
          height="12"
          rx="3.5"
          transform={`rotate(${i * (360 / COUNT)} 80 80)`}
          style={{ animationDelay: `${-1.5 + (i * 1.5) / COUNT}s` }}
        />
      ))}
      <g transform="translate(80 80) scale(0.068) translate(-550 -427.5)">
        {LOGO_SQUARES.map((s, i) => (
          <rect
            key={i}
            x={s.x}
            y={s.y}
            width="150"
            height="150"
            rx="34"
            className={s.c === "teal" ? "pl-fill-teal" : "pl-fill-orange"}
          />
        ))}
        <path d={LOGO_K_PATH} className="pl-fill-orange" />
      </g>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Variant: pixels                                                     */
/* ------------------------------------------------------------------ */
function PixelsVariant() {
  const COLS = 9;
  const ROWS = 4;
  const SIZE = 22;
  const GAP = 8;
  const W = COLS * (SIZE + GAP) - GAP;
  const H = ROWS * (SIZE + GAP) - GAP;
  const cells = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      cells.push(
        <rect
          key={`${r}-${c}`}
          className="pl-cell pl-fb pl-fill-teal"
          x={c * (SIZE + GAP)}
          y={r * (SIZE + GAP)}
          width={SIZE}
          height={SIZE}
          rx="6"
          style={{ animationDelay: `${(c + r * 1.5) * 0.11}s` }}
        />
      );
    }
  }
  return (
    <svg
      className="pl-svg"
      viewBox={`-6 -6 ${W + 12} ${H + 12}`}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
    >
      {cells}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Variant: network (canvas)                                           */
/* ------------------------------------------------------------------ */
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

function NetworkVariant() {
  const stageRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const hasMatchMedia = typeof window.matchMedia === "function";
    const darkMQ = hasMatchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
    const motionMQ = hasMatchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

    const listen = (mq, fn) => {
      if (!mq) return () => { };
      if (mq.addEventListener) {
        mq.addEventListener("change", fn);
        return () => mq.removeEventListener("change", fn);
      }
      mq.addListener(fn);
      return () => mq.removeListener(fn);
    };

    const PULSE_PERIOD = 3400;
    const BASE = { dark: [127, 178, 201], light: [44, 83, 100] };
    const ACCENT = { dark: [224, 121, 58], light: [201, 102, 39] };

    let w = 0;
    let h = 0;
    let dpr = 1;
    let raf = 0;
    let last = 0;
    let time = 0;
    let running = false;
    let dark = !!(darkMQ && darkMQ.matches);
    let reduce = !!(motionMQ && motionMQ.matches);
    let nodes = [];

    const makeNode = (index) => {
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.12 + Math.random() * 0.2;
      return {
        x: 8 + Math.random() * Math.max(1, w - 16),
        y: 8 + Math.random() * Math.max(1, h - 16),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 1.3 + Math.random() * 1.3,
        accent: index % 8 === 0,
        phase: Math.random() * Math.PI * 2,
        hub: false,
      };
    };

    const syncNodes = () => {
      const target = clamp(Math.round((w * h) / 1500), 22, 48);
      if (!nodes.length) {
        nodes.push({ x: w / 2, y: h / 2, vx: 0, vy: 0, r: 3.4, accent: true, phase: 0, hub: true });
      }
      while (nodes.length < target) nodes.push(makeNode(nodes.length));
      if (nodes.length > target) nodes.length = target;
      nodes[0].x = w / 2;
      nodes[0].y = h / 2;
    };

    const rgba = (c, a) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;

    const render = () => {
      if (!w || !h) return;
      ctx.clearRect(0, 0, w, h);

      const base = dark ? BASE.dark : BASE.light;
      const accent = dark ? ACCENT.dark : ACCENT.light;
      const link = clamp(Math.min(w, h) * 0.42, 50, 90);
      const cx = w / 2;
      const cy = h / 2;
      const maxR = Math.hypot(w, h) / 2;
      const band = maxR * 0.2;

      let radius = -1;
      let fade = 0;
      if (!reduce) {
        const phase = (time % PULSE_PERIOD) / PULSE_PERIOD;
        radius = phase * maxR * 1.2;
        fade = Math.pow(1 - phase, 1.4);
      }

      if (radius > 0) {
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.strokeStyle = rgba(accent, 0.16 * fade);
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      const boostAt = (x, y) => {
        if (radius <= 0) return 0;
        const d = Math.abs(Math.hypot(x - cx, y - cy) - radius);
        return Math.max(0, 1 - d / band) * fade;
      };

      ctx.lineWidth = 1;
      for (let i = 0; i < nodes.length; i++) {
        const p = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const q = nodes[j];
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          if (dx > link || dx < -link || dy > link || dy < -link) continue;
          const dist = Math.hypot(dx, dy);
          if (dist >= link) continue;

          const t = 1 - dist / link;
          const boost = boostAt((p.x + q.x) / 2, (p.y + q.y) / 2);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          if (boost > 0.03) {
            ctx.strokeStyle = rgba(accent, Math.min(0.85, t * t * 0.3 + boost * (0.25 + 0.6 * t)));
          } else {
            ctx.strokeStyle = rgba(base, t * t * (dark ? 0.5 : 0.42));
          }
          ctx.stroke();
        }
      }

      for (let i = 0; i < nodes.length; i++) {
        const p = nodes[i];
        const boost = boostAt(p.x, p.y);
        const twinkle = reduce ? 1 : 1 + 0.12 * Math.sin(time / 700 + p.phase);
        const r = p.r * twinkle;

        if (p.hub) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, r + 6, 0, Math.PI * 2);
          ctx.fillStyle = rgba(accent, 0.1);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(p.x, p.y, r + 3.2, 0, Math.PI * 2);
          ctx.strokeStyle = rgba(accent, 0.45);
          ctx.lineWidth = 1;
          ctx.stroke();
        } else if (boost > 0.05) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, r + 2 + boost * 5, 0, Math.PI * 2);
          ctx.fillStyle = rgba(accent, boost * 0.22);
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        if (p.accent || boost > 0.25) {
          ctx.fillStyle = rgba(accent, p.hub ? 1 : 0.9);
        } else {
          ctx.fillStyle = rgba(base, dark ? 0.9 : 0.85);
        }
        ctx.fill();
      }
    };

    const step = (dt) => {
      const k = dt / 16.67;
      const m = 6;
      for (let i = 0; i < nodes.length; i++) {
        const p = nodes[i];
        if (p.hub) continue;
        p.x += p.vx * k;
        p.y += p.vy * k;
        if (p.x < m) { p.x = m; p.vx = Math.abs(p.vx); }
        else if (p.x > w - m) { p.x = w - m; p.vx = -Math.abs(p.vx); }
        if (p.y < m) { p.y = m; p.vy = Math.abs(p.vy); }
        else if (p.y > h - m) { p.y = h - m; p.vy = -Math.abs(p.vy); }
      }
    };

    const frame = (now) => {
      if (!running) return;
      const dt = Math.min(now - last, 50);
      last = now;
      time += dt;
      step(dt);
      render();
      raf = requestAnimationFrame(frame);
    };

    const start = () => {
      if (running || reduce || document.hidden) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };

    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    const resize = () => {
      const rect = stage.getBoundingClientRect();
      const nw = Math.max(1, Math.round(rect.width));
      const nh = Math.max(1, Math.round(rect.height));
      const ndpr = Math.min(window.devicePixelRatio || 1, 2);
      if (nw === w && nh === h && ndpr === dpr) return;

      if (w > 0 && h > 0) {
        const sx = nw / w;
        const sy = nh / h;
        for (let i = 0; i < nodes.length; i++) {
          nodes[i].x *= sx;
          nodes[i].y *= sy;
        }
      }

      w = nw;
      h = nh;
      dpr = ndpr;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      syncNodes();
      render();
    };

    resize();
    start();

    let resizeObserver = null;
    if (typeof ResizeObserver === "function") {
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(stage);
    } else {
      window.addEventListener("resize", resize);
    }

    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVisibility);

    const unlistenDark = listen(darkMQ, (e) => {
      dark = e.matches;
      render();
    });

    const unlistenMotion = listen(motionMQ, (e) => {
      reduce = e.matches;
      if (reduce) {
        stop();
        render();
      } else {
        start();
      }
    });

    return () => {
      stop();
      if (resizeObserver) resizeObserver.disconnect();
      else window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
      unlistenDark();
      unlistenMotion();
      nodes = [];
    };
  }, []);

  return (
    <div className="pl-stage pl-stage--network" ref={stageRef}>
      <canvas ref={canvasRef} className="pl-canvas" aria-hidden="true" />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */
export default function ParticleLoader({ message = "Loading...", variant = DEFAULT_VARIANT }) {
  const v = VARIANTS.includes(variant) ? variant : DEFAULT_VARIANT;

  let visual;
  if (v === "network") {
    visual = <NetworkVariant />;
  } else {
    visual = (
      <div className="pl-stage">
        {v === "mark" && <MarkVariant />}
        {v === "ring" && <RingVariant />}
        {v === "pixels" && <PixelsVariant />}
      </div>
    );
  }

  return (
    <>
      <style>{CSS}</style>
      <div className="particle-loader pl-root" role="status" aria-live="polite" aria-busy="true">
        {visual}
        <p className="pl-message">{message}</p>
        <div className="pl-bar" aria-hidden="true">
          <span />
        </div>
      </div>
    </>
  );
}