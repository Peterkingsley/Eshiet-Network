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

The landing layout follows the supplied SpeedNumx screenshots and
https://www.speednumx.com/: slim navigation, split wallet/dashboard hero,
four benefits, a benefits card group, product grid, orange use-case band,
native FAQ disclosure and navy footer. Eshiet-specific plan cards show current
catalogue pricing and device allowances. Text describes Eshiet's own wallet,
coupon and Wi-Fi-location flow. Dashboard illustrations are HTML/CSS previews,
not screenshots of real account data. No SpeedNumx brand assets are used.

Shared screen styles live in main.css, account.css and product-ui.css.
The public page uses landing.css and Home in src/home.tsx. Account layout and
payment/coupon logic are preserved. Responsive checks cover 320, 390, 768 and
1440px, keyboard navigation, colour contrast and the absence of gradients.
