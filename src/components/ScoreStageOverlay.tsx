import { Star } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface ScoreStageOverlayProps {
  score: number;
  compact?: boolean;
}

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  vr: number;
  shape: 'rect' | 'circle';
}

interface BokehOrb {
  x: number;
  y: number;
  r: number;
  vy: number;
  phase: number;
  color: string;
}

const PALETTE = ['#FCD34D', '#F59E0B', '#FB7185', '#38BDF8', '#A78BFA', '#34D399', '#FFFFFF'];

function getScoreMeta(score: number) {
  if (score >= 95) return { label: 'XUẤT SẮC!', stars: 5, accent: '#FCD34D' };
  if (score >= 90) return { label: 'TUYỆT VỜI!', stars: 5, accent: '#38BDF8' };
  if (score >= 85) return { label: 'RẤT HAY!', stars: 4, accent: '#34D399' };
  return { label: 'KHÁ LẮM!', stars: 4, accent: '#A78BFA' };
}

export function ScoreStageOverlay({ score, compact = false }: ScoreStageOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [displayScore, setDisplayScore] = useState(() => Math.max(60, score - 22));
  const meta = getScoreMeta(score);

  useEffect(() => {
    setDisplayScore(Math.max(60, score - 22));
    const start = performance.now();
    const duration = 900;
    const from = Math.max(60, score - 22);
    let raf = 0;

    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplayScore(Math.round(from + (score - from) * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [score]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || 640;
      const h = canvas.clientHeight || 360;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const width = () => canvas.clientWidth || 640;
    const height = () => canvas.clientHeight || 360;

    const confetti: ConfettiParticle[] = Array.from({ length: 48 }, (_, i) => ({
      x: Math.random() * width(),
      y: Math.random() * height() - height() * 0.35,
      vx: (Math.random() - 0.5) * 1.4,
      vy: 1.1 + Math.random() * 2.1,
      size: 4 + Math.random() * 5,
      color: PALETTE[i % PALETTE.length],
      rotation: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.14,
      shape: i % 3 === 0 ? 'circle' : 'rect',
    }));

    const orbs: BokehOrb[] = Array.from({ length: 18 }, (_, i) => ({
      x: Math.random() * width(),
      y: Math.random() * height(),
      r: 18 + Math.random() * 34,
      vy: 0.25 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
      color: PALETTE[i % PALETTE.length],
    }));

    let raf = 0;
    const startTime = performance.now();

    const drawSpotlight = (
      originX: number,
      originY: number,
      angle: number,
      spread: number,
      color: string,
      w: number,
      h: number
    ) => {
      const len = Math.hypot(w, h) * 1.25;
      const x1 = originX + Math.cos(angle - spread) * len;
      const y1 = originY + Math.sin(angle - spread) * len;
      const x2 = originX + Math.cos(angle + spread) * len;
      const y2 = originY + Math.sin(angle + spread) * len;
      const grad = ctx.createRadialGradient(originX, originY, 0, originX, originY, len * 0.85);
      grad.addColorStop(0, color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(originX, originY);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.closePath();
      ctx.fill();
    };

    const render = (now: number) => {
      const t = (now - startTime) * 0.001;
      const w = width();
      const h = height();

      // Animated deep stage backdrop gradient
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#09071A');
      bg.addColorStop(0.5, '#1D0F38');
      bg.addColorStop(1, '#081826');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Sweeping concert spotlights
      drawSpotlight(
        w * 0.15,
        h * 1.05,
        -Math.PI * 0.42 + Math.sin(t * 1.3) * 0.28,
        0.22,
        'rgba(252,211,77,0.28)',
        w,
        h
      );
      drawSpotlight(
        w * 0.85,
        h * 1.05,
        -Math.PI * 0.58 + Math.cos(t * 1.1) * 0.28,
        0.22,
        'rgba(244,63,94,0.26)',
        w,
        h
      );
      drawSpotlight(
        w * 0.5,
        -h * 0.08,
        Math.PI * 0.5 + Math.sin(t * 0.9) * 0.34,
        0.26,
        'rgba(56,189,248,0.22)',
        w,
        h
      );

      // Expanding neon pulse rings behind center score card
      const cx = w * 0.5;
      const cy = h * 0.5;
      for (let i = 0; i < 3; i++) {
        const p = (t * 0.55 + i / 3) % 1;
        const radius = 24 + p * Math.min(w, h) * 0.62;
        ctx.strokeStyle =
          i === 0
            ? `rgba(252,211,77,${(1 - p) * 0.5})`
            : i === 1
            ? `rgba(251,113,133,${(1 - p) * 0.45})`
            : `rgba(56,189,248,${(1 - p) * 0.45})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Floating glowing bokeh orbs
      for (const orb of orbs) {
        orb.y -= orb.vy;
        if (orb.y + orb.r < 0) {
          orb.y = h + orb.r;
          orb.x = Math.random() * w;
        }
        const alpha = 0.07 + 0.05 * Math.sin(t * 2 + orb.phase);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = orb.color;
        ctx.beginPath();
        ctx.arc(orb.x + Math.sin(t + orb.phase) * 8, orb.y, orb.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Falling celebratory confetti
      for (const p of confetti) {
        p.x += p.vx + Math.sin(t * 2.5 + p.rotation) * 0.4;
        p.y += p.vy;
        p.rotation += p.vr;
        if (p.y > h + 16) {
          p.y = -12;
          p.x = Math.random() * w;
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        if (p.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.size * 0.6, -p.size * 0.35, p.size * 1.2, p.size * 0.7);
        }
        ctx.restore();
      }

      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);

    window.addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const tickerText =
    `★ CHẤM ĐIỂM KARAOKE • ${meta.label} • ${score} ĐIỂM • CHÚC MỪNG BẠN ĐÃ HOÀN THÀNH BÀI HÁT • `;

  return (
    <div className="pointer-events-none absolute inset-0 z-40 overflow-hidden">
      {/* Live animated video-style stage canvas background */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

      {/* Top running scoring marquee */}
      <div className="absolute inset-x-0 top-0 overflow-hidden bg-gradient-to-r from-amber-500/35 via-rose-500/35 to-sky-500/35 py-1 backdrop-blur-[1px] ring-1 ring-white/15">
        <div className="animate-kbox-score-ticker flex w-max whitespace-nowrap text-[11px] font-extrabold uppercase tracking-[0.18em] text-amber-200 drop-shadow">
          <span>{tickerText}</span>
          <span>{tickerText}</span>
        </div>
      </div>

      {/* Center glowing score badge */}
      <div className="relative flex h-full w-full items-center justify-center p-4">
        <div
          className={`flex flex-col items-center rounded-2xl bg-[#0E1020]/75 text-center ring-2 shadow-[0_0_48px_rgba(252,211,77,0.35)] backdrop-blur-md ${
            compact ? 'px-6 py-3.5' : 'px-9 py-5'
          }`}
          style={{ borderColor: meta.accent, boxShadow: `0 0 42px ${meta.accent}55` }}
        >
          <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-amber-300">
            Chấm Điểm Karaoke
          </div>
          <div
            className={`mt-1 font-display font-black leading-none text-white tabular-nums drop-shadow-[0_4px_16px_rgba(252,211,77,0.5)] ${
              compact ? 'text-4xl' : 'text-5xl sm:text-6xl'
            }`}
          >
            {displayScore}
          </div>
          <div className="mt-2 flex items-center gap-1">
            {Array.from({ length: 5 }).map((_, i) => (
              <Star
                key={i}
                size={compact ? 13 : 16}
                className={
                  i < meta.stars
                    ? 'fill-amber-400 text-amber-300 drop-shadow'
                    : 'text-slate-600'
                }
              />
            ))}
          </div>
          <div
            className="mt-1.5 text-xs font-extrabold uppercase tracking-[0.2em]"
            style={{ color: meta.accent }}
          >
            {meta.label}
          </div>
        </div>
      </div>

      {/* Bottom running scoring marquee (reverse direction) */}
      <div className="absolute inset-x-0 bottom-0 overflow-hidden bg-gradient-to-r from-sky-500/35 via-purple-500/35 to-amber-500/35 py-1 backdrop-blur-[1px] ring-1 ring-white/15">
        <div className="animate-kbox-score-ticker-rev flex w-max whitespace-nowrap text-[11px] font-extrabold uppercase tracking-[0.18em] text-white drop-shadow">
          <span>{tickerText}</span>
          <span>{tickerText}</span>
        </div>
      </div>
    </div>
  );
}
