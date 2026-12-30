# Loading journal artwork

The loading screen is a page of Kuri's journal. Its picture is the game's own valley, pencilled and then coloured while the
world loads (the user's choice, approved 2026-12-28).

- `journal-valley-v1.jpg`: the watercolour, on white; the page multiplies it over its paper. Painted by
  `tools/paint_loading_valley.py` from one view of the game (`docs/reviews/loading-valley-2026-12-28/reference.png`).
- `journal-valley-strokes-v1.bin`: the pencil's strokes and the brush's washes, in drawing order (`tools/trace_loading_valley.py`).

`src3d/loading-sketch.js` draws both in a worker as the loading advances, so the hand keeps moving while the page is busy.
With reduced motion the finished picture is simply there. Without worker canvases it fades in without its pencil lines once
the world's files have arrived. Titles, progress, status and retry are live HTML.

Kept, and not fetched by the game: `history/journal-hand-sketch-v1.png`, the generated painting of an invented valley approved on
2026-10-24 (its pixels cannot be made again; prompt and provenance in `docs/reviews/loading-history/approved-journal-prompt.md`);
`history/original-journal.svg` and `history/original-loading-screen.html`, the first code-drawn journal; and
`journal-neko-valley-v1.png`, that painting for the portfolio's Neko Valley build, which now shares this picture.
