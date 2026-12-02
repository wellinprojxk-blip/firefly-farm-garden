[![make.fun](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![Rank](https://make.fun/badge/best-gardening-game-20261201-2200/wellinprojxk-blip/firefly-farm-garden/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![Reward](https://make.fun/badge/best-gardening-game-20261201-2200/wellinprojxk-blip/firefly-farm-garden/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)

# FIREFLY FARM

A night-garden game: plant seeds in moonlit beds, water them, and let the fireflies
work while you sleep. Every night the crops grow; every few nights the village opens
a market stall where your harvest sells for double on the season's favourite crop.

- Twelve beds, six crops (Sprout Pea, Moon Carrot, Dewberry, Glowberry, Star Pumpkin,
  Moon Melon), each with its own nights-to-ripen and price.
- A water tank that refills with dew, weather that changes what tomorrow brings, pests
  to shoo, and lanterns to keep the fireflies around.
- Goals, season contracts and village orders to fill, plus market nights every few
  nights with rotating prices.
- Everything is drawn on a single canvas; no assets, no dependencies.

## Run it

The game is plain static files in `game/`. Serve that directory over HTTP (ES modules
do not load from `file://`):

```sh
cd game
python3 -m http.server 8000
```

Then open <http://localhost:8000/>.

Controls: `1`–`6` pick a seed, click a bed to plant or tend it. Tools: `Q` watering
can, `W` seed pouch, `E` trowel, `R` lantern, `T` net, `Y` harvest — or click them in
the toolbar. `Space`/`Enter` ends the night, `M` opens the market on market nights,
`H` toggles help, `K` mutes sound, `Esc` closes a panel.

## Hand-in

`main.ts` copies `game/` and `screenshots/` into the output directory and writes the
dossier:

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

JS modules use relative imports only, so it also runs from any static host.
