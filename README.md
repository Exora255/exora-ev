# Exora Events: "Le logo devient architecture"

Site 3D de démonstration (Next.js 15, React Three Fiber, GSAP, Lenis).

Le logo Exora Events est tracé en plan, puis construit comme un stand signature. Le scroll suit les étapes du stand : plan, structure, montage, lumière, puis vue du ciel, où le stand redevient le logo.

Le site contient aussi :

- une section méthode ;
- une galerie de projets ;
- un configurateur de stand en direct, avec import de logo.

## Lancer

```bash
npm install
npm run dev                          # développement
npm run build && npm start           # production
```

Options d'URL :

- `?q=low` : mode léger.
- `?q=high` : qualité maximale.

## Éléments provisoires

- E-mail de contact : `lib/contact.ts`.
- Projets d'exemple : `components/Projects.tsx`.
