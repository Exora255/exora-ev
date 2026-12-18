'use client';
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { useStore } from '@/lib/store';

/** An image drawn in a canvas so it can arrive as a mosaic: big pixels that refine to the picture, with a few
 *  horizontal slices sliding sideways (the "glitch"). It plays once when it enters the window, and briefly again on hover.
 *  The real <img> stays in the DOM for accessibility and as the source. */

export type PixelHandle = { burst: (strength?: number) => void };

type Props = { src: string; alt: string; className?: string; auto?: boolean };

const PixelImage = forwardRef<PixelHandle, Props>(function PixelImage({ src, alt, className = '', auto = true }, ref) {
  const ready = useStore('ready');
  const box = useRef<HTMLDivElement>(null);
  const cvs = useRef<HTMLCanvasElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const anim = useRef({ t0: 0, dur: 1, from: 64, active: false, shown: false, raf: 0 });
  const draw = useRef<(block: number, slices: number, alpha: number) => void>(() => {});

  const play = (from: number, dur: number) => {
    const a = anim.current;
    a.t0 = performance.now(); a.dur = dur; a.from = from; a.shown = true;
    if (a.active) return;
    a.active = true;
    const step = () => {
      const t = Math.min(1, (performance.now() - a.t0) / (a.dur * 1000));
      const e = 1 - Math.pow(1 - t, 3);
      const block = Math.max(1, Math.round(a.from * Math.pow(1 - e, 1.6)));
      draw.current(block, Math.round((1 - e) * 9), Math.min(1, t * 3));
      if (t < 1) a.raf = requestAnimationFrame(step); else a.active = false;
    };
    a.raf = requestAnimationFrame(step);
  };
  useImperativeHandle(ref, () => ({ burst: (s = 1) => play(Math.round(18 * s), 0.55) }));

  useEffect(() => {
    const c = cvs.current!, b = box.current!, im = img.current!;
    const ctx = c.getContext('2d')!;
    const small = document.createElement('canvas'); const sctx = small.getContext('2d')!;
    let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

    draw.current = (block, slices, alpha) => {
      if (!im.complete || !im.naturalWidth || !c.width) return;
      const W = c.width, H = c.height;
      // object-fit: cover
      const s = Math.max(W / im.naturalWidth, H / im.naturalHeight);
      const sw = W / s, sh = H / s, sx = (im.naturalWidth - sw) / 2, sy = (im.naturalHeight - sh) / 2;
      ctx.clearRect(0, 0, W, H);
      ctx.globalAlpha = alpha;
      if (block <= 1) {
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(im, sx, sy, sw, sh, 0, 0, W, H);
      } else {
        const w = Math.max(1, Math.round(W / block)), h = Math.max(1, Math.round(H / block));
        small.width = w; small.height = h;
        sctx.imageSmoothingEnabled = true;
        sctx.drawImage(im, sx, sy, sw, sh, 0, 0, w, h);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(small, 0, 0, w, h, 0, 0, W, H);
      }
      // a few slices pushed sideways, one of them tinted
      seed = (Math.floor(performance.now() / 70) % 997) + 1;
      for (let i = 0; i < slices; i++) {
        const y = Math.floor(rnd() * H), hh = Math.max(2, Math.floor(rnd() * H * 0.07));
        const dx = Math.round((rnd() - 0.5) * W * 0.12);
        ctx.drawImage(c, 0, y, W, hh, dx, y, W, hh);
        if (i % 3 === 0) { ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = i % 2 ? 'rgba(227,196,143,.18)' : 'rgba(80,120,255,.14)'; ctx.fillRect(0, y, W, hh); ctx.globalCompositeOperation = 'source-over'; }
      }
      ctx.globalAlpha = 1;
    };

    const size = () => {
      const r = b.getBoundingClientRect(); const d = Math.min(2, devicePixelRatio || 1);
      const w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; if (anim.current.shown && !anim.current.active) draw.current(1, 0, 1); }
    };
    const ro = new ResizeObserver(size); ro.observe(b); size();

    let io: IntersectionObserver | null = null;
    const start = () => {
      if (!auto) { draw.current(1, 0, 1); anim.current.shown = true; return; }
      io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { play(64, 1.25); io?.disconnect(); } }, { threshold: 0.2 });
      io.observe(b);
    };
    if (ready && im.complete && im.naturalWidth) start(); else im.addEventListener('load', start, { once: true });
    return () => { ro.disconnect(); io?.disconnect(); cancelAnimationFrame(anim.current.raf); anim.current.active = false; };
  }, [src, auto, ready]);

  return (
    <div className={`pix ${className}`} ref={box}>
      <img ref={img} src={ready ? src : undefined} loading="lazy" alt={alt} decoding="async" />
      <canvas ref={cvs} aria-hidden />
    </div>
  );
});

export default PixelImage;
