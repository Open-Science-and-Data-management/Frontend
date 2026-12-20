import type { Text } from "./text";

/**
 * The committee's review queue and a plan's review page, with the change
 * list and version history they show. English is word for word what these
 * said before. The position a reviewer is recorded with is their own
 * words (sent with the decision), so its starting value is not here.
 */
export const reviewPageMessages = {
  // A plan's review page.
  "reviewPage.pageTitle": {
    th: "พิจารณา: {title} | DMP-Researcher",
    en: "Review: {title} | DMP-Researcher",
  },
  "reviewPage.loadingPlan": { th: "กำลังโหลดแผน…", en: "Loading the plan…" },
  "reviewPage.notFound": { th: "ไม่พบแผนนี้", en: "Plan not found" },
  "reviewPage.backToQueue": {
    th: "กลับไปที่คิวพิจารณา",
    en: "Back to the review queue",
  },
  "reviewPage.queue": { th: "คิวพิจารณา", en: "Review queue" },
  "reviewPage.submittedOn": { th: "ส่งเมื่อ {date}", en: "submitted {date}" },
  "reviewPage.version": { th: "ฉบับที่ {number}", en: "Version {number}" },
  "reviewPage.revisionOf": {
    th: "ฉบับแก้ไขของฉบับที่ {number}",
    en: "Revision of version {number}",
  },
  "reviewPage.firstSubmission": { th: "ส่งครั้งแรก", en: "First submission" },
  "reviewPage.whatChanged": {
    th: "สิ่งที่เปลี่ยนไปจากฉบับที่ {number}",
    en: "What changed since version {number}",
  },
  "reviewPage.staysInForce": {
    th: "ฉบับที่ {number} ยังมีผลบังคับใช้ และงานของฉบับนั้นยังดำเนินต่อไปจนกว่าคุณจะตัดสิน",
    en: "Version {number} stays in force, and its tasks keep running, until you decide.",
  },
  "reviewPage.showingInForce": {
    th: "แสดงฉบับที่ {number} ซึ่งเป็นฉบับที่มีผลบังคับใช้",
    en: "Showing version {number}, the one in force.",
  },
  "reviewPage.showingDraft": {
    th: "แสดงฉบับร่างปัจจุบันของนักวิจัย ซึ่งยังไม่ได้ส่ง",
    en: "Showing the researcher's current draft. It hasn't been submitted.",
  },
  "reviewPage.loadingContent": {
    th: "กำลังโหลดเนื้อหาของแผน…",
    en: "Loading the plan's content…",
  },
  "reviewPage.contentFailed": {
    th: "โหลดเนื้อหาของแผนไม่ได้ จึงยังตัดสินไม่ได้",
    en: "The plan's content couldn't be loaded, so it can't be decided on yet.",
  },
  "reviewPage.tryAgain": { th: "ลองอีกครั้ง", en: "Try again" },
  "reviewPage.yourDecision": { th: "การตัดสินของคุณ", en: "Your decision" },
  "reviewPage.recordedAs": {
    th: "บันทึกในนาม {name} ตำแหน่ง",
    en: "Recorded as {name}, position",
  },
  "reviewPage.recordedAsUnknown": {
    th: "บันทึกในนามผู้พิจารณาที่ไม่ทราบชื่อ ตำแหน่ง",
    en: "Recorded as an unknown reviewer, position",
  },
  "reviewPage.positionPlaceholder": {
    th: "เช่น ประธานคณะกรรมการ",
    en: "e.g. Committee chair",
  },
  "reviewPage.comments": {
    th: "ความเห็นถึงนักวิจัย",
    en: "Comments for the researcher",
  },
  "reviewPage.commentsPlaceholder": {
    th: "จำเป็นเมื่อส่งกลับ บอกว่าต้องแก้ไขอะไร",
    en: "Required when sending it back. Say what needs to change.",
  },
  "reviewPage.approveVersion": {
    th: "อนุมัติฉบับที่ {number}",
    en: "Approve version {number}",
  },
  "reviewPage.sendBack": { th: "ส่งกลับ", en: "Send back" },
  "reviewPage.addComment": {
    th: "เพิ่มความเห็นเพื่อส่งกลับ",
    en: "Add a comment to send it back.",
  },
  "reviewPage.noDecision": {
    th: "ไม่มีเรื่องรอตัดสิน",
    en: "No decision pending",
  },
  "reviewPage.noDecisionHint": {
    th: "ตอนนี้แผนนี้ไม่ได้รอคณะกรรมการพิจารณา",
    en: "This plan isn't waiting on the committee right now.",
  },
  "reviewPage.completeness": { th: "ความครบถ้วน", en: "Completeness" },
  "reviewPage.complete": {
    th: "กรอกช่องที่จำเป็นครบและถูกต้องทุกช่องแล้ว",
    en: "Every required field is filled in and valid.",
  },
  "reviewPage.incomplete.one": {
    th: "ยังไม่ครบ {count} รายการ:",
    en: "{count} item still incomplete:",
  },
  "reviewPage.incomplete.other": {
    th: "ยังไม่ครบ {count} รายการ:",
    en: "{count} items still incomplete:",
  },
  "reviewPage.versionHistory": { th: "ประวัติฉบับ", en: "Version history" },
  "reviewPage.projectProgress": {
    th: "โครงการและความคืบหน้า",
    en: "Project & progress",
  },
  "reviewPage.confirmApprove": {
    th: "อนุมัติฉบับที่ {number} หรือไม่",
    en: "Approve version {number}?",
  },
  "reviewPage.confirmSendBack": {
    th: "ส่งฉบับที่ {number} กลับหรือไม่",
    en: "Send version {number} back?",
  },
  "reviewPage.approveRevisionHint": {
    th: "ฉบับนี้จะแทนที่ฉบับที่มีผลบังคับใช้ และงานของนักวิจัยจะดำเนินตามฉบับนี้นับจากนี้",
    en: "It replaces the version in force, and the researcher's tasks run against it from now on.",
  },
  "reviewPage.approveFirstHint": {
    th: "แผนจะมีผลบังคับใช้ และนักวิจัยแบ่งแผนเป็นงานได้",
    en: "The plan becomes active and the researcher can break it into tasks.",
  },
  "reviewPage.sendBackRevisionHint": {
    th: "ฉบับที่มีผลบังคับใช้ยังดำเนินต่อไป นักวิจัยจะเห็นความเห็นของคุณและแก้ไขได้",
    en: "The version in force keeps running. The researcher sees your comments and can revise.",
  },
  "reviewPage.sendBackFirstHint": {
    th: "แผนจะกลับเป็นฉบับร่างพร้อมความเห็นของคุณ ให้นักวิจัยแก้ไขและส่งใหม่",
    en: "The plan goes back to draft with your comments, for the researcher to revise and resubmit.",
  },
  "reviewPage.approve": { th: "อนุมัติ", en: "Approve" },
  "reviewPage.keepReviewing": { th: "พิจารณาต่อ", en: "Keep reviewing" },
  "reviewPage.versionApproved": {
    th: "อนุมัติฉบับที่ {number} แล้ว",
    en: "Version {number} approved",
  },
  "reviewPage.versionSentBack": {
    th: "ส่งฉบับที่ {number} กลับแล้ว",
    en: "Version {number} sent back",
  },
  "reviewPage.researcherNotified": {
    th: "แจ้ง {name} แล้ว",
    en: "{name} has been notified.",
  },
  "reviewPage.commentsSent": {
    th: "ส่งความเห็นของคุณถึงนักวิจัยแล้ว",
    en: "Your comments went to the researcher.",
  },

  // The review queue.
  "reviewQueue.pageTitle": {
    th: "คิวพิจารณา | DMP-Researcher",
    en: "Review queue | DMP-Researcher",
  },
  "reviewQueue.nothingWaiting": {
    th: "ไม่มีแผนรอการตัดสิน",
    en: "Nothing is waiting on a decision.",
  },
  "reviewQueue.waiting.one": {
    th: "มี {count} แผนรอการตัดสิน เรียงจากที่รอนานที่สุด",
    en: "{count} plan waiting on a decision, longest-waiting first.",
  },
  "reviewQueue.waiting.other": {
    th: "มี {count} แผนรอการตัดสิน เรียงจากที่รอนานที่สุด",
    en: "{count} plans waiting on a decision, longest-waiting first.",
  },
  "reviewQueue.caughtUp": {
    th: "พิจารณาครบทุกแผนแล้ว",
    en: "You're all caught up",
  },
  "reviewQueue.caughtUpHint": {
    th: "แผนที่ส่งใหม่และฉบับแก้ไขจะมาอยู่ที่นี่เมื่อนักวิจัยส่งขออนุมัติ",
    en: "New submissions and revisions land here when a researcher sends them for approval.",
  },
  "reviewQueue.revisionMajor": {
    th: "ฉบับแก้ไข · สำคัญ {major}",
    en: "Revision · {major} major",
  },
  "reviewQueue.revisionMajorMinor": {
    th: "ฉบับแก้ไข · สำคัญ {major}, เล็กน้อย {minor}",
    en: "Revision · {major} major, {minor} minor",
  },
  "reviewQueue.waitingFor": { th: "รอมา {time}", en: "Waiting {time}" },
  "reviewQueue.review": { th: "พิจารณา", en: "Review" },
  "reviewQueue.recentlyDecided": {
    th: "ตัดสินล่าสุด",
    en: "Recently decided",
  },
  "reviewQueue.versionShort": { th: "· ฉบับที่ {number}", en: "· v{number}" },
  "reviewQueue.sentBack": { th: "ส่งกลับแล้ว", en: "Sent back" },
  "reviewQueue.approved": { th: "อนุมัติแล้ว", en: "Approved" },
  "reviewQueue.view": { th: "ดู", en: "View" },

  // A plan's version history, and what a revision changed.
  "reviewHistory.status.draft": { th: "ฉบับร่าง", en: "Draft" },
  "reviewHistory.status.pending": {
    th: "รอการตัดสิน",
    en: "Awaiting decision",
  },
  "reviewHistory.status.approved": { th: "อนุมัติแล้ว", en: "Approved" },
  "reviewHistory.status.rejected": { th: "ส่งกลับแล้ว", en: "Sent back" },
  "reviewHistory.committee": { th: "คณะกรรมการ", en: "Committee" },
  "reviewHistory.none": {
    th: "ยังไม่ได้ส่ง จึงยังไม่มีฉบับที่บันทึกไว้",
    en: "Not submitted yet, so there are no versions on record.",
  },
  "reviewHistory.inForce": { th: "มีผลบังคับใช้", en: "In force" },
  "reviewHistory.submitted": { th: "ส่งเมื่อ {date}", en: "Submitted {date}" },
  "reviewHistory.decided": {
    th: " · ตัดสินเมื่อ {date}",
    en: " · decided {date}",
  },
  "reviewHistory.by": { th: " โดย {name}", en: " by {name}" },
  "reviewHistory.changes.one": {
    th: "เปลี่ยน {count} จุด ({type})",
    en: "{count} change ({type})",
  },
  "reviewHistory.changes.other": {
    th: "เปลี่ยน {count} จุด ({type})",
    en: "{count} changes ({type})",
  },
  "reviewHistory.minorEdits.one": {
    th: "แก้ไขเล็กน้อย {count} ครั้งหลังจากนั้น",
    en: "{count} minor edit applied since",
  },
  "reviewHistory.minorEdits.other": {
    th: "แก้ไขเล็กน้อย {count} ครั้งหลังจากนั้น",
    en: "{count} minor edits applied since",
  },
  "reviewHistory.edit.major": { th: "สำคัญ", en: "major" },
  "reviewHistory.edit.minor": { th: "เล็กน้อย", en: "minor" },
} satisfies Record<string, Text>;
