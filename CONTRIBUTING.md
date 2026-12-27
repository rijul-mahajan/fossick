# Contributing

## Suggest or correct a tool

Use the "Suggest a tool" page, or open a pull request.

## Before you add one

Check that:

1. The source code is public and the project is maintained.
2. The licence is approved by the Open Source Initiative. Read the licence file itself, because "open source" on a website is not enough.
3. The core is free, with no user caps, message limits or trial periods.
4. It isn't listed already.

If a project has several editions, list the one that qualifies and say so in `licenseNote`.

## Add it

1. Create `data/tools/<name>.json`. Copy a similar file and change it.
2. Write plainly. `limitations` is required: say what would surprise a new user.
3. Set `added` to today's date.
4. Get its public data, logo and preview:

```bash
npm run refresh
```

```bash
npm run media
```

5. Check your work:

```bash
npm test
```

| Field | Values |
| --- | --- |
| `categories` | Slugs from `data/categories.json`, main one first |
| `license` | An SPDX ID from `src/licenses.js` |
| `platforms` | `windows`, `macos`, `linux`, `web`, `android`, `ios`, `cli`, `docker` |
| `setup`, `collaboration` | Keys of `SETUP` and `COLLABORATION` in `src/catalog.js` |
| `flathub`, `brew` | Flathub app ID and Homebrew name (`cask:name` for casks). Optional |
| `paidHosting` | `true` if someone sells hosting or extras around it |

## Add an alternative

Edit `data/products.json`. Each alternative rates the product's `capabilities` in the same order, as `yes`, `partial` or `no`. Be fair to both sides: a gap you hide is a gap someone finds after switching.

## Change the code

Keep pages working without JavaScript, usable by keyboard and free of requests to other companies. New dependencies need a good reason.
