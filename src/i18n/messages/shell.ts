import type { Text } from "./text";

/** The app shell: navbar, sidebar, account menu, people and account names. */
export const shellMessages = {
  // Dialogs: the close button (×) of the confirm dialog
  "dialog.close": { th: "ปิด", en: "Close" },
  // ...and its buttons, when the caller doesn't name them
  "dialog.confirm": { th: "ยืนยัน", en: "Confirm" },
  "dialog.cancel": { th: "ยกเลิก", en: "Cancel" },
  "dialog.discard": { th: "ทิ้ง", en: "Discard" },
  "dialog.keep": { th: "เก็บไว้", en: "Keep" },
  "toast.dismiss": { th: "ปิดการแจ้งเตือน", en: "Dismiss notification" },
  "stepper.step": { th: "ขั้นตอนที่ {current} จาก {total}", en: "Step {current} of {total}" },
  "stepper.done": { th: "ครบทั้ง {total} ขั้นตอนแล้ว", en: "All {total} steps done" },

  // Shell: navbar, sidebar, account menu
  "meta.description": {
    th: "เขียนแผนจัดการข้อมูลวิจัยด้วยความช่วยเหลือจาก AI โดยมีคนตรวจและอนุมัติ",
    en: "AI-assisted Data Management Plan authoring, reviewed and approved by humans.",
  },
  "nav.home": { th: "หน้าแรก", en: "Home" },
  "nav.expandSidebar": { th: "ขยายแถบเมนู", en: "Expand sidebar" },
  "nav.collapseSidebar": { th: "ย่อแถบเมนู", en: "Collapse sidebar" },
  "nav.openMenu": { th: "เปิดเมนู", en: "Open menu" },
  "nav.closeMenu": { th: "ปิดเมนู", en: "Close menu" },
  "nav.menu": { th: "เมนู", en: "Menu" },
  "nav.workspaceNavigation": { th: "เมนูหลัก", en: "Workspace navigation" },
  "nav.section.workspace": { th: "พื้นที่ทำงาน", en: "Workspace" },
  "nav.section.general": { th: "ทั่วไป", en: "General" },
  "nav.section.review": { th: "การพิจารณา", en: "Review" },
  "nav.section.admin": { th: "ผู้ดูแลระบบ", en: "Admin" },
  "nav.dashboard": { th: "แดชบอร์ด", en: "Dashboard" },
  "nav.myTasks": { th: "งานของฉัน", en: "My Tasks" },
  "nav.notifications": { th: "การแจ้งเตือน", en: "Notifications" },
  "nav.myDmps": { th: "DMP ของฉัน", en: "My DMPs" },
  "nav.projects": { th: "โครงการ", en: "Projects" },
  "nav.settings": { th: "ตั้งค่า", en: "Settings" },
  "nav.help": { th: "คู่มือการใช้งาน", en: "Help & Guide" },
  "nav.reviewQueue": { th: "คิวพิจารณา", en: "Review queue" },
  "nav.badge.unread": { th: "ยังไม่อ่าน {count} รายการ", en: "{count} unread" },
  "nav.badge.waiting": { th: "รอพิจารณา {count} รายการ", en: "{count} waiting" },
  "nav.account": { th: "บัญชี: {name}, {role}", en: "Account: {name}, {role}" },
  "nav.profileSettings": { th: "โปรไฟล์และการตั้งค่า", en: "Profile & settings" },
  "nav.signOut": { th: "ออกจากระบบ", en: "Sign out" },
  "plan.loading": { th: "กำลังเปิดแผน…", en: "Opening the plan…" },
  "plan.notFound.title": { th: "ไม่พบแผนนี้", en: "This plan can't be found" },
  "plan.notFound.body": {
    th: "แผนนี้อาจถูกลบไปแล้ว หรือไม่ใช่แผนของบัญชีนี้ ตรวจลิงก์อีกครั้ง หรือเลือกจากรายการแผนของคุณ",
    en: "It may have been deleted, or it isn't one of this account's plans. Check the link, or pick it from your plans.",
  },
  "plan.forbidden.title": { th: "บัญชีนี้เปิดแผนไม่ได้", en: "This account can't open plans" },
  "plan.forbidden.body": {
    th: "บทบาทของบัญชีนี้ไม่มีสิทธิ์แก้ไขแผน",
    en: "Your role doesn't have access to edit plans.",
  },
  "plan.failed.title": { th: "เปิดแผนไม่สำเร็จ", en: "The plan didn't open" },
  "plan.failed.body": {
    th: "ติดต่อเซิร์ฟเวอร์ไม่ได้ ลองอีกครั้ง",
    en: "The server couldn't be reached. Try again.",
  },
  "plan.archived.title": { th: "แผนนี้ถูกเก็บถาวรแล้ว", en: "This plan is archived" },
  "plan.archived.body": {
    th: "นำแผนออกจากที่เก็บถาวรได้จากรายการแผนของคุณ แล้วจึงแก้ไขต่อ",
    en: "Unarchive it from your plans to work on it again.",
  },
  "plan.archived.unsaved": {
    th: "การแก้ไขที่ยังไม่บันทึกในแท็บนี้ยังเก็บไว้อยู่",
    en: "Unsaved changes in this tab are still kept.",
  },
  "plan.closed.title": { th: "ปิดแผนนี้แล้ว", en: "This plan is closed" },
  "plan.closed.body": {
    th: "แผนถูกปิดจากหน้านี้ เปิดใหม่ได้จากรายการแผนของคุณ",
    en: "It was closed from this screen. Open it again from your plans.",
  },
  "plan.toList": { th: "ไปที่แผนของฉัน", en: "Go to my plans" },
  "plan.retry": { th: "ลองอีกครั้ง", en: "Try again" },
  "nav.signOutUnsaved": {
    th: "การแก้ไขบางส่วนยังบันทึกไม่ได้ ออกจากระบบและทิ้งการแก้ไขเหล่านั้นหรือไม่",
    en: "Some changes couldn't be saved. Sign out anyway and discard them?",
  },
  "nav.toggleTheme": { th: "สลับโหมดสว่าง/มืด", en: "Toggle theme" },
  "nav.language": { th: "เปลี่ยนภาษา", en: "Change language" },

  // People and accounts
  "role.researcher": { th: "นักวิจัย", en: "Researcher" },
  "role.committee": { th: "กรรมการ", en: "Committee" },
  "role.chief": { th: "ประธานกรรมการ", en: "Chief" },
  "role.admin": { th: "ผู้ดูแลระบบ", en: "Admin" },
  "accountType.institutional": {
    th: "นักวิจัยในสังกัดสถาบัน",
    en: "Institutional researcher",
  },
  "accountType.citizen": { th: "นักวิจัยภาคประชาชน", en: "Citizen researcher" },
} satisfies Record<string, Text>;
