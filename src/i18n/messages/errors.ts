import type { Text } from "./text";

/**
 * Failures the app words itself (not the server), by their code. The English
 * is what the app has said for them so far.
 */
export const errorMessages = {
  "error.unknown": { th: "โปรดลองอีกครั้ง", en: "Please try again." },
  "error.notSignedIn": {
    th: "เซสชันของคุณสิ้นสุดแล้ว โปรดเข้าสู่ระบบอีกครั้ง",
    en: "Your session has ended. Please sign in again.",
  },
  "error.network": {
    th: "ติดต่อเซิร์ฟเวอร์ไม่ได้ ตรวจสอบการเชื่อมต่อแล้วลองอีกครั้ง",
    en: "Couldn't reach the server. Check your connection and try again.",
  },
  "error.invalidResponse": {
    th: "เซิร์ฟเวอร์ส่งข้อมูลที่แอปอ่านไม่ได้",
    en: "The server sent a response the app couldn't read.",
  },
  "error.aiStopped": {
    th: "หยุดแล้ว โทเค็นที่ใช้ไปแล้วยังนับรวม",
    en: "Stopped. Tokens already used still count.",
  },
  "error.aiNetwork": {
    th: "ติดต่อบริการ AI ไม่ได้ ลองอีกครั้ง",
    en: "Couldn't reach the AI service. Try again.",
  },
} satisfies Record<string, Text>;
