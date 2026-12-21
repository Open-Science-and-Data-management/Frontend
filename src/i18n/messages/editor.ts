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
  "common.removeNamed": { th: "ลบ {name}", en: "Remove {name}" },
  "cost.unnamed": { th: "รายการค่าใช้จ่าย", en: "cost item" },

  // Contributors
  "people.heading": { th: "ผู้ร่วมโครงการ", en: "Contributors" },
  "people.oneContact": {
    th: "ต้องมีผู้ติดต่อหลักหนึ่งคนพอดี",
    en: "Exactly one contributor must be the primary contact.",
  },
  "people.fromProfile": { th: "ใช้ข้อมูลจากโปรไฟล์ของฉัน", en: "Use my profile" },
  "people.alreadyListed": { th: "คุณอยู่ในรายชื่อแล้ว", en: "You're already listed" },
  "people.add": { th: "เพิ่มผู้ร่วมโครงการ", en: "Add contributor" },
  "people.unnamed": { th: "ผู้ร่วมโครงการ", en: "contributor" },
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

  // Research outputs
  "outputs.heading": { th: "ผลผลิตงานวิจัย", en: "Research outputs" },
  "outputs.hint": {
    th: "ชุดข้อมูล ซอฟต์แวร์ หรือสิ่งตีพิมพ์ที่แผนนี้สร้างขึ้น",
    en: "Datasets, software, or publications this plan produces.",
  },
  "outputs.newType": { th: "ประเภทผลผลิตใหม่", en: "New output type" },
  "outputs.add": { th: "เพิ่มผลผลิต", en: "Add output" },
  "outputs.none": { th: "ยังไม่มีผลผลิตงานวิจัย", en: "No research outputs yet." },
  "outputs.untitled": { th: "ผลผลิตที่ยังไม่มีชื่อ", en: "Untitled research output" },
  "outputs.type": { th: "ประเภทผลผลิต", en: "Output type" },
  "outputs.domain": { th: "สาขาการวิจัย", en: "Research domain" },
  "outputs.remove.title": { th: "ลบผลผลิตนี้?", en: "Remove this research output?" },
  "outputs.remove.major": {
    th: "การลบผลผลิตเป็นการเปลี่ยนแปลงสำคัญ จึงต้องขออนุมัติ งานของผลผลิตนี้ยังทำต่อได้จนกว่าจะอนุมัติ เมื่อการเปลี่ยนแปลงมีผลแล้วงานจะถูกยกเลิก ไม่ได้ถูกลบ",
    en: "Removing an output is a major change, so it goes for sign-off. Its tasks keep running until then. Once the change is in force they're cancelled, not deleted.",
  },
  "outputs.remove.body": {
    th: "การเผยแพร่และรายละเอียดการเก็บรักษาของผลผลิตนี้จะถูกลบไปด้วย",
    en: "Its distributions and preservation details go with it.",
  },
  "outputs.remove.confirm": { th: "ลบผลผลิต", en: "Remove output" },
  "outputs.outputTitle": { th: "ชื่อผลผลิต", en: "Output title" },
  "outputs.outputDescription": { th: "คำอธิบายผลผลิต", en: "Output description" },
  "outputs.domainDetails": { th: "รายละเอียดตามสาขา", en: "Domain details" },
  "outputs.detailsOf": { th: "รายละเอียดของ {domain}", en: "{domain} details" },
  "outputs.coreFields": {
    th: "ช่องหลักครอบคลุมทุกสาขาแล้ว",
    en: "Core fields cover every domain.",
  },
  "outputs.locatedAt": { th: "ที่เก็บ", en: "Located at" },
  "outputs.locatedAtPlaceholder": { th: "ที่เก็บหรือระบบที่ใช้", en: "Storage location or system" },
  "outputs.personalData": { th: "มีข้อมูลส่วนบุคคลไหม", en: "Personal data?" },
  "outputs.sensitiveData": { th: "มีข้อมูลอ่อนไหวไหม", en: "Sensitive data?" },
  "outputs.personalDataPlan": {
    th: "แผนจัดการข้อมูลส่วนบุคคล",
    en: "Personal data handling plan",
  },
  "outputs.security": { th: "ระดับชั้นความลับ", en: "Security classification" },
  "outputs.protection.unknown": { th: "ยังไม่ได้ประเมิน", en: "Not yet assessed." },
  "outputs.protection.notProtected": {
    th: "หากเปิดเผย จะไม่ก่อให้เกิดความเสียหาย",
    en: "Release would cause no injury.",
  },
  "outputs.protection.a": {
    th: "หากเปิดเผย อาจก่อให้เกิดความเสียหายต่อบุคคลหรือองค์กร",
    en: "Release could cause injury to a person or organisation.",
  },
  "outputs.protection.b": {
    th: "หากเปิดเผย อาจก่อให้เกิดความเสียหายร้ายแรง",
    en: "Release could cause serious injury.",
  },
  "outputs.protection.c": {
    th: "หากเปิดเผย อาจก่อให้เกิดความเสียหายร้ายแรงอย่างยิ่ง",
    en: "Release could cause extremely grave injury.",
  },
  "outputs.protection.other": {
    th: "สถาบันของคุณใช้ระบบการจัดชั้นของตนเอง ระบุชื่อระบบและระดับ",
    en: "Your institution uses its own scheme. Name it and give the level.",
  },
  "outputs.earlierScale": { th: "{value} (ระดับแบบเดิม)", en: "{value} (earlier scale)" },
  "outputs.schemeName": {
    th: "ชื่อระบบการจัดชั้นของคุณ",
    en: "Name of your classification scheme",
  },
  "outputs.schemePlaceholder": {
    th: "ระบบ เช่น นโยบายของมหาวิทยาลัย",
    en: "Scheme, e.g. university policy",
  },
  "outputs.schemeLevel": { th: "ระดับในระบบนั้น", en: "Level within that scheme" },
  "outputs.schemeLevelPlaceholder": { th: "ระดับในระบบนั้น", en: "Level within it" },
  "outputs.qa": { th: "การประกันคุณภาพข้อมูล", en: "Data quality assurance" },
  "outputs.repositoryUrl": { th: "URL ของคลังโค้ด", en: "Repository URL" },
  "outputs.softwareVersion": { th: "เวอร์ชันซอฟต์แวร์", en: "Software version" },
  "outputs.repository": { th: "คลังข้อมูล", en: "Repository" },
  "outputs.duration": { th: "ระยะเวลา", en: "Duration" },
  "outputs.durationPlaceholder": { th: "ระยะเวลา (เช่น 10 ปี)", en: "Duration (e.g. 10 years)" },
  "outputs.format": { th: "รูปแบบไฟล์", en: "Format" },
  "outputs.doi": { th: "ขอ DOI", en: "DOI requested" },
  "outputs.statement": { th: "ข้อความการเก็บรักษา", en: "Preservation statement" },
  "outputs.compose": { th: "เขียนจากข้อมูลด้านบน", en: "Compose from above" },
  "outputs.composeEmpty": {
    th: "ใส่คลังข้อมูล รูปแบบไฟล์ หรือระยะเวลาด้านบนก่อน แล้วค่อยเขียนข้อความ",
    en: "Add a repository, format, or duration above to compose a statement.",
  },
  "outputs.switchDomain.title.one": {
    th: "ล้างช่อง {domain} {count} ช่อง?",
    en: "Clear {count} {domain} field?",
  },
  "outputs.switchDomain.title": {
    th: "ล้างช่อง {domain} {count} ช่อง?",
    en: "Clear {count} {domain} fields?",
  },
  "outputs.switchDomain.body.one": {
    th: "{next} ไม่มีช่องสำหรับ {names} จึงต้องล้างออกเมื่อเปลี่ยนสาขา",
    en: "{next} has no place for {names}, so switching clears it.",
  },
  "outputs.switchDomain.body": {
    th: "{next} ไม่มีช่องสำหรับ {names} จึงต้องล้างออกเมื่อเปลี่ยนสาขา",
    en: "{next} has no place for {names}, so switching clears them.",
  },
  "outputs.switchDomain.confirm": { th: "เปลี่ยนสาขา", en: "Switch domain" },

  // Distributions, keywords, schema fields
  "dist.title": { th: "ชื่อการเผยแพร่", en: "Distribution title" },
  "dist.accessUrl": { th: "URL สำหรับเข้าถึง", en: "Access URL" },
  "dist.downloadUrl": { th: "URL สำหรับดาวน์โหลด", en: "Download URL" },
  "dist.formatPlaceholder": { th: "รูปแบบไฟล์ (เช่น CSV)", en: "Format (e.g. CSV)" },
  "dist.licensePlaceholder": { th: "สัญญาอนุญาต (เช่น CC-BY-4.0)", en: "License (e.g. CC-BY-4.0)" },
  "dist.openNeedsLicence": { th: "ข้อมูลแบบเปิดต้องมีสัญญาอนุญาต", en: "Open data needs a licence." },
  "dist.remove": { th: "ลบการเผยแพร่", en: "Remove distribution" },
  "dist.add": { th: "เพิ่มการเผยแพร่", en: "Add distribution" },
  "domain.pickAbove": {
    th: "เลือกสาขาการวิจัยด้านบนเพื่อบันทึกรายละเอียดที่สาขานั้นต้องใช้",
    en: "Pick a research domain above to record the details that field expects.",
  },
  "domain.notSpecified": { th: "ไม่ระบุ", en: "Not specified" },
  "keyword.remove": { th: "ลบคำสำคัญ {keyword}", en: "Remove keyword {keyword}" },
  "keyword.placeholder": { th: "พิมพ์คำสำคัญแล้วกด Enter", en: "Type a keyword and press Enter" },
  "schema.name": { th: "ชื่อ", en: "Name" },
  "schema.type": { th: "ชนิด", en: "Type" },
  "schema.description": { th: "คำอธิบาย", en: "Description" },
  "schema.fieldName": { th: "ชื่อฟิลด์", en: "Field name" },
  "schema.fieldType": { th: "ชนิดฟิลด์", en: "Field type" },
  "schema.typePlaceholder": { th: "เช่น string", en: "e.g. string" },
  "schema.fieldDescription": { th: "คำอธิบายฟิลด์", en: "Field description" },
  "schema.removeField": { th: "ลบฟิลด์", en: "Remove field" },
  "schema.addField": { th: "เพิ่มฟิลด์", en: "Add field" },

  // Enum values as shown (stored values don't change)
  "enum.datasetType.raw": { th: "ข้อมูลดิบ", en: "raw" },
  "enum.datasetType.software": { th: "ซอฟต์แวร์", en: "software" },
  "enum.datasetType.publication": { th: "สิ่งตีพิมพ์", en: "publication" },
  "enum.datasetType.other": { th: "อื่น ๆ", en: "other" },
  "enum.datasetStatus.planned": { th: "วางแผนไว้", en: "planned" },
  "enum.datasetStatus.collected": { th: "เก็บแล้ว", en: "collected" },
  "enum.datasetStatus.processed": { th: "ประมวลผลแล้ว", en: "processed" },
  "enum.datasetStatus.preserved": { th: "เก็บรักษาแล้ว", en: "preserved" },
  "enum.datasetStatus.shared": { th: "เผยแพร่แล้ว", en: "shared" },
  "enum.access.open": { th: "เปิด", en: "open" },
  "enum.access.shared": { th: "แบ่งปันแบบมีเงื่อนไข", en: "shared" },
  "enum.access.closed": { th: "ปิด", en: "closed" },
  "enum.level.other": { th: "อื่น ๆ", en: "other" },
  "enum.yesNoUnknown.yes": { th: "มี", en: "yes" },
  "enum.yesNoUnknown.no": { th: "ไม่มี", en: "no" },
  "enum.yesNoUnknown.unknown": { th: "ไม่ทราบ", en: "unknown" },

  // Plan changes panel (a plan in force)
  "changes.inForce": { th: "ฉบับที่ {number} มีผลอยู่", en: "Version {number} is in force" },
  "changes.nothingSincePending": {
    th: "ไม่มีอะไรใหม่ตั้งแต่ส่งฉบับที่ {number}",
    en: "Nothing new since you submitted version {number}.",
  },
  "changes.newSincePending": {
    th: "มี {count} รายการใหม่ตั้งแต่ส่งฉบับที่ {number}",
    en: "{count} new since you submitted version {number}",
  },
  "changes.matches": {
    th: "การแก้ไขตรงกับฉบับที่มีผล ไม่มีอะไรค้าง",
    en: "Your edits match it. Nothing outstanding.",
  },
  "changes.counts": {
    th: "เล็กน้อย {minor} · ต้องตัดสิน {major}",
    en: "{minor} minor · {major} needing a decision",
  },
  "changes.whatNeedsSignOff": { th: "อะไรบ้างที่ต้องขออนุมัติใหม่", en: "What needs sign-off again" },
  "changes.newVersionInForce": { th: "ฉบับใหม่มีผลแล้ว", en: "New version in force" },
  "changes.revisionSubmitted": { th: "ส่งฉบับแก้ไขให้อนุมัติแล้ว", en: "Revision submitted for approval" },
  "changes.finalizeNew": { th: "ยืนยันฉบับใหม่", en: "Finalize new version" },
  "changes.submitForApproval": { th: "ส่งการเปลี่ยนแปลงให้อนุมัติ", en: "Submit changes for approval" },
  "changes.majorSelf.one": {
    th: "มี 1 การเปลี่ยนแปลงที่กระทบสิ่งที่ตกลงไว้ จึงต้องออกฉบับใหม่ในบันทึก",
    en: "One change here alters what was agreed, so this raises a new version on the record.",
  },
  "changes.majorSelf": {
    th: "มี {count} การเปลี่ยนแปลงที่กระทบสิ่งที่ตกลงไว้ จึงต้องออกฉบับใหม่ในบันทึก",
    en: "{count} changes here alter what was agreed, so this raises a new version on the record.",
  },
  "changes.majorCommittee.one": {
    th: "มี 1 การเปลี่ยนแปลงที่กระทบสิ่งที่ตกลงไว้ กรรมการจึงต้องพิจารณาแผนอีกครั้ง",
    en: "One change here alters what was agreed, so your committee sees the plan again.",
  },
  "changes.majorCommittee": {
    th: "มี {count} การเปลี่ยนแปลงที่กระทบสิ่งที่ตกลงไว้ กรรมการจึงต้องพิจารณาแผนอีกครั้ง",
    en: "{count} changes here alter what was agreed, so your committee sees the plan again.",
  },
  "changes.saved": { th: "บันทึกการเปลี่ยนแปลงแล้ว", en: "Changes saved" },
  "changes.saveFix": { th: "บันทึกการแก้ไขลงฉบับที่ {number}", en: "Save fix to version {number}" },
  "changes.save": { th: "บันทึกการเปลี่ยนแปลง", en: "Save changes" },
  "changes.fixPending": {
    th: "มีผลกับฉบับที่ {active} ทันที ฉบับที่ {pending} ยังคงตามที่ส่งไป และจะได้การแก้ไขนี้ไปด้วยถ้าได้รับอนุมัติ",
    en: "Applies to version {active} now. Version {pending} stays exactly as submitted, and the fix is carried into it if it's approved.",
  },
  "changes.fixActive": {
    th: "ไม่มีอะไรเปลี่ยนสิ่งที่ตกลงไว้ จึงมีผลทันทีและบันทึกไว้กับฉบับที่ {number}",
    en: "Nothing here changes what was agreed, so it applies now and is recorded against version {number}.",
  },
  "changes.discard.title": { th: "ทิ้งการเปลี่ยนแปลงเหล่านี้?", en: "Discard these changes?" },
  "changes.discard.body": {
    th: "ร่างจะกลับไปเป็นฉบับที่ {number} ซึ่งเป็นฉบับที่มีผลอยู่ สิ่งที่ส่งหรือตัดสินไปแล้วไม่ได้รับผลกระทบ",
    en: "Your draft goes back to version {number}, the version in force. Nothing that's been submitted or decided is affected.",
  },
  "changes.discardBack": {
    th: "ทิ้งการเปลี่ยนแปลงแล้วกลับไปฉบับที่ {number}",
    en: "Discard changes and go back to version {number}",
  },
  "changes.sentBack": { th: "ฉบับที่ {number} ถูกส่งกลับมาให้แก้ไข", en: "Version {number} was sent back" },
  "changes.reviseAgain": {
    th: "แก้ไขแผน แล้วตรวจและส่งอีกครั้ง",
    en: "Revise the plan, then review & submit it again.",
  },
  "changes.waiting": {
    th: "ฉบับที่ {pending} รอผลการพิจารณา ระหว่างนี้ฉบับที่ {active} ยังมีผลอยู่",
    en: "Version {pending} is waiting on a decision. Version {active} keeps running until then.",
  },
  "changes.cameBack": { th: "ฉบับที่ {number} ถูกส่งกลับ: {note}", en: "Version {number} came back: {note}" },
  "changes.restoring": {
    th: "การเปลี่ยนแปลงเหล่านี้กู้คืนฉบับที่ {number}",
    en: "These changes restore version {number}.",
  },
  "changes.oneAtATime": {
    th: "ฉบับที่ {number} ยังรอผลการพิจารณา การเปลี่ยนแปลงที่ต้องขออนุมัติจะส่งได้เมื่อทราบผลแล้ว ส่วนการแก้ไขเล็กน้อยบันทึกได้เลย",
    en: "Version {number} is still waiting on a decision. Changes that need sign-off can be submitted once it's decided. Minor fixes can be saved now.",
  },
  "changes.backTo": { th: "กลับไปที่ฉบับที่ {number}", en: "Back to version {number}" },

  // Editing a plan in force
  "approved.editThis": { th: "แก้ไขแผนนี้", en: "Edit this plan" },
  "approved.keepUpToDate": { th: "ปรับแผนให้เป็นปัจจุบัน", en: "Keep the plan up to date" },
  "approved.minorApply": {
    th: "การแก้ไขเล็กน้อยมีผลทันทีและบันทึกไว้กับฉบับที่ {number}",
    en: "Minor edits apply straight away and are recorded against version {number}.",
  },
  "approved.raiseSelf": {
    th: "รายการเหล่านี้จะออกฉบับที่ {next} ซึ่งคุณยืนยันเอง:",
    en: "These raise version {next}, which you finalize:",
  },
  "approved.raiseCommittee": {
    th: "รายการเหล่านี้จะกลับไปให้กรรมการเป็นฉบับที่ {next} ระหว่างนั้นฉบับที่ {active} ยังมีผล:",
    en: "These go back to your committee as version {next}, while version {active} stays in force:",
  },
  "approved.editPlan": { th: "แก้ไขแผน", en: "Edit plan" },

  // Who decided (independent plans)
  "approver.decidedBy": { th: "ผู้ตัดสิน", en: "Decided by" },
  "approver.projectCommittee": { th: "กรรมการโครงการ", en: "project committee" },
  "approver.someoneElse": { th: "คนอื่น…", en: "Someone else…" },
  "approver.name": { th: "ชื่อผู้อนุมัติ", en: "Approver's name" },
  "approver.email": { th: "อีเมลผู้อนุมัติ", en: "Approver's email" },
  "approver.emailOptional": { th: "อีเมล (ไม่บังคับ)", en: "Email (optional)" },
  "approver.position": { th: "ตำแหน่ง", en: "Their position" },
  "approver.positionPlaceholder": { th: "เช่น ประธานกรรมการ", en: "e.g. Committee chair" },

  // Inline AI suggestion
  "suggestion.label": { th: "คำแนะนำจาก AI", en: "AI suggestion" },
  "suggestion.youDecide": { th: "คุณตัดสินใจ", en: "You decide" },
  "suggestion.outOfDate": {
    th: "ช่องนี้ถูกแก้หลังจากได้คำแนะนำ จึงใช้คำแนะนำนี้ไม่ได้แล้ว",
    en: "The field changed after this was suggested, so it can't be applied any more.",
  },
  "suggestion.accept": { th: "ยอมรับ", en: "Accept" },
  "suggestion.dismiss": { th: "ปิด", en: "Dismiss" },
  "suggestion.reject": { th: "ปฏิเสธ", en: "Reject" },
  "suggestion.older.one": {
    th: "มีคำแนะนำเก่ากว่า 1 รายการในผู้ช่วย",
    en: "1 older suggestion in the assistant",
  },
  "suggestion.older": {
    th: "มีคำแนะนำเก่ากว่า {count} รายการในผู้ช่วย",
    en: "{count} older suggestions in the assistant",
  },

  // AI improve form
  "improve.intro": {
    th: "คำแนะนำจะกลับมาในบทสนทนา ไม่มีอะไรเปลี่ยนจนกว่าคุณจะกดยอมรับ",
    en: "Suggestions come back in the conversation. Nothing changes until you accept it.",
  },
  "improve.workFrom": { th: "เริ่มจาก", en: "Work from" },
  "improve.source": { th: "แหล่งที่มา", en: "Source" },
  "improve.current.title": { th: "ข้อความปัจจุบัน", en: "The current text" },
  "improve.current.note": { th: "เขียนช่องที่กรอกแล้วใหม่", en: "Rewrite fields that are already filled in." },
  "improve.proposal.title": { th: "ข้อเสนอโครงการ", en: "The proposal" },
  "improve.proposal.reread": { th: "อ่าน {file} ใหม่", en: "Re-read {file}." },
  "improve.proposal.none": {
    th: "โครงการนี้ยังไม่มีไฟล์ข้อเสนอ",
    en: "No proposal on file for this project.",
  },
  "improve.fields": { th: "ช่องที่จะเขียนใหม่", en: "Fields to rewrite" },
  "improve.clear": { th: "ล้าง", en: "Clear" },
  "improve.selectAll": { th: "เลือกทั้งหมด", en: "Select all" },
  "improve.nothing": {
    th: "ยังไม่มีอะไรให้เขียนใหม่ ช่องที่ AI แก้ได้ยังว่างอยู่",
    en: "Nothing to rewrite yet. The fields AI can edit are still empty.",
  },
  "improve.direction": { th: "แนวทาง", en: "Direction" },
  "improve.directionProposal": {
    th: "เช่น ถือว่าข้อมูลอ่อนไหวและเก็บไว้สิบปี",
    en: "e.g. assume the data is sensitive and keep it ten years",
  },
  "improve.directionCurrent": { th: "เช่น สั้นลง หรือใช้ภาษาง่ายขึ้น", en: "e.g. shorter, or plainer language" },
  "improve.stopTitle": {
    th: "หยุดรอ โทเคนที่ใช้ไปแล้วยังนับอยู่",
    en: "Stop waiting. Tokens already used still count.",
  },
  "improve.stop": { th: "หยุด", en: "Stop" },
  "improve.suggest": { th: "เสนอการเปลี่ยนแปลง", en: "Suggest changes" },
  "improve.cost": {
    th: "ใช้ประมาณ {cost} โทเคน · เหลือ {left}",
    en: "Costs about {cost} tokens · {left} left",
  },
  "improve.preset.shorter": { th: "สั้นลง", en: "Shorter" },
  "improve.preset.formal": { th: "เป็นทางการขึ้น", en: "More formal" },
  "improve.preset.plainer": { th: "ภาษาง่ายขึ้น", en: "Plainer language" },
  "improve.preset.specific": { th: "เจาะจงขึ้น", en: "More specific" },
  "improve.preset.open": { th: "เปิดเผยทุกอย่างแบบ open", en: "Make everything openly shared" },
  "improve.preset.sensitive": {
    th: "ถือว่าเป็นข้อมูลส่วนบุคคลและอ่อนไหว",
    en: "Assume personal, sensitive data",
  },
  "improve.preset.preservation": {
    th: "เน้นการเก็บรักษาระยะยาว",
    en: "Focus on long-term preservation",
  },
  "improve.preset.code": {
    th: "รวมโค้ดวิเคราะห์เป็นผลผลิตด้วย",
    en: "Include the analysis code as an output",
  },
  "improve.planField": { th: "{field}", en: "Plan {field}" },

  // Review & submit
  "review.pageTitle": { th: "ตรวจและส่ง | DMP-Researcher", en: "Review & submit | DMP-Researcher" },
  "review.nothing": { th: "ยังไม่มีอะไรให้ตรวจ", en: "Nothing to review yet" },
  "review.startFirst": {
    th: "เริ่มสร้างแผนก่อนแล้วค่อยส่งให้อนุมัติ",
    en: "Start a plan before submitting it for approval.",
  },
  "review.startDmp": { th: "เริ่มสร้าง DMP", en: "Start a DMP" },
  "review.stuck": { th: "แผนนี้ยังส่งซ้ำไม่ได้", en: "This plan can't be resubmitted yet" },
  "review.alreadySubmitted": { th: "แผนนี้ส่งไปแล้ว", en: "This plan has already been submitted" },
  "review.stuckBody": {
    th: "กรรมการส่งแผนกลับมา และเซิร์ฟเวอร์ไม่รับการส่งครั้งที่สองของแผนที่ยังไม่เคยได้รับอนุมัติ คุณแก้ร่างต่อได้ และขอให้ผู้ดูแลระบบเปิดแผนใหม่",
    en: "Your committee sent it back, and the server doesn't accept a second submission of a plan that was never approved. You can keep editing the draft; ask your administrator to reopen the plan.",
  },
  "review.submittedBody": {
    th: "การเปลี่ยนแปลงจะบันทึกเป็นการแก้ไขเล็กน้อย หรือส่งให้กรรมการเป็นฉบับใหม่จากหน้าแก้ไข",
    en: "Changes to it are saved as minor edits or sent to your committee as a new version from the editor.",
  },
  "review.backToEditor": { th: "กลับไปหน้าแก้ไข", en: "Back to the editor" },
  "review.finalized": { th: "ยืนยันแผนแล้ว", en: "Plan finalized" },
  "review.submitted": { th: "ส่งให้กรรมการพิจารณาแล้ว", en: "Submitted for committee review" },
  "review.backToEditing": { th: "กลับไปแก้ไข", en: "Back to editing" },
  "review.intro": {
    th: "นี่คือสิ่งที่กรรมการจะได้รับ ตรวจดูให้เรียบร้อย ก่อนส่งยังกลับไปแก้ส่วนไหนก็ได้",
    en: "This is exactly what your committee will receive. Check it over. You can still edit any section before submitting.",
  },
  "review.selfNote": {
    th: "แผนนี้ไม่มีกรรมการพิจารณา การยืนยันจะทำให้แผนมีผลและเปิดงาน หลักฐานของคุณคือสิ่งที่รองรับแผน",
    en: "No committee reviews this plan. Finalizing makes it active and unlocks its tasks, and your evidence is what backs it up.",
  },
  "review.committeeNote": {
    th: "กรรมการจะพิจารณาและอนุมัติแผน ไม่มีการอนุมัติอัตโนมัติ",
    en: "Your committee reviews and approves the plan. Nothing is approved automatically.",
  },
  "review.notReady": { th: "ยังส่งไม่ได้", en: "Not ready to submit" },
  "review.goFix": { th: "ไปแก้", en: "Go fix these" },
  "review.confirmFinalize": { th: "ยืนยันแผนนี้?", en: "Finalize this plan?" },
  "review.confirmSubmit": { th: "ส่งแผนนี้ให้อนุมัติ?", en: "Submit this plan for approval?" },
  "review.finalizeBody": {
    th: "แผนจะมีผลตามที่เป็นอยู่ตอนนี้และงานจะเปิดขึ้น ภายหลังออกฉบับใหม่ได้",
    en: "It becomes active as it stands now and its tasks open up. You can raise a new version later.",
  },
  "review.submitBody": {
    th: "กรรมการจะพิจารณาแผนตามที่เป็นอยู่ตอนนี้ ระหว่างรอคุณแก้ต่อได้ แต่กรรมการจะเห็นฉบับนี้",
    en: "Your committee will review it as it stands now. You can keep editing while it's pending, but they'll see this version.",
  },
  "review.keepReviewing": { th: "ตรวจต่อ", en: "Keep reviewing" },

  // How a plan becomes active
  "activation.finalize": { th: "ยืนยันแผน", en: "Finalize plan" },
  "activation.submit": { th: "ส่งให้อนุมัติ", en: "Submit for approval" },
  "activation.finalized": { th: "ยืนยันแล้ว", en: "Finalized" },
  "activation.approved": { th: "อนุมัติแล้ว", en: "Approved" },

  // Shared editor chrome
  "chip.ai": { th: "AI", en: "AI" },
  "chip.human": { th: "คุณตัดสินใจ", en: "You decide" },
  "chip.locked": { th: "ล็อก", en: "Locked" },
  "hint.majorBeforeApproval": {
    th: "แก้ได้ แต่หลังอนุมัติแล้วการแก้จะต้องขออนุมัติใหม่",
    en: "You can change this; once approved, a change goes back for sign-off",
  },
  "hint.editableUntilApproved": { th: "แก้ได้จนกว่าแผนจะได้รับอนุมัติ", en: "Editable until the plan is approved" },
  "hint.majorAfterApproval": {
    th: "ถ้าแก้หลังอนุมัติ ต้องขออนุมัติใหม่",
    en: "Changing this after approval needs sign-off again",
  },
  "hint.polishing": { th: "AI กำลังเกลาถ้อยคำ…", en: "AI is polishing your wording…" },
  "hint.rewriting": { th: "AI กำลังเขียนช่องนี้ใหม่…", en: "AI is rewriting this…" },
  "hint.humanOnly": {
    th: "ช่องนี้คุณเขียนเองเท่านั้น ผู้ช่วย AI จะไม่ร่างหรือเกลาให้",
    en: "Only you write this. The assistant won't draft or reword it.",
  },
  "sectionNav.label": { th: "ส่วนของแผน", en: "Plan sections" },
  "sectionNav.stillNeeded": { th: "ยังขาด {count} รายการ", en: "{count} still needed" },
  "sectionNav.complete": { th: "ส่วนนี้ครบแล้ว", en: "Section complete" },
  "sectionNav.position": { th: "ส่วนที่ {index} จาก {total}", en: "Section {index} of {total}" },
  "save.saving": { th: "กำลังบันทึก…", en: "Saving…" },
  "save.notSaved": { th: "ยังไม่ได้บันทึก", en: "Not saved" },
  "save.retry": { th: "ลองใหม่", en: "Retry" },
  "save.saved": { th: "บันทึกแล้ว", en: "Saved" },
  "save.savedExcept": { th: "บันทึกแล้ว ยกเว้น {label} ({reason})", en: "Saved, except {label} ({reason})" },
  "save.addField": { th: "เพิ่ม {field}", en: "add a {field}" },
  "save.checkField": { th: "ตรวจสอบ {field}", en: "check the {field}" },
  "save.andMore": { th: " และอีก {count} รายการ", en: " and {count} more" },
  "editor.askAi": { th: "ถาม AI", en: "Ask AI" },
  "system.validates": { th: "ไฟล์ส่งออกตรวจกับ", en: "Exports validate against the" },
  "system.publishedSchema": { th: "schema {version} ที่เผยแพร่", en: "published {version} schema" },
  "steps.start": { th: "เริ่ม", en: "Start" },
  "steps.review": { th: "ตรวจ", en: "Review" },
  "steps.submit": { th: "ส่ง", en: "Submit" },
  "steps.finalize": { th: "ยืนยัน", en: "Finalize" },
  "status.readyToFinalize": { th: "พร้อมยืนยัน", en: "Ready to finalize" },
  "status.awaitingApproval": { th: "รออนุมัติ", en: "Awaiting approval" },
  "status.draft": { th: "ฉบับร่าง", en: "Draft" },

  // Plan summary (review page)
  "summary.notProvided": { th: "ยังไม่ระบุ", en: "Not provided" },
  "summary.edit": { th: "แก้ไข", en: "Edit" },
  "summary.timeline": { th: "ช่วงเวลา", en: "Timeline" },
  "summary.ethicalIssues": { th: "ประเด็นจริยธรรม", en: "Ethical issues" },
  "summary.issuesApply": { th: "มีประเด็นจริยธรรม", en: "Yes, issues apply" },
  "summary.noIssues": { th: "ไม่มีประเด็นจริยธรรม", en: "No ethical issues" },
  "summary.report": { th: "รายงาน", en: "Report" },
  "summary.notApplicable": { th: "ไม่เกี่ยวข้อง", en: "Not applicable" },
  "summary.outputs": { th: "ผลผลิตงานวิจัย ({count})", en: "Research outputs ({count})" },
  "summary.untitledOutput": { th: "ผลผลิตที่ยังไม่มีชื่อ", en: "Untitled output" },
  "summary.protection": { th: "การคุ้มครอง", en: "Protection" },
  "summary.security": { th: "ชั้นความลับ", en: "Security" },
  "summary.distributions": { th: "การเผยแพร่", en: "Distributions" },
  "summary.schemaFields": { th: "ฟิลด์ใน schema", en: "Schema fields" },
  "summary.preservation": { th: "การเก็บรักษา:", en: "Preservation:" },
  "summary.contributors": { th: "ผู้ร่วมโครงการ ({count})", en: "Contributors ({count})" },
  "summary.unnamed": { th: "ผู้ร่วมโครงการที่ยังไม่มีชื่อ", en: "Unnamed contributor" },
  "summary.cost": { th: "ค่าใช้จ่าย ({count})", en: "Cost ({count})" },
  "summary.noCost": { th: "ไม่มีรายการค่าใช้จ่าย", en: "No cost items." },
  "summary.untitledItem": { th: "รายการที่ยังไม่มีชื่อ", en: "Untitled item" },
  "summary.total": { th: "รวม: {amount}", en: "Total: {amount}" },
  "summary.project": { th: "โครงการ", en: "Project" },

  // Clashes with another session's save (F8)
  "conflict.title": {
    th: "แผนนี้ถูกแก้จากที่อื่นด้วย",
    en: "This plan was also changed somewhere else",
  },
  "conflict.body": {
    th: "แท็บหรืออุปกรณ์อื่นบันทึกการแก้ไขส่วนเดียวกันไว้ เลือกว่าจะใช้ค่าไหนในแต่ละส่วน แล้วกดใช้การเลือก ระบบจะยังไม่บันทึกอะไรจนกว่าจะกด",
    en: "Another tab or device saved changes to the same parts. Choose which value to keep for each, then apply. Nothing is saved until you do.",
  },
  "conflict.base": { th: "ก่อนแก้", en: "Before" },
  "conflict.mine": { th: "แท็บนี้", en: "This tab" },
  "conflict.theirs": { th: "บันทึกจากที่อื่น", en: "Saved elsewhere" },
  "conflict.keepMine": { th: "ใช้ของแท็บนี้", en: "Keep mine" },
  "conflict.keepTheirs": { th: "ใช้ที่บันทึกไว้", en: "Keep server" },
  "conflict.allMine": { th: "ใช้ของแท็บนี้ทั้งหมด", en: "Keep all mine" },
  "conflict.allTheirs": { th: "ใช้ที่บันทึกไว้ทั้งหมด", en: "Keep all server" },
  "conflict.apply": { th: "ใช้การเลือก", en: "Apply" },
  "conflict.left": {
    th: "ยังไม่ได้เลือก {count} รายการ",
    en: "{count} left to choose",
  },
  "conflict.ready": { th: "เลือกครบแล้ว", en: "All chosen" },
  "conflict.notSet": { th: "ไม่ได้ระบุ", en: "Not set" },
  "conflict.empty": { th: "ข้อความว่าง", en: "Empty" },
  "conflict.removed": { th: "ถูกลบ", en: "Removed" },
  "conflict.yes": { th: "ใช่", en: "Yes" },
  "conflict.no": { th: "ไม่ใช่", en: "No" },
  "conflict.stale": {
    th: "ค่าที่บันทึกจากที่อื่นเปลี่ยนอีกครั้ง ตรวจการเลือกอีกรอบ",
    en: "The saved values changed again. Check your choices.",
  },
  "conflict.again": {
    th: "มีการแก้จากที่อื่นอีกระหว่างบันทึก เลือกส่วนที่เปลี่ยนใหม่",
    en: "It changed elsewhere again while saving. Choose for the parts that changed.",
  },
  "conflict.failed": {
    th: "บันทึกไม่สำเร็จ การเลือกยังอยู่ ลองอีกครั้ง",
    en: "Couldn't save. Your choices are applied in the editor; try saving again.",
  },
  "conflict.applied": { th: "บันทึกการเลือกแล้ว", en: "Your choices are saved" },
  "conflict.output": { th: "ผลผลิตงานวิจัย", en: "Research output" },
  "conflict.contributor": { th: "ผู้มีส่วนร่วม", en: "Contributor" },
  "conflict.cost": { th: "ค่าใช้จ่าย", en: "Cost" },
  "conflict.distribution": { th: "การเผยแพร่", en: "Distribution" },
  "conflict.unsaved": {
    th: "ยังไม่บันทึก: รอเลือกค่าที่ชนกัน",
    en: "Not saved: waiting for your choices",
  },
} satisfies Record<string, Text>;
