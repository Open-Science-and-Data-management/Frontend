import type { Text } from "./text";

/**
 * The Help page. English is word for word what it said before; its steps
 * and questions come from the how-it-works pieces (messages/dashboard.ts).
 */
export const helpMessages = {
  "help.pageTitle": {
    th: "คู่มือการใช้งาน | DMP-Researcher",
    en: "Help & Guide | DMP-Researcher",
  },
  "help.newHere": {
    th: "เพิ่งเริ่มใช้ DMP-Researcher ใช่ไหม",
    en: "New to DMP-Researcher?",
  },
  "help.welcomeLink": { th: "ดูหน้าต้อนรับ", en: "See the welcome page" },
  "help.forOverview": { th: "เพื่อดูภาพรวม", en: "for an overview." },
} satisfies Record<string, Text>;
