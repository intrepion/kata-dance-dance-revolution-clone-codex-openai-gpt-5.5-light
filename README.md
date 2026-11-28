# Neon Step District

## Play online

[Play Neon Step District](https://intrepion.github.io/kata-dance-dance-revolution-clone-codex-openai-gpt-5.5-light/) — free, playable in your browser.

A legally distinct Dance Dance Revolution-inspired static browser game.

Open `index.html` directly in a browser, or append `?autoplay=1` to watch the hidden chart-timing verifier play the stage automatically.

## Controls

- `ArrowLeft`, `ArrowDown`, `ArrowUp`, `ArrowRight`: hit tap steps
- `Space`: pause or resume during a stage

## MVP Contract

- One complete 75-second arcade-trance stage
- Upward-scrolling four-lane tap-step chart
- `Perfect`, `Great`, `Good`, and `Miss` judgments
- Life bar, stage fail, retry, results, grade, judgment counts, max combo, and locally saved best result
- Dependency-free static HTML, CSS, and JavaScript

## Arcade metadata

See [docs/arcade-metadata.md](docs/arcade-metadata.md) for the game-owned manifest and screenshot provenance.

## TypeScript source

Run `npm ci`, `npm run typecheck` and `npm run build` before committing `game.ts` and its emitted `game.js`. Pages continues to serve `game.js` directly.
