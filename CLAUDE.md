# Règlement intérieur du chantier

Neckslayer (dépôt Fretslayer, anciennement Fretable) est un jeu pour apprendre le manche de la guitare : React 19, TypeScript, Vite, Tailwind. Chaque épopée est confiée à une session différente, qui ne se souvient pas des précédentes : ce fichier fixe ce que toutes doivent respecter. Le README reste la bible des règles du jeu ; ce fichier dit où ranger le code et comment livrer.

## Langue

Tout est en français : commentaires, README, textes d'interface, messages de commit. Les textes d'interface suivent la typographie française (« guillemets », espace avant `:`, `;`, `!` et `?`, apostrophe typographique `’`). Un message de commit résume le changement en une phrase, au présent (« Cordes à vide dans tous les modes de jeu »).

## Avant chaque PR

- `npm run check` (lint, types, tests, formatage) puis `npm run build` doivent passer : la CI (`.github/workflows/ci.yml`) les rejoue sur chaque PR et la colore en rouge sinon.
- Fusionner le dernier `main` dans la branche avant d'ouvrir la PR, et à nouveau si `main` a bougé.
- Mettre à jour la section du README qui décrit la règle modifiée, dans le même style.
- Ne jamais désactiver, sauter ou affaiblir un test pour obtenir le vert.

## Où ranger quoi

| Dossier | Contenu | Règle |
| --- | --- | --- |
| `src/game/` | Les règles du jeu : moteurs, niveaux, objets, héros, pièces, progression, statistiques | Pur TypeScript, sans React (hors hooks `use*`). Le hasard et l'horloge sont injectés (`now`, `roll`, `random`), jamais lus en direct, pour que tout reste testable et rejouable. |
| `src/game/session/` | La séance de jeu : départ d'une partie ou d'un combat, solde de sa fin | Les écrans l'appellent ; tout ce qui s'y ajoute est testé. |
| `src/game/config.ts` | Tous les réglages chiffrés (durées, barèmes, prix, probabilités) | Aucun nombre de game design ailleurs. Les descriptions d'objets se calculent à partir de ces valeurs. |
| `src/game/__tests__/` | Les tests des règles | Chaque mécanique nouvelle ou modifiée arrive avec ses tests. `src/game/sim/` simule des joueurs types pour l'équilibrage. |
| `src/components/` | L'interface : écrans, HUD, manche, piano | Affiche l'état et transmet les gestes du joueur. N'invente pas de règle. |
| `src/effects/` | Effets visuels (registre, presets, aura, orbe) | Un effet se branche dans le registre sans toucher au jeu, et se règle dans le lab (`?lab`). |
| `src/audio/` | Moteur sonore, sons de partie, musiques des challenges | Branché sur le bus d'événements du moteur (`src/game/engine/events.ts`). |
| `src/theme/` | Jetons de design (`tokens.css`) et de mouvement | Aucune couleur codée en dur dans un composant. |
| `src/lib/` | Utilitaires partagés, dont la sauvegarde (`stored-state.ts`) | — |

## Règles d'architecture

1. **Aucune nouvelle règle de jeu dans un écran.** Ce qui entoure une partie ou un combat vit dans la « séance de jeu » (`src/game/session/`) : au départ, les consommables dépensés, les pouvoirs du héros et le butin possible ; à la fin, les pièces, les étoiles, les records et les héros ralliés. `GameScreen` et `BossScreen` se contentent de l'appeler. Toute mécanique nouvelle s'écrit de même en fonction pure dans `src/game/`, testée (`session.test.ts` pour la séance).
2. **Deux moteurs, un même objet.** Le mode classique (`src/game/engine/`) et le boss (`src/game/boss/`) ont chacun leur moteur, mais un seul kit des consommables (`game/items/effects.ts`, `CLASSIC_ITEMS` et `BOSS_ITEMS`) : ce qu'un objet apporte au départ, s'il peut encore tomber en butin et ce qu'il change une fois remporté s'y écrivent une fois pour les deux, testés (`item-kit.test.ts`). Seule sa mécanique propre reste dans chaque moteur (déclenchement des cordes neuves, relève du médiator, pardon de l'écho, retaille de la partition du boss) : un consommable modifié s'y vérifie des deux côtés, dans les deux réducteurs, avec leurs tests.
3. **Un héros touche plusieurs aiguillages.** Ses pouvoirs se répartissent entre `HERO_RULES` (`config.ts`), `game/heroes/` (catalogue, `heroPerksFor`) et `game/engine/hero.ts` (`heroFactor`, `heroPool`, `heroHints`…). Les retrouver tous ; à chaque retouche, préférer les rassembler.
4. **Pas de nouveau mode par interrupteur.** L'arcade et Custom practice passent par l'option `arcade` de `GameScreen`, les challenges par l'option `challenge` de `BossScreen`. Ne pas y greffer un mode de plus sans le signaler dans la PR : un mode mérite sa déclaration explicite.
5. **Les sauvegardes des joueurs sont sacrées.** Tout état conservé passe par `createStoredState`. Ne jamais renommer une clé existante (les préfixes `fretable.` et `fretslayer.` coexistent à dessein). Une clé nouvelle s'écrit `fretslayer.<nom>.v1`. Un format qui change doit relire l'ancien (voir la migration de `game/stats/store.ts`).
6. **Rien de lourd pendant une partie.** Décodage, montage d'écran ou compilation de shader se font avant le décompte. Le mouvement réduit (`prefers-reduced-motion`) doit être respecté.

## Fichiers carrefours

`README.md`, `src/game/config.ts`, `src/components/game/GameScreen.tsx`, `src/components/game/boss/BossScreen.tsx`, `src/game/engine/types.ts` et les deux réducteurs sont touchés par presque chaque épopée, souvent par plusieurs sessions en parallèle. Y garder des modifications courtes et ciblées : ne rien reformater ni réordonner au passage, pour que les fusions restent simples.

## Raccourcis de test

`?boss`, `?arcade`, `?challenges`, `?prologue`, `?training-camp`, `?learning-basics`, `?custom-practice` et `?lab` (ou `#…` sur une page publiée) ouvrent directement l'écran voulu (voir `src/App.tsx`).
