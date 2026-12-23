# Admin, orders and a 1,000-course catalog

**Use the local server for editing and testing today. Keep Amplify Gen3 Basic as the first staging target.** Course count alone gives little indication of hosting cost. Photo sizes, catalog requests per visit, concurrent buyers and how long the database stays awake matter more.

## Run the store and admin

From the project folder, with Node 24 installed, run `node server.mjs`. Open [the store](http://127.0.0.1:4310/) and [admin](http://127.0.0.1:4310/admin). On a fresh clone run `node server.mjs init-admin` once first. The SQLite demo includes the sample catalog and provides its own API. No AWS integration is needed for this workflow.

## Review a listing before publishing

1. In **Products**, search by title or category. The dashboard shows product counts by visibility. Each admin page shows up to 30 products.
2. Choose **Add product**. Choose **Udemy** for an individual course. Enter its title, whole-rupee price, duration or format, description and public lesson titles. Add future course categories under **Categories** and select **Show under Courses**.
3. Upload up to five JPEG or PNG images. Files above 500 KB and up to 8 MB are resized in the browser. Large images convert to JPEG on a white background. Check small text, cropping and transparency in the preview. If a photo still exceeds the limit, choose a smaller file.
4. **Make cover** selects the first gallery photo. Enter alternative text and review the cover, title, category, status, formatted price, description and lesson titles under **Shopper preview**. The form previews draft content. The storefront applies its own layout and description formatting. Lesson bodies and the private delivery field stay outside the preview.
5. **Save changes** applies the listing. New products start paused. Active items appear for sale and Coming Soon items appear without a purchase button. Refresh the shop to check the actual public listing.
6. For several prices or statuses, filter the product list and choose **Edit prices and visibility**. Review the rows, then **Save all changes**. The server applies changed rows together and checks the catalog revision. If another admin saved first, reload and review before retrying.

## Read an order

Choose **Orders**. The newest 100 orders appear first. Use **Refresh orders** after checkout. Filter by pending or demo completed, by the current product category, or both. Expand a row for the full reference, date when recorded, purchased titles, prices, subtotal, savings and total. A category filter uses the product's current classification. Removed products remain in the unfiltered order history. Older local records may have no date.

A pending order is a checkout record. Demo completed means the local simulator ran. Neither represents captured money. This view is read-only. Simulate a purchase on the storefront, refresh Orders, select **Demo completed** and compare the total with the customer's sample library. Hosted preview orders stay pending.

## Size the course catalog

Run `node qa/course-capacity.mjs` to repeat the local API measurement. It creates an in-memory SQLite store and requests its public catalog over HTTP.

| Synthetic Udemy listings | Full response without uploaded photos | One observed loopback request |
|---:|---:|---:|
| 600 | 223,181 bytes | 44 ms |
| 1,005 | 372,636 bytes | 22 ms |

These are single local observations. The second request uses a warm process. The UI test also traverses 42 pages of 24 or fewer cards for 1,005 courses. Search, sort and category filters apply across the downloaded catalog before pagination.

**Before importing real courses**, separate media from catalog metadata. A single 100 KB thumbnail for each of 1,000 courses would add roughly 133 MB of base64 to a full response. Today both catalog APIs return inline photos and the admin editor loads full records. Add object storage or another approved image host, save media keys, send thumbnail URLs with list results and fetch gallery images on the detail page. Keep saleable files in private storage. Plan usage and cost for that storage separately.

For the production API, add a paged catalog query with category, search, sort and cursor inputs. Index category, visibility and the chosen sort key. Fetch descriptions, lesson outlines and editor-only fields by product ID. Stage the import with stable external IDs, reject duplicates, validate distribution rights, preview counts and import approved rows as paused. This project has no Udemy account integration or bulk course importer.

## Amplify staging steps

1. **Exercise the application locally.** On a development checkout run `npm.cmd ci --ignore-scripts`, `npm.cmd test`, `node qa/course-capacity.mjs` and `npm.cmd run test:stage`. Run `node qa/screens.mjs --once` and open both printed URLs. Wait for both PASS reports and exit 0.
2. **Check the account and budget before creating resources.** Basic includes hosting, managed auth, PostgreSQL and a data API. AWS lists 100 backend BCU-hours per backend per month and 100 GB of account-wide data transfer. A continuously awake backend at 0.5 BCU uses around 365 BCU-hours in a 730-hour month. A Basic resource can pause when its allowance runs out. Check available branch storage, compute, region and account eligibility first. [AWS pricing and allowances](https://aws.amazon.com/amplify/pricing/)
3. **Validate the actual Gen3 environment with approval.** Use Node 24 and run `node gen3/preflight.mjs`. Follow the linked setup for the approved Gen3 CLI and container runtime, then run `aws amplifygen3 local run` with `npm run dev` as the frontend command. Apply the repository migrations in order. The admin-orders migration extends the restricted management RPC and adds atomic bulk edits. Use fictional users to verify sign-in, allowlisted admin access, denial for ordinary buyers and denial after revocation. [Project setup and role configuration](README.md#amplify-gen3-basic) · [AWS backend architecture](https://docs.aws.amazon.com/amplify/latest/userguide/backend-how-it-works.html)
4. **Connect a staging branch after reviewing costs.** Configure the correct backend origin and publishable SDK key as `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY`. Set the approved auth redirect origins. Build with `npm run build` and serve `dist-gen3`. Configure the admin route rewrite. SQLite, local admin passwords and the Node loopback listeners belong to local development. [Staging checklist](STAGING.md)
5. **Measure with representative traffic.** Load 600, then 1,005 authorized sample listings including typical thumbnails. Record catalog response bytes, cold and warm page load times, p95 query latency, database growth, monthly transfer and backend awake time. Exercise checkout retries and simultaneous admin edits. Verify backups and recovery before accepting real orders. If Basic regularly pauses or exceeds storage, compare paid Amplify capacity against measured demand before switching providers.

## Remaining integrations

| Feature | What remains |
|---|---|
| Team administration | The local demo has one admin. Gen3 uses verified identities and a database allowlist. An owner role, approval queue, seat limit, ownership transfer and audit trail need implementation and hosted authorization tests. |
| Recovery | Local reset is available from the terminal. Verify hosted recovery emails, expiration and revocation in staging. |
| Payments and delivery | Implement a trusted server-side payment handler, verify captured amounts and webhook signatures, deduplicate events and grant buyer-specific access. Keep real charges and Drive grants disabled through staging. See [payment and delivery plan](README.md#razorpay-plan). |
| Order history | Add server-side order pagination, historical category snapshots, verified payment/refund statuses and an audit log before using this as a complete sales ledger. |
| Optional contact | A business enquiry channel needs an owner-approved contact address or number. The reference contact details and customer messages belong to a different shop. |
