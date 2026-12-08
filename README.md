# PARASITE

Prototype local pour navigateur, avec une arène en diamant et un bot.
Le moteur déterministe est dans `src/engine.ts`. L'interface Canvas et
les contrôles sont dans `src/main.ts`.

## Jouer

Avec Node.js 24 ou ultérieur, lancez `npm run dev` puis ouvrez
`http://localhost:5173`. Aucune dépendance à installer.

- `npm run build` génère un site statique dans `dist/`.
- `npm test` vérifie les interactions du moteur.

Le replay rejoue les images et les flux de la dernière collision.
La version de bureau Dyad peut servir à poursuivre le travail sur
ce code à partir d'une copie locale du dépôt.
