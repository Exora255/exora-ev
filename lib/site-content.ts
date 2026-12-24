/** Copy for the 2D site's sections, and the client and show names behind lib/projects.ts. */

export const MANIFEST = 'We design, build and install custom stands and pavilions for brands that exhibit. We start from what you want people to remember, then we build everything else.';

/** The site's opening section (components/site/Opening.tsx). The client gave this copy in English; the French version is
 *  ready below: to switch, export INTRO_FR as INTRO. */
const INTRO_EN = {
  lang: 'en',
  lines: ['We Create Spaces', 'That Make Brands'], word: 'Unforgettable.',   // the word is set larger
  text: 'We design and build innovative exhibition stands, from the first sketch to the last light, and turn every visit into a brand experience people remember.',
  cta: 'Discover Our Story',
  hint: 'Drag to Explore',
  alt: 'The Exora stand in 3D, lit on a black stage and turning slowly. Drag it, or use the left and right arrow keys, to see every side.',
};
export const INTRO_FR: typeof INTRO_EN = {
  lang: 'fr',
  lines: ['Nous créons des espaces', 'qui rendent les marques'], word: 'inoubliables.',
  text: 'Nous dessinons et construisons des stands d’exposition innovants, du premier croquis au dernier spot, et faisons de chaque visite une expérience de marque dont on se souvient.',
  cta: 'Découvrir notre histoire',
  hint: 'Glissez pour explorer',
  alt: 'Le stand Exora en 3D, éclairé sur une scène noire, tourne lentement. Faites-le glisser, ou utilisez les flèches gauche et droite, pour voir chaque côté.',
};
export const INTRO = INTRO_EN;

/** The clients' page (components/site/Clients.tsx). The photographs are public/site/clients/<id>-<n>.webp; the first one is
 *  the one of the slider. `photos`: where each is cut to fit its frame (object-position, x% y%). `pair`: the first two stand
 *  side by side in the slider, because they are upright. `light`: the colour the stand throws around it. The texts come
 *  from lib/projects.ts. To switch to French, export CLIENTS_FR as CLIENTS. */
const CLIENTS_EN = {
  lang: 'en',
  title: 'The clients who trust us',
  open: 'See the project', back: 'All clients', more: 'More photos of the project', stand: 'Exhibition stand by Exora Events for',
  list: [
    { id: 'kaspersky', name: 'Kaspersky', show: 'GITEX Africa Morocco', light: '24 208 132', pair: false, photos: ['60% 68%', '50% 60%', '50% 42%'], about: [
      'Kaspersky came with a demanding design. At a trade show there is no second chance: everything has to be solid and spotless when the doors open.',
      'We built the whole structure, the panels and the counters, with precise black and white finishes, an emerald LED line on the floor, a giant K that lights up and a glass meeting room. Delivered on time, hand in hand with their design team.'] },
    { id: 'catic', name: 'CATIC', show: 'Marrakech Airshow', light: '108 152 214', pair: false, photos: ['66% 50%', '52% 50%', '50% 30%', '50% 50%'], about: [
      'CATIC needed a large pavilion, built on site and finished by hand, with room for aircraft models and a VIP room.',
      'From the raw timber frame to opening day, we made the textured façade, the carved geometric screens, the lit lettering, the large LED wall, the raised hexagonal podiums and a private meeting room.'] },
    { id: 'comen', name: 'COMEN', show: 'WCA 2026', light: '74 178 224', pair: false, photos: ['20% 88%', '60% 70%', '50% 52%'], about: [
      'COMEN wanted a clear, technical and welcoming presence at the World Congress of Anaesthesiologists, on a tight schedule.',
      'We made a curved reception counter framed by one continuous line of light, demonstration areas for the medical equipment, built-in screens and an open lounge under a backlit sign. We followed the client closely at every step.'] },
    { id: 'tgr', name: 'Trésorerie Générale du Royaume', show: 'Book Fair 2026', light: '222 118 80', pair: false, photos: ['60% 34%', '55% 60%'], about: [
      'An institutional stand for the 2026 Book Fair, carefully finished, with an identity of its own.',
      'We designed, built and installed it: light oak totems, emblems lit from behind and glowing geometric friezes, thought out in detail for the visitors as well as for the exhibitor.'] },
    { id: 'iic', name: 'Istituto Italiano di Cultura', show: 'Book Fair 2026', light: '206 84 108', pair: false, photos: ['62% 62%'], about: [
      'A cultural stand for the 2026 Book Fair, made to be welcoming and lively throughout the fair.',
      'We designed, built and installed it: a wall of greenery, wooden slats, a sign lit from behind and a lounge for welcoming visitors.'] },
    { id: 'ctiba', name: 'CTIBA', show: 'SIB Exhibition', light: '72 200 116', pair: true, photos: ['50% 78%', '50% 44%', '50% 26%'], about: [
      'The CTIBA is the technical centre of the wood and furniture industries. Its stand had to show that know-how.',
      'We designed and built all of it: a wooden floor, slatted screens, a tree in relief lit from behind, a reception counter, a private lounge and a video wall. We also did the graphic design and produced the printed material and the video.'] },
  ],
};
export const CLIENTS_FR: typeof CLIENTS_EN = {
  lang: 'fr',
  title: 'Ils nous font confiance',
  open: 'Voir le projet', back: 'Tous les clients', more: 'Autres photos du projet', stand: 'Stand réalisé par Exora Events pour',
  list: CLIENTS_EN.list.map((c, i) => ({ ...c, about: [
    ['Kaspersky est venu avec un design exigeant. Sur un salon, il n’y a pas de deuxième chance : tout doit être solide et impeccable dès l’ouverture.',
      'Nous avons fabriqué toute la structure, les panneaux et les comptoirs, avec des finitions noir et blanc précises, une ligne LED émeraude au sol, un K géant lumineux et une salle de réunion vitrée. Livré dans les temps, main dans la main avec leur équipe design.'],
    ['CATIC avait besoin d’un grand pavillon, bâti sur place et fini à la main, capable d’accueillir des maquettes aéronautiques et une salle VIP.',
      'De la charpente bois brute à l’ouverture, nous avons réalisé la façade texturée, les moucharabiehs, le lettrage lumineux, le grand mur LED, les podiums hexagonaux et une salle de réunion privée.'],
    ['COMEN voulait une présence claire, technique et accueillante au Congrès Mondial des Anesthésiologistes, dans des délais serrés.',
      'Nous avons réalisé un comptoir d’accueil courbé cerné d’une ligne de lumière continue, des zones de démonstration pour les équipements médicaux, des écrans intégrés et un salon ouvert sous une enseigne rétroéclairée. Nous avons suivi le client de près à chaque étape.'],
    ['Un stand institutionnel pour le Salon du Livre 2026, avec des finitions soignées et une identité bien à lui.',
      'Nous l’avons conçu, fabriqué et monté : totems en chêne clair, emblèmes rétroéclairés et frises géométriques lumineuses, pensés dans le détail pour les visiteurs comme pour l’exposant.'],
    ['Un stand culturel pour le Salon du Livre 2026, fait pour être accueillant et vivant tout au long du salon.',
      'Nous l’avons conçu, fabriqué et monté : un mur végétal, des lames de bois, une enseigne rétroéclairée et un salon pour recevoir les visiteurs.'],
    ['Le CTIBA est le centre technique des industries du bois et de l’ameublement. Son stand devait montrer ce savoir-faire.',
      'Nous l’avons entièrement conçu et réalisé : plancher bois, claustras, arbre en relief rétroéclairé, comptoir d’accueil, salon privé et mur vidéo. Nous avons aussi fait le graphisme, les supports imprimés et la vidéo.'],
  ][i] })),
};
export const CLIENTS = CLIENTS_EN;

export const SERVICES = [
  'Custom stands', 'Pavilions & country stands', 'Modular stands', '3D design & renders', 'Virtual tours',
  'Joinery & lacquer', 'Metal & structures', 'Large-format printing', 'Lighting & LED screens', 'Furniture & fittings',
  'Logistics & installation', 'Storage & reuse',
];

export const STEPS: [string, string][] = [
  ['The brief', 'Your show, your goals, your budget.'],
  ['The concept', 'Plans, renders and a 3D tour like this one.'],
  ['The workshop', 'Building, finishing, pre-assembly.'],
  ['The installation', 'Set-up and lighting, the day before opening.'],
  ['The show', 'We stay until the stand comes down.'],
];

/** what the workshop works with */
export const CRAFT: [string, string[]][] = [
  ['Wood workshop', ['Solid wood joinery', 'Walnut & oak veneer', 'Matt & gloss lacquer', 'Slatted screens & battens']],
  ['Metal & structure', ['Steel frames', 'Hanging structures', 'Brass & gilding']],
  ['Image & light', ['Large-format printing', 'Backlit panels', 'LED walls', 'Stage lighting']],
  ['Space', ['Custom furniture', 'Floors & carpets', 'Plants']],
];

/** Real clients and shows, taken from lib/projects.ts. */
export const PARTNERS = {
  clients: [
    { name: 'Kaspersky', note: 'GITEX Africa Morocco', project: 'kaspersky' },
    { name: 'CATIC', note: 'China Defence · Marrakech Airshow', project: 'catic' },
    { name: 'COMEN', note: 'WCA 2026', project: 'comen' },
    { name: 'CTIBA', note: 'SIB Exhibition', project: 'ctiba' },
    { name: 'Trésorerie Générale du Royaume', note: 'Salon du Livre 2026', project: 'siel' },
    { name: 'Istituto Italiano di Cultura', note: 'Salon du Livre 2026', project: 'siel' },
  ],
  shows: ['GITEX Africa Morocco', 'Marrakech Airshow', 'WCA 2026', 'SIB Exhibition', 'Salon du Livre 2026'],
};
