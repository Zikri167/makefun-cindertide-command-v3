# makefun-cindertide-command-v3

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Zikri167/makefun-cindertide-command-v3/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Zikri167/makefun-cindertide-command-v3/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Cindertide Command** — an isometric turn-based tactics campaign across five dusk isles. Lead seven Tidewardens (tide captain, gale archer, storm mage, dawn cleric, pike lancer, mist rogue, reef warden) against nine Cinder Court troop types and the three-phase Ember Tyrant. Signature system: the gold **ember banner aura** — allies inside it hit and guard harder, foes inside it lose aim, and every combat forecast shows the effect. Speed-based initiative turn order, weapon triangle, flanking, elevation and pine/ruin cover, shrine healing, lava cracks, skill shapes (diamond, cross, line, green heal diamond) on cooldowns, six status effects, scheduled reinforcements, a shrine-defense survival map, enemy AI that heals, hunts your banner and avoids your aura, level-ups between isles, difficulty and seed selection, permadeath toggle, local save, synthesized WebAudio, full keyboard and mouse play — all offline, no libraries, every figure and terrain tile hand-drawn on canvas.

## Run it

```sh
node serve.ts 8123
# open http://127.0.0.1:8123/  (screenshot staging: /?shot=1 .. /?shot=4)
node main.ts   # copies game/ + screenshots/ to output/ and writes dossier.json
```

How to play: click blue tiles to move, red-range foes to attack (the forecast panel previews damage, hit, crit and the counterattack first), arm a skill with the skill button or `1`, toggle the enemy threat overlay with `T`, undo a move with `U`, wait with `Space`. Arrows/WASD move the cursor, `Enter` confirms, `Tab` cycles heroes, `M` mutes, `H` opens help. Clear all five isles and defeat the Ember Tyrant to win.

---
<sub>Entered on [make.fun](https://make.fun/?ref=63s6rw9w&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
