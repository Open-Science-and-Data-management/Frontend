import type { Text } from "./text";

/**
 * The AI token meter (components/ui/quota-indicator.tsx) and the token count
 * wherever it's shown (quotaStore's formatTokensLeft). English is word for
 * word what it said before.
 */
export const quotaMessages = {
  "quota.loading": { th: "กำลังโหลดงบโทเคน AI…", en: "Loading AI budget…" },
  "quota.unavailable": {
    th: "ดูงบโทเคน AI ไม่ได้ในขณะนี้",
    en: "AI budget unavailable",
  },
  "quota.unlimited": { th: "ไม่จำกัด", en: "Unlimited" },
  "quota.unlimitedTokens": {
    th: "โทเคน AI ไม่จำกัด",
    en: "Unlimited AI tokens",
  },
  "quota.tokensLeft": { th: "เหลือ {left} โทเคน", en: "{left} tokens left" },
  "quota.left": { th: "เหลือ {left}", en: "{left} left" },
  "quota.noneLeft": { th: "โทเคนหมดแล้ว", en: "No tokens left" },
  "quota.meter": { th: "โควตาโทเคน AI", en: "AI token quota" },
  "quota.usedNoLimit": {
    th: "ใช้ไป {used} โทเคน · บัญชีนี้ไม่จำกัดโทเคน",
    en: "{used} tokens used · no limit on this account",
  },
  "quota.usedOf": {
    th: "ใช้ไป {used} จาก {limit} โทเคน",
    en: "{used} of {limit} tokens used",
  },
  "quota.usedOfResets": {
    th: "ใช้ไป {used} จาก {limit} โทเคน · เริ่มนับใหม่ {date}",
    en: "{used} of {limit} tokens used · resets {date}",
  },
  "quota.spent": {
    th: "ใช้ไป {spent} โทเคน เหลือ {left}",
    en: "{spent} tokens used, {left} left",
  },
} satisfies Record<string, Text>;
