# Storefront reference comparison

Reviewed 22 December 2026. The store name is temporary. The design decision is to give someone with a specific purchase in mind a short path to it, while helping someone with a project and a limited budget discover options.

## What informed the design

I checked the local Vaultora README (product setup and category table, lines 44 and 61–70) and public interface files in `the original Vaultora store folder` read-only. I used the public content structure of [Glex Media](https://glexmedia.in/) and [its shopping page](https://special.glexmedia.in/). The landing page offers a quick introduction. The shopping page provides search, goal links, collections by price, a prominent bundle breakdown and a buying guide. The public page review did not verify a live purchase, individual product gallery behavior, sales figures or licensing.

| Shopper need | Vaultora | Glex Media | Decision in this store |
|---|---|---|---|
| Find a particular item | Category menu, search and filters | Search has a prominent place near the main shopping links | Search on the homepage, then a persistent results search, visible filters and a reset link. Keep the full category menu. |
| Start from a project | Broad catalog organized by product type | Goals and themed collections help narrow the choices | Six goal links map to groups. The learning goal also includes new course categories. |
| Stay within budget | Direct access to free items | A dedicated low-price collection makes prices easy to scan | Give a free resource a separate spot. Link to active free products and paid picks up to ₹500.00. Show actual INR prices. |
| Decide whether a product fits | Contents, instructions, requirements and format | Benefits and included items appear together in the bundle presentation | Show the format, a benefit, a project idea or lesson preview, optional expandable sections, price and cart action. A shopper can enlarge the selected image and zoom. |
| Return or complete a purchase | Favorites, cart, checkout and library | Repeated shopping links and an explanation of delivery | Save items, review the best eligible discount, check out and return to the library. Distinguish local samples from pending orders in the Gen3 preview. |

## Implementation choices

- The category check matched every reference ID from 0 to 19 with the corresponding seed ID from c0 to c19, replacing “and” with “&” for comparison. The [README](README.md) lists the six groups. Udemy is c20. Course visibility uses the category flag. No enrollment or affiliation is implied.
- The homepage uses catalog order. Up to four active paid non-course items lead, followed by one free item when available, up to four other affordable picks, and up to four courses. Empty collections disappear. The complete catalog remains reachable and includes Coming Soon listings. The budget ceiling is an editorial choice aligned with the existing price filter. It does not alter discount rules.
- The free and budget routes check active status. The budget route includes qualifying courses and featured items too. The free highlight links to the individual product and the complete free selection. Sorting is available on the full catalog and result pages.
- Use the public description for a concrete outcome and optional sections such as `## Included`, `## Getting started` and `## Requirements`. Keep warnings and material limitations visible in the introduction. The gallery uses public photos or generated covers and public lesson titles. No file links or private lessons belong in previews.
- The teal, mint and orange palette, illustrated stationery, icon paths, generated covers and copy are original to this project. No outside artwork, marketing copy or source code was imported. No invented scarcity, bestseller rankings, reviews, income claims, resale rights or perpetual access promises were added.

## Verification and limits

- Local Node suite passed 49 tests including PGlite and an offline Amplify SDK check. The demo and Gen3 builds passed locally, with dummy inputs for Gen3. Hosted deployment and real authentication remain unverified.
- Headless Chrome passed 130 storefront and 94 admin screen and width combinations. The in-memory fixture exercises search, goal selection, free and budget membership, gallery selection, zoom and reset, saved items, cart changes, coupon totals, simulated checkout and receipt access. Automated checks include labels, headings and overflow. They do not establish full accessibility compliance.
- Reviewed paired 1024px and 390px previews of collections, courses and the gallery. With `node qa/screens.mjs` running, open [collections](http://127.0.0.1:4324/screens?collections), [courses](http://127.0.0.1:4324/screens?courses) or [gallery](http://127.0.0.1:4324/screens?9). Press Enter in the fixture terminal to stop it afterward.
- Test physical devices, screen readers, final branding and licensed product images before launch. The demo makes no real charge or Drive grant. No previous accounts or order records were imported.
