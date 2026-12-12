# Exora Events : le salon, puis nous

Site 3D de démonstration (Next.js 15, React Three Fiber, GSAP, Lenis).

Le visiteur entre dans un grand hall de salon (64 × 56 m) et suit un tapis rouge entre des stands ordinaires : un mur, un comptoir, un écran. À chaque arrêt, le site lui demande si c'est vraiment ce qu'il veut. Au dernier arrêt, le stand Exora apparaît et montre la différence.

Le stand Exora contient :

- un café et un lounge ;
- une salle de réunion avec écran, ordinateurs portables et logo ;
- une salle « Nos projets » avec galerie, mur vidéo et maquette en vitrine.

## Lancer

```bash
npm install
npm run dev                          # développement
npm run build && npm start           # production
```

Le modèle 3D est `public/models/exora.glb`. Il est exporté depuis Blender. Après chaque nouvel export, changez `?v=` dans l'URL du modèle (`components/Model.tsx`).
