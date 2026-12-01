# Solo Basket

Solo Basket is being developed as a digital grocery-shopping and retail intelligence platform.

## Phase 1 — Shopper experience foundation

This branch establishes the initial responsive shopper experience:
- Product discovery with search and category filters
- Add-to-basket and quantity controls
- A basket drawer with live item counts and subtotal calculation
- Saved-item toggles
- Responsive desktop, tablet and mobile layout
- Clear sample-catalogue and demonstration-price labels

## Data status

All catalogue entries, images and TZS prices in this phase are demonstration data. They are not live Shoppers Supermarket data, confirmed retailer pricing, inventory, or checkout integration. No retailer partnership or live feed is represented.

## Stack

- React 18 + TypeScript
- Vite
- Lucide icons
- Custom responsive CSS

## Run locally

```bash
npm install
npm run dev
```

Create a production build:

```bash
npm run build
```

## Planned phases

1. Household setup, budget/preferences and meal-planning flow
2. Deterministic ingredient-to-product mapping and basket optimization
3. Supabase authentication, database schema and tenant-safe retailer workspaces
4. Retailer catalogue import and management
5. Consent-aware interaction events and analytics
6. Retailer intelligence dashboards, authorized integrations and pilot hardening

Never commit secrets. Configure environment variables through the deployment provider.
