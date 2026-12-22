# Oddball

Live scores, strange stats and badges for 26 leagues. It runs on your own computer and needs only [Node.js](https://nodejs.org) 20 or newer. There is nothing to install.

## Start it

Get the code first:

```bash
git clone https://github.com/asherhawk-school/oddball.git
cd oddball
```

- Double-click `Start Oddball.command`, or run `node server.mjs`, then open http://localhost:4848
- To open it on a phone on the same Wi-Fi, run `npm run phone` and use the address it prints. Anyone on that network can open it while it runs.

## Good to know

- **Where the data comes from:** ESPN's public feeds. They are unofficial and undocumented, so ESPN could change them. If that happens a page shows an error instead of made-up numbers.
- **How live is live:** Oddball asks for new scores every 3 seconds while games are on, and shows a play as soon as ESPN publishes it. ESPN itself usually runs some seconds behind the action.
- **What Oddball works out itself:** play ratings, player ratings, badges, "Oddities" stats and milestone estimates. They are not official numbers.
- **Karma** is pretend money. Picks, cards, follows and settings are saved in your browser and go nowhere else.
- `data/feed.json` keeps the recent Moments feed. Delete it to start that feed over.

## Tests

- `npm test` checks the badge rules on made-up games (12 straight misses, 1,000th career RBI and others).
- `node test/smoke.mjs` checks every kind of page against real data while Oddball is running.
