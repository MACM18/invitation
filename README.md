# Wedding invitation

A single wedding invitation microsite built with Next.js App Router, PostgreSQL, and Prisma ORM. Guests can view the invitation in English or Sinhala. Each invitee or family gets a private RSVP link, and the admin can share that link in a prefilled WhatsApp message.

The initial couple names, date, venues, and story are editable starting content. Replace them in the admin editor before sharing the invitation.

## Requirements

- Node.js 22.18 or newer
- PostgreSQL 15 or newer
- An S3-compatible private bucket reachable from the Node.js host for uploaded photos, audio, and MP4 films

## Setup

1. Copy .env.example to .env and set the PostgreSQL connection, admin credentials, session secret, health-check token, site URL, and private S3-compatible storage values. Run `openssl rand -base64 32` twice to make independent values; paste the complete output into `SESSION_SECRET` and `HEALTH_CHECK_TOKEN`. Each is 32 cryptographically random bytes (256 bits) as base64 text; keep them private and do not decode them.
2. Install dependencies with npm install.
3. Generate the Prisma client with npm run db:generate.
4. Apply the initial migration with npm run db:deploy.
5. Add the initial invitation data with npm run db:seed.
6. Start the site with npm run dev.

For later schema changes, use npm run db:migrate -- --name a-short-description and commit the generated migration.

The admin is at /admin. It uses the single ADMIN_EMAIL and ADMIN_PASSWORD configured in the server environment. There is no public account creation.

## Production

### Docker and Dokploy

The Docker image uses Next.js standalone output, runs as a non-root user, and listens on port 3000. On startup it applies committed Prisma migrations, seeds the initial wedding only if the wedding record is missing, then starts Next.js. Existing wedding content is preserved on later restarts.

Build locally with `docker build -t catholic-wedding-invitation .`. Configure a Dokploy Application to use the GHCR image `ghcr.io/<owner>/<repository>:latest` and container port `3000`. If the GHCR package is private, configure registry credentials in Dokploy. Add the variables from `.env.example` to the Dokploy Application environment, using a PostgreSQL URL reachable from the container and the public canonical `SITE_URL`.

GitHub Actions builds and pushes `latest` and commit-tagged images to GHCR when `main` is updated, then triggers Dokploy. Add the Dokploy Application's HTTPS deployment webhook as the repository Actions secret `DOKPLOY_WEBHOOK_URL`. The token-protected, database-backed `/api/health` endpoint is used by the Docker health check.

Guests load media through the invitation app, which streams objects from S3. Keep `S3_ENDPOINT` and bucket credentials server-side; the app container must be able to reach the internal endpoint. No S3 public URL or CDN base URL is required.

Set `SITE_URL` in Dokploy to the public origin guests use, including `https://` and without a path (for example, `https://invite.example.com`). Invitation links use this value first, then the public `x-forwarded-host` and `x-forwarded-proto` set by the reverse proxy. The app rejects loopback and internal IP hosts rather than sending those in guest links.

WhatsApp phone numbers may be entered in Sri Lankan local format (`0772003001`), with spaces, or in international format (`+94772003001`). The app stores and sends them to WhatsApp in international digits-only format.

## Data and privacy

The event page is public. RSVP submissions require a guest-specific token link. Only a SHA-256 hash of each token is stored in PostgreSQL. Issuing a replacement link disables the previous link. Guest names, phone numbers, attendance, and notes are available only to the admin.

## Romantic invitation media

The invitation includes compressed garden opening films and background loops for
mobile and desktop. Guests can skip the opening; reduced-motion and save-data
preferences show static posters. Background films pause offscreen and in hidden tabs.

In admin, **Photos & music** includes an opening film, garden loop, and poster for
each orientation. Upload silent H.264 MP4 files up to 15 MB. Empty slots use the
bundled films. Uploaded media continues to stream through the server from private
S3 storage. A checkbox controls the scripture note beside the first event.

Personal links show a dismissible RSVP dialog after opening, once per browser
session for guests who have not replied. The floating and footer RSVP controls
reopen the form without discarding an unfinished reply.

This update includes the additive migration `20261210000000_invitation_films`.
Run `npm run db:deploy` before serving the updated app outside Docker.
The existing Docker startup script applies it automatically. It does not overwrite
saved invitation content or guest replies.
