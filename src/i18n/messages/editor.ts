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

  // General section
  "general.titlePlaceholder": {
    th: "เช่น การทำแผนที่ความหลากหลายทางพันธุกรรมของแมลงผสมเกสรในเมือง",
    en: "e.g. Genomic Diversity Mapping of Urban Pollinator Populations",
  },
  "general.descriptionPlaceholder": {
    th: "โครงการนี้เกี่ยวกับอะไร และทำไมต้องมีแผนจัดการข้อมูล",
    en: "What is this project about, and why does it need a data management plan?",
  },
  "general.languageHint": { th: "ภาษาที่ใช้เขียนแผนนี้", en: "The language the plan itself is written in" },
  "general.select": { th: "เลือก…", en: "Select…" },
  "general.identifierValue": { th: "รหัสอ้างอิง", en: "Identifier value" },
  "general.identifierType": { th: "ประเภทรหัสอ้างอิง", en: "Identifier type" },
  "general.lockedDate": {
    th: "ผู้ช่วย AI แก้ช่องนี้ไม่ได้ คุณแก้ได้ แต่หลังอนุมัติแล้วต้องขออนุมัติใหม่",
    en: "The assistant can't change this; you can, and after approval it needs sign-off again.",
  },

  // Ethical section
  "ethical.involved": { th: "มีประเด็นจริยธรรมไหม", en: "Ethical issues involved?" },
  "ethical.yes": { th: "มี", en: "Yes" },
  "ethical.no": { th: "ไม่มี", en: "No" },
  "ethical.descriptionPlaceholder": {
    th: "อธิบายประเด็นจริยธรรมและวิธีจัดการ",
    en: "Describe the ethical issues and how they're addressed",
  },
  "ethical.reportHint": {
    th: "ลิงก์ไปยังเอกสารอนุมัติหรือรายงานการพิจารณาจริยธรรม ถ้ามี",
    en: "Link to the ethics approval or review report, if one exists.",
  },
  "ethical.fullUrl": { th: "ใส่ URL เต็ม รวม https://", en: "Enter a full URL, including https://" },
  "ethical.indigenous": {
    th: "ข้อพิจารณาเรื่องข้อมูลชนพื้นเมือง",
    en: "Indigenous data considerations",
  },
  "ethical.leaveBlank": { th: "เว้นว่างถ้าไม่เกี่ยวข้อง", en: "Leave blank if not applicable" },

  // System section
  "system.schemaLocked": {
    th: "ระบบเป็นผู้กำหนด: ทุกการส่งออกใช้มาตรฐานเวอร์ชันนี้",
    en: "Set by the app: every export is written to this version of the standard.",
  },
  "system.more": {
    th: "ช่องอื่นที่ระบบจัดการ (รหัสแผน เวลาสร้าง/แก้ไข) จะแสดงที่นี่เมื่อแผนบันทึกผ่าน backend",
    en: "More system-managed fields (plan ID, created/modified timestamps) will appear here once the plan is persisted by a backend.",
  },

  // Cost
  "cost.heading": { th: "ค่าใช้จ่าย", en: "Cost" },
  "cost.hint": {
    th: "AI เสนอรายการได้ แต่จำนวนเงินต้องให้คนกรอกเสมอ",
    en: "AI can suggest line items, but amounts are always entered by a person.",
  },
  "cost.add": { th: "เพิ่มรายการค่าใช้จ่าย", en: "Add cost item" },
  "cost.none": { th: "ยังไม่มีรายการค่าใช้จ่าย", en: "No cost items yet." },
  "cost.remove.title": { th: "ลบรายการค่าใช้จ่ายนี้?", en: "Remove this cost item?" },
  "common.remove": { th: "ลบ", en: "Remove" },

  // Contributors
  "people.heading": { th: "ผู้ร่วมโครงการ", en: "Contributors" },
  "people.oneContact": {
    th: "ต้องมีผู้ติดต่อหลักหนึ่งคนพอดี",
    en: "Exactly one contributor must be the primary contact.",
  },
  "people.fromProfile": { th: "ใช้ข้อมูลจากโปรไฟล์ของฉัน", en: "Use my profile" },
  "people.alreadyListed": { th: "คุณอยู่ในรายชื่อแล้ว", en: "You're already listed" },
  "people.add": { th: "เพิ่มผู้ร่วมโครงการ", en: "Add contributor" },
  "people.none": { th: "ยังไม่มีผู้ร่วมโครงการ", en: "No contributors yet." },
  "people.titleLabel": { th: "คำนำหน้า", en: "Title" },
  "people.titlePlaceholder": { th: "ดร.", en: "Dr." },
  "people.givenName": { th: "ชื่อ", en: "Given name" },
  "people.familyName": { th: "นามสกุล", en: "Family name" },
  "people.rolePlaceholder": { th: "เช่น หัวหน้าโครงการ", en: "e.g. Principal Investigator" },
  "people.contactNeedsEmail": {
    th: "ผู้ติดต่อหลักต้องมีอีเมล",
    en: "The contact needs an email address.",
  },
  "people.validEmail": { th: "ใส่อีเมลให้ถูกรูปแบบ", en: "Enter a valid email address." },
  "people.primaryContact": { th: "ผู้ติดต่อหลัก", en: "Primary contact" },
  "people.remove.title": { th: "ลบผู้ร่วมโครงการคนนี้?", en: "Remove this contributor?" },
  "people.selectContact": {
    th: "เลือกผู้ร่วมโครงการหนึ่งคนเป็นผู้ติดต่อหลัก",
    en: "Select one contributor as the primary contact.",
  },
  "people.onlyOneContact": {
    th: "ผู้ติดต่อหลักมีได้แค่คนเดียว",
    en: "Only one contributor can be the primary contact.",
  },
  "people.contactEmailWhy": {
    th: "ผู้ติดต่อหลักต้องมีอีเมล กรรมการจะติดต่อคุณทางนี้ และอีเมลนี้จะเป็นอีเมลติดต่อของแผนตอนส่งออก",
    en: "The primary contact needs an email. It's how your committee reaches you, and it's exported as the plan's contact address.",
  },
  "people.linkedAccount": { th: "บัญชีที่เชื่อมไว้", en: "Linked account" },
  "people.noAccount": { th: "ไม่มีบัญชี", en: "No account" },
  "people.unknownAccount": { th: "บัญชีที่ไม่รู้จัก", en: "Unknown account" },
  "people.accountGone": {
    th: "บัญชีนั้นไม่มีอยู่ในระบบแล้ว เลือกบัญชีอื่นหรือไม่เลือกก็ได้",
    en: "That account no longer exists here. Choose another, or none.",
  },
  "people.linkTo": { th: "เชื่อมกับ {name} (อีเมลเดียวกัน)", en: "Link to {name} (same email)" },
  "people.isAccount": {
    th: "ผู้ร่วมโครงการคนนี้คือเจ้าของบัญชีนั้น",
    en: "This contributor is the person with that account.",
  },
  "people.linkOptional": {
    th: "ไม่บังคับ เชื่อมไว้ถ้าคนนี้มีบัญชีในระบบ",
    en: "Optional. Link it when this person has an account here.",
  },
} satisfies Record<string, Text>;
