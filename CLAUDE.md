# Daily Gratitude

A private morning gratitude app for one person (Charlie), used on an iPhone from the Home Screen at about 6.45am. Three gratitudes, one optional intention, then a streak and a random past entry. Plain HTML, CSS and JavaScript with no build step and no dependencies.

Charlie works on Windows, has no Mac, and isn't a developer. Explain steps in plain words.

## Rules
- **Entries stay on the phone** (IndexedDB). Never add a server, analytics, or requests to other sites. The page's Content-Security-Policy blocks them; keep it.
- **The repo is public.** Never commit a backup or any real entry.
- **This project stands alone.** Never read, change or link to his other projects or repos.
- **Raise `VERSION` in `sw.js` with every change**, or his phone keeps the old version. Add new files to `FILES` there.
- **Don't change the database name, the `entries` store or the entry shape** (`{date, items[3], intention, savedAt}`) without a migration that keeps existing entries and old backups working.
- Before an update that touches storage, ask him to save a backup from Settings first.
- Keep it simple and calm: it's read by someone who has just woken up. Text inputs stay at 16px or larger, or the iPhone zooms in.
- Use `textContent`, never `innerHTML`, for anything he has typed.

## Behaviour he agreed to
- Milestones: 7, 14, 30, 50, 100, 200, 365 days, then every 365.
- A missed day resets the streak. Total and best streak stay. Missed days can't be filled in.
- A repeat within 7 days gets a gentle note and never blocks saving.
- Prompts appear only when tapped.
- Palettes: First light (default), Fresh start, Open sky, each with a dark version that follows the phone.
- The reminder is a daily alert in the iPhone Reminders app, not part of this app.

## Files
- `logic.js`: dates, streaks, repeats, backups (pure and tested)
- `app.js`: the screens
- `db.js`: storage
- `prompts.js`: the ideas list
- `sw.js`: offline copy
- `style.css`: palettes at the top

## Test and publish
`npm test` needs Node.js but installs nothing. If Node.js is missing, say so and offer to continue without the tests.

Hosting is GitHub Pages, from the root of `main`, in a public repo called `daily-gratitude`. All paths are relative, so keep them that way.
