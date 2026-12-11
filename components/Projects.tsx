'use client';
import { useEffect, useRef } from 'react';
import gsap from 'gsap';

/** Example projects: replace images / copy with real references (see README). */
const PROJECTS = [
  { img: '/projects/signature_CAM_Hero.jpg', t: 'EX Signature', k: 'Stand de marque · Îlot 118 m²', d: 'Le logo Exora Events tracé au sol et élevé en architecture : murs laqués navy, ruban d’or brossé, structure en X.' },
  { img: '/projects/signature_CAM_Ribbon.jpg', t: 'Le ruban', k: 'Détail · Or brossé · LED', d: 'Un ruban qui naît au sol, devient accueil, puis s’élève à cinq mètres.' },
  { img: '/projects/Exora_Final_Render.jpg', t: 'Pavillon Lumière', k: 'Pavillon · 112 m² · Ivoire & bordeaux', d: 'Cadre ivoire continu, canopy suspendue, lounges premium et six tables de réunion.' },
  { img: '/projects/Exora_Interior_View.jpg', t: 'Lounge premium', k: 'Accueil · Mobilier sur mesure', d: 'Bouclé ivoire, marbre et laiton : un salon où l’on prend le temps.' },
  { img: '/projects/Exora_Meeting_View.jpg', t: 'Business lounge', k: 'Réunions · Écran 16:9', d: 'Tables en marbre sous anneaux lumineux, écran à l’image de la marque.' },
  { img: '/projects/signature_CAM_Top.jpg', t: 'Vu du ciel', k: 'Plan · Identité', d: 'Vu d’en haut, le stand redevient ce qu’il a toujours été : votre logo.' },
];

export default function Projects() {
  const sec = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const tick = () => {          // vertical scroll -> horizontal gallery (sticky)
      const s = sec.current, t = track.current; if (!s || !t) return;
      const r = s.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
      const max = t.scrollWidth - innerWidth + 80;
      t.style.transform = `translate3d(${-p * max}px,0,0)`;
      t.querySelectorAll<HTMLElement>('.proj img').forEach((im) => {
        const b = im.getBoundingClientRect(); const c = (b.left + b.width / 2) / innerWidth - 0.5;
        im.style.transform = `translateX(${c * -6}%) scale(1.14)`;
      });
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);
  return (
    <section id="projets" className="projects" ref={sec} style={{ height: `${PROJECTS.length * 55 + 100}vh` }}>
      <div className="projects-sticky">
        <div className="projects-head">
          <p className="mono eyebrow">RÉALISATIONS & CONCEPTS</p>
          <h2 className="display">Des lieux <em>qui marquent.</em></h2>
        </div>
        <div className="projects-track" ref={track}>
          {PROJECTS.map((p, i) => (
            <article className="proj" key={p.t}>
              <div className="proj-img"><img src={p.img} alt={p.t} loading="lazy" /></div>
              <div className="proj-meta">
                <span className="mono">{String(i + 1).padStart(2, '0')}</span>
                <div><h3>{p.t}</h3><p className="mono">{p.k}</p></div>
              </div>
              <p className="proj-d">{p.d}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
