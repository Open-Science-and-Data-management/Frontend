import type { Text } from "./text";

/**
 * Failures the app words itself (not the server): by their code, and the
 * plan actions that failed. The English is what the app has said so far.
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

  // A plan action that failed (the toast's title; the reason goes under it).
  "planAction.unarchiveFailed": {
    th: "กู้คืนแผนไม่สำเร็จ",
    en: "Couldn't restore the plan",
  },
  "planAction.approveFailed": {
    th: "อนุมัติแผนไม่สำเร็จ",
    en: "The plan wasn't approved",
  },
  "planAction.returnFailed": {
    th: "ส่งแผนกลับไปแก้ไขไม่สำเร็จ",
    en: "The plan wasn't sent back",
  },
  "planAction.startFailed": {
    th: "เริ่มแผนใหม่ไม่สำเร็จ",
    en: "Couldn't start a new plan",
  },
  "planAction.leaveFailed": {
    th: "ออกจากแผนไม่สำเร็จ",
    en: "Couldn't leave the plan",
  },
} satisfies Record<string, Text>;
