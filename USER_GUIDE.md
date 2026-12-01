# Personal Endorsement Radar

This is a local-first research workspace. GitHub contains the source code and an example watchlist; it is not a hosted collector. The app writes `data/personal-workspace.json` on the computer where it runs.

## Run locally

1. Install Node.js 20 LTS or later from the official Node.js download page. Administrator access is not normally needed for a per-user installation.
2. Download or clone this repository and open a terminal in `endorsement-radar-starter`.
3. Run `npm install` once, then `npm run dev`.
4. Open `http://localhost:3000` in a browser. Stop the app with Ctrl+C.

## Research workflow

1. Add a brand or person and the regions you care about.
2. Select that entity and generate the AI research prompt. Copy it to any web-enabled AI assistant.
3. Ask the assistant to search public sources and return only JSON using `schemaVersion: 1`. The contract is in `docs/AI_HANDOFF.md`.
4. Paste the JSON into the import box. Check each publisher, URL, region, and reason. Confirm the sources you want monitored.
5. Press `检索刷新` when you want a check. The source list shows `等待首次成功刷新` until an enabled source is read successfully, then shows `已就绪`. A failed request does not count as a successful read.
6. Review each activity at its original source. Open `人工核实` on a finding to set its activity dates and verification status. Saving dates recalculates whether it is upcoming, ongoing, recently ended, or ended; a date left blank remains unknown.
7. The watchlist can be collapsed, filtered by target type, and sorted by name, type, or source count. Clicking a target filters activity findings; region buttons can be combined with that selection.
8. For achievements or public controversy coverage, ask an AI to return the dossier JSON format in `docs/AI_HANDOFF.md`. Import it under Public dossier and open each source. This feature stores cited summaries; it does not independently verify them or claim that search results are exhaustive.

## Data and privacy

- The included sample list has 131 people, brands, and public source organizations tagged across mainland China, Hong Kong, Macau, and Taiwan. Ten official retail sources for selected food, tea, fashion, and beauty brands are enabled for manual refresh; the remaining new brands still need a reachable, confirmed source. Source inclusion does not imply a live campaign. See `docs/RESEARCH_BASELINE.md` for the source checks and limits.
- Seed changes appear when the local workspace is first created. If `data/personal-workspace.json` already exists, the app preserves it; add new brands there manually or back up and intentionally recreate the workspace to load the updated seed.
- The active watchlist, confirmed sources, findings, and dossier are stored in `data/personal-workspace.json`. Back up that file to preserve your work. Do not commit it if it contains private research notes.
- Refresh is manual. There is no background schedule, AI API key, account connection, or hosted database.
- Only public HTTPS pages are supported. Respect each publisher's terms and robots policy. Do not use this tool to bypass login, paywalls, access controls, or rate limits.
- Avoid collecting sensitive personal information. A reported allegation is not an established fact; retain the publisher, source URL, date, and response context.

## Verify

```bash
npm run typecheck
npm test
npm run lint
npm run build
```

GitHub Pages cannot run the server-side refresh route. Keep this app local; GitHub is a source and backup location, not the running service.
