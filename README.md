# Chaabi

Find a PG or flat near a tech hub, and match with a flatmate.
Cities: Gurugram, Delhi, Bangalore, Hyderabad, Pune. The name means "key"; change it in `lib/brand.ts`.

## Run it

Needs Node 22.13 or newer.

    npm install
    npm run dev        # http://localhost:3000

The SQLite database is created at `data/app.db` on first use, filled with sample homes and people.

### Emails

New accounts confirm their email before they can post, see contacts or match.
In `npm run dev` without an email key, each email is printed in the terminal, so open the link from there.
To send real ones, copy `.env.example` to `.env.local` and set `RESEND_API_KEY`, `MAIL_FROM` and `APP_URL` in `.env.local`. All three are needed in production.

## Check it

    npm test
    npm run typecheck
    npm run build

## Where things are

- `lib/match.ts`: flatmate scoring and dealbreakers
- `lib/auth.ts`: passwords, sessions and rate limits
- `lib/mail.ts`: confirmation and password reset emails
- `lib/photos.ts`: resizing photos and removing their location data (photos are stored in the database)
- `lib/db.ts`: tables and queries; `lib/seed.ts`: sample data
- `app/`: pages; `app/art.tsx`: the drawn buildings and people

## Before real users

- Phone verification, if email alone lets too many fake accounts through.
- A person to review reported homes. Three reports hide a home automatically.
- Reporting and blocking in flatmate matching, and a privacy policy.
- Rate limits are kept in memory, so they cover one server process only.
