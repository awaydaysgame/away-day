# Away Day

Football's daily away day quiz. Seven questions a day; rarer answers take your coach further between the grounds.

Live: https://delicate-pithivier-0ea5d1.netlify.app

## How it fits together

- `src/` – the game: `template2.html` (page, styles, game code), `prompts*.js` (English questions), `leagues.js` (European grounds and questions), `eu.json` (map), `web-db.js.part` (Supabase stats and leagues).
- `assets/` – fonts, the Supabase library, settings (`config.js`), favicon, share image, privacy page.
- `build.py` – run `python3 build.py` to rebuild `site/` from `src/` and `assets/`. Fonts, settings and the library are built into `site/index.html`.
- `site/` – what Netlify publishes. Every push to `main` goes live.
- `supabase/schema.sql` – the database tables, rules and functions.
