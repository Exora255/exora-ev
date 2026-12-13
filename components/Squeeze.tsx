'use client';
import { createElement, useEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';

/** A title split into letters.
 *  - When its host gets the class "on", the letters un-squeeze into place one after the other (CSS, see .sq in globals.css);
 *    when the class goes, they squeeze back out.
 *  - Near the pointer the letters lean, stretch and split into colour fringes, then relax (the --f / --dx variables below).
 *  Markup accepted in `html`: <br/> for a new line and <em>…</em> for the italic accent. */

type Tok = { text: string; em: boolean };
function parse(html: string): Tok[][] {
  return html.split(/<br\s*\/?>/i).map((line) => {
    const out: Tok[] = [];
    const re = /<em>(.*?)<\/em>|([^<]+)/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(line))) out.push(m[1] !== undefined ? { text: m[1], em: true } : { text: m[2], em: false });
    return out;
  });
}
const plain = (html: string) => html.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '');

// one pointer listener for every title
const mouse = { x: -1e5, y: -1e5, t: 0 };   // t = time of the last move
let bound = false;
function bind() {
  if (bound) return; bound = true;
  window.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') { mouse.x = e.clientX; mouse.y = e.clientY; mouse.t = performance.now(); } }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { mouse.x = mouse.y = -1e5; });
}

type Props = { html: string; as?: 'h1' | 'h2' | 'p'; className?: string; self?: boolean; unit?: 'char' | 'word' };

export default function Squeeze({ html, as = 'h2', className = '', self = false, unit = 'char' }: Props) {
  const root = useRef<HTMLElement>(null);
  const lines = useMemo(() => parse(html), [html]);

  useEffect(() => {
    const el = root.current; if (!el) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;   // (touch is ignored in the pointer listener)
    bind();
    const host = self ? el : (el.closest('.card, .rv') as HTMLElement | null) ?? el;   // the element that carries "on"
    const glyphs = Array.from(el.querySelectorAll<HTMLElement>('.g'));
    const n = glyphs.length;
    const f = new Float32Array(n), sk = new Float32Array(n), dx = new Float32Array(n), dy = new Float32Array(n);
    let settled = true, energy = 0;
    const tick = () => {
      const on = host.classList.contains('on');
      if (!on && settled) return;
      const R = Math.min(230, Math.max(90, innerWidth * 0.11));         // reach of the pointer, px
      const box = el.getBoundingClientRect();
      const near = on && mouse.x > box.left - 2 * R && mouse.x < box.right + 2 * R && mouse.y > box.top - 2 * R && mouse.y < box.bottom + 2 * R;
      if (!near && settled) return;
      // a moving pointer stirs the letters fully; a resting one lets them settle to a light bulge
      energy += ((performance.now() - mouse.t < 140 ? 1 : 0.5) - energy) * 0.08;
      settled = true;
      for (let i = 0; i < n; i++) {
        let tf = 0, ts = 0, tx = 0, ty = 0;
        if (near) {
          const r = glyphs[i].parentElement!.getBoundingClientRect();   // the parent does not move with the hover
          const ox = r.left + r.width / 2 - mouse.x, oy = r.top + r.height / 2 - mouse.y;
          tf = Math.exp(-(ox * ox + oy * oy) / (R * R)) * energy;
          ts = -Math.max(-1, Math.min(1, (ox / R) * 2.2)) * tf;         // letters lean away from the pointer, on both sides
          tx = (ox / R) * tf * 16; ty = (oy / R) * tf * 10;             // … and are pushed aside
        }
        const k = 0.12;                                                 // lag = the liquid feel
        const nf = f[i] + (tf - f[i]) * k, ns = sk[i] + (ts - sk[i]) * k, nx = dx[i] + (tx - dx[i]) * k, ny = dy[i] + (ty - dy[i]) * k;
        if (Math.abs(nf - f[i]) > 0.0015 || Math.abs(ns - sk[i]) > 0.0015 || Math.abs(nx - dx[i]) > 0.02 || Math.abs(ny - dy[i]) > 0.02) {
          f[i] = nf; sk[i] = ns; dx[i] = nx; dy[i] = ny; settled = false;
          const st = glyphs[i].style;
          st.setProperty('--f', nf.toFixed(3)); st.setProperty('--s', ns.toFixed(3));
          st.setProperty('--dx', nx.toFixed(2)); st.setProperty('--dy', ny.toFixed(2));
        } else if (tf === 0 && f[i] !== 0) {
          f[i] = sk[i] = dx[i] = dy[i] = 0;
          const st = glyphs[i].style;
          st.removeProperty('--f'); st.removeProperty('--s'); st.removeProperty('--dx'); st.removeProperty('--dy');
        }
      }
    };
    gsap.ticker.add(tick);
    return () => { gsap.ticker.remove(tick); };
  }, [html, self, unit]);

  let i = 0;
  return createElement(as, { ref: root, className: `sq ${className}`, 'aria-label': plain(html) },
    lines.map((toks, li) => (
      <span className="ln" key={li} aria-hidden="true">
        {toks.flatMap((t, ti) => t.text.split(/(\s+)/).map((w, wi) => (
          /^\s*$/.test(w) ? (w ? ' ' : null) : (
            <span className={`w ${t.em ? 'em' : ''}`} key={`${ti}-${wi}`}>
              {(unit === 'word' ? [w] : Array.from(w)).map((ch, ci) => (
                <span className="c" key={ci} style={{ '--i': i++ } as React.CSSProperties}><span className="g">{ch}</span></span>
              ))}
            </span>
          )
        )))}
      </span>
    )));
}
