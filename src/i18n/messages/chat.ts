import type { Text } from "./text";

/**
 * The AI in the plan editor: the assistant's panel and its suggested changes,
 * the AI button on a field, and where a value came from. English is word for
 * word what it said before.
 *
 * What the thread keeps (a refusal's reason, a failure, what the AI did) is
 * kept in English, and in English that is what's shown (see
 * components/dmp/chatWords.ts). The `proposal.stale.*` English also goes to
 * the server with the refusal: changing it changes what's stored.
 */
export const chatMessages = {
  // The panel
  "chat.panel": { th: "ผู้ช่วย AI", en: "AI assistant" },
  "chat.title": { th: "ถาม AI", en: "Ask AI" },
  "chat.untitledPlan": { th: "แผนที่ยังไม่มีชื่อ", en: "Untitled plan" },
  "chat.clear": { th: "ล้างบทสนทนา", en: "Clear conversation" },
  "chat.close": { th: "ปิดผู้ช่วย AI", en: "Close AI assistant" },
  "chat.mode": { th: "โหมดผู้ช่วย", en: "Assistant mode" },
  "chat.mode.chat": { th: "แชต", en: "Chat" },
  "chat.mode.improve": { th: "ปรับปรุง", en: "Improve" },
  "chat.earlier": { th: "ดูรายการก่อนหน้า", en: "Show earlier" },
  "chat.intro.plan": {
    th: "ฉันตอบคำถามเกี่ยวกับแผนที่คุณกำลังแก้ไขได้",
    en: "I can answer questions about the plan you’re editing.",
  },
  "chat.intro.blank": {
    th: "แผนนี้ยังว่างอยู่ ฉันอธิบายแต่ละช่องให้ได้ระหว่างที่คุณกรอก",
    en: "This plan is still blank. I can explain any field while you fill it in.",
  },
  "chat.intro.rule": {
    th: "ฉันให้คำแนะนำเท่านั้น ไม่เปลี่ยนหรืออนุมัติอะไรเอง ถ้าต้องการแก้หลายช่องพร้อมกัน ให้ใช้แท็บปรับปรุง",
    en: "I make suggestions. I never change or approve anything on my own. To rework several fields at once, use Improve.",
  },

  // Suggested questions: asked in the words shown, as soon as they're chosen
  "chat.ask.summarise": { th: "สรุปแผนนี้", en: "Summarise this plan" },
  "chat.ask.needed": {
    th: "ก่อนส่งแผน ยังต้องทำอะไรอีก",
    en: "What's still needed before I submit?",
  },
  "chat.ask.protection": {
    th: "อธิบายระดับการคุ้มครอง",
    en: "Explain protection level",
  },
  "chat.ask.retention": {
    th: "เปลี่ยนระยะเวลาเก็บรักษาเป็น 15 ปีสำหรับผลผลิตงานวิจัยทุกชิ้น",
    en: "Change retention to 15 years for every output",
  },

  // A reply
  "chat.tryAgain": { th: "ลองอีกครั้ง", en: "Try again" },
  "chat.tokens": { th: "{count} โทเคน", en: "{count} tokens" },
  "chat.decided": { th: "ผลการตัดสินใจ: {outcome}", en: "Decided: {outcome}" },
  "chat.outcome.accepted": {
    th: "ยอมรับ {count} รายการ",
    en: "{count} accepted",
  },
  "chat.outcome.rejected": {
    th: "ปฏิเสธ {count} รายการ",
    en: "{count} dismissed",
  },
  "chat.outcome.stale": {
    th: "ใช้ไม่ได้แล้ว {count} รายการ",
    en: "{count} out of date",
  },
  "chat.acceptAll": {
    th: "ยอมรับทั้งหมด {count} รายการ",
    en: "Accept all {count}",
  },
  "chat.thinking": { th: "กำลังคิด…", en: "Thinking…" },
  "chat.thinkingElsewhere": {
    th: "กำลังตอบคำถามของแผนอื่นให้เสร็จ คำตอบจะถูกบันทึกไว้ที่แผนนั้น",
    en: "Finishing a reply for another plan. It'll be saved there.",
  },

  // Writing to it
  "chat.placeholder.plan": {
    th: "ถามเกี่ยวกับแผนนี้…",
    en: "Ask about this plan…",
  },
  "chat.placeholder.blank": {
    th: "ถามเกี่ยวกับช่องไหนก็ได้…",
    en: "Ask about any field…",
  },
  "chat.message": {
    th: "ข้อความถึงผู้ช่วย AI",
    en: "Message the AI assistant",
  },
  "chat.stop": {
    th: "หยุด โทเคนที่ใช้ไปแล้วยังนับอยู่",
    en: "Stop. Tokens already used still count.",
  },
  "chat.send": { th: "ส่งข้อความ", en: "Send message" },
  "chat.cost": {
    th: "ข้อความนี้ใช้ประมาณ {cost} โทเคน · {left}",
    en: "This turn costs about {cost} tokens · {left}",
  },

  // Clearing it
  "chat.clear.title": {
    th: "ล้างบทสนทนานี้?",
    en: "Clear this conversation?",
  },
  "chat.clear.waitingOne": {
    th: "มีคำแนะนำ {count} รายการที่ยังรอคุณตัดสินใจ และจะหายไป",
    en: "{count} suggestion is still waiting for your decision and will be lost.",
  },
  "chat.clear.waitingOther": {
    th: "มีคำแนะนำ {count} รายการที่ยังรอคุณตัดสินใจ และจะหายไป",
    en: "{count} suggestions are still waiting for your decision and will be lost.",
  },
  "chat.clear.body": {
    th: "ข้อความจะถูกลบออกจากหน้าจอ แต่บันทึกว่า AI ทำอะไรและการเปลี่ยนแปลงที่คุณยอมรับแล้วจะอยู่กับแผนต่อไป รวมถึงตัวแผนเองด้วย",
    en: "The messages go. The record of what the AI did and the changes you accepted stay with the plan, and so does the plan itself.",
  },
  "chat.clear.confirm": { th: "ล้าง", en: "Clear" },
  "chat.clear.keep": { th: "เก็บไว้", en: "Keep" },

  // A question that got no reply. The thread keeps the English.
  "chat.stopped": {
    th: "หยุดแล้ว โทเคนที่ใช้ไปแล้วยังนับอยู่",
    en: "Stopped. Tokens already used still count.",
  },

  // What the AI did. The thread keeps the English.
  "chat.did.analyze_proposal": {
    th: "อ่านข้อเสนอโครงการและร่างแผนแล้ว",
    en: "Read the proposal and drafted the plan",
  },
  "chat.did.regenerate_field": {
    th: "เสนอข้อความใหม่ให้หนึ่งช่อง",
    en: "Suggested a rewrite of a field",
  },
  "chat.did.batch_regenerate": {
    th: "เสนอการเปลี่ยนแปลงหลายช่อง",
    en: "Suggested changes to several fields",
  },
  "chat.did.generate_tasks": { th: "ร่างงานแล้ว", en: "Drafted tasks" },
  "chat.did.redraft_steps": {
    th: "ร่างรายการขั้นตอนของงานแล้ว",
    en: "Drafted a task checklist",
  },
  "chat.did.chat": { th: "ตอบในแชตแล้ว", en: "Answered in the chat" },
  "chat.direction.shorter": { th: "สั้นลง", en: "shorter" },
  "chat.direction.formal": { th: "เป็นทางการขึ้น", en: "formal" },
  "chat.direction.custom": { th: "ระบุเอง: {detail}", en: "custom: {detail}" },
  "chat.direction.emphasize": {
    th: "เน้น: {detail}",
    en: "emphasize: {detail}",
  },

  // A suggested change
  "proposal.youDecide": { th: "คุณตัดสินใจ", en: "You decide" },
  "proposal.applied": { th: "นำไปใช้แล้ว", en: "Applied" },
  "proposal.dismissed": { th: "ปฏิเสธแล้ว", en: "Dismissed" },
  "proposal.notApplied": { th: "ไม่ได้นำไปใช้", en: "Not applied" },
  "proposal.yourCall": {
    th: "ช่องนี้คุณเป็นผู้ตัดสินใจ การยอมรับที่นี่ถือเป็นการยืนยันของคุณ และคุณตรวจดูในฟอร์มภายหลังได้",
    en: "This field is your call. Accepting here counts as your confirmation, and you can check it in the form afterwards.",
  },
  "proposal.accept": { th: "ยอมรับ", en: "Accept" },
  "proposal.reject": { th: "ปฏิเสธ", en: "Reject" },
  "proposal.openInForm": { th: "เปิดในฟอร์ม", en: "Open in form" },
  "proposal.newTask": { th: "งานใหม่", en: "New task" },
  "proposal.none": { th: "ไม่มี", en: "None" },
  "proposal.yes": { th: "ใช่", en: "Yes" },
  "proposal.no": { th: "ไม่ใช่", en: "No" },

  // Why one couldn't be applied. The server is sent, and keeps, the English.
  "proposal.stale.changed": {
    th: 'ช่องนี้ถูกแก้หลังจากที่ฉันเสนอ ตอนนี้เป็น "{value}" ถ้ายังต้องการเปลี่ยน ให้ถามอีกครั้ง',
    en: 'This changed after I suggested it and now reads "{value}". Ask again if you still want the change.',
  },
  "proposal.stale.outputGone": {
    th: "ผลผลิตงานวิจัยนี้ไม่อยู่ในแผนแล้ว",
    en: "That research output is no longer in the plan.",
  },
  "proposal.stale.locked": {
    th: "ช่องนี้ถูกล็อกแล้ว ฉันจึงนำไปใช้ไม่ได้",
    en: "This field is locked now, so I can't apply it.",
  },
  "proposal.stale.invalid": {
    th: "ค่านี้ใช้กับช่องนี้ไม่ได้แล้ว",
    en: "That value no longer fits this field.",
  },
  "proposal.stale.nothing": {
    th: "ไม่มีอะไรให้นำไปใช้",
    en: "Nothing to apply.",
  },
  "proposal.stale.notInPlan": {
    th: '"{field}" ไม่ใช่ช่องของแผน',
    en: '"{field}" is not a field of the plan.',
  },
  "proposal.stale.notInOutput": {
    th: '"{field}" ไม่ใช่ช่องของผลผลิตงานวิจัย',
    en: '"{field}" is not a field of a research output.',
  },
  "proposal.stale.notApproved": {
    th: "แผนไม่ได้อยู่ในสถานะอนุมัติแล้ว จึงเพิ่มงานจากที่นี่ไม่ได้",
    en: "The plan is no longer approved, so a task can't be added from here.",
  },
  "proposal.stale.notOpen": {
    th: "แผนนี้ไม่ได้เปิดอยู่ในหน้าแก้ไข",
    en: "The plan isn't open in the editor.",
  },

  // The AI button on a field
  "regenerate.rewrite": { th: "เขียนใหม่", en: "Regenerate" },
  "regenerate.polish": { th: "ขัดเกลา", en: "Polish" },
  "regenerate.rewriteField": {
    th: "ให้ AI เขียน {field} ใหม่",
    en: "Regenerate {field} with AI",
  },
  "regenerate.polishField": {
    th: "ให้ AI ขัดเกลาถ้อยคำของ {field}",
    en: "Polish the wording of {field} with AI",
  },
  "regenerate.shorter": { th: "สั้นลง", en: "Shorter" },
  "regenerate.formal": { th: "เป็นทางการขึ้น", en: "More formal" },
  "regenerate.polishNote": {
    th: "ปรับถ้อยคำที่คุณเขียนโดยไม่เพิ่มเนื้อหา ไม่มีอะไรเปลี่ยนจนกว่าคุณจะยอมรับ",
    en: "Rewords what you wrote without adding to it. Nothing changes until you accept it.",
  },
  "regenerate.placeholder": {
    th: "เน้นเรื่องใด หรือพิมพ์คำสั่งเอง…",
    en: "Emphasize X, or type your own…",
  },
  "regenerate.custom": {
    th: "คำสั่งเขียนใหม่ที่กำหนดเอง",
    en: "Custom regenerate instruction",
  },
  "regenerate.go": { th: "เริ่ม", en: "Go" },

  // Where a value came from
  "confidence.grounded": { th: "จากข้อเสนอโครงการ", en: "From proposal" },
  "confidence.guessed": {
    th: "AI คาดเดา โปรดตรวจสอบ",
    en: "AI guess, please check",
  },
  "confidence.none": {
    th: "ข้อเสนอโครงการไม่ได้กล่าวถึงเรื่องนี้ AI จึงคาดเดา โปรดตรวจสอบ",
    en: "The proposal doesn't cover this, so AI guessed. Please check it.",
  },
  "confidence.from": {
    th: "จากข้อเสนอโครงการ{where}",
    en: "From the proposal{where}.",
  },
  "confidence.fromQuote": {
    th: "จากข้อเสนอโครงการ{where}: “{quote}”",
    en: "From the proposal{where}: “{quote}”",
  },
} satisfies Record<string, Text>;
