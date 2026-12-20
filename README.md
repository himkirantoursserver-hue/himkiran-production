# Himkiran Tours — deployment and administration

Node 22.12+; run commands from the project root. The original Expedition Atlas frontend is retained.

## MongoDB Atlas setup

1. Copy .env.example to .env, configure Atlas URI/database, a strong random session secret (32+ characters), and initial admin credentials. Keep .env private. Allow only the hosting server's IP in Atlas network access.
2. Run `npm ci` and `npm run db:check` in a **test database** first.
3. For a fresh production database, run `npm run seed` once. This imports the bundled seed data and creates an admin. Remove ADMIN_SEED_PASSWORD afterwards. For an already-populated database, back up first; don't reset or reseed edited/deleted content. If migrating a previous seeded installation, establish the seedCompleted marker after verifying its content documents.
4. Configure ImageKit and SMTP. Use MAIL_TEST_MODE=true and DUMMY_EMAIL in testing; set MAIL_TEST_MODE=false after actual mail delivery is verified.
5. Run `npm run build:production` followed by `npm start`. Hosting must allow Node and build dependencies during deployment only. Vite is not required for request-time rendering. Set HTTPS and persistent application storage, use a single Node application process, and retain backups.
6. Admin: /admin/login. Default production port 4173. Health: /api/health.

## Content & SEO

Production content is served from MongoDB Atlas. Builds compile only the client and server React code; they do not need database credentials. The server renders each public URL from a cached published-content snapshot and generates SEO metadata, sitemap and robots on request. Admin saves refresh the cache automatically; direct database edits are detected within 30 seconds on new requests. Dashboard > Refresh website retries a failed refresh without starting Vite. Drafts, enquiries, users and private itinerary records are never included in the public snapshot. A previously loaded snapshot can be served during a temporary DB outage within the same process; a cold start without Atlas returns 503 instead of displaying seed content. Slug redirects are persisted in the private siteRuntimeManifest database document and migrated from the previous release manifest on first refresh. No reseeding is required.

Gallery, FAQs, Homepage, Destinations page, Business settings, custom Pages and Enquiries are available from the admin navigation. Create standalone pages at /pages/<slug>/ and optionally link them in the footer. They share the same automatic content refresh and SEO workflow. Manage banner images through package edit / featured status. Package edit also supports itinerary text, inclusions, exclusions and travel notes. Configure phone, address, email and social links with client-approved details.

Sitemap permanently lives at /sitemap.xml, robots at /robots.txt. Submit sitemap once in client-owned Search Console. Google controls indexing timing. Preview builds are noindex and omit sitemap URLs; production builds are indexable. Configure GA4 through GTM and independently verify GSC ownership, tag events and actual indexing.

## Local development and checks

`npm run dev` serves a database-backed Vite editing preview on 5173 and fetches fresh cached content when the browser reloads. In another terminal `npm run dev:server` serves API/admin on 4000. The backend requires the configured database. `npm run build` produces a noindex preview; `npm run build:production` compiles an indexable SSR release, without connecting to the database. No published content is loaded from seed inputs. To verify the real published site, use `npm run build:production` and `npm start` with a test database. DB_DRIVER=file is an explicitly selected local test adapter; DB_FILE determines its path. Use DB_DRIVER=mongo for all real environments.

Run `npm run format:check`, `node --test tests/*.test.js`, and `npm run db:check` on a test DB. Test real ImageKit and SMTP using client-approved account settings before live launch.

Never commit .env, DB files, build output or generated snapshots.

After a Git pull or admin source update, stop the previous Node process (Ctrl+C) and run `npm start` again. Admin CSS and JavaScript are versioned and loaded together with templates, so the old process cannot serve new release assets from disk. If the port is already in use, stop the old Himkiran process before restarting. No database reseeding is needed for UI updates.

The homepage hero displays at most five published featured packages, in display order. The admin Packages screen shows the number of selected slots. New packages are not featured by default; selecting a sixth requires removing Featured from another package. Draft selections reserve a slot but are hidden from the hero. All published packages remain in the normal destination listing and eligible for SEO independently of Featured. Existing over-limit data is preserved but the hero is capped at five; remove excess selections in the admin.

The homepage Route Collection displays four published packages per page and the Destinations listing displays twelve. Category filters reset to page one. Destination listing pages beyond the first are served automatically at /destinations/page/2/, etc., with real links, unique canonical URLs and sitemap entries in production. The homepage pagination is an in-place preview; its View all destinations link leads to the crawlable listing.

## Existing admin password recovery

No seed command is needed for an existing admin. Set `ADMIN_SEED_EMAIL` to the exact email of the existing MongoDB administrator, `ADMIN_SEED_NAME` for the greeting, and `ADMIN_RESET_BASE_URL=https://www.himkirantours.in` (trusted HTTPS origin, no path). Configure Gmail `MAIL_USER` / `MAIL_PASS` and `MAIL_TEST_MODE=false`. Password-reset mail is never redirected to DUMMY_EMAIL; test mode disables this feature. Restart the app after configuration changes. Open /admin/login and select Forgot password. Only the configured existing administrator receives the single-use 15-minute link; changing the environment email does not create an account. No ADMIN_SEED_PASSWORD is needed. A successful reset invalidates existing sessions and requires a fresh login. Existing sessions from before this release also require a fresh login. If mail fails or the email does not match an existing admin, check the server configuration and logs; the public response is intentionally generic.

Run `node --test tests/adminPasswordReset.test.js` for isolated recovery tests (no live mail or Atlas writes).

## SSR rollout on MilesWeb

Use the established development-to-production Git workflow, and back up the Atlas database and previous release first. Build into a separate directory (for example `UV_THREADPOOL_SIZE=1 NODE_OPTIONS=--v8-pool-size=1 GOMAXPROCS=2 BUILD_OUT_DIR=dist-deploy-next npm run build:production`). Confirm both index.html and _server/render.js exist before replacing dist. Stop or restart the single Node application during activation because the loaded SSR bundle is cached for its process lifetime. Keep the previous code and dist together for rollback. Do not delete the old site-manifest.json before building; the script preserves its redirect history for first startup. Verify live homepage, package, blog, sitemap, robots, admin and enquiry after restart. Content edits subsequently require neither deployment nor build. No actual hosting quota, SMTP, ImageKit, Search Console, or Atlas credential rotation is verified by local tests.
