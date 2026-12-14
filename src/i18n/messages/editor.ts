import type { Text } from "./text";

/** The plan editor: its sections, field names and submission checklist. */
export const editorMessages = {
  // Sections
  "section.general": { th: "ข้อมูลทั่วไป", en: "General" },
  "section.dataset": { th: "ผลผลิตงานวิจัย", en: "Research outputs" },
  "section.ethical": { th: "จริยธรรม", en: "Ethical" },
  "section.people": { th: "บุคคลและค่าใช้จ่าย", en: "People & cost" },
  "section.system": { th: "ข้อมูลระบบ", en: "System info" },

  // Field names, as the forms label them
  "field.title": { th: "ชื่อแผน", en: "Title" },
  "field.description": { th: "คำอธิบาย", en: "Description" },
  "field.language": { th: "ภาษา", en: "Language" },
  "field.begin_date": { th: "วันเริ่มต้น", en: "Begin date" },
  "field.end_date": { th: "วันสิ้นสุด", en: "End date" },
  "field.alternate_identifier": { th: "รหัสอ้างอิงอื่น", en: "Alternate identifier" },
  "field.ethical_issues_description": {
    th: "คำอธิบายประเด็นจริยธรรม",
    en: "Ethical issues description",
  },
  "field.ethical_issues_report": {
    th: "URL รายงานประเด็นจริยธรรม",
    en: "Ethical issues report URL",
  },
  "field.name": { th: "ชื่อ", en: "Name" },
  "field.surname": { th: "นามสกุล", en: "Surname" },
  "field.role": { th: "บทบาท", en: "Role" },
  "field.email": { th: "อีเมล", en: "Email" },
  "field.orcid": { th: "ORCID", en: "ORCID" },
  "field.value": { th: "จำนวนเงิน", en: "Amount" },
  "field.currency_code": { th: "สกุลเงิน", en: "Currency" },
  "field.type": { th: "ประเภท", en: "Type" },
  "field.status": { th: "สถานะ", en: "Status" },
  "field.access": { th: "การเข้าถึง", en: "Access" },
  "field.personal_data": { th: "ข้อมูลส่วนบุคคล", en: "Personal data" },
  "field.sensitive_data": { th: "ข้อมูลอ่อนไหว", en: "Sensitive data" },
  "field.protection_level": { th: "ระดับการคุ้มครอง", en: "Protection level" },
  "field.security_classification_level": {
    th: "ระดับชั้นความลับ",
    en: "Security classification level",
  },
  "field.keyword": { th: "คำสำคัญ", en: "Keywords" },
  "field.license": { th: "สัญญาอนุญาต", en: "Licence" },
  "field.user_id": { th: "บัญชีที่เชื่อมไว้", en: "Linked account" },
  "field.domain": { th: "สาขาการวิจัย", en: "Research domain" },
  "field.domain_metadata": { th: "รายละเอียดตามสาขา", en: "Domain details" },
  "field.preservation": { th: "การเก็บรักษา", en: "Preservation" },
  "field.distribution": { th: "การเผยแพร่", en: "Distribution" },
  "field.schema_version": { th: "เวอร์ชัน schema", en: "Schema version" },

  // Repeating groups, numbered in the UI
  "group.dataset": { th: "ผลผลิตงานวิจัย", en: "Research output" },
  "group.contributor": { th: "ผู้ร่วมโครงการ", en: "Contributor" },
  "group.cost": { th: "รายการค่าใช้จ่าย", en: "Cost item" },
  "group.distribution": { th: "การเผยแพร่", en: "Distribution" },
  "path.planDetails": { th: "รายละเอียดแผน", en: "Plan details" },
  "path.needsAttention": { th: "{where} ต้องแก้ไข", en: "{where} needs attention" },

  // Submission checklist
  "ready.title": { th: "ใส่ชื่อแผน", en: "Add a title" },
  "ready.description": { th: "ใส่คำอธิบาย", en: "Add a description" },
  "ready.language": { th: "เลือกภาษา", en: "Choose a language" },
  "ready.dates": { th: "กำหนดวันเริ่มต้นและวันสิ้นสุด", en: "Set begin & end dates" },
  "ready.ethics": {
    th: "ตอบคำถามเรื่องประเด็นจริยธรรม",
    en: "Answer the ethical issues question",
  },
  "ready.ethicsDescription": {
    th: "อธิบายประเด็นจริยธรรม",
    en: "Describe the ethical issues",
  },
  "ready.contributor": { th: "เพิ่มผู้ร่วมโครงการ", en: "Add a contributor" },
  "ready.oneContact": {
    th: "ตั้งผู้ติดต่อหลักให้มีคนเดียว",
    en: "Mark exactly one primary contact",
  },
  "ready.dataset": { th: "เพิ่มผลผลิตงานวิจัย", en: "Add a research output" },
  "ready.protectionSome": {
    th: "กำหนดระดับการคุ้มครองและชั้นความลับของผลผลิตที่ {numbers}",
    en: "Set protection & security on research output {numbers}",
  },
  "ready.protectionAll": {
    th: "กำหนดระดับการคุ้มครองและชั้นความลับของผลผลิตทุกชิ้น",
    en: "Set protection & security on every research output",
  },
  "ready.readyToSubmit": { th: "พร้อมส่งแล้ว", en: "Ready to submit" },
  "ready.beforeSubmit": { th: "ก่อนส่ง", en: "Before you submit" },
  "ready.items.one": { th: "{count} รายการ", en: "{count} item" },
  "ready.items": { th: "{count} รายการ", en: "{count} items" },
  "ready.sections.one": { th: "{count} ส่วน", en: "{count} section" },
  "ready.sections": { th: "{count} ส่วน", en: "{count} sections" },
  "ready.left": { th: "เหลือ {items} ใน {sections}", en: "{items} left in {sections}" },
  "ready.allFilled": {
    th: "กรอกช่องที่จำเป็นครบแล้ว",
    en: "Every required field is filled in.",
  },

  // Editor page
  "editor.pageTitle": { th: "สร้าง DMP | DMP-Researcher", en: "Create DMP | DMP-Researcher" },
  "editor.cancel": { th: "ยกเลิก", en: "Cancel" },
  "editor.reviewSubmit": { th: "ตรวจและส่ง", en: "Review & submit" },
  "editor.unlockHint": {
    th: "ทำรายการด้านบนให้ครบเพื่อปลดล็อกการส่ง",
    en: "Complete the checklist above to unlock submission.",
  },
  "editor.changesInPanel": {
    th: "ดูการเปลี่ยนแปลงได้ในแผงด้านขวา",
    en: "Changes are reviewed in the panel on the right.",
  },
  "editor.discard.title": { th: "ทิ้งการแก้ไข?", en: "Discard your changes?" },
  "editor.archive.title": { th: "เก็บร่างนี้ไว้ก่อน?", en: "Set this draft aside?" },
  "editor.discard.active": {
    th: "แผนที่ใช้อยู่ งาน และหลักฐานจะคงเดิม จะทิ้งเฉพาะการแก้ที่ยังไม่ได้บันทึกหรือส่ง",
    en: "The plan in force, its tasks and evidence stay as they are. Only edits you haven't saved or submitted are dropped.",
  },
  "editor.discard.pending": {
    th: "แผนยังอยู่กับกรรมการตามที่คุณส่งไป จะทิ้งเฉพาะการแก้ที่ทำหลังจากนั้น",
    en: "The plan stays with your committee exactly as you submitted it. Only edits made since then are dropped.",
  },
  "editor.archive.body": {
    th: "แผนจะถูกเก็บถาวร ไม่ได้ถูกลบ เรียกคืนได้จาก DMP ของฉัน",
    en: "It's archived, not deleted. You can bring it back from My DMPs.",
  },
  "editor.discard.confirm": { th: "ทิ้งการแก้ไข", en: "Discard changes" },
  "editor.archive.confirm": { th: "เก็บร่างถาวร", en: "Archive draft" },
  "editor.keepEditing": { th: "แก้ต่อ", en: "Keep editing" },
  "editor.archived.title": { th: "เก็บร่างแล้ว", en: "Draft archived" },
  "editor.archived.body": {
    th: "ดูได้ที่ส่วนเก็บถาวรในหน้า DMP ของฉัน",
    en: "Find it under Archived in My DMPs.",
  },
} satisfies Record<string, Text>;
