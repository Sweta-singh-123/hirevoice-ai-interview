const CHARSET = "ACDEFGHJKLMNPQRTUVWXY346789";

export function generateInterviewUid(year: number = new Date().getFullYear()): string {
  let suffix = "";
  for (let i = 0; i < 6; i += 1) {
    suffix += CHARSET[Math.floor(Math.random() * CHARSET.length)];
  }
  return `ENF-INT-${year}-${suffix}`;
}
