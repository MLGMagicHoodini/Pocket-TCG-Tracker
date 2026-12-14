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
| `sync-data.mjs` | Pulls new sets/cards/pull rates from the open dataset (never overwrites existing entries) |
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

## What is automatic and what isn't
- Automatic: new sets, new cards, rarities, types, set IDs, pull rates of new sets, row colours for new packs.
- Hand-maintained: **missions** and the colours/`standard` count of new sets (`validate.mjs` warns when
  `standard` looks wrong).
- Sync never overwrites existing entries, so manual edits are safe.

## Saved data (localStorage keys)
`cards` (owned ids, JSON array - also the `.sav` format), `theme`, `last-expansion`, `hide-owned`,
`rarity-filter`, `hidden-missions`, `hidden-cards` (= "show unreleased cards"). Search text and mission filters are
no longer stored; they reset when you open a set.
