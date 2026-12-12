# Blog (anhtri2407.github.io)

Astro static blog, deployed to GitHub Pages by `.github/workflows/deploy.yml` on push to `main`.

- `npm run dev` — local dev server (http://localhost:4321)
- `npm run build` — static build to `dist/` (run before pushing)
- `npm run fonts` — rebuild the Alvis fonts into `public/fonts/` with `uv run scripts/alvis/build.py [out_dir] [cut-weight…]` (~10 min for all). Alvis is drawn from scratch: centre-line skeletons in `scripts/alvis/glyphs.py`, swept by an elliptical nib in `engine.py`, assembled with kerning/OpenType in `build.py`. Cuts: Display 200/300 + Display Italic 200/300 (headings, looped l), Sans 400/500/600 (reading, plain l; `ss01` = looped l), Sans Italic 400/600 (looped l, descending f), Mono 400/500. Coverage: Vietnamese, Latin-1, Latin Extended-A, Cyrillic (ru/uk/be), monotonic Greek. Each cut is written as two files, `<cut>-<w>.woff2` (Latin/Vietnamese) and `<cut>-<w>-ext.woff2` (Greek/Cyrillic), wired with `unicode-range` in `global.css`; features: kern (class-based, per script), liga (ff), ccmp (decomposed Vietnamese → precomposed), mark/mkmk, case, tnum, ss01
- Share image and iPhone icon: sources in `scripts/social/` (`og.html`, `icon.html`), rendered to `public/og.png` (1200×630) and `public/apple-touch-icon.png` (180×180) with headless Chrome
- Posts: Markdown in `src/content/blog/` (frontmatter: title, description, pubDate, tags, draft)

Design rules: light background only; text stays clean (Alvis family only); the hand-drawn feel lives only in the SVG doodles (`src/components/Doodle.astro`), one accent colour (`--marker`).
