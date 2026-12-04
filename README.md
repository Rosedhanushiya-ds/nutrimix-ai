# NutriMix

Portable livestock feed quality assessment and smart cattle feed formulation system for smallholder dairy farmers working with **Bajra (Pearl Millet)**, **Moth Bean**, and **Crop Residues**.

## Project Structure

- `server.ts` — Express server with authentication, SQLite persistence (`node:sqlite`), Simplex LP optimization endpoint, inventory deduction, and Vite middleware.
- `src/server/db.ts` — SQLite schema initialization (`users`, `sessions`, `crops`, `animals`, `formulations`, `reports`, `inventory_transactions`).
- `src/server/seedDemo.ts` — Clearly labeled Demo Mode sample dataset (`DEMO-TN-01`) with Bajra, Moth Bean, crop residues, and 3 sample dairy animals.
- `src/shared/referenceIngredients.ts` — Sourced ICAR (2013) & Feedipedia DM-basis nutrient compositions and moisture/spoilage risk rules.
- `src/shared/nutrition.ts` — ICAR (2013) factorial dairy requirements, current diet gap analyzer, and physiological 3-meal feeding schedule generator.
- `src/shared/optimizer.ts` — Two-Phase Simplex Linear Programming solver with minimum feasible budget discovery and infeasibility diagnostics.
- `src/components/` — Bilingual (English & Tamil) UI modules covering Crop Registration, Crop Quality & Portable Moisture Sensor Bridge, Animal Registration & Nutrition Analysis, Create Feed Mixture, Feeding Schedule, Cost Calculator, Feed Reports (with PDF download), Inventory Management, and Feed History.
- `src/utils/pdfReport.ts` — Client-side PDF export (`jspdf` + `jspdf-autotable`) for individual and combined herd reports.
- `tests/verify_farmfeed.ts` — Automated calculation and LP optimization test suite.

## Setup & Development

1. Install dependencies:
   ```bash
   npm install
   ```
2. Run development server (Express + Vite on port 3000):
   ```bash
   npm run dev
   ```
3. Run typecheck & automated math/optimizer tests:
   ```bash
   npm run lint
   npx tsx tests/verify_farmfeed.ts
   ```

## Production Build & Deployment

1. Build the client bundle:
   ```bash
   npm run build
   ```
2. Start the production server (`NODE_ENV=production`):
   ```bash
   NODE_ENV=production npm start
   ```
3. Optional environment variables:
   - `PORT` (defaults to `3000`)
   - `DISABLE_DEMO_MODE=true` (set in production if you wish to disable the Demo Mode shortcut)
