# Eshiet Network UI reference

The latest Product Screens direction supersedes the older navy/teal exports in `ui-reference/`.

## Colour and layout

Use black `#000000`, violet `#7D39EB`, lime `#C6FF33` and white `#FFFFFF`. Surfaces use neutral black and violet tints. Do not use gradients. Tokens live in `public/main.css`; shared account layouts are in `public/account.css`; wallet, purchase, funding and receipt layouts are in `public/product-ui.css`.

Use consistent 20–24 px mobile gutters, readable labels, clear keyboard focus and rounded cards. Mobile navigation is Home, Marketplace, Profile and Order. Desktop uses the same information hierarchy with a persistent sidebar. Account initials stand in for profile photos. Device status bars in design exports are presentation framing, not web content.

The wallet has a solid violet balance card and four actions: Fund, Request (data), Plans and Coupon. Transactions follow beneath it. Do not restore the spending card or access shortcuts. Marketplace shows Coming soon; shopping, cart and checkout are paused.

## Implemented routes

| Area | Routes |
| --- | --- |
| Welcome and authentication | `/`, `/register`, `/verify-email`, `/resend-verification`, `/login`, `/forgot-password`, `/reset-password` |
| Wallet and funding | `/dashboard`, `/wallet`, `/payments/:reference` |
| Transactions and receipts | `/history`, `/transactions/:id` |
| Unlimited data | `/buy`, `/plans/:id`, `/buy/confirm`, `/orders`, `/orders/:id` |
| Coupons and connections | `/coupons`, `/portal`, `/devices`, `/devices/:id` |
| Subscriptions | `/subscriptions`, `/subscriptions/:id` |
| Account and help | `/profile`, `/settings`, `/settings/security`, `/logout`, `/notifications`, `/request-data`, `/help`, `/support`, `/support/:id`, `/terms` |
| Marketplace | `/marketplace` — Coming soon only |
| Staff | `/admin`, with `view=support`, `customers`, `operations`, `coupons`, `settings`, `payments`, `exceptions`, `plans`, `audit` or `sites`; `/admin/preview/:id` |

## Public landing page

The landing page follows the user's supplied green-and-cream reference: centered hero, floating phone and photo cards, a light feature section with keyboard-accessible tabs, and horizontally scrollable lifestyle cards. These styles live in `public/landing.css` and load only on `/`. Account screens retain the black/violet/lime palette. The reference is stored as a presentation asset; interface text and product illustrations are rendered in HTML.

## Product behaviour

Display actual account balances, plan prices, transactions and status. Daily is ₦700 for 24 hours and one device coupon; Weekly is ₦3,500 for seven days and two coupons; Monthly is ₦10,000 for 30 days and two coupons. Plan values come from the database, not client constants.

Funding is a three-stage flow: enter an amount, complete provider payment, then see verified success. Wallet funding credits the chosen amount; it does not buy or renew a plan. The local payment simulator is explicitly labelled. Kora uses hosted checkout, which supplies available payment methods and any actual bank details. Do not invent bank accounts or expiry timers.

Plan purchase shows the charge and resulting wallet balance before payment, then an order success screen with the issued coupons. Claiming requires a selected gateway and confirmation on the current device. Each coupon is bound to one device; weekly/monthly second coupons can be gifted. An active or suspended subscription blocks renewal until expiry. Preserve gateway simulation labels until a live adapter is configured.

Transaction receipts use the owned ledger and its running balance; they provide sharing and print/save-as-PDF. Support requests and replies are persisted. Notifications reflect actual payment and support events. Data requests prepare a user-shared message; they do not automatically debit another wallet or send a message.

## Verification

Use Node.js 24+, `npm run build`, `npm run lint`, `npm test`, and `npm run browser`. Tests require an isolated local PostgreSQL database and local/mock mode; the runner creates and drops a temporary database. Email delivery is disabled during tests. `CHROMIUM_PATH` can point at an installed Chrome executable. `CAPTURE=1` saves mobile and selected desktop screenshots under ignored `test-results/`.
