# Chaabi

Find a PG or flat near a tech hub, and match with a flatmate.
Cities: Gurugram, Delhi, Bangalore, Hyderabad, Pune. The name means "key"; change it in `lib/brand.ts`.

## Run it

Needs Node 22.13 or newer.

    npm install
    npm run dev        # http://localhost:3000

Without a `DATABASE_URL`, `npm run dev` keeps its own Postgres database in `data/local`. Either way, an empty database is
given its tables and sample homes and people the first time the app opens it.

### Supabase

1. Create a project at https://supabase.com. Pick the Mumbai region and keep the database password somewhere safe.
2. In the project, press Connect and copy the "Session pooler" address.
3. Copy `.env.example` to `.env.local`, paste the address as `DATABASE_URL` and put your password in it.
4. Restart `npm run dev` and open the site. The tables appear under Table Editor in Supabase.

Accounts are the app's own `users` table, not Supabase Auth. Row level security is on with no policies, so Supabase's public
web API can't read anything; keep it that way, because the tables hold phone numbers and emails.

### Emails

New accounts confirm their email before they can post, see contacts or match.
In `npm run dev` without an email key, each email is printed in the terminal, so open the link from there.
To send real ones, copy `.env.example` to `.env.local` and set `RESEND_API_KEY`, `MAIL_FROM` and `APP_URL` in `.env.local`. All three are needed in production.

### Owners

`/owners` explains listing to new owners and is their dashboard once they have homes. PGs (`/owners/pg`) list each room type with its
rent and free beds; flats and rooms use `/post`. A PG with no free beds leaves search until its owner adds some.

### Enquiries

Tenants press "Show the owner's contact" to see it, and the `enquiries` table keeps who asked, for which home and when. Each
person counts once per home. Owners see only the number from the last 30 days. Mention this record in the privacy policy.

### Adding many homes from a spreadsheet

1. Import `homes-template.csv` into Google Sheets and fill in one row per home. Format the contact column as plain text.
2. Set `permission` to Yes only when the owner agreed to be listed with that contact.
3. Download it as CSV and save it as `data/homes.csv`. The `data` folder stays out of git, because the sheet has phone numbers.
4. `npm run import -- data/homes.csv --check` finds mistakes; without `--check` it adds the homes, to Supabase if it is
   connected. If it isn't, stop `npm run dev` first: only one program at a time can use `data/local`.

Import the sheet again to update homes. Set `available` to No to hide one; deleting its row does not. A home is recognised
by its title, area and contact, so changing one of those adds a new home: hide the old one first.

## Check it

    npm test
    npm run typecheck
    npm run build

## Where things are

- `lib/match.ts`: flatmate scoring and dealbreakers
- `lib/auth.ts`: passwords, sessions and rate limits
- `lib/mail.ts`: confirmation and password reset emails
- `lib/photos.ts`: resizing photos and removing their location data (photos are stored in the database)
- `lib/db.ts`: queries; `lib/schema.ts`: tables; `lib/pg.ts`: the connection; `lib/seed.ts`: sample data
- `lib/import.ts`: reading the spreadsheet; `lib/areas.ts`: area names and nearest metro
- `lib/places.json`: areas and stations, © OpenStreetMap contributors (ODbL), rebuilt by `scripts/places.ts`
- `app/`: pages; `app/art.tsx`: the drawn buildings and people

## Before real users

- Phone verification, if email alone lets too many fake accounts through.
- A person to review reported homes. Three reports hide a home automatically.
- Reporting and blocking in flatmate matching, and a privacy policy.
- Rate limits are kept in memory, so they cover one server process only.
