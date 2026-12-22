# Continuation prompts

Use the shared instruction with one phase at a time.

**Shared instruction**

Read README.md and inspect the current implementation before editing. Keep the reference store read-only. Do not access credentials, copy private data, change settings, install or download software or dependencies, create accounts or cloud resources, deploy or publish without explicit approval. Work locally with synthetic fixtures. Preserve working behavior, implement the selected phase, run tests, update README.md and report actual results and remaining blockers. Never treat a simulated payment as a verified purchase.

## Checkpoint, 22 December 2026

The display name is temporary. Set only backend.auth.appName in amplify.jsonc once the owner chooses a name. All 20 reference category topics and separate Udemy are covered. Keep [the comparison](REFERENCE-COMPARISON.md) and [the staging checklist](STAGING.md) with the project.

The approved runtime is .local-tools/node24/node.exe, verified at 24.24.0. System Node remains 26.8.1. Follow the README for preflight, tests and build commands. Node 24 passed 50 tests with no skips. The disposable Chrome checks passed 130 storefront and 94 admin combinations. The mock Gen3 UI passed at six widths. Both builds passed with synthetic data. The stage artifact uses a loopback origin and must never be deployed.

## 1. Storefront and admin

Local review uses /admin and the temporary account described in README.md. Keep the password out of source. Verify hosted /admin routing separately. Rebuild effects with npm run build:motion after source edits and check reduced motion, navigation and WebGL on phones.

Completed locally: per-photo text and cover reordering, lesson ordering, reviewable offline listing templates, search and filter checks, price and coupon checks, saved items, sample purchases, saved progress and resume. Run `node qa/screens.mjs --once` and open both printed URLs within 120 seconds. Require both PASS lines and exit 0.

Next prompt: Test real phone browsers and screen readers, native photo selection and complete keyboard navigation. Review approved assets for sensitive metadata. Confirm final catalog, prices, license rights and distribution terms with the owner before changing samples.

## 2. Identity and data

Completed locally: locked SDK, PostgreSQL 17.5 and 19.0 fixtures, migration backfill, SDK transport, access checks for anonymous, unverified, owner, second buyer, editor and revoked editor. Hosted authentication remains unverified. The CLI and container runtime were unavailable.

Next prompt: With explicit runtime and credential approval, run the official local Gen3 environment. Use fictional accounts to verify actual hosted sign-in, recovery, expiry, JWT claims, role denial and PostgREST behavior. Measure branch storage only in an approved environment. Keep SQLite independent.

## 3. Payments

Completed offline: signed callback and raw webhook checks, replay handling, receipt lookup after timeout, durable inbox and outbox, capture matching, refund and dispute holds, revocation and restart tests. See server/offline-payments.mjs. No provider endpoint is connected.

Next prompt: Before any external work obtain approval for provider test mode and a reviewed server architecture. Port the tested state transitions to a protected transactional backend. Require a durable checkout attempt across reloads, real provider reconciliation, worker leases, retries and monitoring. Verify refund and zero-price policies. Do not enable charging.

## 4. Delivery and learning

Completed locally: ownership-checked demo sample and progress endpoints, first unfinished lesson resume, synthetic restricted permissions and expiring tickets in isolated tests. The Gen3 preview intentionally has pending orders only.

Next prompt: After verified payments, rights review and separate storage authorization, test identity-bound delivery, expiry, revocation, progress migration and rollback using protected test objects. Never expose Drive links in public fields or logs.

## 5. Hosting readiness

Completed locally: Gen3 artifact guard, staging HTTP checks, local security headers, mocked buyer and editor flows, planning estimate and pause recovery checklist. No account, branch or cloud resource was accessed.

Next prompt: Review STAGING.md. Confirm target region, quotas, costs, headers, backups, restore drill, spend monitoring and rollback in a separately authorized environment. Seek fresh approval for provisioning, any paid service and each deployment. Keep both payments and fulfillment disabled.
