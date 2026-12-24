'use client';
import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';

/** The last page, after the method: the design is approved, everything is delivered. The words on the left say what happens
 *  next; on the right, "la nuit du montage": a fixed camera films a stand being built overnight in a hall (a timelapse
 *  video, or 7 rendered stills as a fallback) while a clock runs from 18:00 to 09:00 (a stand is built the night before the
 *  doors open). A clock row above the frame names each phase; at 09:00 the frame is stamped ready and the headline's "everything"
 *  is underlined. Starts when Site.tsx gives the section the class "on"; reduced motion shows the 09:00 state. */

/** the night's phases (start in minutes after 18:00) and the note shown beside the clock for each */
const PH = [
  { t: 0, name: 'Marking out', note: 'The hall is empty. We mark out your stand on the floor.' },
  { t: 150, name: 'Floor', note: 'The floor goes down, panel by panel.' },
  { t: 300, name: 'Structure', note: 'The walls go up, the truss is hoisted.' },
  { t: 480, name: 'Finishes', note: 'Parquet, paint, furniture still in its wrapping.' },
  { t: 660, name: 'Lighting', note: 'The stand’s own lights take over.' },
  { t: 810, name: 'Signage', note: 'The sign, the plants, one last vacuum.' },
  { t: 900, name: 'Opening', note: 'The stand is yours.' },
];
const END = 900;                       // minutes from 18:00 to 09:00
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const hhmm = (m: number) => { const t = (18 * 60 + Math.floor(m)) % 1440; return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
const sm = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * x);

const FV = 'v=5';                                        // bump after re-rendering: /site is served immutable
const FRAMES = PH.map((_, i) => `/site/nuit/n${i}`);   // one rendered frame per phase (webp, jpg fallback)
const pad = (n: number) => String(n).padStart(2, '0');
/** the camera's timestamp: the night of 21.12, past midnight it is the 22nd; the seconds race with the clock */
const stamp = (m: number) => {
  const t = 18 * 60 + m, day = t >= 1440 ? 22 : 21, mm = Math.floor(t) % 1440;
  return `${day}.12 · ${pad(Math.floor(mm / 60))}:${pad(mm % 60)}:${pad(Math.floor((t % 1) * 60))}`;
};

/** the live feed after 09:00: real seconds from 22.12 · 09:00:00 */
const liveStamp = (sec: number) => `22.12 · ${pad(9 + Math.floor(sec / 3600))}:${pad(Math.floor(sec / 60) % 60)}:${pad(sec % 60)}`;
const LIVE_FRAMES = ['/site/nuit/n6b', '/site/nuit/n6c'];
const VV = 'v=2';                      // the night as a timelapse video (falls back to the stills if it cannot play)
const VIDEO_WAIT = 2500;               // ms after the trigger before giving up on the video
type RVFC = (cb: (now: number, meta: { mediaTime: number }) => void) => number;

type Props = { onContact: () => void; onReplay: () => void; webglFailed: boolean };
export default function Hero({ onContact, onReplay, webglFailed }: Props) {
  const root = useRef<HTMLElement>(null);
  const fig = useRef<HTMLElement>(null);
  const play = useRef<() => void>(() => {});
  const [done, setDone] = useState(false);

  useEffect(() => {
    const sec = root.current!, f = fig.current!;
    const rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const imgs = Array.from(f.querySelectorAll<HTMLImageElement>('.hp-img'));
    const push = f.querySelector<HTMLElement>('.hp-push')!, frame = f.querySelector<HTMLElement>('.hp-frame')!;
    const ts = f.querySelector<HTMLElement>('.hp-ts')!;
    const ready = (img?: HTMLImageElement) => !!img && img.complete && img.naturalWidth > 0;
    // n0 is eager; the others are fetched and decoded right after the first paint
    requestAnimationFrame(() => imgs.slice(1, PH.length).forEach((img) => { img.loading = 'eager'; img.decode?.().catch(() => {}); }));
    // the live variants (n6b, n6c) are fetched only once n6 is in; a missing file never loads, so it is never shown
    const loadAlts = () => imgs.slice(PH.length).forEach((img) => {
      const src = img.parentElement?.querySelector('source');
      if (src?.dataset.srcset) src.srcset = src.dataset.srcset;
      if (img.dataset.src && !img.getAttribute('src')) img.src = img.dataset.src;
    });
    const n6 = imgs[PH.length - 1];
    if (ready(n6)) loadAlts(); else n6?.addEventListener('load', loadAlts, { once: true });
    const vid = f.querySelector<HTMLVideoElement>('.hp-vid');
    let vidUp = false;
    const hideVid = () => { vid?.classList.remove('on'); vidUp = false; };
    let shown = 0, drop = 0, z = 1;
    const flick = () => { frame.classList.remove('flick'); void frame.offsetWidth; frame.classList.add('flick'); };
    /** short dissolve (the incoming frame is raised and fades in on top), or a hard cut when cut is true */
    const show = (i: number, cut = false) => {
      const prev = shown; shown = i;
      const img = imgs[i]; img.style.zIndex = String(++z);
      const rest = () => { imgs.forEach((im, j) => { if (j !== i) im.classList.remove('on'); }); hideVid(); };
      clearTimeout(drop);
      if (cut) { f.classList.add('cut'); img.classList.add('on'); rest(); void img.offsetWidth; f.classList.remove('cut'); return; }
      img.classList.add('on');
      drop = window.setTimeout(rest, 320);
      if (prev !== i) flick();
    };
    const digits = Array.from(sec.querySelectorAll<HTMLElement>('.hp-d'));
    const num = sec.querySelector<HTMLElement>('.hp-n')!, name = sec.querySelector<HTMLElement>('.hp-name')!, note = sec.querySelector<HTMLElement>('.hp-note')!;
    // .run blinks the clock's colon; .done holds it, shows the replay button and underlines the headline's "everything"
    const setRun = (on: boolean) => {
      f.classList.toggle('run', on); f.classList.toggle('done', !on);
      sec.classList.toggle('hero-run', on); sec.classList.toggle('hero-done', !on);
    };
    const segs = Array.from(f.querySelectorAll<HTMLElement>('.hp-seg i'));
    const ticks = Array.from(f.querySelectorAll<HTMLElement>('.hp-tick'));
    let txt = '', phase = -1, videoMode = false, curM = 0;

    const render = (m: number) => {
      const s = hhmm(m).replace(':', '');
      if (s !== txt) { for (let i = 0; i < 4; i++) if (s[i] !== txt[i]) digits[i].textContent = s[i]; txt = s; }
      let p = 0; while (p < PH.length - 1 && m >= PH[p + 1].t) p++;
      for (let i = 0; i < segs.length; i++) segs[i].style.transform = `scaleX(${clamp((m - PH[i].t) / (PH[i + 1].t - PH[i].t), 0, 1).toFixed(4)})`;
      curM = m;
      if (!videoMode && p !== shown && ready(imgs[p])) show(p);   // not decoded yet: hold the current frame
      push.style.transform = `scale(${(1 + 0.05 * (m / END)).toFixed(4)})`;
      ts.textContent = stamp(m);
      if (p !== phase) {
        phase = p;
        num.textContent = `${String(p + 1).padStart(2, '0')} / ${String(PH.length).padStart(2, '0')}`;
        name.textContent = PH[p].name; note.textContent = PH[p].note;
        ticks.forEach((t, i) => t.classList.toggle('on', i <= p));
      }
    };

    const proxy = { m: 0 };
    let tw: gsap.core.Tween | null = null;
    const cam = f.querySelector<HTMLElement>('.hp-cam')!;
    // after 09:00 the feed stays live: n6 -> n6b -> n6c (only the variants that have loaded) and a real-time timestamp
    const LIVE = [PH.length - 1, PH.length, PH.length + 1];
    let loop = 0, li = 0;
    const stopLoop = () => { clearInterval(loop); loop = 0; };
    const startLoop = () => {
      stopLoop(); li = 0;
      const t0 = performance.now();
      let lastStep = t0;
      loop = window.setInterval(() => {
        const now = performance.now();
        ts.textContent = liveStamp(Math.floor((now - t0) / 1000));
        if (now - lastStep < 2200 || document.hidden || !sec.classList.contains('on')) return;
        lastStep = now;
        for (let k = 1; k <= LIVE.length; k++) {
          const n = (li + k) % LIVE.length;
          if (ready(imgs[LIVE[n]])) { if (n !== li) { li = n; show(LIVE[n]); } break; }
        }
      }, 250);
    };
    const finish = () => {
      render(END);
      cam.textContent = 'CAM 02 · HALL 4 · DAY 1';
      const last = imgs[PH.length - 1];   // not decoded yet: hold the current frame until it is
      if (shown !== PH.length - 1 && last) last.addEventListener('load', () => { if (phase === PH.length - 1 && shown < PH.length - 1) show(PH.length - 1); }, { once: true });
      setRun(false); setDone(true);
      if (!rm) startLoop();
    };
    // the stills sequence (also the fallback when the video cannot play)
    const runStills = (delay: number) => {
      videoMode = false; token++; clearTimeout(wait);
      if (vid) { vid.pause(); hideVid(); }
      tw?.kill();
      tw = gsap.to(proxy, { m: END, duration: Math.max(0.6, 8.6 * (1 - proxy.m / END)), delay, ease: 'sine.inOut', onUpdate: () => render(proxy.m), onComplete: finish });
    };
    let vidOk = !!vid && !rm, wait = 0, token = 0;
    const fallback = () => { if (!videoMode) return; vidOk = false; proxy.m = curM; runStills(0); };
    const rvfc = vid ? (vid as unknown as { requestVideoFrameCallback?: RVFC }).requestVideoFrameCallback?.bind(vid) : undefined;
    /** the clock, labels, rail and timestamp follow the video's own time (per presented frame when the browser can say) */
    const driveVideo = () => {
      const my = ++token;
      const step = (t?: number) => {
        if (my !== token || !videoMode || !vid) return;
        if (!vidUp && !vid.paused && !vid.seeking && vid.readyState >= 2 && vid.currentTime < 1) {
          clearTimeout(wait); vidUp = true; vid.style.zIndex = String(++z); vid.classList.add('on');   // a cut, over n0
        }
        const d = vid.duration;
        if (d && isFinite(d)) render(clamp((t ?? vid.currentTime) / d, 0, 1) * END);
        if (rvfc) rvfc((_, meta) => step(meta.mediaTime)); else requestAnimationFrame(() => step());
      };
      step();
    };
    play.current = () => {
      tw?.kill(); stopLoop(); clearTimeout(wait); proxy.m = 0; videoMode = false;
      show(0, true);                      // replay: straight back to the empty floor, no dissolve from the finished stand
      cam.textContent = 'CAM 02 · HALL 4 · SET-UP';
      render(0);
      setRun(true); setDone(false);
      if (vid && (vid.error || vid.networkState === 3)) vidOk = false;   // NETWORK_NO_SOURCE: the files are not there
      if (!vidOk || !vid) { runStills(0.6); return; }
      videoMode = true;
      wait = window.setTimeout(fallback, VIDEO_WAIT);
      vid.muted = true;
      try { vid.currentTime = 0; } catch { /* not seekable yet: it starts at 0 anyway */ }
      vid.play()?.catch((e: DOMException) => { if (e?.name !== 'AbortError') fallback(); });
      driveVideo();
    };
    const onEnded = () => { if (!videoMode) return; videoMode = false; token++; finish(); };   // finish crossfades to n6 and goes live
    const onErr = () => { vidOk = false; fallback(); };
    const lastSrc = vid?.querySelector('source:last-of-type');

    if (rm) {                            // no video: drop its sources so it is not even downloaded
      if (vid) { vid.querySelectorAll('source').forEach((el) => el.remove()); vid.load(); }
      play.current = finish; finish(); return () => clearTimeout(drop);
    }
    if (vid) { vid.muted = true; vid.addEventListener('ended', onEnded); vid.addEventListener('error', onErr); }
    lastSrc?.addEventListener('error', onErr);
    render(0);
    let started = false;
    const check = () => {
      const on = sec.classList.contains('on');
      if (on && !started) { started = true; play.current(); }
      else if (videoMode && vid && !vid.ended) { if (on) vid.play()?.catch(() => {}); else vid.pause(); }
      else if (tw && tw.progress() < 1) { if (on) tw.resume(); else tw.pause(); }
    };
    const mo = new MutationObserver(check);
    mo.observe(sec, { attributes: true, attributeFilter: ['class'] });
    check();
    return () => {
      mo.disconnect(); tw?.kill(); clearTimeout(drop); clearTimeout(wait); stopLoop(); token++;
      vid?.removeEventListener('ended', onEnded); vid?.removeEventListener('error', onErr); lastSrc?.removeEventListener('error', onErr);
    };
  }, []);

  return (
    <section className="s-hero rv" ref={root}>
      <div className="frame">

        <div className="hero-grid">
          <div className="hero-copy">
            <h2 className="hero-h">
              <span className="hl"><span>The design is approved.</span></span>{' '}
              <span className="hl"><span>We deliver <em className="hero-all">everything</em>.</span></span>
            </h2>
            <div className="lead">
              <p>The workshop takes over: everything is built, finished and <span className="nw">pre-assembled</span> there. The same team then delivers the stand and installs it in the hall, the day before opening.</p>
              <p>At 9 a.m. it is yours: furnished, lit and ready for your visitors. And we stay until it comes down.</p>
            </div>
            <div className="hero-cta">
              <button className="hero-go" onClick={onContact}><span>Let’s talk about your show</span><i aria-hidden="true">→</i></button>
              {!webglFailed && <button className="hero-alt mono" onClick={onReplay}>Replay the 3D tour <span aria-hidden="true">↺</span></button>}
            </div>
          </div>

          <figure className="hp" ref={fig}>
            <div className="hp-in">
              <div className="hp-head">
                <p className="hp-time" aria-hidden="true">
                  <span className="hp-d">1</span><span className="hp-d">8</span><span className="hp-col">:</span><span className="hp-d">0</span><span className="hp-d">0</span>
                </p>
                <div className="hp-phase" aria-hidden="true">
                  <p className="mono hp-k"><span className="hp-n">01 / 07</span><span className="hp-name">{PH[0].name}</span></p>
                  <p className="hp-note">{PH[0].note}</p>
                </div>
                <button className={`hp-replay hp-replay-row ${done ? 'show' : ''}`} onClick={() => play.current()} disabled={!done} tabIndex={done ? 0 : -1}>
                  <span aria-hidden="true">↺</span> Replay the night
                </button>
              </div>
              <div className="hp-sheet">
                <div className="hp-dawn" aria-hidden="true" />
                <div className="hp-frame">
                  <div className="hp-push">
                    {FRAMES.map((src, i) => (
                      <picture key={src}>
                        <source srcSet={`${src}.webp?${FV}`} type="image/webp" />
                        <img className={`hp-img ${i === 0 ? 'on' : ''}`} src={`${src}.jpg?${FV}`} alt="" width={1440} height={1037}
                          loading={i === 0 ? 'eager' : 'lazy'} fetchPriority={i === 0 ? 'high' : 'auto'} decoding="async" />
                      </picture>
                    ))}
                    {LIVE_FRAMES.map((src) => (
                      <picture key={src}>
                        <source data-srcset={`${src}.webp?${FV}`} type="image/webp" />
                        <img className="hp-img" data-src={`${src}.jpg?${FV}`} alt="" width={1440} height={1037} decoding="async" />
                      </picture>
                    ))}
                    <video className="hp-vid" muted playsInline preload="auto" poster={`/site/nuit/n0.jpg?${FV}`} aria-hidden="true" tabIndex={-1}>
                      <source src={`/site/nuit/nuit.webm?${VV}`} type="video/webm" />
                      <source src={`/site/nuit/nuit.mp4?${VV}`} type="video/mp4" />
                    </video>
                  </div>
                  <div className="hp-scrim" aria-hidden="true" />
                  <div className="hp-flash" aria-hidden="true" />
                  <div className="hp-grain" aria-hidden="true" />
                  <p className="hp-hud hp-hud-top" aria-hidden="true"><span className="hp-rec"><i />REC</span><span className="hp-cam">CAM 02 · HALL 4 · SET-UP</span></p>
                  <p className="hp-hud hp-hud-low" aria-hidden="true"><span className="hp-ts">21.12 · 18:00:00</span><span>3D RENDER</span></p>
                  <button className={`hp-replay hp-replay-hud ${done ? 'show' : ''}`} onClick={() => play.current()} disabled={!done} tabIndex={done ? 0 : -1}>
                    <span aria-hidden="true">↺</span> Replay the night
                  </button>
                  <svg className="hp-stampsvg" viewBox="-112 -42 224 84" fill="none" stroke="currentColor" aria-hidden="true" focusable="false">
                    <g transform="rotate(-5)">
                      <g className="hp-stamp">
                        <rect x="-104" y="-33" width="208" height="66" rx="3" fill="rgba(11,10,11,.55)" />
                        <rect x="-97" y="-26" width="194" height="52" rx="2" strokeOpacity=".62" />
                        <text x="0" y="4" className="stamp">READY · 09:00</text>
                        <text x="0" y="19" className="small">DOORS OPEN</text>
                      </g>
                    </g>
                  </svg>
                </div>
              </div>
              <div className="hp-rail" aria-hidden="true">
                <div className="hp-bar">
                  {PH.slice(0, -1).map((ph, i) => <span className="hp-seg" key={ph.name} style={{ flexGrow: PH[i + 1].t - ph.t }}><i /></span>)}
                </div>
                <div className="hp-ticks">
                  {PH.map((ph) => <span className="hp-tick mono" key={ph.name} style={{ left: `${(ph.t / END) * 100}%` }}>{hhmm(ph.t)}</span>)}
                </div>
              </div>
            </div>
            <figcaption className="hp-sr">3D-rendered timelapse of a stand built in one night, from 6 p.m. to 9 a.m.: marking out, floor, structure, finishes, lighting, signage, then the doors open.</figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
