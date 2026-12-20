import type { Text } from "./text";

/**
 * The settings page: profile, appearance, notifications, and the profile's
 * checks (the schema names these by key). English is word for word what
 * the page said before.
 */
export const settingsMessages = {
  "settings.pageTitle": {
    th: "การตั้งค่า | DMP-Researcher",
    en: "Settings | DMP-Researcher",
  },
  "settings.heading": { th: "การตั้งค่า", en: "Settings" },

  // Profile
  "settings.profile": { th: "โปรไฟล์", en: "Profile" },
  "settings.editProfile": { th: "แก้ไขโปรไฟล์", en: "Edit profile" },
  "settings.field.title": { th: "คำนำหน้า", en: "Title" },
  "settings.field.name": { th: "ชื่อ", en: "Name" },
  "settings.field.surname": { th: "นามสกุล", en: "Surname" },
  "settings.field.email": { th: "อีเมล", en: "Email" },
  "settings.notSet": { th: "ยังไม่ได้ระบุ", en: "Not set" },
  "settings.saveChanges": { th: "บันทึกการเปลี่ยนแปลง", en: "Save changes" },
  "settings.cancel": { th: "ยกเลิก", en: "Cancel" },
  "settings.profileSaved": { th: "บันทึกโปรไฟล์แล้ว", en: "Profile saved" },
  "settings.profileNotSaved": {
    th: "บันทึกโปรไฟล์ไม่สำเร็จ",
    en: "Profile not saved",
  },
  "settings.emailTaken": {
    th: "มีบัญชีอื่นใช้อีเมลนี้อยู่แล้ว",
    en: "Another account already uses this email.",
  },
  "settings.check.nameRequired": {
    th: "กรุณากรอกชื่อ",
    en: "Name is required",
  },
  "settings.check.surnameRequired": {
    th: "กรุณากรอกนามสกุล",
    en: "Surname is required",
  },

  // Appearance
  "settings.appearance": { th: "การแสดงผล", en: "Appearance" },
  "settings.theme": { th: "ธีม", en: "Theme" },
  "settings.themeNote": {
    th: "เลือกรูปแบบการแสดงผลของ DMP-Researcher บนอุปกรณ์นี้",
    en: "Choose how DMP-Researcher looks on this device.",
  },
  "settings.theme.light": { th: "สว่าง", en: "Light" },
  "settings.theme.dark": { th: "มืด", en: "Dark" },
  "settings.theme.system": { th: "ตามระบบ", en: "System" },

  // Notifications
  "settings.notifications": { th: "การแจ้งเตือน", en: "Notifications" },
  "settings.emailOnDecision": {
    th: "ส่งอีเมลถึงฉันเมื่อคณะกรรมการมีมติ",
    en: "Email me when a committee makes a decision",
  },
  "settings.emailOnDecisionNote": {
    th: "ยังไม่พร้อมใช้งาน มติจะแสดงที่หน้าการแจ้งเตือน",
    en: "Not available yet. Decisions show up here in Notifications.",
  },
  "settings.emailSwitch": {
    th: "การแจ้งเตือนทางอีเมล (ยังไม่พร้อมใช้งาน)",
    en: "Email notifications (not available yet)",
  },
} satisfies Record<string, Text>;
