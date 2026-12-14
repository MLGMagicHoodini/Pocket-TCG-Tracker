# Pocket TCG Tracker

A static web app for tracking your Pokémon TCG Pocket collection: per-set card checklists, pack summaries with
"chance of a new card" odds, and mission progress with craft costs. Progress is stored in your browser
(`localStorage`) and can be exported/imported as a `.sav` file under Settings → Transfer, or moved to another
device with a sync link.

Originally created by **Oa10712**. Card data is synced from
[flibustier/pokemon-tcg-pocket-database](https://github.com/flibustier/pokemon-tcg-pocket-database) (MIT).

## How it works
No framework, no backend, no bundler: plain ES modules. `index.html` + `{HASH}/` (source folder; `{HASH}` is
replaced by the commit id at build time for cache busting, and the folder really is named `{HASH}` in the repo).

### Data
| Path | Purpose |
| --- | --- |
| `{HASH}/expansions.json` | List of sets (name, id, data file, number of non-secret cards = `standard`) |
| `{HASH}/expansions/*.json` | Per set: `cards`, `packs` (pull rate per slot), `missions` |
| `{HASH}/links.json` | Same card printed in two sets: owning one counts as owning both |
| `{HASH}/global.json` | Generation missions (not wired into the UI yet) |
| `{HASH}/pages/settings.html` | Markup of the Settings page (wired up by `scripts/ui/settings.js`) |

### Code (`{HASH}/scripts/`)
Logic that does not touch the page is kept apart from the UI so it can be unit-tested.

| File | Purpose |
| --- | --- |
| `main.js` | Entry point: loads data, builds the tab bar, shows the right page |
| `config.js` | Rarities, craft costs, type-icon aliases, build constants |
| `storage.js`, `prefs.js` | Safe `localStorage` wrapper (falls back to memory) and user settings |
| `collection.js` | The owned-cards set, link groups, save-file parsing |
| `filters.js` | Search box (`name`, `!name`, `tag:ex`, `tag:secret`), mission filter, rarity chips |
| `stats.js` | Pull odds, best pack, mission progress and craft costs |
| `sync.js` | Sync-link encoding (`#sync=A1:1_10.12;B1:5`) |
| `data.js`, `series.js` | Fetching/caching the JSON, grouping sets into series |
| `maxwell.js` | Parser for the old /u/maxwell1755 spreadsheet import |
| `ui/*.js` | DOM code: tabs, set page, pack summary, missions, "Best to open", settings |

### Scripts (`scripts/`)
| File | Purpose |
| --- | --- |
| `sync-data.mjs` | Pulls new sets/cards/pull rates from the open dataset (only ADDS; never overwrites existing entries) |
| `check-upstream.mjs` | Finds existing cards whose name/rarity/type differ from the dataset; `--fix <SET,SET>` corrects them |
| `upstream-ignore.json` | Cards that intentionally differ from the dataset (e.g. Fossils are Items here), with the reason |
| `lib/dataset.mjs` | Download + conversion rules shared by the two scripts above |
| `validate.mjs` | Checks the data: duplicate ids, rarities, missing type icons, `standard` counts, pull-rate sums, suspicious mission ids |
| `build.mjs` | Produces `dist/` for deployment |
| `find-links.mjs` | Lists candidates for `links.json` |

## Develop
```
npm test                                       # unit tests (node:test, no dependencies)
npm run validate                               # data checks
npm run build && npx serve dist                # open the printed URL
node scripts/sync-data.mjs --dry               # preview what a data sync would add
```
You can also serve the repository root directly (e.g. `npx serve .`) without building; the `{HASH}` folder is
used as-is.

## Deploy (GitHub Pages)
Repo → Settings → Pages → Source: **GitHub Actions**. `.github/workflows/deploy.yml` validates, tests, builds and
deploys on every push to `main`. Every Monday (or via "Run workflow") it first runs the data sync; the synced data
is validated **before** it is committed, and the build id is the id of the commit that is actually deployed.

## How "% chance of a new card" is calculated
For one pack, for every card you do **not** own: (probability that a slot gives that card's rarity) / (number of
cards of that rarity in that pack's pool). That is the chance the slot yields this card, assuming every card of a
rarity is equally likely. Adding that up over the missing cards gives, per slot, the chance of a new card; the five
slots are combined as `1 - (1-p1)(1-p2)(1-p3)(1-p4)(1-p5)`. The "10-pack" column repeats that for 10 packs with the
same odds every time. A simulation of 200,000 opened packs agrees with the formula to within 0.1%.

Things to know:
- It is the chance of **at least one new card of any rarity**. Slots 1-3 are always ♢, so while you still miss a few
  ♢ cards the number stays very high: a random 60% of a set still shows roughly 85-95%. It only falls below 50% when
  you own about 90% of the pack's cards, and to about 1-6% when a single card is missing.
- Not modelled: the rare 0.05% "god packs", and that real drop odds can differ per card within a rarity.
- B-series shiny cards come from an optional 6th card (the "+1" pack, 5.238% of packs). The data approximates it by
  adding the shiny rates on top of slots 4 and 5, so those slots add up to slightly more than 100%. This is
  intended; `validate.mjs` understands it.

## What is automatic and what isn't
- Automatic: new sets, new cards, rarities, types, set IDs, pull rates of new sets, row colours for new packs.
- Hand-maintained: **missions** and the colours/`standard` count of new sets (`validate.mjs` warns when
  `standard` looks wrong).
- Sync never overwrites existing entries, so manual edits are safe. The flip side: a card that was wrong when it was
  added stays wrong. Run `node scripts/check-upstream.mjs` now and then (CI runs it weekly and shows a warning).

## Saved data (localStorage keys)
`cards` (owned ids, JSON array - also the `.sav` format), `theme`, `last-expansion`, `hide-owned`,
`rarity-filter`, `hidden-missions`, `hidden-cards` (= "show unreleased cards"). Search text and mission filters are
no longer stored; they reset when you open a set.
