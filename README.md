# Jay Chaniyara · Portfolio

Personal portfolio, live at **https://jayychaniyara.github.io/**.

Plain HTML, CSS and JavaScript: no build step, no dependencies. Every section is rendered from a single file, [`data/profile.json`](data/profile.json), so keeping the site current means keeping that one file current.

## Keeping it in sync with LinkedIn

LinkedIn has no public API for personal profiles and blocks automated page reads, so the site can't pull from it live. Instead, LinkedIn's own data export is the bridge:

1. LinkedIn → **Settings & Privacy → Data privacy → Get a copy of your data**.
2. Pick **Profile, Positions, Education, Skills, Certifications** (the "fast file" option is ready in minutes) and download the zip when LinkedIn emails you.
3. Unzip it anywhere **outside this repo**, then run:

   ```powershell
   npm run sync -- "C:\path\to\unzipped\export"
   ```

4. Review the change, then publish:

   ```powershell
   git diff data/profile.json
   git add data/profile.json
   git commit -m "Sync profile from LinkedIn"
   git push
   ```

GitHub Pages redeploys within a minute or two.

What the sync does:

| From LinkedIn export | Updates in `profile.json` |
| --- | --- |
| `Profile.csv` | name, headline (hero label), summary (About), location |
| `Positions.csv` | the whole experience timeline (tech tags and the "beyond code" flag are kept for roles it recognizes) |
| `Education.csv` | education |
| `Certifications.csv` | certifications |
| `Skills.csv` | new skills are added under "More from LinkedIn". Your curated groups stay as they are |

Not touched, because LinkedIn doesn't provide it: email, social links, photo, projects, tech tags, interests.

Only those five files are read. The export also contains private data (messages, connections, ...), so it is git-ignored and should never be committed.

## Projects

The **Personal projects** section combines the curated entries in `profile.json` with your public GitHub repos, fetched live in the browser (cached for an hour). New non-fork repos appear automatically. Hide any repo by adding its name to `github.exclude`.

## Run locally

```powershell
npm run dev
```

Then open http://localhost:5173. (The page loads `data/profile.json` with `fetch`, so opening `index.html` straight from disk won't work.)

## Customize

- Content: `data/profile.json`
- Colors, fonts, spacing: the variables at the top of `assets/css/styles.css`
- Photo: replace `assets/img/jay.jpg`
- After editing `styles.css` or `main.js`, bump the `?v=` number on their links in `index.html` so visitors don't get a stale cached copy next to the new page (not needed for `profile.json` changes: it is always fetched fresh).
- Résumé button: not shown right now. Drop a PDF in the repo and set `basics.resume` to its path (for example `"assets/resume.pdf"`) and a Résumé button appears in the Contact section.
