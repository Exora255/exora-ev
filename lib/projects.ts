/** Realizations shown on the scroll-driven exhibition stage and detail modal (photos in public/projects/). */
export type Project = {
  id: string;
  name: string;
  tab: string;
  summary: string;
  tags: string[];
  img: string;
  diptych?: string;                   // optional second portrait image paired side-by-side on wide stage cards
  glow: string;                       // ambient booth light hue (r, g, b)
  type: string;
  year: string;
  scope: string[];
  challenge: string;
  did: string;
  outcome: string;
  more: string[];                     // additional pictures for the project page
};

export const PROJECTS: Project[] = [
  {
    id: 'catic',
    name: 'CATIC Airshow',
    tab: 'CATIC',
    summary: 'Grand pavillon institutionnel bâti sur place : façade texturée, moucharabiehs, mur LED et salle VIP.',
    tags: ['PAVILLON', 'MASHRABIYA', 'MUR LED'],
    img: '/projects/catic-1.jpg',
    glow: '108, 152, 214',
    type: 'Marrakech Airshow · China Defence',
    year: '2026',
    scope: ['FABRICATION', 'FINITIONS MAIN', 'MONTAGE'],
    challenge: 'Construire sur place et finir à la main un grand pavillon institutionnel pour CATIC (China Defence) capable d’accueillir des maquettes aéronautiques et une salle VIP.',
    did: 'De la charpente bois brute à l’ouverture : façade architecturale à enduit texturé, moucharabiehs géométriques, lettrage lumineux, grand mur LED, podiums hexagonaux surélevés et salle de réunion privée.',
    outcome: 'Un pavillon monumental prêt pour l’ouverture du Marrakech Airshow, alliage de savoir-faire artisanal marocain et de précision industrielle.',
    more: ['/projects/catic-2.jpg', '/projects/catic-3.jpg', '/projects/catic-4.jpg'],
  },
  {
    id: 'kaspersky',
    name: 'Kaspersky GITEX',
    tab: 'Kaspersky',
    summary: 'Structure noire et blanche soulignée par un K géant lumineux, bandeau LED émeraude et salle vitrée.',
    tags: ['MENUISERIE', 'LED', 'MONTAGE'],
    img: '/projects/kaspersky-1.jpg',
    glow: '24, 208, 132',
    type: 'GITEX Africa Morocco',
    year: '2026',
    scope: ['FABRICATION', 'FINITIONS', 'MONTAGE'],
    challenge: 'Traduire un design exigeant sur le terrain pour Kaspersky : sur un salon, il n’y a pas de deuxième chance, tout doit être solide et impeccable dès l’ouverture.',
    did: 'Fabrication complète de la structure, des panneaux et des comptoirs, finitions précises noir et blanc soulignées par un bandeau LED vert émeraude au sol, un K géant lumineux et une salle de réunion vitrée.',
    outcome: 'Un stand livré dans les temps, rigide et lumineux, réalisé main dans la main avec les équipes Kaspersky et leur équipe design.',
    more: ['/projects/kaspersky-2.jpg', '/projects/kaspersky-3.jpg'],
  },
  {
    id: 'comen',
    name: 'COMEN WCA',
    tab: 'COMEN',
    summary: 'Stand médical sur mesure à comptoir LED courbé, zones de démonstration clinique et salon d’accueil.',
    tags: ['CONCEPTION', 'LUMIÈRE', 'EXÉCUTION'],
    img: '/projects/comen-1.jpg',
    glow: '74, 178, 224',
    type: 'WCA 2026 · Stand médical',
    year: '2026',
    scope: ['CONCEPTION', 'ATELIER', 'MONTAGE'],
    challenge: 'Donner une présence claire, technique et accueillante à COMEN lors du 19e Congrès Mondial des Anesthésiologistes (WCA 2026) tout en respectant des délais serrés.',
    did: 'Comptoir d’accueil courbé à cadre LED continu, zones de démonstration pour équipements médicaux, écrans intégrés et espace lounge ouvert sous enseigne rétroéclairée.',
    outcome: 'Un stand livré rapidement avec un suivi rapproché à chaque étape et un client pleinement satisfait sur place.',
    more: ['/projects/comen-2.jpg', '/projects/comen-3.jpg'],
  },
  {
    id: 'siel',
    name: 'Salon du Livre',
    tab: 'Livre 26',
    summary: 'Pavillons culturels en chêne clair, mur végétal, lames bois et signalétique rétroéclairée.',
    tags: ['MENUISERIE', 'SIGNALÉTIQUE', 'VÉGÉTAL'],
    img: '/projects/siel-1.jpg',
    glow: '214, 128, 84',
    type: 'Book Fair 2026 · Stands institutionnels',
    year: '2026',
    scope: ['CONCEPTION', 'FABRICATION', 'MONTAGE'],
    challenge: 'Concevoir et livrer plusieurs pavillons culturels et institutionnels au Salon du Livre 2026 avec des finitions soignées et une identité propre à chaque exposant.',
    did: 'Totems en chêne clair et emblèmes rétroéclairés (Trésorerie Générale du Royaume), frises géométriques lumineuses, mur végétal, lames bois et salon de réception (Istituto Italiano di Cultura).',
    outcome: 'Des stands accueillants et vivants tout au long du salon, pensés dans le détail pour les visiteurs comme pour les exposants.',
    more: ['/projects/siel-2.jpg', '/projects/siel-3.jpg'],
  },
  {
    id: 'ctiba',
    name: 'Pavillon CTIBA',
    tab: 'CTIBA',
    summary: 'Stand sur plancher bois avec arbre en relief rétroéclairé, salon privé et production audiovisuelle.',
    tags: ['ARCHITECTURE', 'GRAPHISME', 'AUDIOVISUEL'],
    img: '/projects/ctiba-1.jpg',
    diptych: '/projects/ctiba-3.jpg',
    glow: '124, 186, 98',
    type: 'SIB Exhibition · Stand & Com.',
    year: '2026',
    scope: ['CONCEPTION', 'FABRICATION', 'COMMUNICATION'],
    challenge: 'Mettre en valeur l’expertise du CTIBA (Centre Technique des Industries du Bois et de l’Ameublement) en associant l’architecture du stand à ses supports visuels.',
    did: 'Conception et exécution complète avec plancher bois, claustras et arbre en relief rétroéclairé, complétées par le design graphique, les supports de communication et la production vidéo.',
    outcome: 'Un espace chaleureux avec comptoir d’accueil, salon privé et mur vidéo qui reflète pleinement le savoir-faire du centre.',
    more: ['/projects/ctiba-2.jpg', '/projects/ctiba-3.jpg'],
  },
];
