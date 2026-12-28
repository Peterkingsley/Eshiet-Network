import { isIPv4 } from "node:net";

// This probe observes the route to ipify, not necessarily the route to Kora.
// It never sends application credentials or changes payment verification.
export async function logOutboundIp() {
  try {
    const response = await fetch("https://api.ipify.org", {
      redirect: "error",
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) throw Error("IP probe failed");
    const ip = (await response.text()).trim();
    if (!isIPv4(ip)) throw Error("Invalid IP probe response");
    const octets = ip.split(".").map(Number);
    const block = `${octets.slice(0, 3).join(".")}.${Math.floor(octets[3] / 16) * 16}/28`;
    console.info(
      `[network] Observed outbound IPv4: ${ip}; candidate allowlist block: ${block}; destination: ipify (Kora route may differ)`,
    );
  } catch {
    console.warn("[network] Outbound IPv4 probe unavailable; payment checks remain unchanged");
  }
}
