# Oddball

Live scores, strange stats and badges for 26 leagues.

**Open it: https://asherhawk-school.github.io/oddball/**

## Run it on your own computer

The website works on its own. Running it yourself checks for new scores more often and keeps collecting Moments for as long as it is open. It needs only [Node.js](https://nodejs.org) 20 or newer, and there is nothing to install.

Get the code first:

```bash
git clone https://github.com/asherhawk-school/oddball.git
cd oddball
```

- Double-click `Start Oddball.command`, or run `node server.mjs`, then open http://localhost:4848
- To open it on a phone on the same Wi-Fi, run `npm run phone` and use the address it prints. Anyone on that network can open it while it runs.

## Good to know

- **Where the data comes from:** ESPN's public feeds. They are unofficial and undocumented, so ESPN could change them. If that happens a page shows an error instead of made-up numbers.
- **How live is live:** while games are on, Oddball asks for new scores every 3 seconds on your own computer. On the website it asks about every 5 seconds, or 12 for men's and women's college basketball and college football. It shows a play as soon as ESPN publishes it. ESPN itself usually runs some seconds behind the action.
- **What Oddball works out itself:** play ratings, player ratings, badges, "Oddities" stats and milestone estimates. They are not official numbers.
- **Karma** is pretend money. Picks, cards, follows and settings are saved in your browser and go nowhere else.
- **Two versions, one engine:** the code in `lib/` runs in `server.mjs` on your computer, and in a background worker inside the browser on the website. The website has no server, so your browser asks ESPN directly.
- `data/feed.json` keeps the recent Moments feed when you run it yourself. Delete it to start that feed over.
- Every push to `main` runs the tests and republishes the website. `npm run site` builds the same files into `_site`.

## Tests

- `npm test` checks the badge rules on made-up games (12 straight misses, 1,000th career RBI and others) and that the website version needs no server.
- `node test/smoke.mjs` checks every kind of page against real data while Oddball is running.
