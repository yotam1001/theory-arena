# Theory Arena

[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20me%20a%20coffee-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/yotam1001)

A Next.js prototype for a game-theory bot competition platform.

Players write bots that implement both sides of an asymmetric ultimatum game:

- `propose(ctx)` chooses an integer offer from 1 to 99.
- `respond(ctx)` accepts or rejects the current offer.
- Each duel is mirrored so both bots play proposer and responder.
- Public bots can appear in the marketplace.
- Admin mode can run round-robin tournaments.

## Run Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Current Runtime

TypeScript bots run in-browser. Python and C# templates are included for future adapter support.
