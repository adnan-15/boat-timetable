# Task 5: Offline-First Timetable App

Shows the next three boats from a jetty, also without internet. All data is fictional.

Live page: https://adnan-15.github.io/boat-timetable/

## How it works
- `sw.js` saves the page files, so the page opens in flight mode.
- `app.js` tries the internet first for the timetable and notices. Only a checked, complete answer replaces the saved copy (`localStorage`).
- `logic.js` finds the next boats in Indian time.

## Run
`python -m http.server 8000`, then open http://localhost:8000

After changing a page file, change `CACHE` in `sw.js`.
