'use client';
import { Fragment, useEffect, useRef, useState, type CSSProperties } from 'react';
import gsap from 'gsap';
import { CRAFT, MANIFEST, SERVICES, STEPS } from '@/lib/site-content';
import { createStops } from '@/lib/stops';
import './about.css';

/** 01 À propos, "une seule équipe, tous les métiers". First screen: the title, the manifesto and a button on the left;
 *  the stand on the right, drawn like a technical plate (faint construction lines, a line of text lying on the ground);
 *  the five steps of the method along the bottom. The large picture shows one scene per step, all on the same tile and
 *  camera: the brief meeting, the design studio, the workshop, the build, the opening day. On desktop the stage is sticky:
 *  a line runs from left to right with the scroll, from the first point to the last one, which is the end of the line. When
 *  it reaches a point, that step is simply there (point, small picture, title, text: no effect) and the large picture
 *  changes with it. Each step is also a button. Reduced motion: all the steps and the opening day, a click swaps the
 *  picture. Up to 1000 px: the five scenes as a strip of cards. Then the twelve savoir-faire (a typographic poster) and the
 *  four workshops (photos). */

// the five scene renders (stage-1 … stage-5.webp, from scripts/hero_timelapse/about_steps.py and about_stages.py):
// bump when they are replaced, /site is served immutable
const VS = 'v=5';
const DIR = '/site/about';
const CANVAS = { w: 1600, h: 1400 };    // every render shares this frame and the same orthographic camera
const AR = CANVAS.w / CANVAS.h;
/** the scene in its canvas: `top` = the truss, `bot` = the foot with the ground lines (canvas heights); `cx` = the
 *  middle of the stand, `x0` / `x1` = the tile's left and right ends (canvas widths) */
const FIT = { top: 0.044, bot: 0.89, cx: 0.518, x0: 0.035, x1: 0.97 };
/** the step thumbnails: the same pictures, cropped to the scene (canvas px) */
const THUMB = { x: 50, y: 60, w: 1510, h: 1185 };

type Pic = 'p1' | 'p2' | 'p3' | 'p4' | 'p5';
/** one scene per step (all in the same frame, so they crossfade in place) */
const STAGES: { pic: Pic; file: string; alt: string }[] = [
  { pic: 'p1', file: 'stage-1', alt: 'The brief: a meeting with the client around a table, in front of a board that lists the show, the goals and the budget.' },
  { pic: 'p2', file: 'stage-2', alt: 'The concept: the design office, a screen with the 3D render of the stand, plans on the wall and a blue model.' },
  { pic: 'p3', file: 'stage-3', alt: 'The workshop: panels being cut and assembled, the sign lying on trestles.' },
  { pic: 'p4', file: 'stage-4', alt: 'The installation: technicians on a lift adjusting the spotlights, the furniture still wrapped.' },
  { pic: 'p5', file: 'stage-5', alt: 'The show: the finished stand on opening day, with its visitors.' },
];

/** The render's ground, measured on the stand's floor (canvas px): its left, front and right corners at ground level,
 *  and one metre along each world axis on screen (x: along the open front, y: into the stand, z: up). */
const EX = [100.9, 39.4], EY = [78.8, -50.4], EZ = [0, -110.8];
const L0 = [108, 858], F0 = [988, 1202], R0 = [1500, 875];
const at = (p: number[], d: number[], t: number) => [p[0] + d[0] * t, p[1] + d[1] * t];
/** construction lines: the floor edges extended past the corners, the corner verticals above the walls, short ticks
 *  below the ground */
const LINES = [
  [L0, EX, -0.9, -0.12], [F0, EX, 0.12, 0.7], [F0, EY, -0.75, -0.12], [R0, EY, 0.12, 1], [L0, EY, -1, -0.12], [R0, EX, 0.12, 0.8],
  [L0, EZ, 3.62, 5.3], [R0, EZ, 3.62, 5.3], [L0, EZ, -0.35, -0.1], [R0, EZ, -0.35, -0.1], [F0, EZ, -0.35, -0.1],
].map(([p, d, t0, t1]) => [...at(p as number[], d as number[], t0 as number), ...at(p as number[], d as number[], t1 as number)].map((v) => +v.toFixed(1)));
/** the two lines of text lie on the ground, 60 cm in front of the open front edge (clear of the hall tile the scenes
 *  stand on), from a fifth of its length: CSS matrix = the floor's x axis (text direction) and -y axis (towards the
 *  viewer), from EX and EY */
const FLOOR_AT = at([L0[0] + (F0[0] - L0[0]) * 0.2, L0[1] + (F0[1] - L0[1]) * 0.2], EY, -0.6);
const FLOOR_M = (() => { const n = Math.hypot(EX[0], EX[1]); return [EX[0] / n, EX[1] / n, -EY[0] / n, -EY[1] / n].map((v) => v.toFixed(4)).join(', '); })();

/** L'atelier: one real project photo per workshop, cut tight on the material itself. One row, one height: each tile is as
 *  wide as its picture's own ratio, so the titles share a line */
const CRAFT_PHOTO: Record<string, { file: string; w: number; h: number; alt: string }> = {
  'Wood workshop': { file: 'atelier-bois', w: 780, h: 780, alt: 'Oak-veneered column and slatted screen, stand of the Trésorerie Générale du Royaume, Book Fair' },
  'Metal & structure': { file: 'atelier-metal', w: 975, h: 780, alt: 'Fascia on a steel frame and spotlight arms, Kaspersky stand, GITEX' },
  'Image & light': { file: 'atelier-lumiere', w: 780, h: 780, alt: 'Glowing edge of the backlit K and LED line on the floor, Kaspersky stand, GITEX' },
  'Space': { file: 'atelier-espace', w: 1040, h: 780, alt: 'Lounge with white armchairs, a table and planters, Kaspersky stand, GITEX' },
};
/** the twelve savoir-faire in three sentences, by what they are for (the manifesto's three verbs); italic bronze on
 *  one service per sentence */
const SF_GROUPS = [
  { label: 'Design', items: SERVICES.slice(0, 5) },
  { label: 'Build', items: SERVICES.slice(5, 10) },
  { label: 'Install', items: SERVICES.slice(10) },
];
const SF_ACCENT = new Set(['Custom stands', 'Joinery & lacquer', 'Storage & reuse']);

const pad = (n: number) => String(n).padStart(2, '0');
const lower1 = (t: string) => (/^[A-Z]{2}/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));   // "LED walls" keeps its capitals
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const vars = (o: Record<string, string | number>) => o as CSSProperties;
const pct = (v: number) => `${(v * 100).toFixed(3)}%`;
/** keep hyphenated words whole ("celle-ci", "pré-montage") */
const nobr = (t: string) => t.split(/(\S+-\S+)/).map((w, i) => (i % 2 ? <span className="ab-nw" key={i}>{w}</span> : w));
/** how long the stage holds, in steps: four from point to point, then a moment on the last scene (about.css: .ab-track) */
const HOLD = STEPS.length - 0.5;
/** the thumbnail crop, as the picture's box inside its frame */
const THUMB_IMG: CSSProperties = {
  left: pct(-THUMB.x / THUMB.w), top: pct(-THUMB.y / THUMB.h), width: pct(CANVAS.w / THUMB.w), height: pct(CANVAS.h / THUMB.h),
};

export default function About({ onContact, onTour }: { onContact: () => void; onTour?: () => void }) {
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const move = useRef<HTMLDivElement>(null);
  const sf = useRef<HTMLDivElement>(null);
  const api = useRef<{ pick: (i: number) => void }>({ pick: () => {} });
  const [cur, setCur] = useState(0);

  useEffect(() => {
    const trk = track.current!, stg = stage.current!, sfe = sf.current!, mv = move.current!;
    const stick = trk.firstElementChild as HTMLElement;
    const steps = Array.from(trk.querySelectorAll<HTMLElement>('.ab-step')), LAST = steps.length - 1;
    const html = document.documentElement;
    const mqDesk = matchMedia('(min-width: 1001px)'), mqRm = matchMedia('(prefers-reduced-motion: reduce)');
    let desk = mqDesk.matches, rm = mqRm.matches, idx = -1, inA = false, inB = false, sized = false;

    // the canvas fills the stage's height (or its width), the stand centred, the tile never cut
    const size = () => {
      const W = stg.clientWidth, H = stg.clientHeight;
      const cw = Math.max(240, Math.min(W * 1.04, (H / (FIT.bot - FIT.top)) * AR)), ch = cw / AR;
      const tx = clamp(W / 2 - FIT.cx * cw, -FIT.x0 * cw, W - FIT.x1 * cw);
      const ty = (H - (FIT.bot - FIT.top) * ch) / 2 - FIT.top * ch;
      mv.style.width = `${cw.toFixed(1)}px`;
      mv.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`;
      sized = true;
    };
    // never crossfade to an empty frame: wait (briefly) for the picture to be decoded, and fetch the next one ahead
    const plane = (p: Pic) => stg.querySelector<HTMLImageElement>(`.ab-plane-${p}`);
    const ready = (p: Pic) => {
      const im = plane(p);
      if (!im || (im.complete && im.naturalWidth)) return Promise.resolve();
      im.loading = 'eager';
      return Promise.race([im.decode().catch(() => {}), new Promise((r) => setTimeout(r, 1200))]);
    };
    const ahead = (i: number) => { const n = STAGES[i + 1]; const im = n && plane(n.pic); if (im) im.loading = 'eager'; };
    const setStep = (i: number) => {
      steps.forEach((s, j) => { s.classList.toggle('on', j <= i); s.classList.toggle('act', j === i); if (j === i) s.setAttribute('aria-current', 'step'); else s.removeAttribute('aria-current'); });
      setCur(i);
    };
    // one scene per step, crossfading in place (about.css)
    const go = (i: number, instant: boolean) => {
      if (i === idx) return;
      idx = i; setStep(i); ahead(i);
      const pic = STAGES[i].pic;
      if (instant) { stg.dataset.show = pic; return; }
      ready(pic).then(() => { if (idx === i) stg.dataset.show = pic; });
    };
    const live = () => desk && !rm;

    // ---- the line: `at` is its head, in steps (0 = the first point … 4 = the last one, where the line ends)
    const run = trk.querySelector<HTMLElement>('.ab-run')!;
    let at = 0, drawn = -1, fresh = true;                         // fresh: no run-up on the first frame, the line is where the scroll is
    const stops = createStops(() => { const r = trk.getBoundingClientRect(); return { top: scrollY + r.top, run: Math.max(1, r.height - innerHeight) }; }, steps.map((_, i) => i / HOLD), 0.8);
    const line = () => { if (at === drawn) return; drawn = at; run.style.transform = `scaleX(${(at / LAST).toFixed(5)})`; };

    api.current.pick = (i: number) => { if (live()) stops.go(i, 1.1); else go(i, true); };
    const onMq = () => {
      desk = mqDesk.matches; rm = mqRm.matches; idx = -1; sized = false; fresh = true; drawn = -1; run.style.transform = '';
      if (!desk) { mv.style.removeProperty('transform'); mv.style.removeProperty('width'); }
    };
    const ro = new ResizeObserver(() => { sized = false; });
    ro.observe(stg);

    const tick = (_: number, ms: number) => {
      if (!html.classList.contains('in-site')) return;             // still in the 3D tour: the page is not on screen
      const H = innerHeight;
      if (!inA && stick.getBoundingClientRect().top < H * 0.72) { inA = true; stick.classList.add('ab-in'); }
      if (!inB && sfe.getBoundingClientRect().top < H * 0.86) { inB = true; sfe.classList.add('ab-in'); }
      if (!desk) return;
      if (!sized) size();
      if (!live()) { if (idx < 0) go(STAGES.length - 1, true); return; }   // reduced motion: the opening day
      const r = trk.getBoundingClientRect(), u = Math.min(LAST, clamp(-r.top / Math.max(1, r.height - H), 0, 1) * HOLD);
      if (r.top <= 1 && r.bottom >= H - 1) stops.tick();
      if (fresh) { at = u; fresh = false; }
      at += (u - at) * (1 - Math.exp(-Math.min(0.05, ms / 1000) * 14)); if (Math.abs(u - at) < 0.002) at = u;
      line();
      go(Math.min(LAST, Math.floor(at + 0.015)), idx < 0);         // the head of the line touches the point: the step is there
    };
    gsap.ticker.add(tick);
    mqDesk.addEventListener('change', onMq); mqRm.addEventListener('change', onMq);
    return () => {
      gsap.ticker.remove(tick); ro.disconnect(); stops.dispose();
      mqDesk.removeEventListener('change', onMq); mqRm.removeEventListener('change', onMq);
    };
  }, []);

  // the stage, its thumbnail and its card share one URL (one download each)
  const scene = (file: string, cls: string | undefined, style?: CSSProperties) => (
    <img className={cls} style={style} src={`${DIR}/${file}.webp?${VS}`} alt="" width={CANVAS.w} height={CANVAS.h}
      loading="lazy" decoding="async" draggable={false} />
  );

  return (
    <section className="s-about rv" aria-labelledby="ab-title">
      <div className="ab-door" aria-hidden />
      <div className="ab-track" ref={track}>
        <div className="ab-stick">
          <div className="ab-copy">
            <h2 className="ab-h" id="ab-title">
              <span className="ab-hl"><span>One team.</span></span>
              <span className="ab-hl"><span><em>Every</em> trade</span></span>
              <span className="ab-hl"><span>your stand needs.</span></span>
            </h2>
            <p className="ab-lead">{MANIFEST}</p>
            <button type="button" className="ab-pill" onClick={onContact}>Discuss your project <span aria-hidden>→</span></button>
          </div>

          {/* desktop: the stand, one scene per step */}
          <div className="ab-stage" ref={stage} data-show="p1">
            <div className="ab-move" ref={move}>
              <div className="ab-canvas">
                <div className="ab-pics" role="img" aria-label={STAGES[cur].alt}>
                  {STAGES.map((s) => <Fragment key={s.pic}>{scene(s.file, `ab-plane ab-plane-${s.pic}`)}</Fragment>)}
                </div>
                <svg className="ab-lines" viewBox={`0 0 ${CANVAS.w} ${CANVAS.h}`} preserveAspectRatio="none" aria-hidden>
                  {LINES.map(([x1, y1, x2, y2], i) => <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} />)}
                </svg>
                <div className="ab-floor" style={vars({ left: `${(FLOOR_AT[0] / CANVAS.w) * 100}%`, top: `${(FLOOR_AT[1] / CANVAS.h) * 100}%`, transform: `matrix(${FLOOR_M}, 0, 0)` })}>
                  <p className="ab-floor-1">Designed, built and installed by the same team.</p>
                  {onTour && (
                    <button type="button" className="ab-floor-2" onClick={onTour}>
                      <i className="ab-dim-l" aria-hidden />
                      <svg className="ab-cube" viewBox="0 0 16 16" aria-hidden><path d="M8 1.5 14 5v6l-6 3.5L2 11V5l6-3.5Zm0 0v6.4m0 0L2 5m6 2.9L14 5" /></svg>
                      <span>Interactive 3D tour</span>
                      <i className="ab-dim-r" aria-hidden />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* desktop: the line, and the five steps it opens one after the other; a click on one sends the line there */}
          <div className="ab-method">
            <div className="ab-run" aria-hidden />
            <ol className="ab-steps" aria-label="Our method in five steps">
              {STEPS.map(([name, desc], i) => (
                <li key={name} style={vars({ '--i': i })}>
                  <button type="button" className={`ab-step${i === 0 ? ' on act' : ''}`} aria-current={i === 0 ? 'step' : undefined} onClick={() => api.current.pick(i)}
                    onFocus={(e) => { const b = e.currentTarget; if (!b.classList.contains('on') && b.matches(':focus-visible')) api.current.pick(i); }}>
                    <span className="ab-thumb" aria-hidden>{scene(STAGES[i].file, undefined, THUMB_IMG)}</span>
                    <i className="ab-dot" aria-hidden />
                    <span className="ab-step-name">{pad(i + 1)} — {name}</span>
                    <span className="ab-step-desc">{nobr(desc)}</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>

          {/* up to 1000 px: the five scenes as a strip of cards */}
          <ol className="ab-strip" aria-label="Our method in five steps">
            {STEPS.map(([name, desc], i) => (
              <li className="ab-card" key={name}>
                <div className="ab-card-ph" role="img" aria-label={STAGES[i].alt}>
                  <div className="ab-card-cv">{scene(STAGES[i].file, undefined)}</div>
                </div>
                <p className="ab-card-name">{pad(i + 1)} — {name}</p>
                <p className="ab-card-desc">{nobr(desc)}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className="ab-sf" ref={sf}>
        {/* the twelve savoir-faire as one block of type, like the cover of a printed trade catalogue */}
        <h3 className="ab-sf-intro">Twelve skills, from the first render to dismantling.</h3>
        <div className="ab-poster">
          {SF_GROUPS.map((g) => (
            <div className="ab-pg" key={g.label}>
              <h4 className="ab-pg-k">{g.label}</h4>
              <ul className="ab-pg-l">
                {g.items.map((s, j) => (
                  <Fragment key={s}>
                    <li className={SF_ACCENT.has(s) ? 'ac' : undefined}>{j ? lower1(s) : s}<span className="ab-pp">{j < g.items.length - 1 ? ',' : '.'}</span></li>{' '}
                  </Fragment>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="ab-craft">
          <h3 className="ab-craft-h">The workshop</h3>
          <ul className="ab-tiles">
            {CRAFT.map(([group, items]) => {
              const ph = CRAFT_PHOTO[group];
              return (
                <li className="ab-tile" key={group} style={vars({ '--ar': ph ? ph.w / ph.h : 1 })}>
                  {ph && (
                    <div className="ab-tile-ph" style={{ aspectRatio: `${ph.w} / ${ph.h}` }}>
                      <img src={`${DIR}/${ph.file}.webp?v=1`} alt={ph.alt} width={ph.w} height={ph.h} loading="lazy" decoding="async" />
                    </div>
                  )}
                  <h4 className="ab-tile-name">{group}</h4>
                  <p className="ab-tile-txt">{items.map((it, j) => (j ? lower1(it) : it)).join(', ')}.</p>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
