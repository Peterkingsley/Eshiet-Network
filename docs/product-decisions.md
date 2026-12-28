# Eshiet Network • Product decisions

Source of truth is the approved Eshiet Network specification v1.3 and the engineering handoff. Sandbox proposals require owner review before launch.

## Approved launch rules

| Plan | Total | Stored kobo | Time from verified settlement | Coupon codes | Device slots | Aggregate maximum |
|---|---:|---:|---:|---:|---:|---:|
| Daily | ₦700 | 70000 | 24 hours | 1 | 1 | 9 Mbps |
| Weekly | ₦3,500 | 350000 | 168 hours | 1 | 2 | 9 Mbps |
| Monthly | ₦10,000 | 1000000 | 720 hours | 1 | 2 | 9 Mbps |

Owner-approved revision, 28 December 2026: generate one code per purchase in
the application database, with no gateway or MikroTik dependency. The same
code registers distinct devices up to its snapshotted limit. A repeat claim
from the same registered device reuses its slot. Only claiming requires trusted
device identity and network authorization. Existing legacy codes are preserved.

All plans have unlimited data. Throughput depends on capacity. One subscription shares a ceiling across all its devices and participating sites. Future price, speed, duration and coupon changes apply to new purchases. Capture the exact terms at checkout. Start the clock at verified payment even if the purchaser never claims a coupon. Renew only after expiry.

- Require name, phone, email and password, acceptance of terms and privacy notice, and email verification. Marketing is a separate, optional, revocable choice.
- Support direct Kora checkout and a prepaid NGN wallet funded through Kora. Only Eshiet purchases may consume funds. Exclude withdrawals, financial services and transfers. No standard voluntary refunds. Preserve escalation and statutory protections.
- Reveal full codes only in the purchaser's dashboard. Send no codes in email. A signed-in recipient can claim a gift from their own account on the intended device. Keep the device binding permanent. No self-service replacement.
- Allow permissioned staff to preview and confirm time extensions and free access with audit history and deduplication. Keep customer support separate from financial authority.
- Target Render and Resend. Keep marketplace, delivery and advertising outside the MVP. Only show a coming-soon destination.

## Proposed sandbox behavior

| Question | Reversible assumption | Impact |
|---|---|---|
| What counts as renewal? | One live purchased subscription per purchaser. A gift claim does not change the purchaser or extend time. | Recheck under lock at settlement. Flag overlapping paid orders for review. |
| What requires verification? | Allow profile and verification access before verification. Gate purchases, wallet funding and claims. | The local mail simulator must never expose reset links outside isolated development. |
| How does a dispute affect access? | Suspend disputed access for review. Record reversals separately. Freeze disputed wallet funds when a reversal would overdraw. | Preserve financial history and flag exceptions. |
| How should the simulator share bandwidth? | Allocate spare capacity to busy devices and divide equally when both saturate the link. | Illustrative until measured on hardware. |
| How should staff grant free time? | Preview eligible active subscriptions and extend expiry, including unused coupons. Require explicit cohort and duration. | New entitlements for expired accounts or future signups await separate rules. |
| How should branding work? | Owner approved Orange #FF6B00, Midnight Blue #101828, Cream #FFF4E8 and White #FFFFFF on 28 December 2026. Use flat colours across all screens. | Public page uses a straightforward internet-provider layout on white: service details, catalogue prices, coverage guidance and connection instructions. No slogans, decorative illustrations or gradients. See brand-ui.md. |

## Decisions to obtain

1. **Brand and operations.** Supply the official parent artwork, approved colors, domain, sending identity, support contact and coverage locations before publication.
2. **Finance.** Approve Kora methods, top-up minimum and maximum, fees and payer, dual-approval threshold, dormant balances, failed payments, chargebacks and erroneous funding. Keep live stored value disabled until Nigerian regulatory and provider review.
3. **Customer rights.** Confirm legal copy, statutory remedies, email notices, marketing language, retention and deletion procedure. Define lost-phone and randomized-address escalation without automatic reallocation.
4. **Promotions.** Confirm eligible populations, dates, renewal interaction, conflict handling and rollback authority. Review the proposed treatment of gifts and overlapping payments.
5. **Network.** Confirm congestion admission rules, fairness, site ceilings and cross-gateway enforcement with a measured pilot. Do not promise continuous roaming or a minimum speed.

## Sandbox configuration in this branch

- Top-up forms accept decimal naira. Limits, the flat fee and the adjustment approval threshold are configured in integer kobo. Unset fees simulate zero, and an unset threshold requires a second administrator for every exception. The input validation ceiling is a technical guard only. Hosted initialization currently requires whole naira.
- A payment dispute suspends its subscription or freezes its wallet. An administrator can release that specific hold after investigation. Provider reversals are distinct. Spent, reversed funding stays frozen for manual reconciliation.
- A free-time campaign extends active subscriptions, including unused coupons. A preview lasts ten minutes. No changes occur if it expires or the operator abandons it. Once confirmed there is no automatic clawback. Escalate corrections for an audited, owner-approved remedy. No new entitlement is granted to expired users.
- Sites can have a lower simulated speed ceiling. A device cookie is a test fixture only. A changed identity requires a support request and cannot automatically replace a device.
