# Basera

Find a PG or flat near a tech hub, match with a flatmate, and check your rent agreement before signing.
Cities: Gurugram, Delhi, Bangalore, Hyderabad, Pune. "Basera" is a working name.

## Run it

Needs Node 22.13 or newer.

    npm install
    npm run dev        # http://localhost:3000

The SQLite database is created at `data/app.db` on first use, filled with sample homes and people.

The agreement checker uses a paid AI API, billed per check. To turn it on, copy `.env.example` to
`.env.local` and set `ANTHROPIC_API_KEY`. Everything else works without it.
The provider may keep submitted agreements for up to 30 days.

### Emails

New accounts confirm their email before they can post, see contacts, match or check agreements.
In `npm run dev` without an email key, each email is printed in the terminal, so open the link from there.
To send real ones, set `RESEND_API_KEY`, `MAIL_FROM` and `APP_URL` in `.env.local`. All three are needed in production.

## Check it

    npm test
    npm run typecheck
    npm run build

## Where things are

- `lib/match.ts`: flatmate scoring and dealbreakers
- `lib/review.ts`: what the agreement checker looks for, and the shape of its answer
- `lib/auth.ts`: passwords, sessions and rate limits
- `lib/mail.ts`: confirmation and password reset emails
- `lib/photos.ts`: resizing photos and removing their location data (photos are stored in the database)
- `lib/db.ts`: tables and queries; `lib/seed.ts`: sample data
- `app/`: pages; `app/api/agreement/route.ts`: the agreement endpoint

## Before real users

- Phone verification, if email alone lets too many fake accounts through.
- A person to review reported homes. Three reports hide a home automatically.
- Reporting and blocking in flatmate matching, and a privacy policy.
- Rate limits are kept in memory, so they cover one server process only.
- A lawyer's review of the guidance in `lib/review.ts`.
