'use client';
import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { holdWindow, ramp, TOTAL } from '@/lib/shots';
import { bindDive, applyDive, diveMarks } from '@/lib/dive';
import { lenisRef, tourEnd } from '@/lib/lenis';
import { setState, state, useStore } from '@/lib/store';
import Opening from './site/Opening';
import Clients from './site/Clients';
import Hero from './site/Hero';
import About from './site/About';

/** The 2D website. It first appears on the laptop screen of the reception counter (see lib/dive.ts), then fills the
 *  window. Past the end of the tour it drops into the page flow (absolute, at the tour's end) and scrolls like any
 *  page: no giant transformed layer to rasterise. */

export default function Site() {
  const clip = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const space = useRef<HTMLDivElement>(null);
  const hint = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLElement>(null);
  const glow = useRef<HTMLDivElement>(null);
  const webglFailed = useStore('webglFailed');

  useEffect(() => {
    const el = inner.current!, sp = space.current!;
    bindDive(clip.current, layer.current);
    const size = () => { sp.style.height = `${Math.max(0, el.scrollHeight - innerHeight)}px`; lenisRef.current?.resize(); };
    const ro = new ResizeObserver(size); ro.observe(el); size();

    // the tour and the page are measured in window heights: when the window changes (zoom, full screen, rotation), the visitor
    // stays at the same point of the tour, or on the same spot of the same part of the page. (A phone's address bar also
    // resizes the window: that one is left alone.)
    const parts = ['.s-intro', '.s-clients', '.ab-track', '.ab-sf', '.s-hero'].map((c) => el.querySelector<HTMLElement>(c)).filter((e): e is HTMLElement => !!e);
    const topOf = (e: HTMLElement) => { let t = 0; for (let n: HTMLElement | null = e; n && n !== el; n = n.offsetParent as HTMLElement | null) t += n.offsetTop; return t; };
    let spot = { part: parts[0], at: 0 }, tourAt = 0, wide = innerWidth;
    const resize = () => {
      const lenis = lenisRef.current;
      if (innerWidth === wide && matchMedia('(pointer: coarse)').matches) return;
      wide = innerWidth;
      if (!lenis) return;
      const to = state.site ? tourEnd() + topOf(spot.part) + spot.at * spot.part.offsetHeight : tourAt * tourEnd();
      size(); lenis.scrollTo(to, { immediate: true, force: true });
      lastY = lenis.scroll - tourEnd();                      // nobody scrolled up: the bar stays where it is
    };
    addEventListener('resize', resize);

    const first = el.querySelector<HTMLElement>('.s-intro')!;
    const rvs = Array.from(el.querySelectorAll<HTMLElement>('.rv'));
    let lastEnd = -1, lastY = 0, barOn = false;
    const desk = holdWindow('desk');
    const mouse = { x: innerWidth / 2, y: innerHeight / 2 }, g = { x: innerWidth / 2, y: innerHeight / 2 };
    const onMove = (e: PointerEvent) => { mouse.x = e.clientX; mouse.y = e.clientY; };
    addEventListener('pointermove', onMove, { passive: true });

    const tick = () => {
      const lenis = lenisRef.current; if (!lenis) return;
      const end = tourEnd();
      const y = lenis.scroll - end;
      if (end !== lastEnd) { lastEnd = end; document.documentElement.style.setProperty('--tour-end', `${end}px`); }
      const inSite = y >= -0.5;
      if (inSite !== state.site) {
        setState({ site: inSite });
        document.documentElement.classList.toggle('in-site', inSite);
      }
      if (inSite) applyDive(null, 1);                       // the canvas is paused: make sure the page is flat
      const p = end > 0 ? state.progress : 1;             // no tour (no WebGL): the page is there from the start
      // the opening's title builds itself on the laptop screen as we walk up to it
      first.classList.toggle('on', p >= diveMarks().show1 - 0.05 / TOTAL);
      // the tour HUD steps aside while we go into the screen (the site has its own navigation)
      const ui = 1 - ramp(p, desk.end, desk.end + 0.35 / TOTAL);
      document.documentElement.style.setProperty('--ui', ui.toFixed(3));
      document.documentElement.classList.toggle('diving', ui < 1);
      if (hint.current) hint.current.style.opacity = String(ramp(p, desk.start, desk.start + 0.15 / TOTAL) * (1 - ramp(p, desk.end, desk.end + 0.2 / TOTAL)));
      // the site's own bar: past the opening, hidden while reading down, back as soon as one scrolls up
      const want = inSite && y > innerHeight * 0.9 && (y < lastY - 2 || (barOn && y <= lastY + 2));
      if (want !== barOn) { barOn = want; bar.current?.classList.toggle('on', want); }
      lastY = y;
      if (!inSite) { tourAt = lenis.scroll / end; return; }
      for (const e of parts) { const t = topOf(e); if (t <= y + 1) spot = { part: e, at: (y - t) / Math.max(1, e.offsetHeight) }; }
      const H = innerHeight;
      g.x += (mouse.x - g.x) * 0.06; g.y += (mouse.y - g.y) * 0.06;
      if (glow.current) glow.current.style.transform = `translate3d(${g.x}px, ${g.y}px, 0)`;
      // sections appear as they come up; the film section waits until it is really in view (its night is played once)
      for (const r of rvs) if (!r.classList.contains('on') && r.getBoundingClientRect().top < H * (r.classList.contains('s-hero') ? 0.6 : 0.84)) r.classList.add('on');
    };
    gsap.ticker.add(tick);
    return () => { gsap.ticker.remove(tick); ro.disconnect(); removeEventListener('pointermove', onMove); removeEventListener('resize', resize); bindDive(null, null); };
  }, []);

  const go = (sel: string) => {
    const t = inner.current?.querySelector<HTMLElement>(sel); const lenis = lenisRef.current;
    if (!t || !lenis) return;
    lenis.scrollTo(tourEnd() + t.offsetTop, { duration: 1.6 });
  };
  const replay = () => lenisRef.current?.scrollTo(holdWindow('difference').start * tourEnd() + 2, { duration: 5 });
  const talk = () => setState({ chat: true });               // "Let's talk" and its siblings open the assistant

  return (
    <>
      <div className="site-clip" ref={clip}>
        <div className="site-layer" ref={layer}>
          <div className="site-inner" ref={inner}>
            <Opening onContact={talk} onStory={() => go('.s-clients')} />
            <Clients />
            <About onContact={talk} onTour={webglFailed ? undefined : () => lenisRef.current?.scrollTo(0, { duration: 4 })} />
            <Hero onContact={talk} onReplay={replay} webglFailed={webglFailed} />
          </div>
        </div>
        <div className="glow" ref={glow} aria-hidden />
      </div>
      <header className="site-bar" ref={bar}>
        <img className="brand" src="/site/exora-mark.webp?v=1" alt="Exora Events" width={196} height={168} />
        <button className="btn btn-pill" onClick={talk}>Let’s talk <span aria-hidden="true">↳</span></button>
      </header>
      <div className="site-space" ref={space} aria-hidden />
      <div className="dive-hint mono" ref={hint}>SCROLL TO ENTER THE WEBSITE</div>
    </>
  );
}
