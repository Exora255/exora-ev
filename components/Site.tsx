'use client';
import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { holdWindow, ramp, TOTAL } from '@/lib/shots';
import { bindDive, applyDive, diveMarks } from '@/lib/dive';
import { lenisRef, tourEnd } from '@/lib/lenis';
import { setState, state, useStore } from '@/lib/store';
import Squeeze from './Squeeze';
import Projects from './site/Projects';

/** The 2D website. It first appears on the laptop screen of the reception counter (see lib/dive.ts), then fills the
 *  window. Past the end of the tour it drops into the page flow (absolute, at the tour's end) and scrolls like any
 *  page: no giant transformed layer to rasterise. */

const EMAIL = 'contact@exora-events.com';   // placeholder, to be confirmed by the client

const MANIFEST = 'Nous dessinons, fabriquons et montons des stands et des pavillons sur mesure, pour les marques qui exposent. Nous partons de ce que vous voulez que l’on retienne, puis nous construisons tout le reste.';

/** the services wheel: they scroll past a fixed line; the one on the line is lit and marked with the arrow */
const SERVICES = [
  'Stands sur mesure', 'Pavillons & espaces pays', 'Stands modulables', 'Conception & rendus 3D', 'Visites virtuelles',
  'Menuiserie & laque', 'Métal & structures', 'Impression grand format', 'Éclairage & écrans LED', 'Mobilier & agencement',
  'Logistique & montage', 'Stockage & réemploi',
];

const STEPS = [
  ['Le brief', 'Votre salon, vos objectifs, votre budget.'],
  ['Le concept', 'Plans, rendus et une visite 3D comme celle-ci.'],
  ['L’atelier', 'Fabrication, finitions, pré-montage.'],
  ['Le montage', 'Installation et lumière, la veille de l’ouverture.'],
  ['Le salon', 'Nous restons là jusqu’au démontage.'],
];

/** what the workshop works with (a table in the manner of an awards list) */
const CRAFT: [string, string[]][] = [
  ['Atelier bois', ['Menuiserie massive', 'Placage noyer & chêne', 'Laque mate & brillante', 'Claustras & tasseaux']],
  ['Métal & structure', ['Cadres acier', 'Structures suspendues', 'Laiton & dorure']],
  ['Image & lumière', ['Impression grand format', 'Caissons rétroéclairés', 'Murs LED', 'Éclairage scénique']],
  ['Espace', ['Mobilier sur mesure', 'Sols & moquettes', 'Végétal']],
];

export default function Site() {
  const clip = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const space = useRef<HTMLDivElement>(null);
  const hint = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLElement>(null);
  const glow = useRef<HTMLDivElement>(null);
  const ready = useStore('ready');
  const webglFailed = useStore('webglFailed');

  useEffect(() => {
    const el = inner.current!, sp = space.current!;
    bindDive(clip.current, layer.current);
    const size = () => { sp.style.height = `${Math.max(0, el.scrollHeight - innerHeight)}px`; lenisRef.current?.resize(); };
    const ro = new ResizeObserver(size); ro.observe(el); size();

    const hero = el.querySelector<HTMLElement>('.s-hero')!;
    const rvs = Array.from(el.querySelectorAll<HTMLElement>('.rv:not(.s-hero)'));
    const what = el.querySelector<HTMLElement>('.s-what')!;
    const words = Array.from(what.querySelectorAll<HTMLElement>('.mw'));
    const items = Array.from(what.querySelectorAll<HTMLElement>('.wheel li'));
    const method = el.querySelector<HTMLElement>('.s-method')!;
    const line = method.querySelector<HTMLElement>('.steps-line i')!;
    const steps = Array.from(method.querySelectorAll<HTMLElement>('.step'));
    let lit = -1, lastEnd = -1, lastY = 0, barOn = false;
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
      const p = state.progress;
      // the hero title builds itself on the laptop screen as we walk up to it
      hero.classList.toggle('on', p >= diveMarks().show1 - 0.05 / TOTAL);
      // the tour HUD steps aside while we go into the screen (the site has its own navigation)
      const ui = 1 - ramp(p, desk.end, desk.end + 0.35 / TOTAL);
      document.documentElement.style.setProperty('--ui', ui.toFixed(3));
      document.documentElement.classList.toggle('diving', ui < 1);
      if (hint.current) hint.current.style.opacity = String(ramp(p, desk.start, desk.start + 0.15 / TOTAL) * (1 - ramp(p, desk.end, desk.end + 0.2 / TOTAL)));
      // the site's own bar: past the hero, hidden while reading down, back as soon as one scrolls up
      const want = inSite && y > innerHeight * 0.9 && (y < lastY - 2 || (barOn && y <= lastY + 2));
      if (want !== barOn) { barOn = want; bar.current?.classList.toggle('on', want); }
      lastY = y;
      if (!inSite) return;
      const H = innerHeight;
      g.x += (mouse.x - g.x) * 0.06; g.y += (mouse.y - g.y) * 0.06;
      if (glow.current) glow.current.style.transform = `translate3d(${g.x}px, ${g.y}px, 0)`;
      for (const r of rvs) if (!r.classList.contains('on') && r.getBoundingClientRect().top < H * 0.84) r.classList.add('on');
      // "what we do": the paragraph lights up word by word, then the services roll past the line
      const wb = what.getBoundingClientRect();
      const k = ramp(-wb.top + H * 0.35, 0, wb.height - H * 0.65);
      const n = Math.round(ramp(k, 0, 0.28) * words.length);
      if (n !== lit) { lit = n; words.forEach((w, i) => w.classList.toggle('lit', i < n)); }
      const f = ramp(k, 0.2, 0.97) * (items.length - 1);
      const row = items[0]?.offsetHeight || 40;
      const show = ramp(k, 0.1, 0.22);
      items.forEach((it, i) => {
        const d = i - f;
        it.style.transform = `translate3d(0, ${d * row}px, 0)`;
        it.style.opacity = String(show * Math.max(0, 1 - Math.abs(d) * 0.17));
        it.classList.toggle('act', Math.abs(d) < 0.5);
      });
      const sb = method.getBoundingClientRect();
      const m = ramp(H * 0.7 - sb.top, 0, sb.height * 0.75);
      line.style.transform = innerWidth < 760 ? `scaleY(${m})` : `scaleX(${m})`;
      steps.forEach((s, i) => s.classList.toggle('done', m >= i / (steps.length - 1) - 0.02));
    };
    gsap.ticker.add(tick);
    return () => { gsap.ticker.remove(tick); ro.disconnect(); removeEventListener('pointermove', onMove); bindDive(null, null); };
  }, []);

  const go = (sel: string) => {
    const t = inner.current?.querySelector<HTMLElement>(sel); const lenis = lenisRef.current;
    if (!t || !lenis) return;
    lenis.scrollTo(tourEnd() + t.offsetTop, { duration: 1.6 });
  };
  const replay = () => lenisRef.current?.scrollTo(holdWindow('difference').start * tourEnd() + 2, { duration: 5 });
  const links = (
    <div className="s-links">
      <button className="link" onClick={() => go('.s-what')}>STUDIO</button>
      <button className="link" onClick={() => go('.s-work')}>RÉALISATIONS</button>
      <button className="link" onClick={() => go('.s-method')}>MÉTHODE</button>
      <button className="link" onClick={() => go('.s-contact')}>CONTACT</button>
    </div>
  );

  return (
    <>
      <div className="site-clip" ref={clip}>
        <div className="site-layer" ref={layer}>
          <div className="site-inner" ref={inner}>
            <section className="s-hero rv">
              {/* our pavilion, rendered in Cycles from the same scene as the tour (scripts/exora/render_hero2d.py) */}
              <div className="hero-media" aria-hidden>{ready && <img src="/site/hero.jpg?v=2" alt="" />}</div>
              <div className="frame">
                <nav className="s-nav">
                  <span className="brand">Exora</span>
                  {links}
                  <button className="btn btn-pill" onClick={() => go('.s-contact')}>Parlons-en <span>↳</span></button>
                </nav>
                <div className="s-hero-body">
                  <p className="kicker mono">Stands &amp; pavillons d’exposition</p>
                  <Squeeze as="h1" html="Des stands<br/><em>dont on se souvient.</em>" />
                  <p className="lead">Conçus, fabriqués et montés par une seule équipe, de la première esquisse au dernier projecteur réglé.</p>
                  <div className="cta">
                    <button className="btn btn-gold" onClick={() => go('.s-contact')}>Parlons de votre salon</button>
                    {!webglFailed && <button className="btn btn-ghost" onClick={replay}>Revoir la visite 3D</button>}
                  </div>
                </div>
                <div className="s-hero-foot mono"><span>Pavillon Exora · rendu 3D</span><span>Défiler ↓</span></div>
              </div>
            </section>

            <section className="s-what">
              <div className="what-stick">
                <div className="what-left">
                  <p className="manifest">
                    <span className="pill mono">CE QUE NOUS FAISONS</span>
                    <span className="mw arrow">↳ </span>
                    {MANIFEST.split(' ').map((w, i) => <span className="mw" key={i}>{w} </span>)}
                  </p>
                  <button className="btn btn-pill" onClick={() => go('.s-method')}>Notre méthode <span>↳</span></button>
                </div>
                <ol className="wheel" aria-label="Nos savoir-faire">
                  {SERVICES.map((name, i) => (
                    <li key={name}><span className="mono num">({String(i + 1).padStart(3, '0')})</span><i>↳</i><span className="name">{name}</span></li>
                  ))}
                </ol>
              </div>
            </section>

            <Projects onContact={() => go('.s-contact')} />

            <section className="s-method rv">
              <div className="s-head">
                <p className="pill mono">MÉTHODE</p>
                <Squeeze as="h2" html="De l’esquisse<br/><em>à l’ouverture</em>" />
              </div>
              <div className="steps">
                <div className="steps-line"><i /></div>
                {STEPS.map(([name, text], i) => (
                  <div className="step" key={name}>
                    <span className="dot" />
                    <span className="mono num">{String(i + 1).padStart(2, '0')}</span>
                    <span className="name">{name}</span>
                    <span className="desc">{text}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="s-craft rv">
              <div className="craft-head">
                <Squeeze as="h2" html="Matières<br/>& métiers" />
                <p className="mono">Ce que notre atelier<br />travaille, de la planche<br />au dernier réglage</p>
              </div>
              {CRAFT.map(([group, list]) => (
                <div className="craft-row" key={group}>
                  <p className="mono grp">{group.toUpperCase()} <sup>[{String(list.length).padStart(2, '0')}]</sup></p>
                  <ul>{list.map((it) => <li key={it}><span>{it}</span><span className="mono">{group.split(' ')[0].toUpperCase()}</span></li>)}</ul>
                </div>
              ))}
            </section>

            <section className="s-contact rv">
              <p className="pill mono">CONTACT</p>
              <Squeeze as="h2" html="Parlons de votre<br/><em>prochain salon</em>" />
              <a className="mail" href={`mailto:${EMAIL}`}>{EMAIL}</a>
              <div className="cta">
                <a className="btn btn-gold" href={`mailto:${EMAIL}?subject=${encodeURIComponent('Projet de stand')}`}>Écrire un message</a>
              </div>
              <footer className="s-foot mono">
                <span>© {new Date().getFullYear()} EXORA EVENTS</span>
                {!webglFailed && <button className="link" onClick={() => lenisRef.current?.scrollTo(0, { duration: 4 })}>REVENIR À LA PORTE ↑</button>}
              </footer>
            </section>
          </div>
        </div>
        <div className="glow" ref={glow} aria-hidden />
      </div>
      <header className="site-bar" ref={bar}>
        <span className="brand">Exora</span>
        {links}
        <button className="btn btn-pill" onClick={() => go('.s-contact')}>Parlons-en <span>↳</span></button>
      </header>
      <div className="site-space" ref={space} aria-hidden />
      <div className="dive-hint mono" ref={hint}>DÉFILEZ POUR ENTRER DANS LE SITE</div>
    </>
  );
}
