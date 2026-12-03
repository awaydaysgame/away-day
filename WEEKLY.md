# Weekly question update

Every week, about 10 new English questions are drafted, every answer is checked against sources, and they go to Sean as a pull request. **Nothing goes live until Sean merges the pull request.** Netlify publishes `main` within about a minute of the merge.

## Rules for questions

- Format (see `src/prompts3.js`): `["Category","Question","Short note or empty",`Answer|tier|alias|alias;Answer|tier;...`]`
- Tiers: 1 = the answer almost everyone gives (10 miles) ... 6 = hardly anyone will think of it (100 miles). Every question needs at least one tier 6 answer, at least one tier 1 or 2 answer, and at least 6 answers in total (8 to 15 is best).
- Add aliases people will really type: short names, nicknames, without accents (`Manchester United|1|man utd|man united|united`). Matching already forgives small typos.
- Use existing categories where they fit: The dugout, Career paths, Champions, Cups, The clubs, The map, Nicknames, Three Lions, Derby crossers, Grounds, Golden Boot, Records. A new category is fine if it fits the game.
- Only use facts that can be checked. For anything that changes (current squads, managers, this season), say how far it is true in the note, e.g. "Up to December 2026."
- The answer list must be complete. A player who gives a correct answer that is missing from the list is told it is "not on our list", which feels unfair.
- Never edit, reorder or delete existing questions. A question's position is its id in the saved stats.

## Steps

1. Branch: `questions/YYYY-MM-DD`.
2. Append the new questions to `src/prompts-new.js`, inside a new `RAW.push( ... );` block at the end of the file.
3. `node tools/deck.mjs schedule --from <date 8 days from today>`. This keeps the next week exactly as planned (so approving any time this week never changes a day that is already being played) and puts the new questions in from that date.
4. `python3 build.py`, then `node tools/deck.mjs check`. Both must pass.
5. Open a pull request to `main` listing each new question, its answers with tiers, the sources used, and the date the new questions start appearing.

## European questions

European days (Spain, Italy, Germany, France) use planned sets of 7 per visit, kept in `src/deck.json` under `lg`.

- To add European questions, append them to `src/prompts-new.js` with the country as a fifth field (`'esp'`, `'ita'`, `'ger'` or `'fra'`).
- Set `lgLocked` in `src/deck.json` to the number of visits each country has already had (played days must never change), then run `node tools/deck.mjs plan-europe`, `python3 build.py` and `node tools/deck.mjs check`.
- A question whose full answer list is under 6 answers goes in `retired` instead of being edited.
