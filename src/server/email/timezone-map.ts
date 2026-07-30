/**
 * Map common timezone abbreviations and names to IANA timezone identifiers.
 * JavaScript's toLocaleString() requires IANA names, not abbreviations.
 */

const TIMEZONE_MAP: Record<string, string> = {
  // Common abbreviations
  IST: "Asia/Kolkata",
  PST: "America/Los_Angeles",
  EST: "America/New_York",
  CST: "America/Chicago",
  MST: "America/Denver",
  GMT: "UTC",
  BST: "Europe/London",
  CET: "Europe/Paris",
  IST: "Asia/Kolkata",
  JST: "Asia/Tokyo",
  AEST: "Australia/Sydney",
  AEDT: "Australia/Sydney",
  // Common region names (already valid IANA)
  UTC: "UTC",
  "Asia/Kolkata": "Asia/Kolkata",
  "America/New_York": "America/New_York",
  "America/Los_Angeles": "America/Los_Angeles",
  "Europe/London": "Europe/London",
  "Europe/Paris": "Europe/Paris",
  "Asia/Tokyo": "Asia/Tokyo",
  "Australia/Sydney": "Australia/Sydney",
};

export function normalizeTimezone(timezone: string | undefined): string {
  if (!timezone) return "UTC";

  const mapped = TIMEZONE_MAP[timezone.toUpperCase()];
  if (mapped) return mapped;

  // Try as-is in case it's already a valid IANA name
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone });
    return timezone;
  } catch {
    console.warn(`[Timezone] Unknown timezone: ${timezone}, using UTC`);
    return "UTC";
  }
}
