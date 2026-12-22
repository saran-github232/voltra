# Release and recovery checklist

## Local evidence

The approved Node 24 runtime, package lock and offline checks are described in [README.md](README.md#verification). Use only fictional data. The stage command rebuilds dist-gen3 against a temporary loopback origin. It never authenticates with AWS. The API contract is provisional until verified against the managed runtime.

- The public client reads the catalog and requests quotes. The authenticated client can submit pending orders and read its own order history. The admin editor requires a verified account and a private database allowlist entry. Test denied access on the API itself.
- The six allowed files are index.html, admin.html, shop.js, admin.js, style.css and folder.svg. The build strips local-only blocks and rejects known simulator, pairing and download markers. The local stage checks response headers and rejects service, simulator, fixture and private paths.
- The preview server sends no-store, nosniff, no-referrer, frame denial, a restrictive permissions policy and a content security policy allowing the configured backend origin. HTML carries a subset through meta tags. [Gen3 response headers](https://docs.aws.amazon.com/amplify/latest/userguide/amplify-gen3-vs-amplify-hosting.html) require framework configuration or middleware. Verify equivalent hosted headers, HTTPS, HSTS and cache behavior before launch. Static HTML alone cannot enforce frame-ancestors.
- For a temporary anonymous compiled preview use `node qa/stage-check.mjs --preview`. Only the synthetic session and catalog responses are stubbed there. The separate mock buyer and admin checks run via `node qa/gen3-preview.mjs` and /checks. Neither preview establishes real hosted authentication.

## Basic plan estimate

Assume Mumbai (ap-south-1) for planning, subject to the owner's choice and data residency review. [AWS lists Mumbai among the launch regions](https://aws.amazon.com/about-aws/whats-new/2026/11/reintroducing-aws-amplify-for-web-apps/). The [Basic plan](https://docs.aws.amazon.com/amplify/latest/userguide/pricing.html) is USD 0/month within its allowances. No account usage, availability or charges have been inspected.

Illustration for one branch and one backend over a month, using decimal units and the public plan limits.

| Assumption | Estimate | Check before approval |
| --- | --- | --- |
| 1,000 visits at 2 MB and 12 CDN requests | 2 GB and 12,000 requests | Account limits are 100 GB and 1 million requests. Include repeat page loads and other apps. |
| 20 builds of 3 minutes at 1 vCPU and 4 GB | 1 vCPU-hour and 4 GB-hours | Builds share 5 vCPU-hours and 400 GB-hours with hosting compute. |
| One active BCU for two hours daily over 30 days | 60 BCU-hours | 100 per backend shared across branches. Measure active time, including wake periods. |
| 21 products with five images of 500 KB each | About 70 MB encoded before database overhead | A full response on every visit could add roughly 70 GB per 1,000 visits. Move media out of the catalog before scaling. |
| 1,000 separate file downloads at 20 MB | 20 GB extra transfer | Delivery architecture and third-party costs are undecided. No real downloads are enabled. |

The 2 MB estimate excludes the maximum gallery example. Database allowance is 1 GB-month per branch and 2 GB-months account-wide. The branch size cap is separate. These are scenarios, not forecasts. Measure branch size, email volume, compute and transfer before approving any release. Domains, SMTP, object storage, provider fees, monitoring and backups can add charges outside this estimate.

## Before any external stage

1. Obtain explicit permission for software beyond project dependencies, container images, auth material, accounts, costs and provisioning. Verify plan, region, usage, trusted origins and redirect URIs. No deployment is authorized here.
2. With an approved Gen3 local runtime, use fictional mailboxes. Test verification, sign-in, callback, expiry, sign-out and role removal. Confirm owner isolation and negative tests with actual JWTs and PostgREST. Repeat the six-file check against a fresh build for the authorized backend.
3. Confirm catalog ownership and distribution licenses, real prices, offer thresholds, refund terms and privacy obligations. Use restricted storage. Keep provider callbacks, charging and fulfillment disabled pending a separate provider test-mode review.
4. Before migrations, export a protected backup with an approved retention limit and restricted access. Restore it to an isolated approved environment. Compare row counts, permissions, catalog prices and sample buyer isolation. Keep only the reviewed migration sequence and previous working frontend for recovery. Do not put backups under the web root or OneDrive.
5. Review available usage metrics with the owner. Proposed warnings at 50%, 75% and 90% of monthly allowances are planning thresholds. No alarms were created. Monitor build failures, API errors, authentication failures, queue age and denied access without logging tokens, personal data, payment bodies or delivery URLs. Keep upgrades manual.
6. On a bad release, stop writes, preserve evidence, revert to a compatible frontend and apply a forward migration if needed. A frontend rollback cannot reverse SQL changes. Reconcile provider records and queued actions before resuming. Never infer success from an outage.
7. For a Basic pause, identify the exhausted resource and check all branches. Wait for the monthly reset for exhausted allowances. For exhausted backend compute, an authorized operator must then resume the backend and check readiness. A hard branch size cap requires separate recovery. See [AWS capacity and pause recovery](https://docs.aws.amazon.com/amplify/latest/userguide/backend-capacity.html). Recheck auth, reads, writes and pending orders before reopening.
