import { useEffect, useRef } from 'react';
import type { BuiltInEffectId, KaraokeEffectItem } from '../types';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  rotation: number;
  vRot: number;
  phase: number;
  color: string;
  life: number;
  maxLife: number;
  glyph?: string;
}

interface Burst {
  x: number;
  y: number;
  timer: number;
  sparks: Particle[];
}

const CONFETTI_COLORS = ['#F59E0B', '#EC4899', '#38BDF8', '#34D399', '#A78BFA', '#FDE047'];
const FIREWORK_COLORS = ['#FDE047', '#F59E0B', '#FB7185', '#38BDF8', '#C084FC', '#FFFFFF'];
const PETAL_COLORS = ['#FBCFE8', '#F9A8D4', '#F472B6', '#FCE7F3'];
const HEART_COLORS = ['#FB7185', '#F43F5E', '#FDA4AF', '#F472B6'];
const BOKEH_COLORS = ['#F59E0B', '#FBBF24', '#38BDF8', '#A78BFA', '#FB7185'];
const NOTE_GLYPHS = ['♪', '♫', '♬'];

function rand(min: number, max: number) {
  return min + Math.random() * (max - min);
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function drawHeart(ctx: CanvasRenderingContext2D, size: number) {
  const s = size * 0.55;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.35);
  ctx.bezierCurveTo(-s, -s * 0.45, -s * 1.15, s * 0.55, 0, s * 1.25);
  ctx.bezierCurveTo(s * 1.15, s * 0.55, s, -s * 0.45, 0, s * 0.35);
  ctx.closePath();
  ctx.fill();
}

function drawPetal(ctx: CanvasRenderingContext2D, size: number) {
  ctx.beginPath();
  ctx.ellipse(0, 0, size, size * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.ellipse(-size * 0.2, -size * 0.12, size * 0.42, size * 0.18, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawSparkle(ctx: CanvasRenderingContext2D, size: number) {
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.lineTo(Math.cos(a) * size, Math.sin(a) * size);
    ctx.lineTo(Math.cos(a + Math.PI / 4) * size * 0.22, Math.sin(a + Math.PI / 4) * size * 0.22);
  }
  ctx.closePath();
  ctx.fill();
}

interface CanvasOverlayProps {
  effectId: BuiltInEffectId;
  opacity: number; // 0 to 1
  playing: boolean;
  isThumb?: boolean;
  className?: string;
}

function BuiltInEffectCanvas({
  effectId,
  opacity,
  playing,
  isThumb = false,
  className = '',
}: CanvasOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || effectId === 'none') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let particles: Particle[] = [];
    let bursts: Burst[] = [];
    let burstCooldown = 0.25;
    let lastTime = performance.now();

    const makeParticle = (scatterY = false): Particle => {
      const scale = isThumb ? 0.55 : Math.max(0.75, Math.min(1.4, width / 640));
      switch (effectId) {
        case 'petals':
          return {
            x: rand(-20, width + 20),
            y: scatterY ? rand(-20, height) : rand(-30, -8),
            vx: rand(12, 34) * scale,
            vy: rand(20, 44) * scale,
            size: rand(5, 10) * scale,
            alpha: rand(0.55, 0.92),
            rotation: rand(0, Math.PI * 2),
            vRot: rand(-1.8, 1.8),
            phase: rand(0, Math.PI * 2),
            color: pick(PETAL_COLORS),
            life: 0,
            maxLife: 99,
          };
        case 'hearts':
          return {
            x: rand(width * 0.04, width * 0.96),
            y: scatterY ? rand(0, height) : height + rand(10, 35),
            vx: rand(-12, 12) * scale,
            vy: -rand(24, 52) * scale,
            size: rand(8, 17) * scale,
            alpha: rand(0.45, 0.85),
            rotation: rand(-0.28, 0.28),
            vRot: rand(-0.5, 0.5),
            phase: rand(0, Math.PI * 2),
            color: pick(HEART_COLORS),
            life: 0,
            maxLife: 99,
          };
        case 'snow':
          return {
            x: rand(0, width),
            y: scatterY ? rand(0, height) : rand(-20, -4),
            vx: rand(-10, 12) * scale,
            vy: rand(18, 52) * scale,
            size: rand(1.6, 4.8) * scale,
            alpha: rand(0.35, 0.9),
            rotation: 0,
            vRot: 0,
            phase: rand(0, Math.PI * 2),
            color: '#FFFFFF',
            life: 0,
            maxLife: 99,
          };
        case 'confetti':
          return {
            x: rand(0, width),
            y: scatterY ? rand(0, height) : rand(-24, -6),
            vx: rand(-20, 20) * scale,
            vy: rand(35, 78) * scale,
            size: rand(5, 10) * scale,
            alpha: rand(0.7, 0.96),
            rotation: rand(0, Math.PI * 2),
            vRot: rand(-5, 5),
            phase: rand(0, Math.PI * 2),
            color: pick(CONFETTI_COLORS),
            life: 0,
            maxLife: 99,
          };
        case 'bokeh':
          return {
            x: rand(0, width),
            y: rand(0, height),
            vx: rand(-10, 10) * scale,
            vy: rand(-14, -4) * scale,
            size: rand(18, 48) * scale,
            alpha: rand(0.14, 0.34),
            rotation: 0,
            vRot: 0,
            phase: rand(0, Math.PI * 2),
            color: pick(BOKEH_COLORS),
            life: 0,
            maxLife: 99,
          };
        case 'music-notes':
          return {
            x: rand(width * 0.05, width * 0.95),
            y: scatterY ? rand(0, height) : height + rand(12, 30),
            vx: rand(-16, 16) * scale,
            vy: -rand(26, 48) * scale,
            size: rand(14, 24) * scale,
            alpha: rand(0.55, 0.92),
            rotation: rand(-0.25, 0.25),
            vRot: rand(-0.8, 0.8),
            phase: rand(0, Math.PI * 2),
            color: pick(['#C4B5FD', '#FDE047', '#67E8F9', '#F9A8D4']),
            life: 0,
            maxLife: 99,
            glyph: pick(NOTE_GLYPHS),
          };
        case 'sparkles':
        default:
          return {
            x: rand(0, width),
            y: rand(0, height),
            vx: rand(-3, 3) * scale,
            vy: rand(-6, 2) * scale,
            size: rand(4, 11) * scale,
            alpha: rand(0.3, 1),
            rotation: rand(0, Math.PI),
            vRot: rand(-0.8, 0.8),
            phase: rand(0, Math.PI * 2),
            color: pick(['#FDE047', '#FEF08A', '#FFFFFF', '#F59E0B']),
            life: rand(0, 1.5),
            maxLife: rand(1.4, 2.8),
          };
      }
    };

    const spawnBurst = () => {
      const scale = isThumb ? 0.52 : Math.max(0.75, Math.min(1.4, width / 640));
      const color = pick(FIREWORK_COLORS);
      // Place bursts mainly along top & upper corners so lyrics stay clear
      const side = Math.random();
      const bx =
        side < 0.4 ? rand(width * 0.12, width * 0.34) : side < 0.8 ? rand(width * 0.66, width * 0.88) : rand(width * 0.35, width * 0.65);
      const by = rand(height * 0.14, height * 0.46);
      const count = isThumb ? 16 : 28;
      const sparks: Particle[] = [];
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + rand(-0.12, 0.12);
        const speed = rand(38, 105) * scale;
        sparks.push({
          x: bx,
          y: by,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: rand(1.8, 3.6) * scale,
          alpha: 1,
          rotation: 0,
          vRot: 0,
          phase: 0,
          color: Math.random() > 0.2 ? color : '#FFFFFF',
          life: 0,
          maxLife: rand(0.95, 1.55),
        });
      }
      bursts.push({ x: bx, y: by, timer: 0, sparks });
    };

    const seedParticles = () => {
      particles = [];
      bursts = [];
      if (effectId === 'fireworks') {
        spawnBurst();
        if (!isThumb) spawnBurst();
        return;
      }
      const counts: Record<Exclude<BuiltInEffectId, 'none' | 'fireworks'>, number> = {
        petals: isThumb ? 14 : 28,
        hearts: isThumb ? 11 : 22,
        snow: isThumb ? 22 : 48,
        confetti: isThumb ? 18 : 38,
        bokeh: isThumb ? 8 : 16,
        'music-notes': isThumb ? 10 : 20,
        sparkles: isThumb ? 16 : 32,
      };
      const count = counts[effectId] ?? 20;
      for (let i = 0; i < count; i++) {
        particles.push(makeParticle(true));
      }
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedParticles();
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const drawFrame = (dt: number) => {
      ctx.clearRect(0, 0, width, height);

      if (effectId === 'fireworks') {
        burstCooldown -= dt;
        if (burstCooldown <= 0 && bursts.length < (isThumb ? 2 : 4)) {
          spawnBurst();
          burstCooldown = isThumb ? rand(0.6, 1.1) : rand(0.55, 1.05);
        }
        const scale = isThumb ? 0.52 : Math.max(0.75, Math.min(1.4, width / 640));
        bursts = bursts.filter((burst) => {
          burst.sparks.forEach((s) => {
            s.life += dt;
            s.vx *= Math.pow(0.28, dt);
            s.vy *= Math.pow(0.28, dt);
            s.vy += 42 * scale * dt;
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            const remain = Math.max(0, 1 - s.life / s.maxLife);
            ctx.save();
            ctx.globalAlpha = remain;
            ctx.fillStyle = s.color;
            ctx.shadowBlur = isThumb ? 4 : 10;
            ctx.shadowColor = s.color;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.size * (0.4 + 0.6 * remain), 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          });
          return burst.sparks.some((s) => s.life < s.maxLife);
        });
        return;
      }

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.phase += dt * 1.8;
        p.rotation += p.vRot * dt;

        if (effectId === 'petals') {
          p.x += (p.vx + Math.sin(p.phase) * 20) * dt;
          p.y += p.vy * dt;
          if (p.y > height + 24 || p.x > width + 30) {
            particles[i] = makeParticle(false);
          }
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = p.color;
          drawPetal(ctx, p.size);
          ctx.restore();
        } else if (effectId === 'hearts') {
          p.x += (p.vx + Math.sin(p.phase * 1.1) * 14) * dt;
          p.y += p.vy * dt;
          if (p.y < -28) {
            particles[i] = makeParticle(false);
          }
          const fade = p.y < height * 0.25 ? Math.max(0, p.y / (height * 0.25)) : 1;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(Math.sin(p.phase) * 0.22);
          ctx.globalAlpha = p.alpha * fade;
          ctx.fillStyle = p.color;
          ctx.shadowBlur = isThumb ? 4 : 10;
          ctx.shadowColor = p.color;
          drawHeart(ctx, p.size);
          ctx.restore();
        } else if (effectId === 'snow') {
          p.x += (p.vx + Math.sin(p.phase * 0.8) * 12) * dt;
          p.y += p.vy * dt;
          if (p.y > height + 16 || p.x < -16 || p.x > width + 16) {
            particles[i] = makeParticle(false);
          }
          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = '#FFFFFF';
          ctx.shadowBlur = isThumb ? 2 : 6;
          ctx.shadowColor = 'rgba(191,219,254,0.85)';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (effectId === 'confetti') {
          p.x += (p.vx + Math.sin(p.phase * 1.4) * 18) * dt;
          p.y += p.vy * dt;
          if (p.y > height + 20) {
            particles[i] = makeParticle(false);
          }
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.scale(Math.cos(p.phase * 2.2), 1);
          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size * 0.5, -p.size * 0.26, p.size, p.size * 0.52);
          ctx.restore();
        } else if (effectId === 'bokeh') {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.y < -p.size * 1.2) p.y = height + p.size;
          if (p.x < -p.size * 1.2) p.x = width + p.size;
          if (p.x > width + p.size * 1.2) p.x = -p.size;
          const pulse = 0.65 + 0.35 * Math.sin(p.phase * 0.9);
          const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
          grad.addColorStop(0, p.color);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.save();
          ctx.globalAlpha = p.alpha * pulse;
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (effectId === 'music-notes') {
          p.x += (p.vx + Math.sin(p.phase) * 16) * dt;
          p.y += p.vy * dt;
          if (p.y < -30) {
            particles[i] = makeParticle(false);
          }
          const fade = p.y < height * 0.25 ? Math.max(0, p.y / (height * 0.25)) : 1;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(Math.sin(p.phase) * 0.2);
          ctx.globalAlpha = p.alpha * fade;
          ctx.fillStyle = p.color;
          ctx.shadowBlur = isThumb ? 3 : 8;
          ctx.shadowColor = p.color;
          ctx.font = `700 ${Math.round(p.size)}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(p.glyph ?? '♪', 0, 0);
          ctx.restore();
        } else if (effectId === 'sparkles') {
          p.life += dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.life >= p.maxLife) {
            particles[i] = makeParticle(false);
            particles[i].life = 0;
          }
          const t = p.life / p.maxLife;
          const twinkle = Math.sin(t * Math.PI);
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.globalAlpha = Math.max(0, twinkle * p.alpha);
          ctx.fillStyle = p.color;
          ctx.shadowBlur = isThumb ? 3 : 8;
          ctx.shadowColor = p.color;
          drawSparkle(ctx, p.size * (0.45 + 0.55 * twinkle));
          ctx.restore();
        }
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      if (playing) {
        drawFrame(dt);
      }
      rafId = requestAnimationFrame(tick);
    };

    // Draw initial frame immediately even if paused
    drawFrame(0.016);
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [effectId, playing, isThumb]);

  if (effectId === 'none') return null;

  return (
    <canvas
      ref={canvasRef}
      style={{ opacity }}
      className={`pointer-events-none h-full w-full ${className}`}
    />
  );
}

interface KaraokeEffectOverlayProps {
  effect: KaraokeEffectItem | null | undefined;
  opacity: number; // 10 to 100
  isPlaying: boolean;
  isThumb?: boolean;
  className?: string;
}

export function KaraokeEffectOverlay({
  effect,
  opacity,
  isPlaying,
  isThumb = false,
  className = '',
}: KaraokeEffectOverlayProps) {
  if (!effect) return null;
  if (effect.kind === 'builtin' && (!effect.builtinId || effect.builtinId === 'none')) {
    return null;
  }

  const normalizedOpacity = Math.max(0.1, Math.min(1, opacity / 100));
  const blendClass = effect.blendMode === 'screen' ? 'mix-blend-screen' : '';

  if (effect.kind === 'video' && effect.mediaUrl) {
    return (
      <div
        className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
        style={{ opacity: normalizedOpacity }}
      >
        <video
          key={effect.mediaUrl}
          src={effect.mediaUrl}
          autoPlay
          loop
          muted
          playsInline
          className={`h-full w-full object-cover pointer-events-none ${blendClass}`}
        />
      </div>
    );
  }

  if (effect.kind === 'image' && effect.mediaUrl) {
    return (
      <div
        className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
        style={{ opacity: normalizedOpacity }}
      >
        <img
          src={effect.mediaUrl}
          alt=""
          referrerPolicy="no-referrer"
          className={`h-full w-full object-cover pointer-events-none ${blendClass}`}
        />
      </div>
    );
  }

  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      <BuiltInEffectCanvas
        effectId={effect.builtinId ?? 'none'}
        opacity={normalizedOpacity}
        playing={isPlaying}
        isThumb={isThumb}
      />
    </div>
  );
}
