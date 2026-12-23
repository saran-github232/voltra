# Digital products store

For the product preview, bulk pricing, order filters and the 600 to 1,005 course test, see the [admin and Amplify integration guide](README-ADMIN-AMPLIFY.md).

**One server starts the storefront, the admin dashboard and the local API.** These instructions run the SQLite demo on your computer. You can browse, edit the catalog and simulate checkout without an AWS account, API keys or a separate database server. Use fictional data only. Real payments, enrollments and Drive delivery are disabled.

| What do you need? | Start here |
|---|---|
| I already have this project and just restarted my computer | [Start after a restart](#start-after-a-restart) |
| I just cloned or downloaded the project | [First run on a new computer](#first-run-on-a-new-computer) |
| The server is running | [Open the store and admin](#open-the-store-and-admin) |
| I forgot the admin login | [Reset a lost password](#reset-a-lost-password) |
| Something went wrong | [Troubleshooting](#troubleshooting) |
| I want to edit the code or run tests | [Developer setup](#developer-setup) |

## Start after a restart

Use this every day after setting up the store once. Your catalog and login stay in the same project folder.

1. Open the folder containing **server.mjs** and **package.json** in Windows File Explorer. Click the address bar, type `powershell` and press Enter. In VS Code, open that folder and choose **Terminal > New Terminal** instead.
2. Run the following command in that terminal.

```powershell
node server.mjs
```

3. Wait for both lines below. The terminal stays busy while the store is running. Leave it open.

```text
Store http://127.0.0.1:4310
Admin http://127.0.0.1:4311
```

4. Open [the store](http://127.0.0.1:4310/) and [the admin dashboard](http://127.0.0.1:4310/admin). Sign in with the username and password you last used. You do **not** need to clone, install packages or create the account again.

If you followed the clone commands below, you can also start from any PowerShell window with these two lines.

```powershell
Set-Location -LiteralPath "$HOME\voltra"
node server.mjs
```

**Stop or restart** by pressing **Ctrl+C** in the server terminal. Run `node server.mjs` again to restart. Closing a browser tab leaves the server running. Closing the server terminal stops both sites.

## First run on a new computer

### 1. Check the tools

Use [Node.js 24](https://nodejs.org/en/download) with built-in SQLite. This project was tested with Node 24.24.0. Node 26.8.1 also runs the local demo. [Git](https://git-scm.com/downloads) is needed only for cloning and pulling updates. Open PowerShell and check the installed versions.

```powershell
node --version
git --version
```

If a command is missing, install that tool and reopen PowerShell. If you already downloaded the ZIP, extract it, open PowerShell in the folder containing `server.mjs` and skip to step 3.

### 2. Get the code once

This creates a new folder named `voltra` in your Windows home directory. If you already have a working copy, open that folder instead so you keep using the same database.

```powershell
Set-Location -LiteralPath $HOME
git clone https://github.com/saran-github232/voltra.git
Set-Location -LiteralPath .\voltra
```

### 3. Create the local admin once

Run this from the project folder. It creates `data/demo.sqlite`, adds the sample catalog and sets up the local admin.

```powershell
node server.mjs init-admin
```

The terminal prints **Username: admin** and a random password **once**. Save it privately before closing the terminal. Each database has its own login. There is no shared password in GitHub. If you see **Admin already configured**, use the existing login or [reset it](#reset-a-lost-password).

### 4. Start both sites

```powershell
node server.mjs
```

Wait for the two server addresses shown [above](#start-after-a-restart). The browser assets are already included. The demo runs without `npm ci`, a build step, an environment file or a cloud connection. If you prefer npm, `npm.cmd start` runs the same server on Windows. Use just one start command.

## Open the store and admin

| Page | Address | What to expect |
|---|---|---|
| Customer storefront | [http://127.0.0.1:4310/](http://127.0.0.1:4310/) | Home page, search, categories and cart |
| Admin shortcut | [http://127.0.0.1:4310/admin](http://127.0.0.1:4310/admin) | Redirects to the separate admin port |
| Direct admin login | [http://127.0.0.1:4311/admin](http://127.0.0.1:4311/admin) | Sign-in form or dashboard |
| Catalog API | [http://127.0.0.1:4310/api/catalog](http://127.0.0.1:4310/api/catalog) | Public catalog as JSON |

Click the links or run both commands in a **second PowerShell window** to open the pages in your default browser. The first terminal keeps serving both sites.

```powershell
Start-Process 'http://127.0.0.1:4310/'
Start-Process 'http://127.0.0.1:4310/admin'
```

Use the exact `http://127.0.0.1` addresses on the same computer. The change to port 4311 keeps admin session storage separate from the shop. Opening HTML files directly or using Live Server skips the API.

### Check that everything works

1. **Store**. Search for a product, open its details and add it to the cart. Check the [sample discount walkthrough](#try-the-store) for expected totals.
2. **Admin**. Sign in and check that **Products**, **Categories**, **Automatic discounts** and **Coupons** appear. Open a product, review the editor and close it. After saving any change, refresh the storefront tab to see it.
3. **Checkout**. Use the simulated purchase option with sample products. Open **My library** in the same browser to see the result. No money is collected.

## Admin sign-in and password changes

**Existing local review account.** Open [the admin dashboard](http://127.0.0.1:4310/admin) and sign in with username `admin` and the temporary password agreed with the owner. To replace it later, follow steps 2 and 3 below. Each fresh clone needs its own account from `node server.mjs init-admin`.

1. Open [admin](http://127.0.0.1:4310/admin). On a fresh database enter `admin` and the password generated by `init-admin`. Choose **Sign in**.
2. Open **Change username or password**. Enter the current username and password, then the new username and the new password twice. To keep the username, enter it again. Use 3 to 32 letters, digits, periods, underscores or hyphens for the username and 14 to 128 characters for the password.
3. Choose **Save and sign out**. All local admin sessions end. Sign in again with the new details. Use **Sign out** when finished.

Sessions last one hour. Five failed attempts cause a one-minute wait. The database stores a salted password verifier. Never reuse a real account password.

### Reset a lost password

Stop the server with **Ctrl+C**. In the same project folder run the first command, save the new password privately, then run the second command.

```powershell
node server.mjs reset-admin
node server.mjs
```

The reset replaces the local login with username `admin`, signs out all admin sessions and keeps the catalog and orders. It does not change hosted accounts.

## Troubleshooting

| Symptom | What to do |
|---|---|
| Cannot find module `server.mjs` | Run `Get-Location` and `Test-Path .\server.mjs`. If the result is False, open PowerShell in the project folder. |
| `node` is missing or `node:sqlite` is unavailable | Check `node --version`. Use Node 24. If your original workspace includes the optional runtime, run `.\.local-tools\node24\node.exe server.mjs`. GitHub clones do not include this executable. |
| Port 4310 or 4311 is in use | Try the links first. If your old server is running, use it or stop it with Ctrl+C in its own terminal. Do not start a second copy. |
| Browser cannot connect | Check that the terminal is still open and printed both addresses. Run the checks below in a second terminal. Use HTTP and 127.0.0.1 exactly. |
| Admin asks for setup or the catalog looks new | Check that you opened the original project folder. A different clone has a different database. Run `init-admin` only for a database without an account. |
| PowerShell blocks `npm.ps1` | Use `npm.cmd` for npm commands or run `node server.mjs` directly. No execution policy change is needed. |
| Missing Amplify configuration | For the local store run `node server.mjs`. The `dev` and `build` npm scripts target the separate Gen3 setup. |

Check both pages without signing in. Both commands should return **200**. The second follows the admin redirect.

```powershell
(Invoke-WebRequest -UseBasicParsing 'http://127.0.0.1:4310/').StatusCode
(Invoke-WebRequest -UseBasicParsing 'http://127.0.0.1:4310/admin').StatusCode
```

## Where your data lives

- **Local database**. Products, categories, rules, admin login and sample orders live in `data/demo.sqlite`. Before moving computers or replacing the folder, stop the server and back up the entire `data` folder privately. Git excludes it. A fresh clone starts separately.
- **Browser**. Cart and saved items use local storage. Sample library access depends on a seven-day browser cookie. Clearing browser data can lose access to that library even if orders remain in SQLite.
- **Privacy**. Anyone who can write the database can reset the login. Cloud-synced folders may still sync ignored files. Keep the demo on loopback and avoid real customer data, private media, credentials and working delivery links. See [security limits](SECURITY.md).

## Developer setup

Only needed for editing animation sources, rebuilding bundles or running the full test suite. Use Node 24 and npm from the project root. The first command downloads the locked packages and recreates `node_modules`. Run it on a new development checkout or when the lockfile changes.

```powershell
npm.cmd ci --ignore-scripts
npm.cmd test
```

See [animation and build files](#animation-and-build-files) and [verification](#verification) for individual commands. The deployment target is [AWS Amplify Gen3 Basic](#amplify-gen3-basic) for frontend and backend. Hosted auth uses `/admin.html` separately. Configure and test hosted rewrites for `/admin` and `/admin/` before launch. Local passwords never grant cloud access.

## Storefront design and editing

See the [Vaultora and Glex Media comparison](REFERENCE-COMPARISON.md) for design decisions, collection rules and how to reproduce the visual checks. Browse [free products](http://127.0.0.1:4310/#free) or [budget picks](http://127.0.0.1:4310/#budget) locally.

**Temporary name only.** The final name is undecided. To rename the store, edit just `backend.auth.appName` in [amplify.jsonc](amplify.jsonc). Use a single line of plain text. Restart the local server and refresh both tabs. Run `node build.mjs` to refresh the static demo. The Gen3 build also reads this value when run. Hosted auth changes require a separately approved deployment.

[branding.mjs](branding.mjs) escapes the name for page titles, headers and the footer. Generated covers read the rendered name. The sample endpoint uses the same server setting. Keep the project and package names, database, API headers and storage keys unchanged. Before launch, check rights and availability and rerun the layout checks with the chosen name.

The [Glexmedia landing page](https://glexmedia.in/) and [store](https://special.glexmedia.in/) informed the shopping structure. The mint and orange artwork, copy, layout and implementation were created separately. No external artwork, urgency, ratings, testimonials or sales counts are used. The hero illustration lives in public/folder.svg. Product covers use local canvas drawing or an uploaded photo.

- Use the home search or press / to focus search. Goal links match group names in public/shop.js. Renaming groups can require updating that mapping. **Learn a skill** includes every category marked as a course. Category-specific project ideas use exact category names. Other listings use a format overview or public lesson titles. These previews are suggestions and metadata, never actual file contents.
- Write the benefit first in **Public description**. For expandable details, add a heading on its own line after the intro, then plain text below it. Only the two-hash heading syntax creates sections. Text is escaped. For example

```text
Turn a short creative brief into a weekly publishing calendar.
## Included
One editable spreadsheet and a sample schedule.
## Requirements
A spreadsheet editor compatible with XLSX.
```

- Photo order controls the gallery. Use the cover action to set the main image. Check any uploaded image for sensitive text, metadata and usage rights. Enter up to 200 characters of public alternative text per photo. Making a photo the cover moves its description with it. Blank entries use the product name or image number. The product editor also supports moving lessons up and down. **Draft listing from public fields** creates an offline template using the name, category, format, existing description and lesson titles. It is a template, with no AI service. Applying a reviewed draft changes the form. Save separately to publish the edit locally.

## Try the store

- Browse the six original groups, filter by specific category and price, sort, search with /, save favorites and inspect lesson titles. Use the category menu for the full list. The Learning group includes e-books, Online courses and Udemy. Udemy is an independent sample category with no platform connection.
- Add ChatGPT Prompt Vault and Canva Social Media Kit. The ₹898.00 subtotal gets ₹89.80 off automatically. Enter CREATE20 for ₹179.60 off instead, leaving ₹718.40. An invalid or weaker code leaves the best automatic offer in place. Clear the input and apply again to remove a code.
- Review the checkout and simulate a purchase. My library shows a sample text download and any sample lessons. No real files are delivered. A refresh clears the entered coupon. Review the total again before submitting.

## Manage products, categories and courses

- In admin, add a category and choose an existing or new group. Check Show under Courses to include a future course category in the course view. Add products with a format, description, whole-rupee price, up to five JPEG/PNG photos of 500 KB each after optional client-side resizing, an optional sample Drive URL and ordered title/content pairs. Select a cover, remove images or edit lessons. A new listing starts paused. Paused items disappear and Coming Soon items remain visible but cannot be purchased. Refresh the storefront after edits. Move products before deleting a category and remove discount references before deleting a product.

## Automatic discounts and coupon codes

- Automatic discounts and Coupons have separate editors. Demo defaults are 10% for two or more paid items, 15% from ₹4,000 and 25% from ₹5,000. CREATE20 covers just the two products above. Set item count, minimum spend, whole percentage, enabled state and zero, one or many eligible products. Empty selection means all products. Both thresholds apply to matching paid lines only. Multiple targets form a pool, not a required set. Each digital product appears once. No stacking. Largest rupee saving wins, with automatic offers winning ties. Prices and savings are calculated server-side in integer paise. No tax or invoice calculation. Confirm actual rates, applicable taxes and policies before selling.

## Animation and build files

The storefront uses [GSAP](https://github.com/greensock/GSAP) for a short heading, description and artwork entrance, followed by section reveals on scroll. Smaller screens use shorter animations. [Lenis](https://github.com/darkroomengineering/lenis) shares the GSAP clock with ScrollTrigger for wheel scrolling on the storefront and admin pages. Touch scrolling, dialogs and the admin editor use native interactions. Shop links use the existing hash routes. Reduced motion disables all three effects.

The hero loads [Vanta BIRDS](https://github.com/tengbao/vanta) and Three.js locally on demand. The bottom corner button pauses or resumes birds for this tab. The hero keeps its original artwork when the effect is unavailable. Vanta skips rendering outside the viewport and reuses its canvas on return. Pausing, hiding the tab or leaving the page releases the renderer. Test on real mobile hardware before launch.

- Edit `effects/motion.js` or `effects/birds.js`, run `npm run build:motion` and refresh the browser. This regenerates public/motion.js and public/birds.js with esbuild. Both builds copy those files. Keep the generated files with the source.
- Follow [developer setup](#developer-setup) before rebuilding or running the full tests.
- `npm run build:demo` prepares the static shop only. It still needs the local API. Use the startup command above to review the full store.
- `npm test` runs the local suite. `npm run test:stage` builds with fictional settings, checks the staging pages and stops. See [verification](#verification) for the browser checks and [Gen3 setup](#amplify-gen3-basic) before using the separate cloud scripts.

## Architecture and reference

The read-only reference at the original Vaultora store folder informed the categories, groupings, search, favorites, cart and library. The new implementation uses original listings and local artwork. It does not migrate accounts, purchases, files, secrets, marketing text or private data. Reference account login, mail worker, timed delivery links and bulk import are outside this demo.

- AI & Automation includes AI prompts & tools, ChatGPT prompt bundles and n8n automation workflows.
- Design includes Canva templates, Social media templates and Graphic design resources.
- Development includes Website templates, WordPress themes and Source code & scripts.
- Video & Photo includes Instagram reels bundles, Video editing assets and Lightroom presets.
- Business includes Excel templates, Power BI dashboards, Resume templates, Business resources, Digital marketing resources and PLR & MRR products.
- Learning includes E-books & PDFs, Online courses and the new Udemy category.

The reference uses PHP endpoints, PDO with SQLite by default, local file storage and worker functions. [Amplify Hosting documents static and JavaScript SSR hosting](https://docs.aws.amazon.com/amplify/hosting/userguide/server-side-rendering-amplify.html). Static hosting will not execute these PHP endpoints or persist their database. Keeping PHP would require a separately secured PHP runtime, database, storage and worker. Never publish PHP source as static assets.

This project splits a plain HTML/CSS/ES module shop from server logic. public/shop.js uses hash routes and relative /api URLs. public/admin.js is served only by the admin listener. public/covers.js draws fallback covers locally. server/store.mjs owns validation, pricing, the public projection and delivery policy. server/seed.mjs contains demo records. server.mjs supplies loopback HTTP and a single-process SQLite adapter. Its catalog is one JSON record with optimistic version checks. Photos are embedded, so large catalogs need pagination, resized media and object storage. Orders snapshot line details and lessons. Historical snapshots survive product removal.

GET /api/catalog excludes paused products, coupon definitions, lesson bodies and private links. POST /api/quote prices IDs and an optional code. POST /api/order validates version and total, then records a pending order with a unique browser/request key. Repeating the same request returns the original order. POST /api/simulate only transitions owned pending orders to demo. GET /api/library returns the browser's completed samples. Admin GET /api/manage and POST /api/edit require a signed-in, unexpired tab session on the admin listener. The simulator never grants real file access, even if a stored row has a verified flag. POST /api/sample and /api/progress recheck the session, owned demo order and purchased product. Progress uses lesson indexes in the frozen order snapshot. Resume opens the first incomplete lesson. An expired session loses access. These endpoints provide fictional content only. No real payment or fulfillment route exists.

## Verification

Use Node 24 for Gen3 parity. Run these commands from the project root after [developer setup](#developer-setup). The stage check overwrites dist-gen3 with a loopback-only dummy build. Never deploy that artifact.

```powershell
node gen3/preflight.mjs
node --test
node qa/stage-check.mjs
```

For the default runtime and the legacy demo build

```powershell
node --test --test-isolation=none
node --check public/shop.js
node --check public/admin.js
node --check public/covers.js
node build.mjs
```

On project-local Node 24.24.0 the isolated workspace run passed 50 checks with zero skips, including the installed Amplify SDK with a fake HTTP transport and the PGlite migration and authorization tests. Install the locked packages before running the full suite. The command above runs them in one process for environments that block child processes. The default test runner needs permission to spawn child processes. Tests use in-memory databases, a disposable SQLite restart fixture, temporary loopback ports and fictional records. They cover product and category edits, duplicate rejection, photo validation, rule scope and ties, stale carts, zero-total orders, request validation, session isolation, order retries, privacy and offline Razorpay checks. They do not call providers.

Desktop Chrome checks covered search plus Udemy filtering, saved products, group links after reordering, details, a two-item cart, stronger and weaker coupon outcomes, simulated purchase and lesson access after refresh. Admin checks covered the editor, coupon list, pausing and reactivating a product and creating a course category. The latest run used a separate in-memory store. Full mobile flows, screen readers, the native photo picker and deployed integrations still need hands-on checks. The photo API test uses a small PNG fixture. The browser checks decodability and the server checks size and basic file structure only.

Displayed INR amounts use Indian grouping and two decimal places, including ₹0.00. Price entry still uses whole rupees. For the coupon layout regression check run `node qa/coupon-layout.mjs`, open [the local report](http://127.0.0.1:4322/check) in Chrome and stop the test process with Ctrl+C when done. The report measures the Apply label on the real cart in an isolated browser frame at ten widths from 320 to 1440 CSS pixels, including 1024. It uses temporary data and stays out of the build. All ten widths passed. The controls stack at 360px and below.

### Browser fixture and exit codes

Run `node qa/screens.mjs --once` in one terminal. Open both the [storefront report](http://127.0.0.1:4324/screens) and [admin report](http://127.0.0.1:4325/screens) in a browser. The command serves the pages. It does not launch the browser. Both reports must finish within 120 seconds. The terminal prints their results, closes both listeners and the in-memory database, then exits. Never expose these loopback fixtures. They use a disposable admin account in memory.

- For the animation test on a WebGL-capable browser with motion enabled, open [the WebGL report](http://127.0.0.1:4324/screens?webgl) in place of the ordinary storefront report. It requires a Vanta canvas and checks pause and resume. The admin report also changes the disposable login, signs back in and restores the fixture account. Both reports passed together with exit 0.
- In one-shot mode, exit 0 requires both reports to pass. Exit 1 can mean failed checks, a missing report, interruption or startup failure. Check the terminal for the failed check, missing page or error. A page-load HTTP 200 alone is insufficient.
- For visual inspection run `node qa/screens.mjs` without the flag. Press **Enter** in its interactive terminal when done. This mode stays open and does not require both reports. A clean manual stop alone does not verify the browser tests.
- The old fixture had no automatic shutdown or report logging. Sending Ctrl+C through a noninteractive Windows command runner reproduced a silent exit 1 after successful HTTP responses. Forced termination can bypass Node signal handlers. Use `--once` for an unambiguous test result.
- Lifecycle tests in `test/screens.test.mjs` use ephemeral loopback ports and synthetic reports. These run independently of the Chrome checks.

Headless Chrome passed 224 screen and width combinations (130 storefront and 94 admin, including three edited-course widths) across 320, 360, 375, 390, 430, 600, 601, 768, 821, 970, 1024, 1280 and 1440 CSS pixels. Checks cover document overflow, selected element widths, short button wrapping, autocomplete attributes, visible h1 counts, duplicate IDs, image alt attributes and basic control labels. The fixture also checks search focus, goal filtering, free and budget collections, gallery switching and 2× zoom, saved items, cart changes, ₹808.20 automatic and ₹718.40 coupon totals, simulated checkout, an invalid coupon, progress after reload, resume, a synthetic two-photo upload, changing the cover, lesson reordering, draft review, pause and reactivation. This is a smoke test, not a WCAG audit. The catalog tab rail intentionally scrolls horizontally. Search, category and price selections appear above the results, with a count and Clear all. Chrome showed no unrelated suggestions during focus checks. Other browsers and extensions can behave differently.

New group URLs use the group name so adding categories does not shift them. Renaming a group changes its URL. Old numbered links still use the current group order. If a catalog edit invalidates an open cart, reload and review prices before trying again. With browser storage blocked, cart and favorites work in memory only. Checkout still requires cookies. A retry with the same request key is safe, but a page reload generates a new key.

## Offline payment and delivery tests

The test-only [payment processor](server/offline-payments.mjs) uses a separate fake gateway, synthetic identities and fixture tables. It never runs on the shop listeners. It recomputes a paid cart, records the attempt before gateway creation, recovers by receipt, verifies callbacks and signed raw events, and checks fetched capture data. An SQLite transaction records fixture verification, per-line access and queued work. Refunds and disputes place holds, including partial refunds. This conservative fixture policy needs business approval. An approved zero-total policy is still required for real free orders.

The [private delivery fixture](qa/private-delivery.mjs) checks injected test identity and active access on each request. It returns synthetic text using a fake restricted grant or a single-use 30-second ticket bound to a buyer, order and product. Revocation blocks previously issued tickets. Tests cover permission failure, wrong buyer, expiry, a file-backed restart and duplicate callbacks. These fixtures use no real files, credentials or customer data. The gateway and tickets are in memory. Jobs assume a single worker and an idempotent grant adapter. Production needs durable provider reconciliation, retry scheduling, monitoring, worker coordination, authenticated sessions and real revocation checks.

## Razorpay plan

server/razorpay.mjs contains disconnected contract helpers only. No keys are loaded. No provider request or webhook endpoint exists. Follow [Standard Checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps) and [webhook verification](https://razorpay.com/docs/webhooks/validate-test/) before implementing this flow.

1. Replace browser identity with authenticated buyers. Remove the simulator from both the build and API. Generate a durable checkout attempt key, reprice server-side, snapshot the basket and persist a pending order before calling Razorpay Orders. Use orderRequest for INR paise and the internal receipt. Serialize retries and reconcile ambiguous timeouts before creating another provider order. Persist the provider order ID uniquely. Handle genuinely free orders under a separate approved zero-price entitlement policy.
2. Use hosted Checkout with the public key ID and stored order ID. Keep API and webhook secrets separate in server-side secret storage. Verify the callback HMAC over the stored provider order ID, a pipe and the payment ID. A valid callback alone does not grant access.
3. Authenticate X-Razorpay-Signature against untouched webhook bytes before parsing. Support secret rotation and delayed retries. Durably record x-razorpay-event-id with a unique constraint and process via retryable jobs. Handle duplicated, late and out-of-order events. See [Razorpay webhooks](https://razorpay.com/docs/webhooks).
4. For a verified callback or signed capture event, fetch the payment server-side. Match payment ID, stored order, currency, exact amount and captured status. Reject mismatches and hold authorized-only payments. Use a transaction to enforce unique payment IDs, transition pending to verified once, create per-buyer line entitlements and enqueue delivery once. Reconcile missed events, refunds and disputes. Test all failure paths in approved test mode before any live rollout.

## Private delivery and security gaps

Store only restricted Drive file IDs in production. Check authenticated identity and current, unrevoked line entitlement before every release. Grant viewer access to the verified buyer's Google identity and revoke it when appropriate. Never place links in descriptions, photos, sample lessons, notifications, static bundles or logs. [Google Drive sharing](https://support.google.com/drive/answer/7166529?hl=en) allows anyone-with-link access to be forwarded and parent permissions can broaden access. Hiding a URL cannot revoke access already granted or prevent copies. Restricted sharing may require Google sign-in and can be affected by organization policies and quotas. Prefer short-lived signed URLs to private object storage where expiring access matters.

The local browser cookie is not authentication. Local HTTP lacks TLS. Processes with database write access can grant themselves admin rights. Cookies are shared across ports and SQLite stores unencrypted snapshots. The local password mechanism, same-origin requirements and session expiry are demo protections only. Add role checks, MFA for admins, secure session rotation, CSRF defenses, rate limits, input and media scanning, audit logs, backups, retention and recovery. Review seller rights, course distribution permissions, refund terms, privacy, taxes and invoices. No AI service is connected. Optional copy generation should use approved public product facts only and require human review before saving.

## Amplify Gen3 Basic

**Status on 22 December 2026**. The integration source, configuration and SQL migrations are in this project. The locked packages, local build and offline checks are complete. The managed service and hosted authentication still need verification. This does not affect `node server.mjs`. No AWS credentials or accounts are needed for the current offline checks. No deployment, external user registration, real charge or file delivery has occurred.

### Runtime and data model

[Gen3 architecture](https://docs.aws.amazon.com/amplify/latest/userguide/backend-how-it-works.html) combines hosting, managed authentication, PostgreSQL 17 and a PostgREST-compatible data API. [AWS migration guidance](https://docs.aws.amazon.com/amplify/latest/userguide/migrate-app.html) specifies Node 24 for builds and framework server code. [Node 24 includes node:sqlite](https://nodejs.org/download/release/latest-v24.x/docs/api/sqlite.html). Local verification used Node 24.24.0 with SQLite 3.54.1 as well as the default Node 26.8.1 with SQLite 3.53.4.

SQLite availability in Node does not make an on-disk database persistent on Amplify. The local listeners, PHP, local admin account, browser-owner cookies and data/demo.sqlite stay off the Gen3 hosting path. The Gen3 browser build calls managed auth and the data API. PostgreSQL functions provide transactional logic. Neither a separate API Gateway nor a separate database service is required for this design.

| File | Purpose |
| --- | --- |
| amplify.jsonc | Gen3 site build, output directory and managed email/password UI. A verified email and a 12-character minimum password are configured. |
| migrations/20261222000100_store.sql | Private vault schema, admin allowlist, versioned catalog edits, protected pricing inputs, catalog projections, order table and RLS. |
| migrations/20261222000200_checkout.sql | Authoritative prices and discounts in paise, revision and total checks, per-buyer attempt uniqueness and pending-only order writes. |
| migrations/20261223000100_admin_orders.sql | Admin-only order summaries and transactional price and visibility updates. |
| migrations/20261222000300_photo_descriptions.sql | Adds and backfills per-photo captions, validates caption edits and updates both catalog projections. |
| gen3/adapter.mjs and browser.mjs | Official publishable SDK client, hosted sign-in, session, sign-out, catalog, admin, pricing, order and history calls. |
| gen3/build.mjs and dev.mjs | Browser bundle for both pages, with an allowlisted local frontend server for the Gen3 CLI. |
| gen3/sample.mjs and postgres-check.mjs | Fictional seed generator and disposable PostgreSQL role and pricing checks. |

Visitors browse, search, save and quote without signing in. Cart and favorites remain local to the browser profile. Hosted sign-in returns to the root to exchange the code. The tab remembers the checkout or library route and a pending coupon. Checkout requires a verified account, recomputes the cart and saves a **pending** order only. The library shows owned orders. Each account can save at most 100 pending orders in this preview. The version lock serializes order writes and admin edits, suitable for a small pilot only. There is no entitlement, simulated paid status, Drive URL, lesson body or sample download on that path. The local SQLite adapter retains the original sample purchase flow.

The database checks the verified claim and `auth.uid()` as text. Admin access additionally requires a row in `vault.admins`. A user cannot grant themselves that row by editing their profile. The public catalog function exposes outlines and visible products. The public quote function evaluates eligibility without returning the coupon list. Admin edit functions check membership again, validate fields and serialize changes on a revision row. Direct table writes are not granted to browser roles. Order history uses column grants plus owner-only RLS. See [AWS data authorization](https://docs.aws.amazon.com/amplify/latest/userguide/backend-keys.html), [database functions](https://docs.aws.amazon.com/amplify/latest/userguide/backend-data-api-rpc.html) and [auth](https://docs.aws.amazon.com/amplify/latest/userguide/backend-auth.html).

### Setup and verification gates

1. This checkout has the [AWS client](https://docs.aws.amazon.com/amplify/latest/userguide/backend-database-connect.html) `@aws-amplifygen3/backend-client-js@1.0.0`, `esbuild@0.28.2`, `@electric-sql/pglite@0.6.4` and the test-only alias `pglite17` pinned to 0.3.16. Keep package.json and package-lock.json together. On a fresh checkout run `npm ci --ignore-scripts` with dev and optional packages included. The Windows install used disabled lifecycle scripts and npm audit reported zero known vulnerabilities at the time of installation.
2. Run `node gen3/preflight.mjs` and `node --test`. Preflight passes using project-local Node 24. The system Node 26 intentionally fails the version check. The installed SDK was exercised with an offline fetch stub for redirect construction, anonymous session handling and public RPC requests. The browser build succeeded with a loopback origin and placeholder public key. The resulting dist-gen3 directory is for build verification only. Rebuild with approved configuration before any deployment.
3. Run `npm run test:postgres` for the isolated SQL checks. PGlite reports PostgreSQL 17.5 and 19.0. All four migrations ran against dummy auth functions and roles. Visibility, ownership, admin denial, revisions, pricing parity and retries passed. Real JWTs, hosted sign-in and the managed PostgREST service still need separate verification. Run `node qa/gen3-preview.mjs` for a disposable browser mock at http://127.0.0.1:4326/#cart and http://127.0.0.1:4326/admin.html?fixture=editor. It is a UI fixture with no SDK, persistence or authorization guarantees. The [mock UI check](http://127.0.0.1:4326/checks) passed anonymous browsing, buyer checkout, a pending order, admin denial and editor access at six widths. Stop with Ctrl+C. Never publish qa/.
4. **Separate permission is required for Gen3 tooling, container downloads and local auth material.** Use a supported Amplify Gen3 CLI with `aws amplifygen3` commands, plus running Docker or Finch. None are on the current PATH. Follow [local development](https://docs.aws.amazon.com/amplify/latest/userguide/backend-local.html). This project already has amplify.jsonc and migrations. Do not initialize over them. The first `aws amplifygen3 local run` downloads an image, applies SQL, starts the local backend and passes its two public settings to the frontend dev command. Use `npm run dev` as the frontend command if prompted. The dev script bundles once and serves the loopback origin on port 5173. Use the printed origin and verify the CLI trusts that exact origin. Restart for code changes. Stop with `aws amplifygen3 local stop`.
5. Use the local console and Mailpit with fictional identities only. Test the hosted email flow, callback to /, expiry and sign-out. In a trusted local DB console, after confirming the exact verified test identity, add one admin with `insert into vault.admins(user_id) values ('<verified-test-user-id>');`. Revoke with `delete from vault.admins where user_id='<verified-test-user-id>';`. Never expose this operation through a browser RPC. Open /admin.html in the same tab or sign in there. Check that a second verified buyer cannot manage the catalog or view the first buyer's history, including after revocation. CLI database owner queries bypass RLS, so run these checks through the data API. Run `aws amplifygen3 local db lint --schema public,vault` as well.
6. The Gen3 build reads only AMPLIFY_BACKEND_URL and AMPLIFY_BACKEND_PUBLISHABLE_KEY for client configuration. The public key is intended for the SDK. Never inject AWS credentials, database passwords, SMTP credentials, raw user tokens or payment secrets. Keep .secrets/, amplify.local.json and data/ outside version control and uploads. Do not put secrets in a synced workspace. The current browser session storage choice for token mode limits persistence to a tab. XSS on this origin could still expose session material.
7. Run `npm run build` with approved local Gen3 configuration and inspect dist-gen3. It should contain the two pages, four JS bundles, stylesheet and illustration only. The separate `node build.mjs`, dist/ and amplify.yml are legacy demo artifacts that expect /api. Do not use them for Gen3. The Gen3 browser path has no fallback to a local simulator on API errors.

### Migration and rollback

Start with an empty local branch. For synthetic testing only, generate the 21-category fixture in UTF-8 with `node --input-type=module -e "import {sampleSql} from './gen3/sample.mjs';import {writeFileSync} from 'node:fs';writeFileSync('demo-seed.sql',sampleSql(),{flag:'wx'})"`. Then use `aws amplifygen3 local backend seed --file demo-seed.sql` once. Seed data is deliberately excluded from the migrations. The SQL inserts fixed sample IDs and should fail if reapplied. Never use this fixture on production.

For an approved real cutover, take a protected backup and freeze local writes. Migrate reviewed catalog categories first, then listings keyed to those categories, then coupon rules with remapped product targets. Preserve prices in whole INR and totals in integer paise. Verify each relation, sample tier calculations and count differences in staging. Keep orders, buyer cookies, local login and session records, sample lessons, raw Drive URLs and private media out of the import. There is no automatic import of the SQLite database or the PHP reference. Real order migration needs an audited identity and entitlement mapping. Recreate and verify admins separately in each environment.

[Gen3 deployments](https://docs.aws.amazon.com/amplify/latest/userguide/deploy-backend.html) apply migrations before the frontend build. Branches have separate users and data. A failed build may leave schema changes applied. Keep applied migrations immutable, use compatible forward fixes, rehearse restore with a protected backup and retain the prior frontend until verification. Never upload the project root or SQLite data. With separate approval after readiness and cost review, use a reviewed source branch and the Gen3 configuration for preview first. Confirm preview permissions, headers, emails, limits and rollback before seeking production approval. No deployment command is part of setup or tests.

### Basic limits, costs and outages

[AWS Basic pricing](https://aws.amazon.com/amplify/pricing/) lists USD 0 per month with no paid overage on Basic. Confirm account eligibility, region, plan, existing apps and remaining headroom separately before provisioning. Public pricing cannot verify a specific account. [AWS spend limits](https://docs.aws.amazon.com/amplify/latest/userguide/pricing.html) distinguish the following cases.

| Resource | Basic allowance and impact |
| --- | --- |
| Hosting compute | 5 vCPU-hours and 400 GB-hours memory including builds. Exhaustion pauses server compute and blocks builds until next month's reset. |
| Delivery | 100 GB transfer and 1 million CDN requests per billing cycle. Hitting either can stop the site until next month. |
| Backend compute | Up to 2 backends, 10 branches total. Each backend has 100 BCU-hours across its branches. A compute pause lasts through the reset and requires an authorized manual resume afterward. Seven days of inactivity can also pause a Basic backend. Ordinary five-minute idle sleep wakes on demand. |
| Database | 2 GB-months account-wide and 1 GB-month per branch. A branch reaching 1 GiB can pause the backend. Monthly reset does not clear this hard cap. Protect the data and review recovery with AWS before any destructive action or paid upgrade. |
| Auth and data API | The shared sender allows 100 auth emails per account per region per UTC day. Data API reads return up to 1,000 rows. Anonymous and authenticated queries have 3 and 8 second timeouts. See [AWS quotas](https://docs.aws.amazon.com/amplify/latest/userguide/quotas-chapter.html). |

Treat exhausted allowances as downtime. Do not automatically upgrade or enable extra services. After backend compute resets, an authorized operator must check the cause and use `aws amplifygen3 backend resume` for the affected environment, then recheck auth, reads and writes. An outage must never be treated as payment success.

As an example, 1,000 visits at 2 MB each use about 2 GB before retries and downloads. Five 500 KB images per product encoded as base64 can add about 3.3 MB per product per full catalog response. Large galleries can quickly exceed the budget. Measure transfer, build time, backend activity, auth emails and branch storage before launch. External domains, object storage, payment fees, custom SMTP and separate server functions are outside this estimate.

### Staging and recovery

See the [staging checklist](STAGING.md) for the proposed Mumbai region, workload assumptions, headers, spend monitoring, restore drill and rollback. The staging test uses a synthetic API contract. It does not connect to an AWS account.

### Remaining release blockers

Hosted callbacks, managed PostgreSQL migrations, actual role grants and provider policies remain unverified. No account-specific costs or capacity are confirmed. Add pagination and media storage, rate limits for quotes and pending orders, account recovery tests, session and XSS review, hosted header and cache verification, monitoring and tested backups. Recheck the cloud layout with sign-in controls on physical devices. The older desktop/mobile report applies to the SQLite demo only.

Keep real billing and fulfillment disabled. A future verified payment flow needs [trusted server logic](https://docs.aws.amazon.com/amplify/latest/userguide/backend-server-logic.html), capture reconciliation, signed webhooks, durable deduplication and an entitlement system. This requires a new reviewed migration and cost check. Never convert an existing pending row into a paid order based on browser data.

See [continuation prompts](CONTINUATION.md) and [security review](SECURITY.md).
