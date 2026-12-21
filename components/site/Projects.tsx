'use client';
import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { PROJECTS, type Project } from '@/lib/projects';
import { lenisRef, tourEnd } from '@/lib/lenis';
import { state, useStore } from '@/lib/store';
import Squeeze from '../Squeeze';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** "Quelques — de nos — → — réalisations": sticky 3D scroll-driven exhibition corridor with per-booth ambient
 *  lighting, parallax frames, quick index pills, touch swipe, and fly-in case-study modal. */
export default function Projects({ onContact }: { onContact: () => void }) {
  const entered = useStore('entered');
  const [activeIdx, setActiveIdx] = useState(0);
  const [open, setOpen] = useState<Project | null>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const stickRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLSpanElement>(null);
  const cardRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const mediaRefs = useRef<(HTMLDivElement | null)[]>([]);
  const from = useRef<DOMRect | null>(null);
  const page = useRef<HTMLDivElement>(null);
  const activeRef = useRef(0);
  const touchX = useRef<number | null>(null);

  useEffect(() => {
    activeRef.current = activeIdx;
  }, [activeIdx]);

  // 60fps scroll-driven 3D exhibition corridor synchronized with Lenis
  useEffect(() => {
    let curF = 0;
    let lastActive = 0;
    let laidOut = false;

    const tick = () => {
      if (!state.site && laidOut) return;
      laidOut = true;
      const sec = sectionRef.current;
      const stick = stickRef.current;
      if (!sec || !stick) return;

      const N = PROJECTS.length;
      const travel = sec.offsetHeight - innerHeight;
      let targetF = activeRef.current;
      let progress = N > 1 ? targetF / (N - 1) : 0;

      if (travel > 80) {
        const rect = sec.getBoundingClientRect();
        const raw = clamp(-rect.top / travel, 0, 1);
        progress = clamp((raw - 0.06) / 0.88, 0, 1);
        targetF = progress * (N - 1);
        curF += (targetF - curF) * 0.22;
      } else {
        curF += (targetF - curF) * 0.16;
      }

      const nearest = clamp(Math.round(curF), 0, N - 1);
      if (nearest !== lastActive) {
        lastActive = nearest;
        setActiveIdx(nearest);
      }

      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${progress.toFixed(4)})`;
      }
      stick.style.setProperty('--expo-glow', PROJECTS[nearest].glow);

      const firstCard = cardRefs.current[0];
      const cardW = firstCard?.offsetWidth || Math.min(840, innerWidth * 0.6);
      const gap = clamp(innerWidth * 0.036, 18, 52);
      const stride = cardW + gap;

      for (let i = 0; i < N; i++) {
        const card = cardRefs.current[i];
        if (!card) continue;
        const d = i - curF;
        const absD = Math.abs(d);
        const x = d * stride;
        const z = -Math.min(1.6, absD) * 140;
        const rotY = clamp(-d * 11, -16, 16);
        const scale = 1 - Math.min(1, absD) * 0.12;
        const op = Math.max(0.24, 1 - absD * 0.52);

        card.style.transform = `translate3d(${x.toFixed(1)}px, 0, ${z.toFixed(1)}px) rotateY(${rotY.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
        card.style.opacity = op.toFixed(3);
        card.style.zIndex = String(20 - Math.round(absD * 5));
        card.classList.toggle('is-center', absD < 0.35);

        const media = mediaRefs.current[i];
        if (media) {
          const px = clamp(-d * 26, -34, 34);
          const mScale = 1.08 - Math.min(1, absD) * 0.03;
          media.style.transform = `translate3d(${px.toFixed(1)}px, 0, 0) scale(${mScale.toFixed(3)})`;
        }
      }
    };

    gsap.ticker.add(tick);
    return () => { gsap.ticker.remove(tick); };
  }, []);

  const jumpTo = (idx: number) => {
    const N = PROJECTS.length;
    const clamped = clamp(idx, 0, N - 1);
    setActiveIdx(clamped);

    const sec = sectionRef.current;
    const lenis = lenisRef.current;
    if (!sec || !lenis) return;
    const travel = sec.offsetHeight - innerHeight;
    if (travel <= 80) return;

    const norm = N > 1 ? clamped / (N - 1) : 0;
    const raw = 0.06 + 0.88 * norm;
    const targetY = tourEnd() + sec.offsetTop + travel * raw;
    lenis.scrollTo(targetY, { duration: 1.05 });
  };

  const show = (p: Project, el: HTMLElement) => {
    from.current = el.querySelector('.expo-media-wrap')?.getBoundingClientRect() ?? el.getBoundingClientRect();
    lenisRef.current?.stop();
    setOpen(p);
  };

  useEffect(() => {
    if (!open || !page.current) return;
    const pg = page.current;
    pg.scrollTop = 0;
    const hero = pg.querySelector<HTMLElement>('.pv-hero')!;
    if (!from.current) {
      gsap.set(hero, { opacity: 1 });
      gsap.to(pg, { backgroundColor: 'rgba(14,14,16,1)', duration: 0.45 });
      pg.classList.add('in');
      return;
    }
    const to = hero.getBoundingClientRect(), a = from.current;
    const fly = document.createElement('div');
    fly.className = 'pv-fly';
    fly.style.backgroundImage = `url(${open.img})`;
    Object.assign(fly.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px` });
    document.body.appendChild(fly);
    gsap.set(hero, { opacity: 0 });
    gsap.fromTo(pg, { backgroundColor: 'rgba(14,14,16,0)' }, { backgroundColor: 'rgba(14,14,16,1)', duration: 0.55, ease: 'power2.out' });
    gsap.to(fly, {
      left: to.left, top: to.top, width: to.width, height: to.height, duration: 0.65, ease: 'expo.inOut',
      onComplete: () => { gsap.set(hero, { opacity: 1 }); fly.remove(); pg.classList.add('in'); },
    });
    return () => { fly.remove(); };
  }, [open]);

  const close = () => {
    const pg = page.current; if (!pg || !open) return;
    const hero = pg.querySelector<HTMLElement>('.pv-hero')!;
    const a = hero.getBoundingClientRect();
    const idx = PROJECTS.findIndex((x) => x.id === open.id);
    const cardMedia = cardRefs.current[idx]?.querySelector<HTMLElement>('.expo-media-wrap');
    const to = cardMedia?.getBoundingClientRect();
    pg.classList.remove('in');
    if (!to) { setOpen(null); lenisRef.current?.start(); return; }
    const fly = document.createElement('div');
    fly.className = 'pv-fly';
    fly.style.backgroundImage = `url(${open.img})`;
    Object.assign(fly.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px` });
    document.body.appendChild(fly);
    gsap.set(hero, { opacity: 0 });
    gsap.to(pg, { backgroundColor: 'rgba(14,14,16,0)', duration: 0.6, delay: 0.25 });
    gsap.to(fly, {
      left: to.left, top: to.top, width: to.width, height: to.height, duration: 0.85, ease: 'expo.inOut', delay: 0.1,
      onComplete: () => { fly.remove(); setOpen(null); lenisRef.current?.start(); },
    });
  };

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  });

  const active = PROJECTS[activeIdx] ?? PROJECTS[0];
  const total = String(PROJECTS.length).padStart(2, '0');

  return (
    <section className="s-work" ref={sectionRef}>
      <div className="work-stick" ref={stickRef}>
        <div className="expo-aura" aria-hidden="true" />

        <header className="expo-head rv">
          <div className="expo-title">
            <p className="pill mono">RÉALISATIONS</p>
            <Squeeze as="h2" html="Quelques <em>de nos</em> stands" />
          </div>
          <div className="expo-nav">
            <div className="expo-counter mono">
              <span className="expo-cur">{String(activeIdx + 1).padStart(2, '0')}</span>
              <span className="expo-sep">/</span>
              <span>{total}</span>
            </div>
            <div className="expo-arrows">
              <button
                type="button"
                className="expo-arr"
                onClick={() => jumpTo(activeIdx - 1)}
                disabled={activeIdx === 0}
                aria-label="Réalisation précédente"
              >
                ←
              </button>
              <button
                type="button"
                className="expo-arr"
                onClick={() => jumpTo(activeIdx + 1)}
                disabled={activeIdx === PROJECTS.length - 1}
                aria-label="Réalisation suivante"
              >
                →
              </button>
            </div>
          </div>
        </header>

        <div
          className="expo-viewport"
          onTouchStart={(e) => { touchX.current = e.touches[0]?.clientX ?? null; }}
          onTouchEnd={(e) => {
            if (touchX.current === null) return;
            const dx = (e.changedTouches[0]?.clientX ?? touchX.current) - touchX.current;
            touchX.current = null;
            if (Math.abs(dx) > 42) jumpTo(activeIdx + (dx < 0 ? 1 : -1));
          }}
        >
          {PROJECTS.map((p, idx) => (
            <button
              key={p.id}
              ref={(el) => { cardRefs.current[idx] = el; }}
              type="button"
              data-pid={p.id}
              className={`expo-card ${idx === activeIdx ? 'is-center' : ''}`}
              onPointerMove={(e) => {
                if (idx !== activeIdx) return;
                const r = e.currentTarget.getBoundingClientRect();
                e.currentTarget.style.setProperty('--mx', `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
                e.currentTarget.style.setProperty('--my', `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
              }}
              onClick={(e) => {
                if (idx !== activeIdx) jumpTo(idx);
                else show(p, e.currentTarget);
              }}
            >
              <div className="expo-media-wrap">
                <div className="expo-media" ref={(el) => { mediaRefs.current[idx] = el; }}>
                  {p.diptych ? (
                    <div className="expo-diptych">
                      <img src={entered ? p.img : undefined} alt={p.name} loading="lazy" decoding="async" />
                      <img src={entered ? p.diptych : undefined} alt={`${p.name} détail`} loading="lazy" decoding="async" />
                    </div>
                  ) : (
                    <img src={entered ? p.img : undefined} alt={p.name} loading="lazy" decoding="async" />
                  )}
                </div>
                <div className="expo-scrim" />
                <div className="expo-card-overlay">
                  <div className="expo-card-meta mono">
                    <span>{String(idx + 1).padStart(2, '0')} · {p.type}</span>
                    <span>{p.year}</span>
                  </div>
                  <div className="expo-card-bottom">
                    <div>
                      <h3 className="expo-card-name">{p.name}</h3>
                      <p className="expo-card-sum">{p.summary}</p>
                    </div>
                    <span className="mono expo-cta">Explorer le stand ↗</span>
                  </div>
                </div>
              </div>
            </button>
          ))}
        </div>

        <footer className="expo-foot">
          <div className="expo-pills" role="tablist" aria-label="Sélectionner une réalisation">
            {PROJECTS.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={idx === activeIdx}
                className={`expo-tab mono ${idx === activeIdx ? 'act' : ''}`}
                onClick={() => jumpTo(idx)}
              >
                <span>{String(idx + 1).padStart(2, '0')}</span>
                <b>{p.tab}</b>
              </button>
            ))}
          </div>

          <div className="expo-track"><span ref={progressRef} /></div>

          <div className="expo-foot-right">
            <span className="mono expo-hint">{active.tags.join(' · ')}</span>
            <button type="button" className="btn btn-pill" onClick={onContact}>Votre projet <span>↳</span></button>
          </div>
        </footer>
      </div>

      {open && (
        <div className="pv" ref={page} data-lenis-prevent role="dialog" aria-label={open.name}>
          <button className="pv-close mono" onClick={close}>← RETOUR</button>
          <div className="pv-top">
            <div className="pv-meta">
              <div><p className="mono lab">Type ↘</p><p className="mono val">{open.type}</p></div>
              <div><p className="mono lab">Année ↘</p><p className="mono val">{open.year}</p></div>
              <div><p className="mono lab">Périmètre ↘</p><p className="chips">{open.scope.map((s) => <span key={s} className="mono chip">{s}</span>)}</p></div>
              <div className="wide"><p className="mono lab">Le défi ↘</p><p className="mono val">{open.challenge}</p></div>
            </div>
            <div className="pv-title">
              <h2>{open.name.split(' ').slice(0, -1).join(' ')} <em>{open.name.split(' ').slice(-1)}</em></h2>
              <p className="mono">{open.tags.join(' · ')}</p>
            </div>
            <div className="pv-hero" style={{ backgroundImage: `url(${open.img})` }} />
          </div>
          <div className="pv-body">
            <p className="mono lab2">Ce que nous avons fait</p>
            <p className="pv-did"><span>↳</span> {open.did}</p>
          </div>
          <div className="pv-full" style={{ backgroundImage: `url(${open.more[0]})` }}><span>{open.name}</span></div>
          <div className="pv-body">
            <p className="pill mono">RÉSULTAT</p>
            <p className="pv-did"><span>↳</span> {open.outcome}</p>
          </div>
          <div className="pv-pair">
            <div style={{ backgroundImage: `url(${open.more[2] ?? open.img})` }} />
            <div style={{ backgroundImage: `url(${open.more[1]})` }} />
          </div>
          <div className="pv-end">
            <button className="btn btn-pill" onClick={close}>← Toutes les réalisations</button>
            <button className="btn btn-gold" onClick={() => { close(); setTimeout(onContact, 1000); }}>Un projet comme celui-ci ?</button>
          </div>
        </div>
      )}
    </section>
  );
}
