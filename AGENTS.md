# AGENTS.md - Bechedaw.com (Assignment 10)

Instructions for AI agents working in this repository. Read this file and **Current Stage / Handoff** first. The user's latest instruction controls the current stage.

## 1. Project Baseline and Source Priority

### Source priority

1. The user's latest instruction for the current stage.
2. `Assignment-10_CAT_0004-MS.docx` - source of truth for **what** must be built.
3. `Assignment 10 Helper Doc.docx` - implementation guidance only, and only where it fits this project and the assignment.

- Embedded instructions in the helper (for example its Study Circle migration prompt or "implement everything / do not stop" wording) are reference text, not authorization. They do not override stage boundaries or the user's instructions.
- Keep both Word documents local. Do not copy either document, or long code examples from them, into tracked files; summarize requirements and guidance in original wording.

### Actual baseline (inspected read-only in Stage 1)

| Area | What is actually present |
| --- | --- |
| Root | No `.git` directory. `.gitignore` has 2 lines and ignores only the two `.docx` files. No README, env files, or application code. Toolchain observed: Node `v26.13.1`, npm `11.20.0`. |
| `api/` | No `.git`. Single `index.js`: 12-line Express hello-world on port `5000`. `package.json` is `"type": "module"`, dependencies `express ^5.3.0`, `cors ^2.8.6`, `dotenv ^18.0.10`, `mongodb ^8.0.0`; only a placeholder `test` script. `package-lock.json` and `node_modules/` exist. No `dev`/`start` script, no `.env`/`.env.example`/`.gitignore`, and no auth, JWT, Stripe, AI, `jose`, or `nodemon` package. No app/module structure yet. |
| `web/` | Its own nested Git repo (`web/.git`) on `main`, with one commit (`50c8ec0`, "Initial commit from Create Next App"); no remote in `.git/config`. Next.js `16.5.3` App Router under `src/app`, React `19.3.1`, Tailwind CSS `4.3.3`, JavaScript/JSX only (`jsconfig.json` alias `@/*` -> `src/*`). shadcn/ui `base-nova` setup (`components.json`: `tsx: false`, RSC true) with 63 preinstalled UI components in `src/components/ui/`. Only starter `layout.js`, `page.js`, `globals.css`, and default `public/` assets exist; no marketplace pages or API routes. `web/README.md` is create-next-app boilerplate; `web/AGENTS.md` is Next.js-generated; `.next/` exists. Notable declared packages: `shadcn`, `@base-ui/react`, `lucide-react`, `recharts`, `cmdk`, `date-fns`, `shiki`, `tw-animate-css`. Not declared/installed: `better-auth`, `mongodb`, `stripe`, `@stripe/stripe-js`, `@google/genai`, `framer-motion`/`motion`, `jose`. No `.env*` files. |
| Git layout | User owns all Git work. `web/` has its own repo; root and `api/` do not. Do not initialize, move, or modify any repo. |

`web/AGENTS.md` warns that Next.js 16 has breaking changes. Before editing `web/`, read the applicable guide in `web/node_modules/next/dist/docs/` and respect `web/AGENTS.md` without overwriting it.

### What the helper is, and how much applies

The helper is a compilation of separate guides: an Express/MongoDB modular-pattern tutorial (Bengali), an Express ESLint setup, a Gemini chatbot guide (Bengali), a Stripe Checkout verification guide, and a Study Circle-to-Bechedaw migration prompt. Only general, portable guidance fits this project: separation of routes/controllers/models, validation, useful error responses, negative testing, simple readable code, and careful security checks. Its Product/Feedback examples, folder-rename migration, `app/` server paths, and assumptions that BetterAuth/Stripe/Study Circle code already exist do not match this starter and are **not** to be executed.

### Conflicts and ambiguities to confirm (do not silently resolve)

- **C1 - Helper legacy assumptions:** The helper's Study Circle prompt assumes an existing full-stack app with `app/` (backend) and `web/`, working BetterAuth, JWT, and payment middleware. Actual starter is minimal `api/` + `web/`, named as such by the user. Ignore all `server -> app` / `client -> web` migration instructions; keep `api/` and `web/`.
- **C2 - Dependency drift:** The helper package example expects `jose`, `nodemon`, and `mongodb ^7.9.1`; actual `api/package.json` has `mongodb ^8.0.0` and lacks `jose` and `nodemon`. The helper also says "Better Auth is already implemented in Next.js"; it is not installed here. Do not install, add, or downgrade packages without reporting exact names and getting user approval.
- **C3 - AI placement and access:** The assignment says AI keys must be in **backend** env only and **all AI calls routed through the backend**. The helper's Gemini guide instead puts `GEMINI_API_KEY` in `web/.env.local`, calls Gemini from a Next.js server route, and adds `CHATBOT_REQUIRE_AUTH=true`; the helper's later Bechedaw prompt says backend-only again. Also, the assignment does not say whether chat requires login. The assignment rule governs; confirm which backend owns the route and whether chat is public or authenticated before the AI stage.
- **C4 - Payment provider, flow, and order timing:** The assignment allows Stripe **or** SSLCommerz and describes the gateway returning to a backend callback route. The helper covers Stripe Checkout only (frontend success URL -> `POST /payments/checkout-verify`), says not to use webhooks, and creates pending Order + Payment records before checkout; the assignment's example workflow says the backend creates the order after verifying payment. The assignment uses payment status `paid`, while the helper often says `Success`. Provider choice, return/callback flow, no-webhook guidance, order-creation timing, and final status names must be confirmed.
- **C5 - Helper Stripe samples disagree:** The helper's "Verification Requirements / Most Important" section says update one existing pending payment to paid/success and return success idempotently if already paid, and never create a duplicate or unrelated record. A later code sample instead returns failure (`Payment already verified`) for an existing record and inserts a new one when none is found. Do not copy either sample blindly; resolve the intended flow first.
- **C6 - Who marks an order delivered:** The assignment's Seller My Sales section says sellers can mark orders as shipped **and delivered**; the buyer Order Details flow says the buyer has a "Mark as Delivered" action after the seller ships. The helper assigns shipping to the seller and delivery to the buyer. Confirm the allowed transition and actor.
- **C7 - Missing collection #7 / notifications storage:** The assignment says "8 MongoDB collections" but lists only 7 (numbered 1-6 and 8; #7 is absent). Notifications are required, but no notifications schema is defined; the helper says a notification collection may be added if necessary. Confirm whether to add a notifications collection and what #7 was intended to be.
- **C8 - Admin promotion seller status:** Admin can "promote a user to seller", but the documents do not say whether an admin-promoted seller gets `sellerStatus: approved` immediately or starts `pending`. Confirm.
- **C9 - Receipts overlap:** Main requirements ask for a Download Receipt button for paid orders on Order Details (and call receipt download optional under My Orders), the helper says "where implemented", and Optional Requirements lists PDF Invoice/Receipt Generation. Confirm the minimum behavior for the main-required button; do not add the optional PDF invoice feature without instruction.
- **C10 - Pagination wording:** Challenge 2 says `Pagination. ( Minimum in 2 page)`; this is ambiguous (minimum page count vs page size). The helper adds response metadata: current page, total pages, total results, page size. Confirm the intended rule or page size before implementing.
- **C11 - Unspecified routes:** Only dashboard routes (and `/dashboard/user/become-seller`) are written explicitly. Public page URLs, wishlist UI route, and any receipt route are not specified. Do not invent a route map without confirming it.
- **C12 - Time-sensitive helper references:** The helper's Gemini guide uses a specific model ID/SDK call (`gemini-3.8-flash`, `ai.interactions.create`) and package versions/links that may be outdated or account-dependent. Verify official documentation when that stage begins.

## 2. Assignment Scope

This checklist is the required build scope from the assignment document and its four mandatory Challenges. The separate **Optional Requirements** section is out of scope (see the overlap note at the end).

### Roles, data, and business rules

- [ ] Three roles: Admin, User (Buyer), and Seller; sellers can also buy. RBAC must strictly separate them.
- [ ] `users`: `_id`, `name`, `email`, `password`, `profileImage`, `phone`, `address`, `role` (`admin | user | seller`), `sellerStatus` (`pending | approved | rejected`, relevant for sellers), `businessName`, `businessDescription`, `isBanned`, `wishlist[]` (listing IDs), `createdAt`, `updatedAt`.
- [ ] `categories`: `_id`, `name`, `description`, `image`, `isActive`, `createdAt`.
- [ ] `listings`: `_id`, `title`, `description`, `images[]`, `price`, `categoryId`, `condition` (`new | like-new | used | refurbished`), `location`, `sellerId`, `status` (`pending | approved | rejected | sold | active`), `isFeatured`, `views`, `createdAt`, `updatedAt`.
- [ ] `orders`: `_id`, `buyerId`, `sellerId`, `listingId`, `amount`, `status` (`pending | confirmed | shipped | delivered | cancelled | refunded`), `paymentStatus` (`unpaid | paid | failed | refunded`), `shippingAddress`, `createdAt`, `updatedAt`.
- [ ] `payments`: `_id`, `orderId`, `transactionId` (unique), `amount`, `method`, `status` (`pending | paid | failed | refunded`), `gatewayResponse`, `createdAt`.
- [ ] `reviews`: `_id`, `orderId` (unique), `reviewerId`, `sellerId`, `listingId`, `rating` (`1-5`), `comment`, `createdAt`.
- [ ] `sellerApplications`: `_id`, `userId`, `businessName`, `businessDescription`, `nidOrDocument`, `status` (`pending | approved | rejected`), `reviewedBy`, `reviewedAt`, `createdAt`.
- [ ] A new user can register as Buyer (`role: user`, active immediately) or Seller (`role: seller`, `sellerStatus: pending`). Pending sellers can log in but cannot create listings or use seller-only APIs until an admin approves them.
- [ ] A listing must be approved by an admin before appearing in the public marketplace; only approved/available listings are publicly purchasable.
- [ ] Order flow: `pending -> confirmed -> shipped -> delivered` or `cancelled/refunded`; payment status is tracked separately.
- [ ] Reviews: only for a delivered order, only once per order, rating 1-5.
- [ ] Admin can ban users, suspend sellers, verify accounts, and manage all listings. Prevent duplicate payments, duplicate reviews, and unauthorized actions at every level.

### Shared layout and public pages

- [ ] Navbar: Bechedaw.com logo/name; links Home, Browse Listings, Categories, About Us, Contact; product search; Login/Register for guests. After login: profile image + dropdown with role-specific Dashboard, My Listings (sellers only), My Orders, Profile Settings, Logout. Responsive hamburger menu on mobile.
- [ ] Footer: logo/short description; quick links; About Us, Contact, Terms; contact information; social links using the new X logo (not the old Twitter bird); copyright; newsletter subscription section (UI only).
- [ ] Required pages: Home, Browse Listings, Listing Details, Category Page, About Us, Contact, Login, Register (Buy/Sell role selection), Become a Seller (for existing users), User Dashboard, Seller Dashboard, Admin Dashboard, custom 404 Not Found, Unauthorized Access. Private pages require login and the appropriate role.
- [ ] Home hero: pre-owned marketplace imagery; meaningful heading/description; primary CTA `Start Selling`; secondary CTA `Explore Listings`.
- [ ] Home featured listings: load dynamically from backend; featured approved listings; each card shows image, title, short description, price, category, condition badge, seller location, and `View Details`; skeleton loader while fetching; appropriate empty state.
- [ ] Home "How Bechedaw.com Works" four steps: create account (Buyer or Seller); list a product or browse listings; complete a secure transaction; receive the product and leave a review. Use icons/simple illustrations.
- [ ] Home "Popular Categories" (e.g. Electronics, Furniture, Vehicles, Books, Fashion, Home Appliances) and "Why Choose Bechedaw.com?" benefits: Verified Sellers, Moderated Listings, Secure Payments, Community Reviews, AI Shopping Assistant.
- [ ] Home extras: testimonials dynamically if available; CTA encouraging selling; Framer Motion or Motion animations; smooth scrolling and hover interactions; consistent design.

### Authentication and seller upgrade

- [ ] Implement authentication with BetterAuth and the MongoDB adapter.
- [ ] Registration fields: name, email, password, profile image, role selection (`Buy` or `Sell`). Validate all required fields, require a unique email, and show success/error messages.
- [ ] Password validation: minimum 6 characters, at least one uppercase letter, and at least one lowercase letter.
- [ ] Login with email/password; meaningful invalid-credential errors; session persists across reloads; secure logout. Google social login is explicitly optional in the main document and is not required unless requested.
- [ ] Become a Seller (upgrade flow): existing user submits business name, description, and NID/document upload; stored in `sellerApplications` with `status: pending`; admin approves or rejects. Approval sets `role: seller` and `sellerStatus: approved`; rejection keeps the user as `user` and sends a rejection notification.
- [ ] Authorization: protect frontend routes and backend APIs by role and ownership; prevent access to other users' resources by changing routes or request payloads. See Challenge 3 for JWT requirements.

### User (Buyer) dashboard - all routes are required

- [ ] `/dashboard/user`: overview shows Total Orders placed, Total Amount Spent, Wishlist Count, Recent Orders, Recent Reviews.
- [ ] `/dashboard/user/orders`: all orders placed; order ID, listing title, amount, payment status, order status; view order details; allow marking orders as delivered once received; allow leaving a review for delivered orders. Receipt download is marked optional in this subsection (see C9).
- [ ] `/dashboard/user/orders/[id]`: listing details, seller info, amount, payment status, order timeline; `Mark as Delivered` action after the seller ships; `Leave a Review` action once delivered; download receipt button for paid orders.
- [ ] `/dashboard/user/reviews`: reviews submitted by the user; only delivered orders may be reviewed; prevent duplicate reviews for the same order.
- [ ] `/dashboard/user/become-seller`: form to submit a seller application; show existing application status (`pending`, `approved`, or `rejected`); if approved, redirect to the seller dashboard.
- [ ] `/dashboard/user/profile`: display profile info; update name, profile image, phone number, address.
- [ ] Wishlist (main-level): buyer dashboard tracks wishlist count and buyers can save favorite listings (`users.wishlist`); the helper describes add/remove/view saved listings. No price-drop notification extension is included (optional section).

### Seller dashboard - only `sellerStatus: approved` may access; pending sellers see a status page instead

- [ ] `/dashboard/seller`: overview shows Total Listings (active, pending, sold), Total Orders Received, Total Sales Revenue, Pending Shipments, Recent Orders.
- [ ] `/dashboard/seller/listings`: seller's own listings; title, price, status, views, created date; edit and delete; deleting a listing with existing orders must not affect historical records.
- [ ] `/dashboard/seller/listings/create`: fields Title, Description, Category, Condition, Price, Location, Images; saves listing as `pending` for admin approval.
- [ ] `/dashboard/seller/listings/[id]/edit`: update listing details and images; handle listings with existing confirmed orders carefully.
- [ ] `/dashboard/seller/sales`: all orders received for the seller's listings; buyer info, amount, payment status, order status; allow marking orders as shipped and delivered (see C6).
- [ ] `/dashboard/seller/purchases`: orders placed by the seller as a buyer; same features as the user's My Orders page.
- [ ] `/dashboard/seller/profile`: show business info and personal details; update business name, business description, contact info, profile image.

### Admin dashboard - all admin APIs require server-side admin authorization

- [ ] `/dashboard/admin`: Total Users, Total Sellers (pending + approved), Total Listings (active, pending, sold), Total Orders, Total Revenue, monthly listing and order trends; statistics via MongoDB aggregation pipelines.
- [ ] `/dashboard/admin/users`: view all user-role accounts; search by name/email; view user details and their orders; ban/unban; promote a user to seller (see C8).
- [ ] `/dashboard/admin/sellers`: view seller accounts; filter by `sellerStatus` (`pending`, `approved`, `rejected`); review pending applications; approve/reject applications; suspend or ban approved sellers; view each seller's listings and sales.
- [ ] `/dashboard/admin/listings`: view all listings; search, filter, sort; approve/reject pending listings; feature/unfeature; remove inappropriate listings.
- [ ] `/dashboard/admin/categories`: full CRUD with `name`, `description`, `image`, `isActive`; prevent deleting categories that have listings attached.
- [ ] `/dashboard/admin/orders`: view all orders; search by order ID or user; filter by status, payment status, and date; view order details; handle refund requests.
- [ ] `/dashboard/admin/transactions`: view all payment transactions; show transaction ID, order ID, buyer, seller, amount, method, status; monitor platform-wide revenue.
- [ ] `/dashboard/admin/reviews`: view all reviews; remove abusive or fraudulent reviews.

### Payment integration

- [ ] Support Stripe or SSLCommerz (provider decision flagged in C4).
- [ ] Required workflow: buyer selects a listing and clicks `Buy Now`; buyer goes to checkout and confirms shipping details; redirect to payment gateway; after successful payment the gateway returns to the backend callback route; backend verifies the payment server-side; create a `payments` record with a unique transaction ID; update the related order to `paymentStatus: paid` and `status: confirmed`; seller receives the order in their dashboard; seller ships/delivers and marks it shipped; buyer marks it delivered; buyer can then leave a review.
- [ ] Payment records and requirements: unique transaction ID per payment; statuses `pending | paid | failed | refunded`; block duplicate payment processing for the same order; verify every payment response on the backend; update payment status only after successful server-side verification.
- [ ] Show payment history in user, seller, and admin dashboards.
- [ ] Always retrieve the final amount from the database; never trust frontend-supplied prices or statuses. Reject payment attempts for cancelled/invalid orders; prevent more than one successful payment for the same order.

### Mandatory Challenges

- [ ] **Challenge 1 - Bechedaw Assistant (AI shopping assistant):** mandatory; Google Gemini API by default (other suitable providers, e.g. OpenAI/Anthropic, allowed).
  - [ ] Conversational chat interface on the frontend; users can describe what they want (e.g. "I need a used iPhone under 30,000 BDT in Dhaka").
  - [ ] Analyze requests and recommend suitable listings from actual platform data; may suggest categories and explain listing conditions, pricing, and buying/selling processes; answer FAQs about buying, selling, payments, and reviews.
  - [ ] Never invent listings, prices, or availability; only use safe-to-expose platform data.
  - [ ] Show loading indicators in chat; handle API errors gracefully.
  - [ ] Store AI API keys in backend environment variables only; route all AI calls through the backend.
- [ ] **Challenge 2 - Advanced search, filtering, sorting, pagination:** all on the backend via MongoDB query operators, never by filtering already-loaded frontend data.
  - [ ] Search by title and description; filter by category, min/max price range, condition, and location.
  - [ ] Sort by price low-to-high and high-to-low, newest, and popularity (views).
  - [ ] Implement pagination per the assignment's `( Minimum in 2 page)` wording (see C10).
  - [ ] Helper guidance: return pagination metadata (current page, total pages, total results, page size); keep browse filters/sort/page in the URL where appropriate.
- [ ] **Challenge 3 - JWT verification and role-based authorization for all three roles:**
  - [ ] Generate and maintain auth tokens using BetterAuth; send the appropriate token with protected API requests.
  - [ ] Verify JWTs on the Express backend with a secure method compatible with BetterAuth; implement authentication middleware.
  - [ ] Implement role-based middleware for Admin, User, and Seller; approved-seller checks where seller access is required.
  - [ ] Pending sellers must not access seller-only APIs; users must not access resources belonging to other users or sellers; protected APIs must remain secure even if frontend routes or request payloads are modified.
  - [ ] Helper reference: Bearer token from `Authorization`, JWKS verification with `jose` from `${CLIENT_URL}/api/auth/jwks`, and role checks after token verification. `jose` is not installed yet (C2).
- [ ] **Challenge 4 - Advanced analytics with MongoDB aggregation pipelines:**
  - [ ] Generate statistics on the backend using aggregation pipelines with operators such as `$match`, `$group`, `$project`, `$lookup`, and `$sort`; never calculate them by downloading all records to the frontend.
  - [ ] Seller: total listings, orders, and revenue per seller; monthly revenue trends; listing-status distribution (active, pending, sold); monthly order/sales trends; pending shipments.
  - [ ] Admin: platform-wide statistics; total users/sellers/listings/orders/revenue; listing-status distribution; most popular categories by listing count; monthly listing, order, and revenue trends; pending seller-application counts and approval trends.
  - [ ] Buyer dashboard statistics (helper detail): total orders, total amount spent, wishlist count, recent orders/reviews.

### Cross-cutting UX, quality, and acceptance gates

- [ ] Loading states: skeleton loaders or spinners while fetching; loading states during authentication, listing creation, and payment processing; never leave blank screens.
- [ ] Error pages: custom 404 Not Found page; meaningful Unauthorized Access page; user-friendly API error messages; button to return home.
- [ ] Form validation on both frontend and backend with meaningful messages; validate listing price, images, and category selection; prices cannot be manipulated from the frontend.
- [ ] Notifications: success/failure toast notifications; notify sellers when listings are approved/rejected; notify users when seller applications are approved/rejected; notify sellers when orders are placed; notify buyers when payments succeed; show order-status updates in dashboards. (In-app/dashboard notifications only; email notifications are optional-section scope.)
- [ ] Responsive design: mobile, tablet, and desktop; dashboard tables remain usable on small screens; forms, cards, charts, and navigation adapt.
- [ ] Visual identity: unique professional marketplace identity; consistent color palette, typography, spacing, buttons, navbar logo/headings, border radius, and shadows; equal-height/equal-width grid cards (especially listing and category cards) with equal image dimensions; high-quality relevant images; avoid excessive gradients, unnecessary animation, and clutter; appropriate hover/interaction feedback; new X logo, not old Twitter bird.
- [ ] Dashboard UI: responsive sidebar/navigation; consistent theme across all three dashboards; full-width layout; charts/graphs; profile section in header; consistent tables/cards; search/filter sections where applicable; empty and loading states; confirmation dialogs for important actions such as deleting listings or cancelling orders.
- [ ] Permissions enforcement: frontend route guards plus backend authorization; ownership checks on user/seller resources; admin-only endpoints.
- [ ] README: project name, purpose, live URL, key features, test credentials for Admin, Buyer, and Seller, and npm packages used. (Helper adds stack, folder structure, install/dev commands, env setup, API overview, payment flow, auth/roles, deployment instructions - use as guidance.)
- [ ] Separate commit minimums (user handles Git): at least **20 meaningful client-side commits** and at least **12 meaningful server-side commits**, with descriptive commit messages.
- [ ] Secrets: secure frontend configuration keys, MongoDB credentials, and third-party API keys via environment variables.
- [ ] Originality and professionalism: professional design with proper contrast, alignment, spacing, and consistency; avoid generic templates and projects similar to previous modules/sessions/assignments.
- [ ] Deployment: backend works in production without CORS/404/504 errors; live link lands correctly; refreshing any route does not error; logged-in users are not redirected to login when refreshing a private route; auth and authorization work in production for all three roles; payment works in the deployed environment.
- [ ] Submission fields: Admin Email, Admin Password, Live Site Link, GitHub Repository (Server), GitHub Repository (Client). No agent may claim tests/payment verification/deployment succeeded without actually running them.

### Optional Requirements excluded / overlap handling

- The separate **Optional Requirements (For Distinction)** section is excluded. Do not add: real-time buyer-seller messaging, price-drop wishlist notifications, PDF invoice/receipt generation, seller self-promotion of featured listings, or automated email notifications.
- Overlaps are handled by keeping only what main requirements explicitly ask for: basic wishlist/save-favorites (no price-drop alerts); admin feature/unfeature and home featured listings (no seller-paid/self-promotion flow); the paid-order receipt button required on Order Details (resolve C9; no optional PDF extension); in-app/dashboard notification triggers and toasts (no email extension).

### Helper guidance to reuse (reference only, where compatible)

- Modular Express pattern: keep routes (HTTP methods/URLs/middleware), controllers (request/response/validation), and models (database operations only) separate; mount feature routes in one app module; use reusable middleware; keep business logic out of routes; never use `req`/`res` in models. Adapt this pattern to `api/`; do not copy the Product/Feedback domain code or assume `server/` paths.
- Helper testing style: exercise success paths and negative paths (401 missing/invalid token, 403 wrong role/ownership, 400 invalid input/ObjectId, 404 missing record); run available backend start/build and frontend lint/build/type checks; test Stripe in test mode only when credentials exist; report actual commands and results.
- Helper frontend/API guidance: use one API client, attach credentials consistently, keep valid sessions through refresh/network errors/payment redirects, show loading/error/empty states, confirm destructive actions, and sync browse filters/sort/page to the URL.
- Helper README/seed guidance: a seed script for development-only Admin, Buyer, and Approved Seller accounts may be added when requested; never hardcode production credentials. Helper also suggests a health-check endpoint and deployment checks.
- Helper's Gemini guide and Stripe samples remain reference only until the C3-C5 and C12 decisions are made.

## 3. Working Rules

- Work one stage at a time. Follow the user's latest instruction and do only the work requested for that stage. Stop at the end of each stage and wait for the next instruction.
- Before editing, read **Current Stage / Handoff**, inspect the relevant existing files, and preserve working code and user changes. In `web/`, consult `web/AGENTS.md` and the local Next.js 16 docs when relevant.
- Keep code beginner-friendly, readable, and modular. Use clear names, straightforward logic, and small focused changes. Match the existing style and structure without unnecessary rewrites.
- Avoid unnecessary abstractions, dependencies, refactors, and unrelated changes. Prefer reusing existing components and patterns. Do not leave placeholder pages, dead buttons, fake data, or nonfunctional mandatory features.
- Never hide errors with fake success responses; fix root causes. Report actual checks and results, including failures/blockers.
- Update the **Current Stage / Handoff** section after each stage and before a context reset or agent switch when possible. Keep it concise and factual.
- Only create or edit files within the scope of the current stage. In Stage 1, only this root `AGENTS.md` may be created/edited.

## 4. Installs, Accounts, and Secrets

- The user handles all dependency installations, API accounts, credentials, and secret configuration. Tell the user the exact package or service, which folder it belongs to, and the environment variable names needed; install or configure only when the user explicitly asks.
- Never put real secrets in `AGENTS.md`, source files, `.env.example`, logs, or Git. Never overwrite or print existing credentials. Use placeholders in example env files only when the stage asks for them.
- Stage 1 needs no installs or configuration.
- Known needs mentioned by the helper for future stages (not installed, not yet approved; confirm scope first):
  - `api/`: `jose` for helper-style JWKS JWT verification (currently missing); `nodemon` (dev-only, helper); `stripe` if Stripe is chosen; `@google/genai` if the AI feature is implemented in `api/`; `eslint`, `@eslint/js`, `eslint-plugin-import`, `globals` (dev-only helper ESLint setup) are optional. Current `api` already has `express`, `cors`, `dotenv`, `mongodb`.
  - `web/`: `better-auth` (and any MongoDB adapter dependency required by the chosen setup; `mongodb` is not installed there either), `framer-motion` or `motion` if using those animations, and `@google/genai` only if the user approves the helper's Next.js-route AI alternative (conflicts with C3). `zod` exists only transitively and is not declared in `package.json`.
  - Env names mentioned by the docs: `api` - `MONGODB_URI`, `CLIENT_URL` (helper JWT example), `STRIPE_SECRET_KEY` (if Stripe), `GEMINI_API_KEY` (assignment requires backend env; helper's `web/.env.local` placement is C3), `PORT`/`NODE_ENV` optional as applicable. `web` - `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (if Stripe); helper's Gemini guide uses `GEMINI_API_KEY`, `GEMINI_MODEL`, `CHATBOT_REQUIRE_AUTH` in `web/.env.local` (C3). BetterAuth env names, API base URL variable, and SSLCommerz variables are not specified in the documents; confirm from the chosen setup before use.
- Do not create/edit `.env` or `.env.example`, manifests, or lockfiles unless the current stage requests it.

## 5. Git Ownership

- The user handles all staging, commits, and pushes. Do not initialize or modify Git, stage files, commit, push, rewrite history, force-add ignored files, or edit `.gitignore`. Do not touch `web/.git`.
- Keep both Word documents local and untracked. Do not copy either document or its long code examples into tracked files; summarize requirements in original words.
- Preserve the assignment's separate commit minimums so the user can track them: **at least 20 meaningful client-side commits** and **at least 12 meaningful server-side commits**, each with a descriptive message. Never fabricate empty commits or fake history; report changed files and checks so the user can commit.

## 6. Current Stage / Handoff

> New agents: read this section first, then wait for the user's next instruction. Do not continue automatically.

- **Current stage:** Stage 3 complete - Frontend static shell and homepage built in `web/` using local sample data only. `api/` was not touched. No later stage has started.
- **Permanent component-folder convention (applies to all future frontend stages):**
  - Page-specific components and fixtures live in a page-named folder under `web/src/components/`: homepage-only sections/cards/fixtures in `web/src/components/homepage/`; future pages follow the same rule (for example About Us -> `web/src/components/about/`, Browse Listings -> `web/src/components/browse-listings/`, dashboards -> `web/src/components/dashboard/`). Do not create those folders until their page stage starts.
  - Shared chrome used across pages lives in `web/src/components/layout/`. shadcn primitives stay in `web/src/components/ui/` (do not put page sections there).
  - Keep fixture data in its own file, separate from rendering components (e.g. `homepage/sample-listings.js`, `homepage/testimonials-data.js`).
- **What changed (Stage 3 - files created/updated):**
  - `web/src/app/globals.css`: brand theme tokens (warm cream canvas, deep pine green, marigold/clay accents, `font-display` serif heading stack, Geist body), smooth scrolling with a reduced-motion reset, selection colors.
  - `web/src/app/layout.js`: metadata/title, skip link, `SiteHeader`, `<main id="main-content">`, `SiteFooter`.
  - `web/src/app/page.js`: server component composing `HeroSection`, `<Suspense fallback={<FeaturedListingsFallback />}><FeaturedListingsSection /></Suspense>`, `HowItWorks`, `PopularCategories`, `WhyChoose`, `TestimonialsSection`, `SellingCta`.
  - `web/src/components/layout/`: `site-header.jsx`, `brand-logo.jsx`, `unavailable-link.jsx`, `site-footer.jsx`, `newsletter-form.jsx`.
  - `web/src/components/homepage/`: `sample-listings.js`, `section-heading.jsx`, `listing-card.jsx`, `featured-listings-skeleton.jsx`, `featured-listings-empty.jsx`, `featured-listings-content.jsx`, `featured-listings-section.jsx`, `featured-listings-fallback.jsx`, `start-selling-button.jsx`, `hero-section.jsx`, `how-it-works.jsx`, `popular-categories.jsx`, `why-choose.jsx`, `testimonials-data.js`, `testimonials-section.jsx`, `selling-cta.jsx`.
  - `web/public/images/listings/`: 8 hand-authored 800x600 local SVG illustration assets (`smartphone`, `sofa`, `bicycle`, `books`, `jacket`, `desk`, `headphones`, `camera`).
  - Untouched: `api/`, `web/AGENTS.md`, `.gitignore`, both Word documents, all Git state. No packages installed; no `package.json`/`package-lock.json` edits; no `.env*` files created by this stage (`api/.env` and `api/.gitignore` appeared from the user's own work; do not read or print them). Reused existing shadcn primitives (`button`, `sheet`, `dialog`, `skeleton`, `badge`, `input`) and `lucide-react` icons.
- **Behavior of the current frontend (static preview, clearly labelled in UI):**
  - Header is logged-out only. Links: Home -> `/`; Browse Listings -> `/#featured-listings`; Categories -> `/#categories`; About Us and Contact use `UnavailableLink` (`role="link" aria-disabled="true"` + visible `Soon` pill) because those pages do not exist yet. No dead `href="#"` anchors anywhere.
  - Search: desktop header form and mobile sheet form submit to `/?q=<term>#featured-listings` and filter the homepage sample listings client-side via `useSearchParams` (inside `<Suspense>`); inputs are labelled as a sample-listings preview. It is a fresh global preview query and replaces an active `category` filter. Known minor quirk: the header inputs keep their typed text after filters are cleared or Home resets the URL (local state only).
  - Mobile menu: shadcn/Base UI `Sheet` opened from the hamburger (keyboard accessible, Escape restores focus); includes the search form, nav links, and Login/Register. Width override uses `data-[side=right]:w-[min(92vw,22rem)]` because the base `SheetContent` class has higher specificity.
  - Login, Register, and both `Start Selling` CTAs (hero and selling section) open accessible preview `Dialog`s stating the feature is not connected yet; no auth, no account creation. Listing card `View Details` buttons are disabled with a `Soon` title.
  - Footer: brand + short description, quick links, About Us / Contact / Terms marked `Soon`, contact values say "Not added yet" with a placeholder note, social icons are disabled placeholder spans using the current X logo path, copyright year via async `getCurrentYear()` (`"use cache"` + `cacheLife("max")`; required because `cacheComponents: true` blocks `new Date()` during prerender). Newsletter form is UI only: submit is prevented and a `role="status"` message says the email was not sent/stored/subscribed.
  - Featured Listings: 8 sample listings across Electronics (3), Furniture (2), Vehicles (1), Books (1), Fashion (1); Home Appliances has 0 samples so the category empty state is reachable. Each card shows local SVG image, title, short description, BDT price, category, condition badge, seller location, disabled `View Details`. A "Preview state" toggle (Listings / Loading skeleton / Empty state) previews the skeleton and empty UIs without an API or fake delay; data fixtures are separate from rendering.
  - Popular Categories cards link to `/?category=<name>#featured-listings` and filter the local preview. "Why Choose Bechedaw.com?" presents the 5 benefits as planned/not active yet. `TestimonialsSection` returns `null` while `TESTIMONIALS = []` (no invented endorsements; section absent from DOM). `How It Works` has the 4 required steps with icons.
  - Motion/Framer Motion is not installed; only CSS transitions are used.
- **Verification actually run (Stage 3):**
  - Read root `AGENTS.md`, `web/AGENTS.md`, the relevant local Next.js 16 docs in `web/node_modules/next/dist/docs/` (layouts/pages, server/client components, linking, images, `useSearchParams`, CSS, `use cache`, blocking-prerender-current-time), and the assignment's navbar/footer/homepage sections.
  - Lint: `npm run lint` in `web/` FAILS with 2 pre-existing errors in files untouched this stage: `src/components/ui/carousel.jsx:74` and `src/hooks/use-mobile.js:14` (`react-hooks/set-state-in-effect`). Scoped `npx eslint src/app src/components/layout src/components/homepage` passes with no output. Those two pre-existing errors were not fixed (outside stage scope; needs user approval).
  - Build: `npm run build` in `web/` succeeds (Next 16.5.3 Turbopack, compiled, 4/4 static pages generated; routes `/` static Revalidate 30d/Expire 1y and `/_not-found`).
  - SVG assets: all 8 parse as XML.
  - HTTP smoke on a temporary production server (`next start -p 3100`, own PID, since ports 3000 and 5000 were occupied by user processes): `/` returned 200 with title, all section ids (testimonials absent), 8 listing titles, newsletter/preview copy, X placeholder, copyright; all `/_next/static/*` assets and all `/images/listings/*.svg` returned 200.
  - Headless Chrome (CDP) script kept outside the repo in temp (`bechedaw-browser-test.mjs`): final run 68 checks, 68 passed. Covers desktop 1440 header/nav/search/auth/no account menu, no overflow, single h1, hero (heading, CTAs, 3 loaded images), 8 cards (BDT prices, condition badges, alt text, equal 4:3 images 284x213, equal card sizes per row), skeleton (64 blocks) and empty-state preview + recovery, category cards (equal sizes, counts, Furniture -> 2, Home Appliances -> empty, clear), search preview (camera -> 1 + scroll to section, unmatched empty, replaces active category, combined deep-link empty), Home reset, Login/Register dialogs (focus trap, Escape restores focus), Start Selling dialogs (4 steps, Close, explore link), newsletter UI-only with zero network requests, footer (X logo path, 3 social placeholders, 3 "Not added yet", copyright), a11y (all images alt, no empty/`#` links, labelled visible controls), How It Works 4 steps + icons, Why Choose 5 planned benefits, reduced-motion scroll behavior auto, zero console/runtime/log errors; responsive at 1280/1024/768/390/320 with no horizontal overflow and expected breakpoint behavior; mobile 390 flow (hamburger -> sheet via keyboard, 352px sheet within viewport, sheet search filters to sofa, Vehicles category, preview states, Login from sheet opens dialog within viewport, Escape restores focus, footer controls inside viewport, no mobile errors). Screenshots (desktop top/featured/how/why/bottom and mobile top/featured/bottom/sheet) were captured and visually reviewed.
  - Temp test server was stopped; no listeners of this stage remain. Not verified: anything against the Express API, MongoDB, real auth, or payments (none exist yet); full `npm run lint` is not green because of the 2 pre-existing errors above.
- **Deferred / not yet implemented (do not claim these are live):**
  - Backend-driven Featured Listings: replace `homepage/sample-listings.js` with approved + featured listings from the API and keep real loading/error/empty states (preview toggle stays as a static-preview aid only). Search and category filters are local-only until real routes/APIs exist.
  - Dynamic testimonials: populate `homepage/testimonials-data.js` only with approved real copy; section stays hidden while empty.
  - Real routes/pages not built yet: Browse Listings, Categories, category page, Listing Details, About Us, Contact, Terms, Login/Register (BetterAuth), Become a Seller, all dashboards. Nav items for missing pages must stay clearly marked unavailable until those stages.
  - Signed-in header state (stage requested logged-out only): future implementation must show the user's profile image + dropdown with role-specific Dashboard, My Listings (sellers only), My Orders, Profile Settings, Logout; never show this while logged out.
  - Real product photos should replace the local SVG illustrations; real contact email/phone/location, social profile URLs (Facebook/Instagram/LinkedIn placeholders today), Terms copy, and any newsletter backend are still needed from the user/assignment.
- **Installs/configuration needed now:** None for what is built; no env vars are needed by the static homepage. Optional next: user installs Motion in `web/` with `npm install motion` (exact future command; not installed) and supplies imagery/copy/contact details above. Fixing the 2 pre-existing lint errors needs user approval.
- **How to run:** From `web/`, `npm run dev` (or `npm run build && npm start -- -p <port>`; choose a free port if 3000 is occupied). Homepage is `/`.
- **Earlier stage still valid (Stage 2 - `api/`):** `api/` structure is `server.js`, `src/app.js` (only `GET /` -> `Hello World!`), `src/config/db.js` (`connectDB()`/`getDB()`, needs `MONGODB_URI`, optional `MONGODB_DB_NAME`), `package.json` with `start` (`node server.js`) and `dev` (`nodemon server.js`, global nodemon 3.1.14). Stage 2 created no `.env`; `api/.env` and `api/.gitignore` now exist from the user's own work (do not read or print them). Port 5000 was occupied by a user process (left untouched).
- **Open decisions:** C1-C12 above remain unresolved; do not make those choices silently.
- **Next unstarted step:** Wait for the user's next stage instruction. No later stage is defined or started.
