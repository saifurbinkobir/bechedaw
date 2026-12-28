# Bechedaw.com

Bechedaw.com is a community marketplace for buying and selling pre-owned goods. Buyers can find listings, manage orders and a wishlist, and review sellers after delivery. Sellers can apply for approval, publish listings for admin review, and manage sales. Admins manage users, sellers, listings, categories, orders, reviews, and platform analytics.

## Project links

- **Live site:** [https://bechedawcom-ten.vercel.app/](https://bechedawcom-ten.vercel.app/)
- **API:** [https://bechedawcomapi.vercel.app/](https://bechedawcomapi.vercel.app/)
- **GitHub repository:** [bechedaw](https://github.com/saifurbinkobir/bechedaw)

## Features

- Buyer, seller, and admin experiences with role and ownership checks.
- Backend-powered listing search, filters, sorting, and pagination.
- Seller listing approval and seller application review workflows.
- Stripe Checkout with payment verification handled by the API.
- Bechedaw Assistant recommends listings from marketplace data and answers marketplace questions.
- Dashboard statistics, order tracking, reviews, wishlist, and in-app notifications.
- Responsive marketplace pages, listing details, custom not-found and unauthorized pages.

## Technology

- **Frontend:** Next.js App Router, React, Tailwind CSS, shadcn/ui, Motion, Lucide, Recharts.
- **Backend:** Node.js, Express, MongoDB, Better Auth JWT verification with `jose`.
- **Integrations:** Stripe Checkout, Google Gemini, ImgBB image uploads.

### Main npm packages

**API (`api/`):** `express`, `cors`, `dotenv`, `mongodb`, `jose`, `@google/genai`.

**Web (`web/`):** `next`, `react`, `react-dom`, `better-auth`, `@better-auth/mongo-adapter`, `mongodb`, `motion`, `tailwindcss`, `lucide-react`, `recharts`, `shadcn`, `@base-ui/react`, `date-fns`, `cmdk`, `embla-carousel-react`, `input-otp`, `react-day-picker`, `react-resizable-panels`, `shiki`, `tw-animate-css`, `class-variance-authority`, `cn`, and `@shadcn/react`. Development tools include ESLint, `eslint-config-next`, `@tailwindcss/turbopack`, and `babel-plugin-react-compiler`.

See each folder's `package.json` for the complete dependency list and versions.

## Run locally

Prerequisites: Node.js and npm, a MongoDB database, and the service credentials listed below.

1. Install dependencies in both project folders:

   ```bash
   cd api
   npm install
   cd ../web
   npm install
   ```

2. Add the environment variables below to local environment files. Keep those files out of Git.
3. Start the API from `api/`:

   ```bash
   npm start
   ```

4. In a second terminal, start the frontend from `web/`:

   ```bash
   npm run dev
   ```

5. Open <http://localhost:3000>. The API listens on port `5000` by default.

Useful frontend commands from `web/`:

```bash
npm run lint
npm run build
npm start
```

The production build fetches Geist fonts from Google Fonts, so build environments need network access to that service.

## Environment variables

Set values locally; do not add real keys or database credentials to this README.

| Folder | Variable | Purpose |
| --- | --- | --- |
| `api/` | `MONGODB_URI` | MongoDB connection string. |
| `api/` | `MONGODB_DB_NAME` | Optional database name; defaults to `BecheDawDataBase`. |
| `api/` | `CLIENT_URL` | Allowed frontend origin(s), comma-separated if needed; also used for auth issuer verification. |
| `api/` | `PORT` | Optional API port; defaults to `5000`. |
| `api/` | `API_URL` | Public API base URL used for payment gateway callbacks. |
| `api/` | `STRIPE_SECRET_KEY` | Stripe secret key used only by the API. |
| `api/` | `IMGBB_API_KEY` | ImgBB image upload key used only by the API. |
| `api/` | `GEMINI_API_KEY` | Gemini API key used only by the API. |
| `api/` | `CHATBOT_REQUIRE_AUTH` | Optional assistant access setting; defaults to requiring sign-in. Set to `false` to allow guest chat. |
| `web/` | `MONGODB_URI` | MongoDB connection string for Better Auth. |
| `web/` | `BETTER_AUTH_SECRET` | Secret used by Better Auth for session and token signing. |
| `web/` | `BETTER_AUTH_URL` | Base URL of the web app, such as `http://localhost:3000`. |
| `web/` | `NEXT_PUBLIC_API_URL` | API base URL available to the browser, such as `http://localhost:5000`. |

Use the same MongoDB deployment for the web authentication data and API marketplace data. Keep all Stripe, ImgBB, and Gemini keys in the API environment only.

## API overview

The Express API exposes these route groups:

- `/api/listings` and `/api/categories` for public marketplace browsing.
- `/api/user` for buyer profile, orders, reviews, wishlist, notifications, and seller applications.
- `/api/seller` for approved seller listings, sales, and dashboard data.
- `/api/admin` for administration and platform analytics.
- `/api/payments` for checkout and payment return verification.
- `/api/assistant` for the shopping assistant.
- `/api/uploads` for image uploads.

Protected API requests use a Better Auth JWT bearer token. The API verifies tokens against the Better Auth JWKS and checks the current account role, seller approval, and resource ownership.

## Demo accounts

Fill in the current evaluator accounts before submission. Passwords are intentionally not stored in this tracked README; share them through the assignment submission channel.

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@mail.com` | Share securely |
| Buyer | `buyer1@mail.com` | Share securely |
| Approved seller | `seller1@mail.com` | Share securely |

## Deployment and submission

The web app and API are deployed at the URLs above. Confirm CORS, authentication callbacks, payment return URLs, route refresh behavior, and authenticated role access in production.

Before submitting, fill in the admin test email above and provide the assignment's Admin Email, Admin Password, Live Site Link, GitHub Repository (Server), and GitHub Repository (Client) fields in the submission form. Share passwords through the submission channel instead of storing them in Git.
