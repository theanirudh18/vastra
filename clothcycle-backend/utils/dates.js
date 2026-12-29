const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const kolkataFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function getKolkataToday(now = new Date()) {
  const parts = kolkataFormatter.formatToParts(now);
  const year = parts.find((p) => p.type === "year")?.value;
  const month = parts.find((p) => p.type === "month")?.value;
  const day = parts.find((p) => p.type === "day")?.value;
  return `${year}-${month}-${day}`;
}

export function isValidIsoDate(value) {
  if (typeof value !== "string" || !ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const check = new Date(Date.UTC(y, m - 1, d));
  return (
    check.getUTCFullYear() === y &&
    check.getUTCMonth() === m - 1 &&
    check.getUTCDate() === d
  );
}

export function isTodayOrFutureInKolkata(dateStr, now = new Date()) {
  if (!isValidIsoDate(dateStr)) return false;
  return dateStr >= getKolkataToday(now);
}

/**
 * Returns the Unix epoch seconds for 00:00:00 IST of the given instant's day.
 * Safe to compare directly against MySQL UNIX_TIMESTAMP(TIMESTAMP_col) regardless of server TZ.
 */
export function getKolkataDayStartEpochSeconds(now = new Date()) {
  const todayIst = getKolkataToday(now);
  return Math.floor(Date.parse(`${todayIst}T00:00:00+05:30`) / 1000);
}
