// Four calendar days in West Africa Time. No rolling extension on repeat claims.
export const promoStart = Date.parse("2027-01-02T00:00:00+01:00");
export const promoEnd = Date.parse("2027-01-06T00:00:00+01:00");
export const promoMbps = 9;

export function promoActive(now = Date.now()) {
  return now >= promoStart && now < promoEnd;
}
