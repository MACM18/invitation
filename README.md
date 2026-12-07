# Catholic wedding invitation

A single wedding invitation microsite built with Next.js App Router, PostgreSQL, and Prisma ORM. Guests can view the invitation in English or Sinhala. Each invitee or family gets a private RSVP link, and the admin can share that link in a prefilled WhatsApp message.

The seeded couple names, date, venues, and story are demonstration content. Replace them in the admin editor before sharing the invitation.

## Requirements

- Node.js 22.18 or newer
- PostgreSQL 15 or newer
- An S3-compatible bucket and public read URL for uploaded photos and audio

## Setup

1. Copy .env.example to .env and set the PostgreSQL connection, admin credentials, session secret, site URL, and S3-compatible storage values.
2. Install dependencies with npm install.
3. Generate the Prisma client with npm run db:generate.
4. Apply the initial migration with npm run db:deploy.
5. Add demo invitation data with npm run db:seed.
6. Start the site with npm run dev.

For later schema changes, use npm run db:migrate -- --name a-short-description and commit the generated migration.

The admin is at /admin. It uses the single ADMIN_EMAIL and ADMIN_PASSWORD configured in the server environment. There is no public account creation.

## Production

Set the same environment values in the Node.js host, use npm run db:deploy to apply committed migrations, and run npm run build followed by npm run start. The invitation uses the public S3-compatible base URL to render uploaded media. Store database, session, and bucket credentials as deployment secrets.

## Data and privacy

The event page is public. RSVP submissions require a guest-specific token link. Only a SHA-256 hash of each token is stored in PostgreSQL. Issuing a replacement link disables the previous link. Guest names, phone numbers, attendance, and notes are available only to the admin.
