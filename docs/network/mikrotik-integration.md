# Network integration and pilot checklist

## Trust boundary

MTN uplink → MikroTik WAN → managed LAN / PoE → TP-Link EAP225-Outdoor bridge → phone. MikroTik owns DHCP, routing, access control and shaping on the customer network. The portal collects claims. Only an authenticated gateway can attest a network client and enforce a decision. A browser-supplied address, payment redirect or dashboard state is insufficient.

The gateway adapter must verify short-lived session context, authorize an entitlement, revoke it, query status and report health. Context carries a gateway identifier, site, opaque network identity, session nonce and expiry. Bind it to the intended session and verify issuer, signature and freshness server-side. Reject unknown or inactive sites. Store a keyed digest of normalized network identity. Never infer physical device identity from a MAC alone.

## Simulator contract

Use a sandbox-only issuer. Simulate successful and duplicate commands, denial, timeout, offline gateway, expired entitlement and reconnect. Persist an uncertain authorization as pending and retry with a stable key. Validate the binding and expiry again on each attempt. A claim must never represent verified real internet access.

## Hardware gate

Prefer central RADIUS for multiple sites. Compare the authenticated HotSpot API on the actual RouterOS version. Use private transport for management and accounting. Do not expose router credentials or management interfaces to customers.

- [ ] Record router model, firmware, RouterOS version, physical ports, topology and rollback configuration. Isolate the pilot SSID and VLAN.
- [ ] Confirm the AP bridges clients to the intended gateway. Verify that a new phone has no general internet route before authentication.
- [ ] Test DNS, portal discovery, HTTPS/HSTS, captive assistants, hosted checkout and 3DS on Android and iOS. Document required pre-login destinations and a mobile-data fallback.
- [ ] Validate signed client context, RADIUS accounting, timeouts and disconnects on expiry, suspension and dispute. Test gateway outage, lost callbacks and stale authorization.
- [ ] Test Daily A, then B. Test Weekly and Monthly A+B, then C. Record reconnects, private-address rotation, identity changes and support handling.
- [ ] Measure throughput with one busy device, two saturated devices and one idle device. Measure both devices together across gateways. Document contention, latency, congestion and site policy. Independent per-device limits cannot demonstrate a shared cap.
- [ ] Test movement between access points and separate routed sites. Record reauthentication and session overlap. Obtain sign-off on limits, support procedures and pilot results before expansion.

No hardware results are implied by this checklist.

## Reproducing the simulator

In two separate browser profiles, use the demo login and connect from /portal. Select a site and submit the connect form. The server mints an opaque simulated identity and a signed five-minute context. Use the staff site settings to simulate timeout, denial or offline behavior. Restore online mode and retry from the original profile. Changing sites preserves the mock identity. Clearing it represents a changed device and requires support review. A successful simulation records a decision in PostgreSQL only.
