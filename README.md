# Solo Basket

Solo Basket is a multi-category commerce marketplace and merchant operating platform. It connects independent businesses through distinct shopping experiences and a shared customer commerce journey.

## Current build — Phase 1 foundation

The feature/phase-1-shopper-foundation branch contains the initial responsive shopper experience:
- Product discovery with search and category filters
- Add-to-basket and quantity controls
- Basket drawer with live item counts and subtotal calculation
- Saved-item toggles
- Responsive desktop, tablet and mobile layout
- Clear sample-catalogue and demonstration-price labels

## Phase 2 — universal commerce experience

The shopper experience is being redesigned around one universal marketplace rather than a supermarket-first landing page.

The Phase 2 shopper lane (feature/phase-2-shopper-experience) currently introduces:
- A short first-visit Solo Basket splash while initial shopper state loads
- Universal global navigation for marketplace discovery, saved items, orders, account, settings and the shared basket
- Visual department discovery for supermarkets, restaurants, fashion, electronics, beauty, home and living, services and other connected businesses
- Department-aware shop pages while retaining the existing shared product, basket and checkout callbacks
- Published merchant department context carried with store/catalogue data and basket entries, so reopening a store can return to its correct department

The merchant experience remains a single merchant portal. Its onboarding and portal redesign is being handled separately. The shared backend remains the source of truth for merchant-specific catalogue, order, payment-allocation and delivery records.

This UI redesign does not represent a live payment-provider or delivery integration. Demo imagery and illustrative content must not be interpreted as real merchant listings or product availability.

## Supabase connection layer

The app now includes:
- A typed Supabase browser client using the project's publishable key
- Generated TypeScript database types from the Solo Basket project schema
- Environment-variable validation with a safe disconnected state
- An .env.example template for local setup

Copy .env.example to .env.local, then set:
- VITE_SUPABASE_URL
- VITE_SUPABASE_PUBLISHABLE_KEY

Get both values from the Solo Basket Supabase project's API settings. The publishable key is intended for browser use; never place a service-role or secret key in frontend code or a VITE_ variable. Row Level Security and database grants remain mandatory.

## Data status

All catalogue entries, images and TZS prices currently shown in the shopper interface are demonstration data. They are not live Shoppers Supermarket data, confirmed retailer pricing, inventory, or checkout integration. No retailer partnership or live feed is represented.

## Stack

- React 18 + TypeScript
- Vite
- Supabase JavaScript client
- PostgreSQL with Row Level Security
- Lucide icons and custom responsive CSS

## Run locally

    npm install
    cp .env.example .env.local
    npm run dev

Create a production build:

    npm run build

## Planned phases

1. Complete shopper foundation and Supabase runtime connection
2. Household setup, budget/preferences and meal-planning flow
3. Deterministic ingredient-to-product mapping and basket optimization
4. Shopper authentication and secure basket persistence
5. Retailer catalogue import and management
6. Consent-aware interaction events and analytics
7. Retailer intelligence dashboards, authorized integrations and pilot hardening

Never commit .env.local, credentials, customer data or secret keys. Configure deployment variables through Cloudflare Pages settings.
