# senja-barisan-01

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/dikafebrianyanto-a11y/senja-barisan-01/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/dikafebrianyanto-a11y/senja-barisan-01/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Senja Barisan** — a turn-based tactics campaign in the browser, built for
make.fun's "Make the best turn-based tactics game" bounty.

Lead a squad of five heroes (captain, archer, healer, fire mage, lancer —
plus recruits) through six battles on a branching campaign map toward the
Swamp Warlord's fort. Initiative turn order by speed, terrain that matters
(forest cover, hills for archers, forts that heal, rivers that block),
flanking, counterattacks, a damage forecast before every strike, class
skills on cooldown, and an enemy AI that hunts your weakest hero and heals
its own. Between battles: level up, forge weapons and armor, recruit a
sixth hero, buy potions, rest — then earn your final grade, S to D.

## Play

```sh
node serve.ts        # http://localhost:8080
```

Or open `game/index.html` through any static server. Mouse to move and
attack; `Q` skill, `E`/Space end turn, `M` mute. Screenshot scenes:
`?shot=1` to `?shot=4`.

## Layout

- `game/src/config.js` — terrain, classes, campaign nodes, shop tables
- `game/src/state.js` — persistent squad, gold, XP, grades
- `game/src/battle.js` — grid, pathfinding, forecast, skills, enemy AI
- `game/src/render.js` — canvas rendering for every screen
- `game/src/ui.js` — screen actions and battle clicks
- `game/src/shots.js` — deterministic screenshot staging
- `main.ts` — hands `game/` + `screenshots/` + dossier to the grader

MIT licensed.
