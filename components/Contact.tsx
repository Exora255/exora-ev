'use client';
import LogoMark from './LogoMark';
import { CONTACT_EMAIL } from '@/lib/contact';

export default function Contact() {
  return (
    <section id="contact" className="contact">
      <LogoMark variant="light" className="contact-mark" />
      <p className="mono eyebrow">PROCHAIN SALON ?</p>
      <h2 className="display">Élevons votre<br /><em>prochaine exposition.</em></h2>
      <div className="contact-row">
        <a className="btn btn-gold" href={`mailto:${CONTACT_EMAIL}?subject=Projet%20de%20stand`}>Écrire à l’équipe</a>
        <a className="btn btn-ghost" href="#configurateur">Configurer mon stand</a>
      </div>
      <footer className="foot mono">
        <span>© {new Date().getFullYear()} EXORA EVENTS</span>
        <span>ELEVATE YOUR EXHIBITION</span>
        <span>CONCEPTION · FABRICATION · MONTAGE</span>
      </footer>
    </section>
  );
}
