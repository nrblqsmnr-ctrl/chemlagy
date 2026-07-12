# ChemRail Odyssey

**Every Journey Starts With a Reaction**

ChemRail Odyssey is a colourful Canvas platform adventure for Matriculation chemistry students. Play as Aiden Flux, a young railway engineer, and repair five damaged stations by collecting materials, avoiding obstacles, reaching checkpoints, and passing chemistry gates.

## Run the game

Open [index.html](index.html) in a modern web browser, or open the folder with Live Server. No installation, server, account, images, sound files, library, or internet connection is required.

## Files

```text
game new/
├── index.html    Game screens and interface
├── style.css     Responsive visual design and animations
├── questions.js  Chemistry question data for all five worlds
├── game.js       Canvas gameplay, sound, saving, and menus
└── README.md     This guide
```

## Controls

| Action | Keyboard | Mobile |
| --- | --- | --- |
| Move | `A` / `D` or Left / Right Arrow | Left and right buttons |
| Jump | `W`, Up Arrow, or Space | JUMP button |
| Pause | `P` or the pause button | Pause button |
| Mute sound | `M` or the sound button | Sound button |

Collect all five materials in each world, then enter the glowing chemistry gate. Answer at least three of its five questions correctly to repair the station. A wrong answer costs one heart; a failed gate can be retried without replaying the platform section.

## Progress saving

The game uses your browser's `localStorage` to save the highest unlocked world, current world, score, sound setting, and journey totals. Use **Reset Progress** on the main menu if you want to clear the saved journey.

## Worlds

1. Matter Meadow — matter, atoms, molecules, elements, and compounds
2. Reaction Junction — equations and conservation of atoms
3. Mole Valley — Avogadro constant, moles, and molar mass
4. Stoichiometry Bridge — mole ratios and mass calculations
5. Catalyst Central — formulae, limiting reactants, and final balancing
