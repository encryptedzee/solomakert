# Solo Basket — supermarket pilot

A supermarket-first shopping assistant. The initial market-entry product lets customers plan what to buy, set a TZS budget, build or edit a shopping basket, and use a checklist at an existing retailer checkout.

## Run
Node 22+; npm install; npm run dev. Use npm test for engine tests and npm run build for TypeScript and production bundle.

## Pilot scope
- Three guest shopping journeys: household essentials, selected recipes, custom list.
- Deterministic budget-constrained pack matching. Gaps are shown explicitly; prices are estimates. Household quantity templates are illustrative and not nutritional plans.
- Editable baskets, on-device saved list, share/download/print, in-store checklist.
- Retailer preview accepts an authorized local CSV with explicit category, pack unit, TZS price and stock status. CSV is not uploaded or published. The example store is fictional and its prices are clearly illustrative.
- No payment, order placement, delivery network, customer registration, live retailer connection or collection of analytics in this version.

The earlier marketplace implementation is preserved on the existing feature branches. No database migrations or infrastructure changes are applied by this pilot. The new main application selectively reuses prior approved grocery imagery. Real partner catalogue ingestion and branch-specific public access require authenticated import, validation, publishing permissions, freshness indicators and partner agreement. Local CSV preview is not an integration.

## Pilot acceptance
Test customer completion, basket accuracy, real shelf-price discrepancies, use of the shopping checklist and repeat use with one authorized supermarket branch. Test desktop and mobile. Confirm no live store, pricing or integration claim before an agreement.

## Browser QA
After installing dependencies and building, run `npx playwright install chromium` and `npm run test:browser`. CI exercises desktop and mobile guest shopping and the local retailer CSV preview. Screenshots and failure traces are collected as workflow artifacts. No real customer or retailer data is used in the tests.

## Brand and experience v0.3
Separate public discovery, customer plan/basket/shop workspace, and retailer catalogue studio. The retailer studio operates on local sample/imported data only; it does not represent live merchant onboarding, backend publishing or real sales. All images are local existing product assets; the public preview uses calculated sample values. The design uses self-hosted variable typefaces.
