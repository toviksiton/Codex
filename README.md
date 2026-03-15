# Classic Snake

Small static Snake game built as a plain browser app with the repo's existing HTML, CSS, and JavaScript setup.

## Includes

- 16 x 16 grid movement
- Snake growth on food pickup
- Deterministic food placement logic
- Score plus persistent best score
- Game-over state and restart
- Keyboard controls and on-screen controls

## Run locally

Serve the folder with any static server. For example:

```bash
python3 -m http.server 4173
```

Then open [http://localhost:4173](http://localhost:4173).

## Navigate

Open the root page at `/`.

## Manual checklist

- Start moving with arrow keys and `W A S D`.
- Confirm the snake grows and score increases after eating food.
- Confirm `Space` pauses and resumes play.
- Confirm `Restart` or `R` resets the board after a crash.
- Confirm wall hits and self-collisions trigger game-over.

## Tests

There is no existing test runner in this repo, and `node` is not available in the current environment, so I kept the game rules isolated in [`snake-game.js`](/Users/tovik/Documents/Playground/snake-game.js) for easy future test coverage without adding dependencies.
