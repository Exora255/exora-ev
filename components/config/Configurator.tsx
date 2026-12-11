'use client';
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import type { Cfg, StandType } from './ConfigStand';
import { CONTACT_EMAIL } from '@/lib/contact';

const ConfigCanvas = dynamic(() => import('./ConfigStand'), { ssr: false });

const TYPES: { id: StandType; t: string; open: number; d: string }[] = [
  { id: 'lineaire', t: 'Linéaire', open: 1, d: '1 face ouverte' },
  { id: 'angle', t: 'Angle', open: 2, d: '2 faces ouvertes' },
  { id: 'peninsule', t: 'Péninsule', open: 3, d: '3 faces ouvertes' },
  { id: 'ilot', t: 'Îlot', open: 4, d: '4 faces ouvertes' },
];
const SIZES: [number, number][] = [[3, 3], [6, 3], [6, 6], [9, 6], [12, 8]];
const COLORS = [
  { c: '#182f58', n: 'Navy Exora' }, { c: '#f1ece3', n: 'Ivoire' }, { c: '#151517', n: 'Noir' },
  { c: '#650b29', n: 'Bordeaux' }, { c: '#2f4a3a', n: 'Vert forêt' },
];
const OPTIONS: { k: keyof Cfg; t: string }[] = [
  { k: 'counter', t: 'Comptoir d’accueil' }, { k: 'lounge', t: 'Espace lounge' }, { k: 'screen', t: 'Écran LED' },
  { k: 'plants', t: 'Végétal' }, { k: 'led', t: 'Lignes LED' }, { k: 'ring', t: 'Anneau suspendu' },
];

export default function Configurator({ low }: { low: boolean | null }) {
  const [cfg, setCfg] = useState<Cfg>({ type: 'angle', size: [6, 6], h: 3, main: '#182f58', accent: 'or', name: 'Exora Events', logo: null,
    counter: true, lounge: true, screen: true, plants: true, led: true, ring: false });
  const [active, setActive] = useState(false);
  const ref = useRef<HTMLElement>(null);
  const set = <K extends keyof Cfg>(k: K, v: Cfg[K]) => setCfg((c) => ({ ...c, [k]: v }));
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setActive(e.isIntersecting), { rootMargin: '20% 0px' });
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, []);

  const onLogo = (f?: File) => {
    if (!f) return;
    const r = new FileReader(); r.onload = () => set('logo', String(r.result)); r.readAsDataURL(f);
  };
  const type = TYPES.find((t) => t.id === cfg.type)!;
  const area = cfg.size[0] * cfg.size[1];
  const opts = OPTIONS.filter((o) => cfg[o.k]).map((o) => o.t);
  const summary = `Type : ${type.t} (${type.d})\nDimensions : ${cfg.size[0]} × ${cfg.size[1]} m — ${area} m²\nHauteur : ${cfg.h} m\nCouleur : ${COLORS.find((c) => c.c === cfg.main)?.n ?? cfg.main}\nFinition : ${cfg.accent}\nMarque : ${cfg.name}\nOptions : ${opts.join(', ') || '—'}`;
  const mail = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`Demande de devis — stand ${type.t} ${area} m²`)}&body=${encodeURIComponent(`Bonjour,\n\nVoici la configuration de mon stand :\n\n${summary}\n\nSalon / date : \nVille : \n\nMerci !`)}`;
  const capture = () => {
    const c = ref.current?.querySelector('canvas'); if (!c) return;
    const a = document.createElement('a'); a.download = 'mon-stand-exora.png'; a.href = c.toDataURL('image/png'); a.click();
  };

  return (
    <section id="configurateur" className="config" ref={ref}>
      <div className="config-head">
        <p className="mono eyebrow">CONFIGURATEUR</p>
        <h2 className="display">Votre stand,<br /><em>en soixante secondes.</em></h2>
        <p className="lead">Choisissez un format, vos couleurs et déposez votre logo. Le stand se construit en direct — tournez autour, puis envoyez-le-nous.</p>
      </div>
      <div className="config-body">
        <aside className="panel">
          <fieldset><legend className="mono">01 · FORMAT</legend>
            <div className="chips">{TYPES.map((t) => (
              <button key={t.id} className={`chip ${cfg.type === t.id ? 'on' : ''}`} onClick={() => set('type', t.id)}>
                <TypeIcon open={t.open} /><span>{t.t}</span><small>{t.d}</small>
              </button>))}</div>
          </fieldset>
          <fieldset><legend className="mono">02 · SURFACE</legend>
            <div className="seg">{SIZES.map((s) => (
              <button key={s.join('x')} className={cfg.size[0] === s[0] && cfg.size[1] === s[1] ? 'on' : ''} onClick={() => set('size', s)}>{s[0]}×{s[1]}</button>))}</div>
            <div className="seg small">{[2.5, 3, 4].map((h) => (
              <button key={h} className={cfg.h === h ? 'on' : ''} onClick={() => set('h', h)}>H {String(h).replace('.', ',')} m</button>))}</div>
          </fieldset>
          <fieldset><legend className="mono">03 · IDENTITÉ</legend>
            <div className="swatches">{COLORS.map((c) => (
              <button key={c.c} title={c.n} className={cfg.main === c.c ? 'on' : ''} style={{ background: c.c }} onClick={() => set('main', c.c)} />))}
              <label className="swatch-custom" title="Couleur libre"><input type="color" value={cfg.main} onChange={(e) => set('main', e.target.value)} />+</label>
            </div>
            <div className="seg small">{(['or', 'argent', 'noyer'] as const).map((a) => (
              <button key={a} className={cfg.accent === a ? 'on' : ''} onClick={() => set('accent', a)}>{a === 'or' ? 'Or brossé' : a === 'argent' ? 'Argent' : 'Noyer'}</button>))}</div>
            <input className="field" value={cfg.name} maxLength={28} onChange={(e) => set('name', e.target.value)} placeholder="Nom de votre marque" />
            <label className="upload">
              <input type="file" accept="image/png,image/svg+xml,image/jpeg,image/webp" onChange={(e) => onLogo(e.target.files?.[0])} />
              <span>{cfg.logo ? 'Logo importé ✓ — changer' : 'Déposer votre logo (PNG transparent)'}</span>
            </label>
          </fieldset>
          <fieldset><legend className="mono">04 · ÉQUIPEMENTS</legend>
            <div className="toggles">{OPTIONS.map((o) => (
              <button key={o.k} className={`tog ${cfg[o.k] ? 'on' : ''}`} onClick={() => set(o.k, !cfg[o.k] as never)}><i />{o.t}</button>))}</div>
          </fieldset>
        </aside>
        <div className="stage-3d">
          {low !== null && <ConfigCanvas cfg={cfg} active={active} low={low} />}
          <div className="stage-badge mono">{type.t.toUpperCase()} · {cfg.size[0]} × {cfg.size[1]} M · {area} M² · H {String(cfg.h).replace('.', ',')} M</div>
          <p className="stage-help mono">GLISSER POUR TOURNER · MOLETTE POUR ZOOMER</p>
          <div className="stage-actions">
            <button className="btn btn-ghost" onClick={capture}>Télécharger l’image</button>
            <a className="btn btn-gold" href={mail}>Recevoir mon devis</a>
          </div>
        </div>
      </div>
    </section>
  );
}

function TypeIcon({ open }: { open: number }) {
  // plan icon: walls (gold) on the closed sides
  const sides = [open < 4, open < 3, open < 2];       // back, left, right
  return (
    <svg viewBox="0 0 40 40" className="type-ico" aria-hidden>
      <rect x="6" y="6" width="28" height="28" rx="2" fill="none" stroke="currentColor" strokeOpacity=".35" />
      {sides[0] && <line x1="6" y1="6" x2="34" y2="6" stroke="#d4af37" strokeWidth="3" />}
      {sides[1] && <line x1="6" y1="6" x2="6" y2="34" stroke="#d4af37" strokeWidth="3" />}
      {sides[2] && <line x1="34" y1="6" x2="34" y2="34" stroke="#d4af37" strokeWidth="3" />}
      {open === 4 && <rect x="15" y="17" width="10" height="4" fill="#d4af37" />}
    </svg>
  );
}
