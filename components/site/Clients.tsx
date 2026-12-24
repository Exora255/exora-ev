'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { lenisRef, tourEnd } from '@/lib/lenis';
import { state } from '@/lib/store';
import { CLIENTS } from '@/lib/site-content';
import './clients.css';

/** The clients: one large photograph, 70% of the page wide. The page stays in place while the scroll slides from one client
 *  to the next, then goes on after the last one. A click opens the project: the photograph moves over and becomes the
 *  right half of the page, its text and its other photographs take the left half. All the positions are in clients.css,
 *  tied to one number, --o (0 = slider, 1 = project open), so they hold when the window changes size. */
const LIST = CLIENTS.list, N = LIST.length;
const src = (id: string, n: number) => `/site/clients/${id}-${n + 1}.webp?v=1`;
const clamp = gsap.utils.clamp;
const Letters = ({ text }: { text: string }) => <>{text.split(' ').map((w, i) => <span key={i} aria-hidden="true">{[...w].map((l, j) => <i key={j}>{l}</i>)}</span>)}</>;

export default function Clients() {
  const root = useRef<HTMLElement>(null), stage = useRef<HTMLDivElement>(null), panel = useRef<HTMLElement>(null);
  const layer = useRef<HTMLDivElement>(null);            // the project's other photographs, over the first one
  const act = useRef({ go: (_: number) => {}, open: () => {}, close: () => {}, start: () => {} });
  const [near, setNear] = useState(false);               // the visitor is on the site: the photographs are fetched
  const [cur, setCur] = useState(0);                     // the client on show
  const [open, setOpen] = useState<number | null>(null); // the project that is open
  const [order, setOrder] = useState<number[]>([]);      // its photographs: the first is on the right page, the others are small

  useEffect(() => {
    const sec = root.current!, st = stage.current!, q = gsap.utils.selector(st);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const slides = q('.cl-slide'), names = q('.cl-name'), line = q('.cl-line i')[0], title = q('.cl-h i'), away = q('.cl-h, .cl-foot, .cl-open, .cl-nav, .cl-glows');
    const letters = (i: number) => names[i].querySelectorAll('i'), show = (i: number) => names[i].querySelector('p');

    // ---- the slider: one timeline, one second per client, and the scroll holds its hand
    const T = gsap.timeline({ paused: true, defaults: { ease: 'power2.inOut' } });
    slides.forEach((s, i) => {
      if (!i) return;
      const t = i - 0.9, d = 0.8, pic = s.querySelector('.cl-pic'), before = slides[i - 1], glow = q('.cl-glows i');
      T.fromTo(s, { xPercent: 101 }, { xPercent: 0, duration: d }, t)
        .fromTo(pic, { xPercent: -64, scale: 1.12 }, { xPercent: 0, scale: 1, duration: d }, t)
        .to(before, { xPercent: -26, duration: d }, t)
        .to(before.querySelector('.cl-shade'), { opacity: 0.75, duration: d, ease: 'none' }, t)
        .to(glow[i - 1], { opacity: 0, duration: d, ease: 'none' }, t).fromTo(glow[i], { opacity: 0 }, { opacity: 1, duration: d, ease: 'none' }, t)
        .to(letters(i - 1), { yPercent: -120, duration: 0.24, ease: 'power2.in', stagger: { amount: 0.08 } }, t)
        .to(show(i - 1), { autoAlpha: 0, duration: 0.18, ease: 'none' }, t)
        .fromTo(letters(i), { yPercent: 120 }, { yPercent: 0, duration: 0.32, ease: 'power3.out', stagger: { amount: 0.1 } }, t + 0.38)
        .fromTo(show(i), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2, ease: 'none' }, t + 0.58);
    });
    T.to({}, { duration: 0.1 }, N - 1.1);
    if (!still) gsap.set(title, { yPercent: 120 });

    let asked = false, begun = false, pos = 0, drawn = -1, shown = 0, last = 0, dir = 1, settling = false, hand = false, arrived = -1, calm = 0;   // hand: the visitor moved the page and nobody finished it yet
    let place = { top: 0, run: 1, want: 0, held: false };             // where the section is, and what the scroll asks for
    let tl: gsap.core.Timeline | null = null, opened = false, asking = -1;   // asking: a click waits for this client to stand still
    const rest = (i: number) => place.top + (i / (N - 1)) * place.run;  // the scroll position where client i stands still
    const measure = () => {
      const lenis = lenisRef.current!, r = sec.getBoundingClientRect(), run = Math.max(1, r.height - st.offsetHeight);
      place = { top: lenis.scroll + r.top, run, want: clamp(0, 1, -r.top / run) * (N - 1), held: r.top <= 1 && -r.top <= run + 1 };
      return r;
    };
    const go = (i: number) => {
      const lenis = lenisRef.current; if (!lenis) return;
      measure(); settling = true; hand = false; asking = -1;
      lenis.scrollTo(rest(clamp(0, N - 1, i)), { duration: still ? 0 : clamp(0.95, 2, 0.8 + 0.22 * Math.abs(i - pos)), immediate: still, easing: (t) => 1 - Math.pow(1 - t, 3), onComplete: () => { settling = false; } });
    };

    const tick = (_: number, ms: number) => {
      const lenis = lenisRef.current;
      if (!asked && state.site) { asked = true; setNear(true); }
      if (!lenis || state.free || document.hidden) return;
      if (!state.site) { if (opened && performance.now() > calm) act.current.close(); return; }
      const r = measure(), H = st.offsetHeight;
      if (opened) { if (!place.held && performance.now() > calm) act.current.close(); return; }
      if (r.bottom <= 0 || r.top >= H) return;
      const a = clamp(0, 1, 1 - r.top / H);                            // the photograph grows into place as the page comes up
      if (a !== arrived) { arrived = a; st.style.setProperty('--a', still ? '1' : a.toFixed(4)); }
      if (!begun && r.top < H * 0.45) { begun = true; if (!still) gsap.to(title, { yPercent: 0, duration: 1.1, ease: 'power4.out', stagger: 0.07 }); }
      pos += (place.want - pos) * (1 - Math.exp(-Math.min(0.05, ms / 1000) * 13)); if (Math.abs(place.want - pos) < 0.0006) pos = place.want;
      if (pos !== drawn) {
        drawn = pos; T.time(still ? Math.round(pos) : pos); gsap.set(line, { scaleX: pos / (N - 1) });
        const n = Math.round(pos); if (n !== shown) { shown = n; setCur(n); }
      }
      if (asking >= 0) {
        if (place.held && Math.abs(place.want - asking) < 0.012) { const i = asking; asking = -1; begin(i); return; }
        if (!settling && Math.round(place.want) !== asking) asking = -1;
      }
      // the hand is off the wheel between two clients: finish the movement it started
      const now = performance.now();
      if (lenis.isScrolling === 'native') { last = now; hand = true; dir = lenis.direction || dir; }
      if (lenis.isTouching) last = now;                                // a finger resting on the screen still holds the page
      if (!place.held || !hand || now - last < 200) return;           // a button that travels through the page is left alone
      const to = lenis.isScrolling === 'smooth' ? clamp(0, N - 1, ((lenis.targetScroll - place.top) / place.run) * (N - 1)) : place.want, f = to % 1;   // where the glide will end
      if (f > 0.004 && f < 0.996) go(Math.floor(to) + (dir > 0 ? (f > 0.035 ? 1 : 0) : (f < 0.965 ? 0 : 1)));   // one notch is enough
    };

    // ---- a project opens and closes
    const alone = (on: boolean) => {                                   // the rest of the site waits behind an open project
      document.documentElement.classList.toggle('cl-reading', on);
      for (const e of [...Array.from(sec.parentElement!.children), document.querySelector('.site-bar')]) if (e && e !== sec) (e as HTMLElement).inert = on;
    };
    const start = () => {                                              // its text is on the page (hidden): everything moves together
      const p = panel.current!, bits = p.querySelectorAll('.cl-back, .cl-event, .cl-p'), small = p.querySelectorAll('.cl-more button');
      tl?.kill();
      tl = gsap.timeline({ onReverseComplete: () => {
        opened = false; alone(false); gsap.killTweensOf(layer.current); layer.current?.replaceChildren(); gsap.set(layer.current, { clearProps: 'all' });
        setOpen(null); lenisRef.current?.start(); last = performance.now(); q<HTMLElement>('.cl-open')[0].focus({ preventScroll: true }); } })
        .to(away, { autoAlpha: 0, duration: 0.35, ease: 'power1.out' }, 0)
        .to(st, { '--o': 1, duration: 1.15, ease: 'power3.inOut' }, 0)
        .set(p, { autoAlpha: 1 }, 0)
        .fromTo(p.querySelectorAll('.cl-big i'), { yPercent: 120 }, { yPercent: 0, duration: 0.9, ease: 'power4.out', stagger: { amount: 0.22 } }, 0.6)
        .fromTo(bits, { autoAlpha: 0, y: 26 }, { autoAlpha: 1, y: 0, duration: 0.75, ease: 'power3.out', stagger: 0.07 }, 0.68);
      if (small.length) tl.fromTo(small, { autoAlpha: 0, y: 60 }, { autoAlpha: 1, y: 0, duration: 0.85, ease: 'power3.out', stagger: 0.09 }, 0.86);
      tl.call(() => { if (!tl?.reversed()) p.querySelector<HTMLElement>('.cl-back')?.focus({ preventScroll: true }); }, [], 0.8);
      p.scrollTop = 0; if (still) { tl.progress(1); p.querySelector<HTMLElement>('.cl-back')?.focus({ preventScroll: true }); }
    };
    const begin = (i: number) => {
      opened = true; settling = false; pos = i; drawn = i; T.time(i); shown = i; setCur(i);
      lenisRef.current?.stop(); alone(true);
      setOrder(LIST[i].photos.map((_, k) => k)); setOpen(i);
    };
    const openIt = () => {
      if (opened || !lenisRef.current) return;
      measure();
      const i = Math.round(place.want), far = Math.abs(place.want - i) > 0.03 || !place.held;
      if (far) { go(i); asking = i; } else { lenisRef.current.scrollTo(rest(i), { immediate: true, force: true }); begin(i); }
    };
    const close = () => {
      if (!opened || !tl || tl.reversed()) return;
      gsap.to(layer.current, { autoAlpha: 0, duration: 0.4 });
      if (still) { tl.progress(0).pause(); tl.eventCallback('onReverseComplete')?.(); return; }
      tl.timeScale(1.35).reverse();
    };
    act.current = { go, open: openIt, close, start };

    let pull = 0;
    const wheel = (e: WheelEvent) => {
      if (state.chat && opened) return;
      last = performance.now(); settling = false; hand = true; if (e.deltaY) dir = Math.sign(e.deltaY);
      if (!opened) { pull = 0; return; }
      const p = panel.current!;                                        // a long text scrolls first; past its end, or beside it, the project closes
      if (p.contains(e.target as Node) && p.scrollHeight > p.clientHeight + 2 && (e.deltaY > 0 ? p.scrollTop + p.clientHeight < p.scrollHeight - 2 : p.scrollTop > 2)) return;
      pull += Math.abs(e.deltaY); if (pull > 90) { pull = 0; close(); }
    };
    const key = (e: globalThis.KeyboardEvent) => {
      if (!state.site || state.chat) return;
      if (opened) { if (e.key === 'Escape') close(); return; }
      if (!place.held || !lenisRef.current || (e.target as HTMLElement).closest?.('input, textarea')) return;
      const d = ['ArrowDown', 'ArrowRight', 'PageDown'].includes(e.key) ? 1 : ['ArrowUp', 'ArrowLeft', 'PageUp'].includes(e.key) ? -1 : 0, to = Math.round(place.want) + d;
      if (d && to >= 0 && to < N) { e.preventDefault(); go(to); }
    };
    const touch = () => { settling = false; hand = true; last = performance.now(); };
    const press = (e: MouseEvent) => { if ((e.target as Element).closest?.('button, a')) hand = false; };
    // the page's length changes with the window: the open project stays in front of the visitor
    const resize = () => {
      if (!opened) return;
      calm = performance.now() + 900;
      setTimeout(() => { const l = lenisRef.current; if (!l || !opened) return; l.resize(); l.scrollTo(tourEnd() + sec.offsetTop + (shown / (N - 1)) * (sec.offsetHeight - st.offsetHeight), { immediate: true, force: true }); }, 120);
    };
    addEventListener('wheel', wheel, { passive: true }); addEventListener('keydown', key, true); addEventListener('resize', resize); addEventListener('touchmove', touch, { passive: true }); addEventListener('click', press, true);
    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick); removeEventListener('wheel', wheel); removeEventListener('keydown', key, true); removeEventListener('resize', resize); removeEventListener('touchmove', touch); removeEventListener('click', press, true);
      if (opened) { lenisRef.current?.start(); alone(false); setOpen(null); }
      tl?.kill(); T.kill(); gsap.killTweensOf(title); st.style.removeProperty('--o');
      gsap.set([title, away, line, q('.cl-slide, .cl-pic, .cl-shade, .cl-glows i, .cl-name i, .cl-name p')], { clearProps: 'all' });
    };
  }, []);

  useLayoutEffect(() => { if (open !== null) act.current.start(); }, [open]);
  // the other photographs of the client on show are ready before the click
  useEffect(() => {
    if (!near) return;
    const t = setTimeout(() => LIST[cur].photos.forEach((_, k) => { if (k) new Image().src = src(LIST[cur].id, k); }), 500);
    return () => clearTimeout(t);
  }, [near, cur]);

  /** a small photograph takes the right page, the one that was there takes its place */
  const swap = (slot: number) => {
    if (open === null || !layer.current) return;
    const c = LIST[open], n = order[slot], box = layer.current, im = new Image();
    setOrder((o) => o.map((v, k) => (k === 0 ? o[slot] : k === slot ? o[0] : v)));
    im.src = src(c.id, n); im.alt = ''; im.style.objectPosition = c.photos[n];
    const put = () => { box.append(im); gsap.fromTo(im, { clipPath: 'inset(0% 100% 0% 0%)', scale: 1.1 }, { clipPath: 'inset(0% 0% 0% 0%)', scale: 1, duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 0.95, ease: 'power3.inOut', onComplete: () => { while (box.firstChild && box.firstChild !== im) box.firstChild.remove(); } }); };
    im.decode().then(put, put);
  };
  const item = open === null ? null : LIST[open];

  return (
    <section className="s-clients" ref={root} lang={CLIENTS.lang} aria-label={CLIENTS.title} style={{ '--n': N - 1 } as React.CSSProperties}>
      <div className="cl-stage" ref={stage}>
        <div className="cl-glows" aria-hidden="true">{LIST.map((c) => <i key={c.id} style={{ '--light': c.light } as React.CSSProperties} />)}</div>
        <h2 className="cl-h" aria-label={CLIENTS.title}>{CLIENTS.title.split(' ').map((w, i) => <span key={i} aria-hidden="true"><i>{w}</i></span>)}</h2>

        <aside className="cl-panel" ref={panel} inert={open === null} data-lenis-prevent aria-label={item?.name}>
          {item && <>
            <button className="cl-back" onClick={() => act.current.close()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4.500M11 5.500L4.500 12l6.500 6.500" /></svg>{CLIENTS.back}</button>
            <div className="cl-body">
              <h3 className="cl-big" aria-label={item.name}><Letters text={item.name} /></h3>
              <p className="cl-event">{item.show}</p>
              {item.about.map((t) => <p className="cl-p" key={t}>{t}</p>)}
              {order.length > 1 && <div className="cl-more" role="group" aria-label={CLIENTS.more}>
                {order.slice(1).map((n, k) => <button key={k} onClick={() => swap(k + 1)} aria-label={`${CLIENTS.more}, ${k + 1}`}><img key={n} src={src(item.id, n)} alt="" style={{ objectPosition: item.photos[n] }} draggable={false} /></button>)}
              </div>}
            </div>
          </>}
        </aside>

        <div className="cl-frame">
          {LIST.map((c, i) => (
            <div className="cl-slide" key={c.id} aria-hidden={i !== cur}>
              <div className={`cl-pic ${c.pair ? 'pair' : ''}`}>
                <img src={near ? src(c.id, 0) : undefined} alt={`${CLIENTS.stand} ${c.name}, ${c.show}`} style={{ objectPosition: c.photos[0] }} decoding="async" draggable={false} />
                {c.pair && <img src={near ? src(c.id, 1) : undefined} alt="" style={{ objectPosition: c.photos[1] }} decoding="async" draggable={false} />}
              </div>
              <div className="cl-shade" />
            </div>
          ))}
          <div className="cl-layer" ref={layer} aria-hidden="true" />
          <div className="cl-foot">
            {LIST.map((c, i) => <div className="cl-name" key={c.id} aria-hidden={i !== cur}><h3 aria-label={c.name}><Letters text={c.name} /></h3><p>{c.show}</p></div>)}
          </div>
          <button className="cl-open" onClick={() => act.current.open()} aria-label={`${CLIENTS.open}: ${LIST[cur].name}`} aria-expanded={open !== null}><span>{CLIENTS.open}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M8.500 7H17v8.500" /></svg></span></button>
        </div>

        <nav className="cl-nav" aria-label={CLIENTS.title}>
          <div className="cl-line" aria-hidden="true"><i /></div>
          <div className="cl-list">{LIST.map((c, i) => <button key={c.id} onClick={() => act.current.go(i)} aria-current={i === cur}>{c.name}</button>)}</div>
        </nav>
      </div>
    </section>
  );
}
