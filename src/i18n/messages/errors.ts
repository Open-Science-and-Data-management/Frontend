import type { Text } from "./text";

/**
 * Failures the app words itself (not the server): by their code, and the
 * plan, task, sign-in, chat and AI actions that failed, and notices
 * from stores with no screen to answer to. The English is what the app has said so far.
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

  // A spent AI budget, under the title of what couldn't be done.
  "error.quotaSpentUntil": {
    th: "คุณใช้งบ AI หมดแล้ว งบจะรีเซ็ตวันที่ {date} ระหว่างนี้คุณยังแก้ไขเองได้",
    en: "You've used your AI budget. It resets on {date}. You can keep editing by hand meanwhile.",
  },
  "error.quotaSpent": {
    th: "คุณใช้งบ AI หมดแล้ว คุณยังแก้ไขเองได้",
    en: "You've used your AI budget. You can keep editing by hand.",
  },

  // Analyzing a proposal stopped before there was a plan, by its code.
  "analyze.not_saved": {
    th: "การแก้ไขของคุณยังไม่ได้บันทึก จึงไม่ได้ร่างแผนใหม่",
    en: "Your changes weren't saved, so the plan wasn't redrafted.",
  },
  "analyze.closed": {
    th: "แผนถูกปิดไปแล้ว จึงไม่ได้ร่างใหม่",
    en: "The plan was closed, so it wasn't redrafted.",
  },
  "analyze.no_plan": {
    th: "การวิเคราะห์ไม่ได้สร้างแผนขึ้นมา",
    en: "The analysis didn't produce a plan.",
  },

  // A file that couldn't be uploaded (the toast's title).
  "fileAction.uploadFailed": {
    th: "อัปโหลดไม่สำเร็จ",
    en: "Upload failed",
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

  // A task action that failed (the toast's title; the reason goes under it).
  "taskAction.createFailed": {
    th: "สร้างงานไม่สำเร็จ",
    en: "The task wasn't created",
  },
  "taskAction.generatedSaveFailed": {
    th: "บันทึกงานไม่สำเร็จ",
    en: "The tasks weren't saved",
  },
  "taskAction.updateFailed": {
    th: "อัปเดตงานไม่สำเร็จ",
    en: "The task wasn't updated",
  },
  "taskAction.stepAddFailed": {
    th: "เพิ่มขั้นตอนไม่สำเร็จ",
    en: "The step wasn't added",
  },
  "taskAction.stepRenameFailed": {
    th: "เปลี่ยนชื่อขั้นตอนไม่สำเร็จ",
    en: "The step wasn't renamed",
  },
  "taskAction.stepUpdateFailed": {
    th: "อัปเดตขั้นตอนไม่สำเร็จ",
    en: "The step wasn't updated",
  },
  "taskAction.stepRemoveFailed": {
    th: "ลบขั้นตอนไม่สำเร็จ",
    en: "The step wasn't removed",
  },
  "taskAction.stepsSaveFailed": {
    th: "บันทึกขั้นตอนไม่สำเร็จ",
    en: "The steps weren't saved",
  },
  "taskAction.evidenceAttachFailed": {
    th: "แนบหลักฐานไม่สำเร็จ",
    en: "The evidence wasn't attached",
  },
  "taskAction.evidenceRemoveFailed": {
    th: "นำหลักฐานออกไม่สำเร็จ",
    en: "The evidence wasn't removed",
  },
  "taskAction.closeFailed": {
    th: "ปิดงานไม่สำเร็จ",
    en: "The task wasn't closed",
  },
  "taskAction.reopenFailed": {
    th: "เปิดงานอีกครั้งไม่สำเร็จ",
    en: "The task wasn't reopened",
  },
  "taskAction.cancelFailed": {
    th: "ยกเลิกงานไม่สำเร็จ",
    en: "The task wasn't cancelled",
  },
  "taskAction.hasRecordedWork": {
    th: "งานนี้มีงานที่บันทึกไว้แล้ว",
    en: "This task has recorded work",
  },
  "taskAction.deleteFailed": {
    th: "ลบงานไม่สำเร็จ",
    en: "The task wasn't deleted",
  },
  "taskAction.offersLoadFailed": {
    th: "โหลดงานที่จะเปิดอีกครั้งไม่สำเร็จ",
    en: "Couldn't load tasks to reopen",
  },
  "taskAction.offerReopenFailed": {
    th: "เปิดงานอีกครั้งไม่สำเร็จ",
    en: "The tasks weren't reopened",
  },
  "taskAction.offerDismissFailed": {
    th: "ปิดข้อเสนอนี้ไม่สำเร็จ",
    en: "Couldn't dismiss it",
  },

  // Signing in or up, refused (shown on the form).
  "auth.badSignIn": {
    th: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง",
    en: "Username or password is incorrect.",
  },
  "auth.usernameTaken": {
    th: "ชื่อผู้ใช้นี้มีผู้ใช้แล้ว",
    en: "That username is already taken.",
  },
  "auth.emailTaken": {
    th: "มีบัญชีที่ใช้อีเมลนี้อยู่แล้ว",
    en: "An account with this email already exists.",
  },
  "auth.failed": {
    th: "เกิดข้อผิดพลาด โปรดลองอีกครั้ง",
    en: "Something went wrong. Please try again.",
  },

  // Accepting all of a chat message's changes: those that weren't applied.
  "chatAction.notAppliedOne": {
    th: "{count} รายการไม่ได้นำไปใช้",
    en: "{count} change not applied",
  },
  "chatAction.notAppliedOther": {
    th: "{count} รายการไม่ได้นำไปใช้",
    en: "{count} changes not applied",
  },
  "chatAction.notAppliedBody": {
    th: "แผนเปลี่ยนไปแล้วหลังจากที่เสนอการแก้ไขเหล่านี้",
    en: "The plan moved on since they were suggested.",
  },

  // The AI thread's own requests, failed.
  "aiThread.loadFailed": {
    th: "โหลดประวัติ AI ไม่สำเร็จ",
    en: "Couldn't load the AI history",
  },
  "aiThread.loadEarlierFailed": {
    th: "โหลดรายการก่อนหน้าไม่สำเร็จ",
    en: "Couldn't load earlier entries",
  },
  "aiThread.decideFailed": {
    th: "บันทึกการตัดสินใจของคุณไม่สำเร็จ",
    en: "Couldn't save your decision",
  },
  "aiThread.moveFailed": {
    th: "ย้ายบทสนทนาไม่สำเร็จ",
    en: "Couldn't move the conversation",
  },
  "aiThread.clearFailed": {
    th: "ล้างบทสนทนาไม่สำเร็จ",
    en: "Couldn't clear the conversation",
  },

  // An AI call: stopped, its button, and what failed (named by its caller).
  "aiAction.stopped": { th: "หยุดแล้ว", en: "Stopped" },
  "aiAction.tryAgain": { th: "ลองอีกครั้ง", en: "Try again" },
  "aiAction.draftChangesFailed": {
    th: "ร่างการแก้ไขไม่สำเร็จ",
    en: "Couldn't draft the changes",
  },

  // Edits kept from a session that ended, put back.
  "planNotice.recoveredTitle": {
    th: "กู้คืนการแก้ไขที่ยังไม่ได้บันทึกแล้ว",
    en: "Unsaved changes recovered",
  },
  "planNotice.recoveredBody": {
    th: "การแก้ไขที่คุณทำไว้ก่อนเซสชันสิ้นสุดกลับมาแล้ว และกำลังบันทึก",
    en: "Changes you made before your session ended are back, and are being saved.",
  },
} satisfies Record<string, Text>;
