/** Work shown on the 2D site.
 *  PLACEHOLDER: until the client sends its real projects, each card is one space of the concept pavilion visited in 3D
 *  (stills in public/site/). Replace entries here; layout positions stay in `at`. */
export type Project = {
  id: string;
  name: string;
  tags: string[];
  img: string;
  ratio: string;                 // card aspect (CSS aspect-ratio)
  at: { col: string; top: string };   // place in the 12-column scattered grid, and its vertical offset
  type: string;
  year: string;
  scope: string[];
  challenge: string;
  did: string;
  outcome: string;
  more: string[];                // other pictures for the project page
};

export const PROJECTS: Project[] = [
  {
    id: 'pavillon', name: 'Le pavillon', tags: ['ARCHITECTURE', 'FABRICATION', 'MONTAGE'], img: '/site/p-pavillon.jpg', ratio: '16 / 10',
    at: { col: '1 / 6', top: '0vh' },
    type: 'Pavillon sur mesure', year: '2026', scope: ['CONCEPTION', 'ATELIER', 'MONTAGE'],
    challenge: 'Un emplacement de 13,5 × 15,6 m au milieu de quarante stands qui se ressemblent. Il fallait qu’on le reconnaisse depuis l’entrée du hall.',
    did: 'Un cadre ivoire continu qui monte en diagonale et devient bandeau, un panneau bleu nuit incrusté, une seule ligne de lumière.',
    outcome: 'Un lieu plutôt qu’un stand : on y entre, on s’y assoit, on s’en souvient.',
    more: ['/site/p-accueil.jpg', '/site/p-signature.jpg'],
  },
  {
    id: 'accueil', name: 'Accueil', tags: ['MENUISERIE', 'LAQUE', 'LUMIÈRE'], img: '/site/p-accueil.jpg', ratio: '4 / 3',
    at: { col: '8 / 13', top: '14vh' },
    type: 'Comptoir & façade', year: '2026', scope: ['CONCEPTION', 'ATELIER'],
    challenge: 'Le premier mètre du stand décide si le visiteur entre. Le comptoir devait accueillir sans barrer le passage.',
    did: 'Un comptoir de 2,6 m traversé d’une diagonale bleu nuit, une ligne LED encastrée sous le plateau, deux claustras en noyer de part et d’autre.',
    outcome: 'Un accueil lisible de loin, chaleureux de près.',
    more: ['/site/p-pavillon.jpg', '/site/p-lounge.jpg'],
  },
  {
    id: 'lounge', name: 'Lounge', tags: ['MOBILIER', 'TEXTILE', 'AGENCEMENT'], img: '/site/p-lounge.jpg', ratio: '3 / 4',
    at: { col: '2 / 5', top: '10vh' },
    type: 'Espace d’accueil', year: '2026', scope: ['AGENCEMENT', 'MOBILIER'],
    challenge: 'Recevoir des clients assis, au calme, au milieu du bruit d’un salon.',
    did: 'Bouclé ivoire, fauteuils enveloppants, tables en marbre sur base dorée et tapis qui délimitent deux salons distincts.',
    outcome: 'Des conversations qui durent plus de cinq minutes.',
    more: ['/site/p-cafe.jpg', '/site/p-accueil.jpg'],
  },
  {
    id: 'cafe', name: 'Café', tags: ['MOBILIER', 'LUMIÈRE', 'ÉCRAN LED'], img: '/site/p-cafe.jpg', ratio: '4 / 5',
    at: { col: '6 / 9', top: '32vh' },
    type: 'Espace café', year: '2026', scope: ['LUMIÈRE', 'AUDIOVISUEL'],
    challenge: 'Un espace ouvert qui reste intime, devant un mur d’images.',
    did: 'Trois tables en marbre sous des anneaux de lumière suspendus, un écran LED de toute la largeur, des chaises à coque courbe.',
    outcome: 'Le cœur vivant du pavillon.',
    more: ['/site/p-lounge.jpg', '/site/p-reunion.jpg'],
  },
  {
    id: 'reunion', name: 'Salle de réunion', tags: ['MENUISERIE', 'AUDIOVISUEL', 'SIGNALÉTIQUE'], img: '/site/p-reunion.jpg', ratio: '4 / 5',
    at: { col: '10 / 13', top: '4vh' },
    type: 'Salle privée', year: '2026', scope: ['ATELIER', 'AUDIOVISUEL'],
    challenge: 'Pouvoir signer un contrat sur le salon, au calme et sans quitter le stand.',
    did: 'Une table de 4,2 m en marbre, neuf fauteuils en cuir, un écran 98 pouces, un ordinateur à chaque place et notre signature en relief au mur.',
    outcome: 'Une salle pour décider.',
    more: ['/site/p-galerie.jpg', '/site/p-signature.jpg'],
  },
  {
    id: 'galerie', name: 'Galerie', tags: ['IMPRESSION', 'VITRINE', 'MAQUETTE'], img: '/site/p-galerie.jpg', ratio: '1 / 1',
    at: { col: '3 / 7', top: '6vh' },
    type: 'Espace d’exposition', year: '2026', scope: ['IMPRESSION', 'LUMIÈRE'],
    challenge: 'Montrer des réalisations sans écran ni catalogue.',
    did: 'Des tirages éclairés un par un, un mur vidéo et, au centre, la maquette du pavillon au 1/14 sous vitrine.',
    outcome: 'On se penche, on regarde, on pose des questions.',
    more: ['/site/p-reunion.jpg', '/site/p-pavillon.jpg'],
  },
  {
    id: 'enseigne', name: 'Enseigne suspendue', tags: ['MÉTAL', 'LED', 'ACCROCHE'], img: '/site/p-enseigne.jpg', ratio: '1 / 1',
    at: { col: '8 / 11', top: '24vh' },
    type: 'Signalétique', year: '2026', scope: ['MÉTAL', 'LUMIÈRE'],
    challenge: 'Être vu depuis l’entrée du hall, au-dessus de toutes les cloisons.',
    did: 'Une enseigne de 5,6 × 3,6 m qui flotte à 6,3 m du sol, accrochée par des câbles aux fermes du hall.',
    outcome: 'Le repère que l’on cherche en entrant.',
    more: ['/site/p-pavillon.jpg', '/site/p-signature.jpg'],
  },
  {
    id: 'signature', name: 'Signature', tags: ['MENUISERIE', 'RELIEF', 'LUMIÈRE'], img: '/site/p-signature.jpg', ratio: '16 / 10',
    at: { col: '1 / 6', top: '-6vh' },
    type: 'Mur de marque', year: '2026', scope: ['ATELIER', 'LUMIÈRE'],
    challenge: 'Que le stand se reconnaisse aussi de dos, depuis l’allée du fond.',
    did: 'Un mur blanc avec notre logo en relief doré, éclairé en rasant.',
    outcome: 'Pas de face cachée.',
    more: ['/site/p-enseigne.jpg', '/site/p-accueil.jpg'],
  },
];
