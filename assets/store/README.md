# Chrome Web Store assets

These are rendered from the real extension components (popup, return prompt, notification, dashboard, settings) with sample data on a fixed clock: Friday, November 13, 2026, 4:10 PM, US Eastern. To regenerate them after a UI change:

```bash
npm run store-assets
```

The source page is `src/store-assets/main.tsx` and the renderer is `scripts/store-assets.mjs`. The renderer needs Playwright with Chromium.

## What to upload where

| Store dashboard field | File | Size |
|---|---|---|
| Store icon | `icon/store-icon-128x128.png` | 128 × 128, 96 × 96 artwork with 16 px transparent padding |
| Screenshot 1: the popup | `screenshots/light/screenshot-1-popup-1280x800.png` | 1280 × 800 |
| Screenshot 2: idle and return | `screenshots/light/screenshot-2-idle-1280x800.png` | 1280 × 800 |
| Screenshot 3: dashboard overview | `screenshots/light/screenshot-3-dashboard-1280x800.png` | 1280 × 800 |
| Screenshot 4: entries | `screenshots/light/screenshot-4-entries-1280x800.png` | 1280 × 800 |
| Screenshot 5: privacy and settings | `screenshots/light/screenshot-5-privacy-1280x800.png` | 1280 × 800 |
| Small promo tile | `promo/promo-small-440x280.png` | 440 × 280 |
| Marquee promo tile (optional) | `promo/promo-marquee-1400x560.png` | 1400 × 560 |

`screenshots/dark/` has the same five in dark mode. The store accepts at most five screenshots, so use the light set and keep the dark one for the landing page, social posts or a later swap. All files are 24-bit PNG with no alpha, except the icon, which needs transparency.

## Sample data

The data uses fictional clients and realistic tasks, defined in `src/mock/seed.ts`:

| Project | Tasks |
|---|---|
| Northwind Clinic portal | Appointment booking flow, API integration, QA pass, Client call |
| Halden Coffee Shopify | Theme build, Product import, Checkout fixes |
| Ledgerly (own product) | Onboarding redesign, Billing bug, Changelog |
| Brightline Legal intake | Discovery workshop, Form logic, Scope doc |
| Sales & proposals | Proposal: Fernhill, Discovery calls, Pricing sheet |
| Agency ops | Invoicing, Hiring, Weekly planning |

The seed generates three weeks of workdays with switches, lunch breaks and idle gaps, from a fixed random seed, so every render is identical. None of these names refer to real companies.
