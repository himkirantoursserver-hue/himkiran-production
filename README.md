# Himkiran Tours — deployment and administration

Node 22.12+; run commands from the project root. The original Expedition Atlas frontend is retained.

## MongoDB Atlas setup

1. Copy .env.example to .env, configure Atlas URI/database, a strong random session secret (32+ characters), and initial admin credentials. Keep .env private. Allow only the hosting server's IP in Atlas network access.
2. Run `npm ci` and `npm run db:check` in a **test database** first.
3. For a fresh production database, run `npm run seed` once. This imports the bundled seed data and creates an admin. Remove ADMIN_SEED_PASSWORD afterwards. For an already-populated database, back up first; don't reset or reseed edited/deleted content. If migrating a previous seeded installation, establish the seedCompleted marker after verifying its content documents.
4. Configure ImageKit and SMTP. Use MAIL_TEST_MODE=true and DUMMY_EMAIL in testing; set MAIL_TEST_MODE=false after actual mail delivery is verified.
5. Run `npm run build:production` followed by `npm start`. Hosting must allow Node, writable working directory and build dependencies (Vite is a dev dependency needed at runtime for publish). Set HTTPS and persistent application storage, use a single publishing process, and retain backups.
6. Admin: /admin/login. Default production port 4173. Health: /api/health.

## Content & SEO

Every build, publish and dev preview reads the configured database via repository contracts. MongoDB Atlas is the production content source. The old data directory has been removed. Archived seed inputs in scripts/seed-input are used only by the explicit seed:data command for an empty database; never re-seed an established site. A generated, temporary snapshot feeds Vite; published pages, sitemap, metadata, redirects and the enquiry package manifest are emitted together. Draft records and enquiries are never exported to the website. Set published content to noindex to exclude it from the sitemap. Saving admin website content triggers a rebuild automatically; use Dashboard > Publish site to retry a failed build. During a build the old release continues serving; a failed activation restores the previous release. Keep the previous manifest across deployments to retain slug redirects.

Gallery, FAQs, Homepage, Destinations page, Business settings, custom Pages and Enquiries are available from the admin navigation. Create standalone pages at /pages/<slug>/ and optionally link them in the footer. They share the same publish and SEO workflow. Manage banner images through package edit / featured status. Package edit also supports itinerary text, inclusions, exclusions and travel notes. Configure phone, address, email and social links with client-approved details.

Sitemap permanently lives at /sitemap.xml, robots at /robots.txt. Submit sitemap once in client-owned Search Console. Google controls indexing timing. Preview builds are noindex and omit sitemap URLs; production builds are indexable. Configure GA4 through GTM and independently verify GSC ownership, tag events and actual indexing.

## Local development and checks

`npm run dev` serves a database-backed Vite editing preview on 5173 and refreshes the snapshot on content changes. In another terminal `npm run dev:server` serves API/admin on 4000. Both require the configured database. `npm run build` reads the database and produces a noindex preview; `npm run build:production` reads the database and produces an indexable release. No published content is loaded from seed inputs. To verify the real published site, use `npm run build:production` and `npm start` with a test database. DB_DRIVER=file is an explicitly selected local test adapter; DB_FILE determines its path. Use DB_DRIVER=mongo for all real environments.

Run `npm run format:check`, `node --test tests/*.test.js`, and `npm run db:check` on a test DB. Test real ImageKit and SMTP using client-approved account settings before live launch.

Never commit .env, DB files, build output or generated snapshots.

After a Git pull or admin source update, stop the previous Node process (Ctrl+C) and run `npm start` again. Admin CSS and JavaScript are versioned and loaded together with templates, so the old process cannot serve new release assets from disk. If the port is already in use, stop the old Himkiran process before restarting. No database reseeding is needed for UI updates.

The homepage hero displays at most five published featured packages, in display order. The admin Packages screen shows the number of selected slots. New packages are not featured by default; selecting a sixth requires removing Featured from another package. Draft selections reserve a slot but are hidden from the hero. All published packages remain in the normal destination listing and eligible for SEO independently of Featured. Existing over-limit data is preserved but the hero is capped at five; remove excess selections in the admin.

The homepage Route Collection displays four published packages per page and the Destinations listing displays twelve. Category filters reset to page one. Destination listing pages beyond the first are built automatically as /destinations/page/2/, etc., with real links, unique canonical URLs and sitemap entries in production. The homepage pagination is an in-place preview; its View all destinations link leads to the crawlable listing.

## Existing admin password recovery

No seed command is needed for an existing admin. Set `ADMIN_SEED_EMAIL` to the exact email of the existing MongoDB administrator, `ADMIN_SEED_NAME` for the greeting, and `ADMIN_RESET_BASE_URL=https://www.himkirantours.in` (trusted HTTPS origin, no path). Configure Gmail `MAIL_USER` / `MAIL_PASS` and `MAIL_TEST_MODE=false`. Password-reset mail is never redirected to DUMMY_EMAIL; test mode disables this feature. Restart the app after configuration changes. Open /admin/login and select Forgot password. Only the configured existing administrator receives the single-use 15-minute link; changing the environment email does not create an account. No ADMIN_SEED_PASSWORD is needed. A successful reset invalidates existing sessions and requires a fresh login. Existing sessions from before this release also require a fresh login. If mail fails or the email does not match an existing admin, check the server configuration and logs; the public response is intentionally generic.

Run `node --test tests/adminPasswordReset.test.js` for isolated recovery tests (no live mail or Atlas writes).
