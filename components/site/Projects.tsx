'use client';
import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { PROJECTS, type Project } from '@/lib/projects';
import { lenisRef } from '@/lib/lenis';
import PixelImage, { type PixelHandle } from './PixelImage';
import Squeeze from '../Squeeze';

/** "Quelques — de nos — → — réalisations", a scattered grid of cards, and the project page that opens from a card:
 *  the card's picture flies to its place on the page, then the page builds around it. */
export default function Projects({ onContact }: { onContact: () => void }) {
  const [open, setOpen] = useState<Project | null>(null);
  const from = useRef<DOMRect | null>(null);
  const page = useRef<HTMLDivElement>(null);
  const cards = useRef<Record<string, PixelHandle | null>>({});

  const show = (p: Project, el: HTMLElement) => {
    from.current = el.querySelector('.pix')!.getBoundingClientRect();
    lenisRef.current?.stop();
    setOpen(p);
  };

  // fly the picture from the card to the page's hero, then build the page
  useEffect(() => {
    if (!open || !page.current || !from.current) return;
    const pg = page.current;
    pg.scrollTop = 0;
    const hero = pg.querySelector<HTMLElement>('.pv-hero')!;
    const to = hero.getBoundingClientRect(), a = from.current;
    const fly = document.createElement('div');
    fly.className = 'pv-fly';
    fly.style.backgroundImage = `url(${open.img})`;
    Object.assign(fly.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px` });
    document.body.appendChild(fly);
    gsap.set(hero, { opacity: 0 });
    gsap.fromTo(pg, { backgroundColor: 'rgba(14,14,16,0)' }, { backgroundColor: 'rgba(14,14,16,1)', duration: 0.6, ease: 'power2.out' });
    gsap.to(fly, {
      left: to.left, top: to.top, width: to.width, height: to.height, duration: 1.05, ease: 'expo.inOut',
      onComplete: () => { gsap.set(hero, { opacity: 1 }); fly.remove(); pg.classList.add('in'); },
    });
    return () => { fly.remove(); };
  }, [open]);

  const close = () => {
    const pg = page.current; if (!pg || !open) return;
    const hero = pg.querySelector<HTMLElement>('.pv-hero')!;
    const a = hero.getBoundingClientRect();
    const card = document.querySelector<HTMLElement>(`[data-pid="${open.id}"] .pix`);
    const to = card?.getBoundingClientRect();
    pg.classList.remove('in');
    if (!to) { setOpen(null); lenisRef.current?.start(); return; }
    const fly = document.createElement('div');
    fly.className = 'pv-fly';
    fly.style.backgroundImage = `url(${open.img})`;
    Object.assign(fly.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px` });
    document.body.appendChild(fly);
    gsap.set(hero, { opacity: 0 });
    gsap.to(pg, { backgroundColor: 'rgba(14,14,16,0)', duration: 0.7, delay: 0.3 });
    gsap.to(fly, {
      left: to.left, top: to.top, width: to.width, height: to.height, duration: 0.95, ease: 'expo.inOut', delay: 0.15,
      onComplete: () => { fly.remove(); setOpen(null); lenisRef.current?.start(); cards.current[open.id]?.burst(0.7); },
    });
  };

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  });

  return (
    <section className="s-work">
      <div className="split rv">
        <Squeeze as="h2" html="Quelques" />
        <Squeeze as="h2" html="<em>de nos</em>" />
        <span className="split-arrow">→</span>
        <Squeeze as="h2" html="réalisations" />
      </div>
      <p className="mono split-cap">Une sélection d’espaces, où l’architecture,<br />l’atelier et la lumière se rejoignent</p>

      <div className="work-grid">
        {PROJECTS.map((p) => (
          <button key={p.id} data-pid={p.id} className="pcard" style={{ gridColumn: p.at.col, marginTop: p.at.top }}
            onClick={(e) => show(p, e.currentTarget)}
            onMouseEnter={() => cards.current[p.id]?.burst(0.8)}>
            <div style={{ aspectRatio: p.ratio }} className="pcard-img">
              <PixelImage ref={(h) => { cards.current[p.id] = h; }} src={p.img} alt={p.name} />
            </div>
            <span className="mono tags">{p.tags.join(' / ')}</span>
            <span className="pname"><i>↳</i>{p.name}</span>
          </button>
        ))}
      </div>
      <div className="work-more"><button className="btn btn-pill" onClick={onContact}>Parler de votre projet <span>↳</span></button></div>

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
            <div style={{ backgroundImage: `url(${open.img})` }} />
            <div style={{ backgroundImage: `url(${open.more[1]})` }} />
          </div>
          <div className="pv-end">
            <button className="btn btn-pill" onClick={close}>← Toutes les réalisations</button>
            <button className="btn btn-gold" onClick={() => { close(); setTimeout(onContact, 1300); }}>Un projet comme celui-ci ?</button>
          </div>
        </div>
      )}
    </section>
  );
}
