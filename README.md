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

## v0.4 — editorial motion and quick planning
The landing page uses licensed Pexels shopping/ingredient photography and optional short muted footage, downloaded into the build with strict time and byte limits. It includes image fallbacks, a pause control and reduced-motion support. Sources: https://www.pexels.com/photo/person-carrying-a-basket-full-of-vegetables-8422681/ ; https://www.pexels.com/photo/crop-unrecognizable-woman-cutting-bell-pepper-in-kitchen-7262345/ ; https://www.pexels.com/photo/woman-shopping-in-supermarket-produce-aisle-27175531/ ; https://www.pexels.com/video/a-person-carrying-a-shopping-basket-8420591/ ; https://www.pexels.com/license/ . Images illustrate ordinary shopping, not any retailer partnership. The quick-plan input recognizes supported TZS budget, numeric people/days and shopping goal phrases locally. It does not use AI or order products. The existing shopping engine and retailer studio are retained.

## v0.5 — The Living Basket
An editorial, image-led public experience with self-hosted Fraunces and DM Sans, rotating photography and typed examples. The homepage's interactive preview calls the same deterministic budget/quantity engine as the shopping workspace. Review this basket transfers exactly the previewed plan and products. Guest access, sample/imported price transparency, reduced motion and user-initiated video remain in place. No AI, new payment system, retailer connection or analytics are implied.
