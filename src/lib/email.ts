
/** List order breaks ties when a prefix matches several domains. */
const KNOWN_DOMAINS = [
  "gmail.com",
  "hotmail.com",
  "outlook.com",
  "yahoo.com.br",
  "yahoo.com",
  "icloud.com",
  "live.com",
  "uol.com.br",
  "bol.com.br",
  "terra.com.br",
] as const;

const TEMP_DOMAINS = [
  "mailinator.com",
  "10minutemail.com",
  "yopmail.com",
  "guerrillamail.com",
  "tempmail.com",
  "temp-mail.org",
  "trashmail.com",
  "sharklasers.com",
  "getnada.com",
  "dispostable.com",
] as const;

export const isEmailFormatValid = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

export function isTempEmail(v: string): boolean {
  const domain = v.trim().toLowerCase().split("@")[1] ?? "";
  return TEMP_DOMAINS.some((t) => domain === t || domain.endsWith(`.${t}`));
}

function levenshtein(a: string, b: string): number {
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cur = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = cur;
    }
  }
  return prev[b.length];
}

export function suggestEmail(v: string): string | null {
  const raw = v.trim().toLowerCase();
  const at = raw.indexOf("@");
  if (at <= 0 || raw.indexOf("@", at + 1) !== -1) return null;
  const local = raw.slice(0, at);
  const domain = raw.slice(at + 1);
  if (!domain || (KNOWN_DOMAINS as readonly string[]).includes(domain)) return null;

  const prefix = KNOWN_DOMAINS.find((d) => d.startsWith(domain));
  if (prefix) return `${local}@${prefix}`;

  // Only suggest typo corrections for domains that look complete.
  if (domain.length < 5 || !domain.includes(".")) return null;
  let best: string | null = null;
  let bestDist = 3;
  for (const d of KNOWN_DOMAINS) {
    const dist = levenshtein(domain, d);
    if (dist < bestDist) {
      bestDist = dist;
      best = d;
    }
  }
  return best ? `${local}@${best}` : null;
}
