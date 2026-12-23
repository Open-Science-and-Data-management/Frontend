import type { Text } from "./text";

/** The DCC checklist page, its cards, AI tools and the summary elsewhere. */
export const dccMessages = {
  // Page
  "dcc.title": { th: "เช็คตาม DCC Checklist v4", en: "DCC Checklist v4" },
  "dcc.answeredCount": { th: "ตอบแล้ว {count}/{total}", en: "Answered {count}/{total}" },
  "dcc.progress": { th: "ความคืบหน้า DCC Checklist", en: "DCC checklist progress" },
  "dcc.localOnly": {
    th: "คำตอบเก็บไว้ในเครื่องนี้เท่านั้น จะไม่ตามไปเครื่องอื่น และกรรมการยังไม่เห็น",
    en: "Answers are kept on this device only. They won't follow you to another device, and the committee can't see them yet.",
  },
  "dcc.memoryOnly": { th: " และจะหายเมื่อปิดหน้า", en: " They'll be lost when you close the page." },
  "dcc.pendingPlan": {
    th: "แผนนี้รอการพิจารณาอยู่ แก้คำตอบไม่ได้จนกว่าจะมีคำตัดสิน",
    en: "This plan is awaiting a decision. Answers can't be changed until then.",
  },
  "dcc.loadFailed": { th: "โหลดคำตอบไม่สำเร็จ", en: "Couldn't load the answers." },
  "dcc.retry": { th: "ลองอีกครั้ง", en: "Try again" },
  "dcc.loading": { th: "กำลังโหลด...", en: "Loading…" },
  "dcc.sectionNav": { th: "เลื่อนไปหมวดอื่น", en: "Go to another section" },
  "dcc.sections": { th: "หมวดของ DCC Checklist", en: "DCC checklist sections" },
  "dcc.previousSection": { th: "หมวดก่อน", en: "Previous section" },
  "dcc.nextSection": { th: "หมวดถัดไป: {section}. {title}", en: "Next: {section}. {title}" },
  "dcc.finish": { th: "เสร็จแล้ว ไปหน้าแก้ไข", en: "Done, go to the editor" },
  "dcc.tools": { th: "เครื่องมือ", en: "Tools" },
  "dcc.goToEditor": { th: "ไปหน้าแก้ไข", en: "Go to the editor" },
  "dcc.section.done": { th: "ตอบครบแล้ว", en: "All answered" },
  "dcc.section.partial": { th: "ตอบบางข้อ", en: "Partly answered" },
  "dcc.section.empty": { th: "ยังไม่ได้ตอบ", en: "Not answered yet" },

  // AI tools
  "dcc.ai.suggest": { th: "ขอตัวเลือกจาก AI", en: "Get options from AI" },
  "dcc.ai.redraft": {
    th: "ให้ AI ร่างใหม่ทั้งแผนด้วยคำตอบเหล่านี้",
    en: "Have AI redraft the whole plan with these answers",
  },
  "dcc.ai.redraftFailed": { th: "ร่างแผนใหม่ไม่สำเร็จ", en: "Couldn't redraft the plan" },
  "dcc.ai.suggestFailed": { th: "ขอตัวเลือกจาก AI ไม่สำเร็จ", en: "Couldn't suggest options" },
  "dcc.ai.adjust": {
    th: "ให้ AI ปรับคำอธิบายตามคำตอบ",
    en: "Have AI adjust the descriptions to the answers",
  },
  "dcc.ai.proposed": {
    th: "AI เสนอการแก้ {count} รายการ ดูและกดรับได้ในหน้าแก้ไข",
    en: "AI proposed {count} changes. Review and accept them in the editor.",
  },
  "dcc.ai.nothingToAdjust": {
    th: "AI ไม่พบจุดที่ต้องปรับตามคำตอบเหล่านี้",
    en: "AI found nothing to adjust for these answers.",
  },
  "dcc.ai.notReapplied": {
    th: "มีบางคำตอบที่ยังไม่ได้เขียนลงแผนร่างใหม่ เพราะคุณยกเลิกการเปลี่ยนค่า",
    en: "Some answers weren't written into the new draft because you cancelled a change.",
  },
  "dcc.ai.noSuggestions": {
    th: "AI ยังไม่มีตัวเลือกแนะนำสำหรับแผนนี้",
    en: "AI has no suggested options for this plan yet.",
  },
  "dcc.hint.pending": {
    th: "แผนนี้รอการพิจารณาอยู่ จึงใช้ปุ่มนี้ไม่ได้",
    en: "This plan is awaiting a decision, so this button is off.",
  },
  "dcc.hint.needAnswers": {
    th: "ตอบอย่างน้อย 1 ข้อก่อน AI จึงจะมีข้อมูลให้ใช้",
    en: "Answer at least one item first so AI has something to work with.",
  },
  "dcc.hint.noTargets": {
    th: "ไม่มีช่องคำอธิบายที่ AI ปรับได้ในแผนนี้",
    en: "This plan has no description fields AI can adjust.",
  },
  "dcc.hint.tokens": { th: "{cost} โทเค็น", en: "{cost} tokens" },
  "dcc.hint.tokensFloor": { th: "{cost} โทเค็นขึ้นไป", en: "{cost} tokens or more" },
  "dcc.hint.noTokens": {
    th: "โทเค็นไม่พอ (ปุ่มนี้ใช้ประมาณ {cost}) แต่ยังแก้แผนเองได้",
    en: "Not enough tokens (this uses about {cost}), but you can still edit the plan yourself.",
  },
  "dcc.hint.cost": { th: "ปุ่มนี้ใช้ประมาณ {cost}", en: "This uses about {cost}" },

  // Item cards
  "dcc.value.empty": { th: "ว่าง", en: "Empty" },
  "dcc.value.yes": { th: "ใช่", en: "Yes" },
  "dcc.value.no": { th: "ไม่ใช่", en: "No" },
  "dcc.field.title": { th: "ชื่อแผน", en: "Plan title" },
  "dcc.field.contributor": { th: "ผู้ร่วมโครงการ", en: "Contributors" },
  "dcc.field.begin_date": { th: "วันเริ่มต้น", en: "Start date" },
  "dcc.field.end_date": { th: "วันสิ้นสุด", en: "End date" },
  "dcc.field.description": { th: "คำอธิบายโครงการ", en: "Project description" },
  "dcc.field.access": { th: "ระดับการเข้าถึง", en: "Access level" },
  "dcc.field.distribution.license": { th: "สัญญาอนุญาต", en: "Licence" },
  "dcc.field.personal_data_plan": {
    th: "แผนจัดการข้อมูลส่วนบุคคล",
    en: "Personal data plan",
  },
  "dcc.field.preservation.statement": {
    th: "ข้อความการเก็บรักษา",
    en: "Preservation statement",
  },
  "dcc.field.preservation.repository": { th: "คลังข้อมูล", en: "Repository" },
  "dcc.field.preservation.duration": { th: "ระยะเวลาเก็บรักษา", en: "Retention period" },
  "dcc.field.ethical_issues_exist": { th: "มีประเด็นจริยธรรม", en: "Ethical issues" },
  "dcc.confirm.line": {
    th: "{field}: แผนร่างตั้งไว้เป็น {from} จะเปลี่ยนเป็น {to}",
    en: "{field}: the draft says {from}, this changes it to {to}",
  },
  "dcc.confirm.title": { th: "เปลี่ยนค่าในแผนร่าง?", en: "Change the draft?" },
  "dcc.confirm.major": {
    th: "การเปลี่ยนช่องนี้ต้องส่งเป็นการแก้ไขสำคัญ",
    en: "Changing this field needs a major revision.",
  },
  "dcc.confirm.change": { th: "เปลี่ยน", en: "Change" },
  "dcc.confirm.cancel": { th: "ยกเลิก", en: "Cancel" },
  "dcc.saveError": { th: "บันทึกคำตอบไม่สำเร็จ ลองอีกครั้ง", en: "Couldn't save the answer. Try again." },
  "dcc.status.answered": { th: "ตอบแล้ว", en: "Answered" },
  "dcc.status.skipped": { th: "ข้ามไปก่อน", en: "Skipped" },
  "dcc.quote": { th: "อ้างจาก proposal: “{quote}”", en: "From the proposal: “{quote}”" },
  "dcc.edit": { th: "แก้", en: "Edit" },
  "dcc.confirmItem": { th: "ถูกต้อง", en: "Looks right" },
  "dcc.scope.all": { th: "ใช้กับทุกชุดข้อมูล", en: "All research outputs" },
  "dcc.scope.some": { th: "เลือกชุดข้อมูล", en: "Choose outputs" },
  "dcc.scope.pickOne": { th: "เลือกอย่างน้อย 1 ชุดข้อมูล", en: "Choose at least one output" },
  "dcc.badge.ai": { th: "AI แนะนำ {label}", en: "AI suggests {label}" },
  "dcc.badge.draft": { th: "แผนร่างตรงกับ {label}", en: "Draft matches {label}" },
  "dcc.source.noSuggestion": {
    th: "ยังไม่มีคำแนะนำจากข้อเสนอโครงการสำหรับข้อนี้ · เลือกตัวเลือกที่ตรงกับโครงการ",
    en: "No suggestion from the proposal for this item yet · Pick the option that fits your project",
  },
  "dcc.source.noProposal": {
    th: "แผนนี้ไม่ได้สร้างจากข้อเสนอโครงการ · เลือกตัวเลือกที่ตรงกับโครงการ",
    en: "This plan wasn't made from a proposal · Pick the option that fits your project",
  },
  "dcc.other": { th: "อื่น ๆ (พิมพ์เอง)", en: "Other (write your own)" },
  "dcc.skip": { th: "ยังไม่แน่ใจ ข้ามไปก่อน", en: "Not sure yet, skip for now" },
  "dcc.clear": { th: "ล้างคำตอบ", en: "Clear answer" },
  "dcc.save": { th: "บันทึก", en: "Save" },
  "dcc.stillSet": {
    th: "แผนร่างยังตั้งไว้เป็น {field}: {value}",
    en: "The draft still says {field}: {value}",
  },
  "dcc.addCosts": { th: "ไปเพิ่มค่าใช้จ่าย", en: "Add costs" },
  "dcc.noDatasets.saved": {
    th: "บันทึกคำตอบแล้ว แต่แผนยังไม่มีชุดข้อมูล ค่าจึงยังไม่ถูกเขียนลงแผน",
    en: "Answer saved, but the plan has no research outputs yet, so nothing was written to it.",
  },
  "dcc.noDatasets.hint": {
    th: "แผนยังไม่มีชุดข้อมูล คำตอบข้อนี้จะบันทึกไว้แต่ยังไม่เขียนลงแผน",
    en: "The plan has no research outputs yet. This answer will be saved but not written to the plan.",
  },
  "dcc.addDataset": { th: "เพิ่มชุดข้อมูลในหน้าแก้ไข", en: "Add a research output in the editor" },
  "dcc.writesTo": { th: "→ เขียนลง: {targets}", en: "→ Writes to: {targets}" },

  // Summary in the editor, submit and review pages
  "dccSummary.heading": { th: "DCC Checklist", en: "DCC checklist" },
  "dccSummary.count": {
    th: "DCC Checklist: ตอบแล้ว {count}/{total}",
    en: "DCC checklist: {count}/{total} answered",
  },
  "dccSummary.open": { th: "เปิด Checklist", en: "Open checklist" },
  "dccSummary.loadFailed": { th: "โหลด Checklist ไม่สำเร็จ", en: "Couldn't load the checklist." },
  "dccSummary.retry": { th: "ลองอีกครั้ง", en: "Try again" },
  "dccSummary.loading": { th: "กำลังโหลด…", en: "Loading…" },
  "dccSummary.notOnServer": {
    th: "คำตอบ Checklist ของนักวิจัยยังไม่ได้อยู่บนเซิร์ฟเวอร์",
    en: "The researcher's checklist answers aren't on the server yet.",
  },
  "dccSummary.notAnswered": { th: "ยังไม่ได้ตอบ {count} ข้อ", en: "{count} not answered" },
  "dccSummary.skipped": { th: "ข้ามไว้", en: "Skipped" },
} satisfies Record<string, Text>;
