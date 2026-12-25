# Resto Café OS

White-label **Single-Owner Restaurant & Café Operating System** built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS v4**, **Prisma**, and **PostgreSQL**.

## Features
- **Live FIFO Queue & Kitchen KOT** — Daily resetting tokens (`Q-01`, `Q-02`…), smart prep-time ETA, `Mark Delivered → Start Next` auto-promotion, manual parallel `Start Now`, and unverified payment guardrail modal.
- **Guest Table QR Menu (`/t/[tableId]`)** — Instant menu search, veg filter, modifiers, 10-order loyalty stamp card (**up to 50% off**), optional birthday capture, Call Waiter, and celebration animations.
- **Dynamic UPI Payment QR Redirect (`/t/[tableId]/order/[orderId]`)** — `upi://pay` QR + GPay/PhonePe/Paytm deep-link, optional UTR reference, Cash fallback, and live SSE queue tracker with warm customizable messages.
- **Tables & Billing** — Clean Table Grid Cards, instant menu search per table, Cash/UPI/Split/Udhaar settlement, GST breakdown, and 58mm/80mm thermal KOT & receipt printing.
- **Order History** — Filterable past orders with 1-tap **Print Bill** and **WhatsApp Bill** (`wa.me`).
- **Customers & Multi-Offers** — Udhaar credit ledger, birthday reminders, WhatsApp templates, 10-order loyalty rules, and `+ Add Offer` manager for unlimited Discount & Stamp offers.
- **Reports & Setup** — Revenue/Profit charts (*Poora Hisaab*), expense logger, CSV export, ratings feed, menu manager, Table QR generator, and full white-label branding settings.

## Deploy on Render (1-Click Blueprint)
This repository includes a [`render.yaml`](./render.yaml) Blueprint defining a managed PostgreSQL database (`resto-cafe-db`) and a Node web service (`resto-cafe`).

1. Sign in to [Render](https://dashboard.render.com) → **New + → Blueprint** → select `kalpaknarkhede0207/Resto-cafe`.
2. Render automatically provisions PostgreSQL, sets `DATABASE_URL` and `SESSION_SECRET`, runs `prisma db push` + `seed.ts` on boot, and exposes `/api/health`.
3. Once live, open **Settings → Public App URL** in the Admin Dashboard and enter your `https://....onrender.com` URL before printing Table QR cards.
4. Change your default Admin email, password, and 4-digit PIN inside **Settings** right after first login (`admin@restaurant.local` / `Admin@123` / PIN `1234` unless overridden with `SEED_ADMIN_*` env vars).

## Environment Variables
Copy `.env.example` to `.env` for local PostgreSQL development:
- `DATABASE_URL` — PostgreSQL connection string
- `SESSION_SECRET` — Random secret string for signing HTTP-only session cookies
- `COOKIE_SECURE` — `"true"` on HTTPS deployments, `"false"` on local HTTP
- `NEXT_PUBLIC_APP_URL` — Optional default public URL for Table QR codes
- `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_ADMIN_PIN` — Initial seed credentials
