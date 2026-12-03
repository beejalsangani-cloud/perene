// Catches common email typos at sign-up ("gmial.com", "yahoo.con") so customers
// don't lock themselves out of password resets. Returns the corrected address,
// or null when nothing looks wrong.

const DOMAINS = [
  "gmail.com", "yahoo.com", "icloud.com", "me.com", "mac.com", "hotmail.com",
  "outlook.com", "live.com", "msn.com", "aol.com", "comcast.net", "att.net",
  "verizon.net", "sbcglobal.net", "protonmail.com", "proton.me", "ymail.com",
  "googlemail.com", "hotmail.co.uk", "yahoo.co.uk",
];

const TLD_FIXES: Record<string, string> = {
  con: "com", cmo: "com", ocm: "com", vom: "com", xom: "com", comm: "com", coom: "com", cm: "com", om: "com",
  nte: "net", ner: "net", met: "net",
};

function distance(a: string, b: string): number {
  if (a === b) return 0;
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      // swapped letters ("gmial") count as one edit
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
      }
    }
  }
  return dp[a.length][b.length];
}

export function suggestEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  const at = email.lastIndexOf("@");
  if (at < 1 || at === email.length - 1) return null;
  const local = email.slice(0, at);
  let domain = email.slice(at + 1).replace(/\.+$/, "");
  if (DOMAINS.includes(domain)) return null;
  if (domain.replace(/\..*$/, "").length < 3) return null; // too short to guess

  // Fix the ending first ("gmail.con" → "gmail.com").
  const dot = domain.lastIndexOf(".");
  if (dot > 0) {
    const tld = domain.slice(dot + 1);
    if (TLD_FIXES[tld]) domain = `${domain.slice(0, dot)}.${TLD_FIXES[tld]}`;
  } else {
    // Missing ending entirely ("gmail") → try the closest known domain.
    domain = `${domain}.com`;
  }

  let best: string | null = null;
  let bestScore = Infinity;
  for (const d of DOMAINS) {
    const score = distance(domain, d);
    if (score < bestScore) {
      best = d;
      bestScore = score;
    }
  }
  // Only suggest close calls; unknown-but-real domains (work email) pass.
  const fixed = best && bestScore <= 2 ? best : domain;
  const suggestion = `${local}@${fixed}`;
  return suggestion !== email ? suggestion : null;
}
