# Basera

Find a PG or flat near a tech hub, match with a flatmate, and check your rent agreement before signing.
Cities: Gurugram, Delhi, Bangalore, Hyderabad, Pune. "Basera" is a working name.

## Run it

Needs Node 22.13 or newer.

    npm install
    npm run dev        # http://localhost:3000

The SQLite database is created at `data/app.db` on first use, filled with sample homes and people.

The agreement checker calls Claude, which is billed per check. Give it credentials one of these ways:

    ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart

To use a key, copy `.env.example` to `.env.local` and fill it in. Everything else works without one.
The model used (Claude Opus 5.6) needs 30-day data retention.

## Check it

    npm test
    npm run typecheck
    npm run build

## Where things are

- `lib/match.ts`: flatmate scoring and dealbreakers
- `lib/review.ts`: what the agreement checker looks for, and the shape of its answer
- `lib/db.ts`: tables and queries; `lib/seed.ts`: sample data
- `app/`: pages; `app/api/agreement/route.ts`: the agreement endpoint

## Before real users

- Real accounts with phone or email verification. Today a browser cookie is the login.
- A way for owners to post homes, with checks against fake listings.
- Per-user limits on the agreement checker. Today it is 30 checks an hour in total.
- Reporting and blocking in flatmate matching, and a privacy policy.
- A lawyer's review of the guidance in `lib/review.ts`.
