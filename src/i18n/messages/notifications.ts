import type { Text } from "./text";

/**
 * The notifications page, and the app's frame around every page (its data,
 * a page loading, not found, the admin's start page). English is word for
 * word what it said before. A notification's own title and message aren't
 * here: the server writes them, in Thai, and they are shown as they come.
 */
export const notificationMessages = {
  "notifications.pageTitle": {
    th: "การแจ้งเตือน | DMP-Researcher",
    en: "Notifications | DMP-Researcher",
  },
  "notifications.title": { th: "การแจ้งเตือน", en: "Notifications" },
  "notifications.unreadOf": {
    th: "ยังไม่อ่าน {unread} จาก {total} รายการ",
    en: "{unread} unread of {total}",
  },
  "notifications.allReadOne": {
    th: "การแจ้งเตือน {total} รายการ อ่านแล้วทั้งหมด",
    en: "{total} notification, all read",
  },
  "notifications.allReadOther": {
    th: "การแจ้งเตือน {total} รายการ อ่านแล้วทั้งหมด",
    en: "{total} notifications, all read",
  },
  "notifications.markAllRead": {
    th: "ทำเครื่องหมายว่าอ่านแล้วทั้งหมด",
    en: "Mark all read",
  },
  "notifications.clearAll": { th: "ล้างทั้งหมด", en: "Clear all" },
  "notifications.loading": {
    th: "กำลังโหลดการแจ้งเตือน…",
    en: "Loading notifications…",
  },
  "notifications.loadFailed": {
    th: "โหลดการแจ้งเตือนไม่สำเร็จ",
    en: "Couldn't load notifications",
  },
  "notifications.loadFailedBody": {
    th: "ตรวจสอบการเชื่อมต่อ แล้วลองอีกครั้ง",
    en: "Check your connection, then try again.",
  },
  "notifications.tryAgain": { th: "ลองอีกครั้ง", en: "Try again" },
  "notifications.empty": {
    th: "ยังไม่มีการแจ้งเตือน",
    en: "No notifications yet",
  },
  "notifications.emptyBody": {
    th: "คุณจะเห็นความคืบหน้าที่นี่เมื่อคณะกรรมการพิจารณาแผน หรือเมื่อ AI ร่างแผนเสร็จ",
    en: "You'll see updates here when your committee reviews a plan, or when AI finishes drafting one.",
  },
  "notifications.unread": { th: "ยังไม่อ่าน", en: "Unread" },
  "notifications.rdmSyncFailed": {
    th: "ส่งแผนไป GakuNin RDM ไม่สำเร็จ",
    en: "Couldn't send a plan to GakuNin RDM",
  },
  "notifications.dismiss": { th: "ลบ {title}", en: "Dismiss {title}" },
  "notifications.clear.title": {
    th: "ล้างการแจ้งเตือนทั้งหมด?",
    en: "Clear all notifications?",
  },
  "notifications.clear.body": {
    th: "การแจ้งเตือนจะถูกลบและกู้คืนไม่ได้",
    en: "They're deleted and can't be restored.",
  },
  "notifications.clear.keep": { th: "เก็บไว้", en: "Keep" },
  "notifications.markFailed": {
    th: "ทำเครื่องหมายว่าอ่านแล้วไม่สำเร็จ",
    en: "Couldn't mark them read",
  },
  "notifications.removeFailed": {
    th: "ลบการแจ้งเตือนไม่สำเร็จ",
    en: "Couldn't delete it",
  },
  "notifications.clearFailed": {
    th: "ล้างการแจ้งเตือนไม่สำเร็จ",
    en: "Couldn't clear them",
  },

  // The app's frame
  "frame.loadFailed": {
    th: "โหลดข้อมูลของคุณไม่สำเร็จ",
    en: "Couldn't load your data",
  },
  "frame.tryAgain": { th: "ลองอีกครั้ง", en: "Try again" },
  "frame.loading": { th: "กำลังโหลด...", en: "Loading..." },
  "frame.notFound": { th: "ไม่พบหน้านี้", en: "Page not found" },
  "frame.adminBody": {
    th: "การจัดการผู้ใช้ สมาชิกโครงการ และโควตา AI จะมาในระยะถัดไป บัญชีผู้ดูแลระบบเปิดแผนไม่ได้ เพราะแผนเป็นของนักวิจัยและคณะกรรมการ",
    en: "Managing users, project members and AI quotas is coming in a later phase. Admin accounts don’t open plans: those are for their researchers and the committee.",
  },
} satisfies Record<string, Text>;
