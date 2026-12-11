'use client';
import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const STEPS = [
  { n: '01', t: 'Écouter', d: 'Brief, objectifs du salon, contraintes du hall, ADN de marque. Nous traduisons votre identité en intentions d’espace.', k: 'Brief · Audit · Budget' },
  { n: '02', t: 'Dessiner', d: 'Plans, modélisation 3D et rendus photoréalistes. Vous visitez votre stand, en ligne, avant qu’il n’existe.', k: 'Plans · 3D · Rendus' },
  { n: '03', t: 'Fabriquer', d: 'Menuiserie, laque, métal, impression grand format, LED : chaque pièce est produite et pré-montée en atelier.', k: 'Atelier · Finitions · Contrôle' },
  { n: '04', t: 'Livrer', d: 'Transport, montage, réglage lumière, démontage. Le jour J, vous n’avez qu’une chose à faire : recevoir.', k: 'Logistique · Montage · Jour J' },
];

export default function Method() {
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('.step').forEach((el, i) => {
        gsap.from(el, { y: 60, opacity: 0, duration: 1.1, ease: 'power3.out', delay: i * 0.08,
          scrollTrigger: { trigger: el, start: 'top 88%' } });
      });
      gsap.from('.method-title .line > span', { yPercent: 110, duration: 1.2, ease: 'power4.out', stagger: 0.1,
        scrollTrigger: { trigger: '.method-title', start: 'top 80%' } });
    }, root);
    ScrollTrigger.refresh();
    return () => ctx.revert();
  }, []);
  return (
    <section id="methode" className="section method" ref={root}>
      <p className="mono eyebrow">NOTRE MÉTHODE</p>
      <h2 className="method-title display">
        <span className="line"><span>Du premier trait</span></span>
        <span className="line"><span>au <em>jour J.</em></span></span>
      </h2>
      <div className="steps">
        {STEPS.map((s) => (
          <article className="step" key={s.n}>
            <span className="step-n mono">{s.n}</span>
            <h3>{s.t}</h3>
            <p>{s.d}</p>
            <span className="mono step-k">{s.k}</span>
          </article>
        ))}
      </div>
    </section>
  );
}
