# Eshiet Network UI palette and landing layout

Owner-approved palette (28 December 2026):

| Colour | Hex | Role |
|---|---|---|
| Orange | #FF6B00 | Primary buttons, wallet card, selected actions and use-case section |
| Midnight blue | #101828 | Primary text, action icon tiles, preview wallet and footer |
| Cream | #FFF4E8 | Hero background, warm highlights and contrast text |
| White | #FFFFFF | App and public-page canvas, cards and text on dark surfaces |

The app background is solid white (#FFFFFF), including authentication, account,
payment and staff screens. Use navy primary text, slate secondary text, light
borders and cream highlights. Keep the wallet balance card solid orange.

Supporting shades derive from navy and orange for muted text, borders and
status surfaces. Use navy text on solid orange controls for contrast. All
backgrounds are flat colours; no gradients. The previous violet/lime palette
and the previous landing-page mint/forest palette are retired.

The landing page uses a straightforward internet-provider layout, as requested
by the owner: concise service information, daily/weekly/monthly pricing,
availability guidance, practical connection instructions, FAQs and a compact
white footer. Headings explain the service rather than using slogans. There
are no floating device illustrations, decorative diagrams, oversized brand
wordmarks, use-case tabs or numbered editorial sections. Orange identifies
primary actions and the plan-card border; navy is used for primary text.
Cream is limited to service and availability information. The canvas is white.

Plan prices and device allowances come from the catalogue. Copy states that
access is through Eshiet Wi-Fi locations, with one coupon per purchase and one
or two devices according to the chosen plan. Coverage, speed guarantees and
customer counts must not be invented. The FAQ explains when validity starts.

Shared screen styles live in main.css, account.css and product-ui.css.
The public page uses landing.css and Home in src/home.tsx. Account layout and
payment/coupon logic are preserved. Responsive checks cover 320, 390, 768 and
1440px, keyboard navigation, colour contrast and the absence of gradients.
