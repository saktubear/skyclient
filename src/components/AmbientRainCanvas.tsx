import React, { useEffect, useRef } from 'react';

interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
  alpha: number;
  width: number;
}

export const AmbientRainCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = 0;
    let height = 0;
    let lastTime = performance.now();
    let drops: RainDrop[] = [];

    const createDrops = () => {
      const targetCount = Math.min(130, Math.max(58, Math.round((width * height) / 14500)));
      drops = Array.from({ length: targetCount }, () => ({
        x: Math.random() * (width + 160) - 80,
        y: Math.random() * (height + 120) - 120,
        len: 14 + Math.random() * 24,
        speed: 440 + Math.random() * 340,
        alpha: 0.08 + Math.random() * 0.16,
        width: Math.random() > 0.72 ? 1.25 : 0.9,
      }));
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      createDrops();
    };

    resize();
    window.addEventListener('resize', resize);

    const WIND_SLOPE = 0.14;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      ctx.clearRect(0, 0, width, height);
      ctx.lineCap = 'round';

      for (let i = 0; i < drops.length; i++) {
        const d = drops[i];
        d.y += d.speed * dt;
        d.x += d.speed * WIND_SLOPE * dt;

        if (d.y > height + 36 || d.x > width + 90) {
          d.y = -20 - Math.random() * 90;
          d.x = Math.random() * (width + 200) - 160;
        }

        const dx = d.len * WIND_SLOPE;
        const dy = d.len;
        const grad = ctx.createLinearGradient(d.x, d.y, d.x + dx, d.y + dy);
        grad.addColorStop(0, 'rgba(203, 213, 225, 0)');
        grad.addColorStop(0.65, `rgba(214, 226, 240, ${d.alpha.toFixed(3)})`);
        grad.addColorStop(1, `rgba(241, 245, 249, ${(d.alpha * 1.25).toFixed(3)})`);

        ctx.strokeStyle = grad;
        ctx.lineWidth = d.width;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x + dx, d.y + dy);
        ctx.stroke();
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('resize', resize);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-[1] pointer-events-none"
    />
  );
};
