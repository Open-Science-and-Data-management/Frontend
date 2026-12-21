import type { Text } from "./text";

/**
 * Changes between versions of a plan, in words (D1). A change's stored
 * label is data (the server keeps it with the version, in English); these
 * word it again in the chosen language. English is word for word the
 * stored wording (config/plan-diff.ts, and the server's port of it), so
 * an English page shows exactly what was stored.
 *
 * Field names: `changeField.<key>`, or `changeField.<list>.<key>` where
 * the same key means something else in a list (a contributor's title).
 */
export const changeMessages = {
  "changeField.title": { th: "ชื่อเรื่อง", en: "Title" },
  "changeField.description": { th: "คำอธิบาย", en: "Description" },
  "changeField.language": { th: "ภาษา", en: "Language" },
  "changeField.begin_date": { th: "วันเริ่มต้น", en: "Begin date" },
  "changeField.end_date": { th: "วันสิ้นสุด", en: "End date" },
  "changeField.alternate_identifier": {
    th: "รหัสอ้างอิงอื่น",
    en: "Alternate identifier",
  },
  "changeField.ethical_issues_exist": {
    th: "ประเด็นจริยธรรม",
    en: "Ethical issues",
  },
  "changeField.ethical_issues_description": {
    th: "คำอธิบายประเด็นจริยธรรม",
    en: "Ethical issues description",
  },
  "changeField.ethical_issues_report": {
    th: "URL รายงานประเด็นจริยธรรม",
    en: "Ethical issues report URL",
  },
  "changeField.indigenous_considerations": {
    th: "ข้อพิจารณาเกี่ยวกับชนพื้นเมือง",
    en: "Indigenous considerations",
  },
  "changeField.access": { th: "การเข้าถึง", en: "Access" },
  "changeField.personal_data": { th: "ข้อมูลส่วนบุคคล", en: "Personal data" },
  "changeField.sensitive_data": { th: "ข้อมูลอ่อนไหว", en: "Sensitive data" },
  "changeField.personal_data_plan": {
    th: "แผนจัดการข้อมูลส่วนบุคคล",
    en: "Personal data plan",
  },
  "changeField.protection_level": {
    th: "ระดับการคุ้มครอง",
    en: "Protection level",
  },
  "changeField.protection_level_other_nomenclature": {
    th: "ระบบระดับการคุ้มครองอื่น",
    en: "Protection level other nomenclature",
  },
  "changeField.protection_level_other": {
    th: "ระดับการคุ้มครองอื่น",
    en: "Protection level other",
  },
  "changeField.security_classification_level": {
    th: "ระดับชั้นความลับ",
    en: "Security classification",
  },
  "changeField.security_classification_level_other_nomenclature": {
    th: "ระบบชั้นความลับอื่น",
    en: "Security classification level other nomenclature",
  },
  "changeField.security_classification_level_other": {
    th: "ระดับชั้นความลับอื่น",
    en: "Security classification level other",
  },
  "changeField.data_quality_assurance": {
    th: "การประกันคุณภาพข้อมูล",
    en: "Quality assurance",
  },
  "changeField.keyword": { th: "คำสำคัญ", en: "Keywords" },
  "changeField.located_at": { th: "ที่จัดเก็บ", en: "Located at" },
  "changeField.status": { th: "สถานะ", en: "Status" },
  "changeField.domain": { th: "สาขาการวิจัย", en: "Research domain" },
  "changeField.domain_metadata": {
    th: "รายละเอียดตามสาขา",
    en: "Domain details",
  },
  "changeField.preservation": { th: "การเก็บรักษา", en: "Preservation" },
  "changeField.preservation.statement": {
    th: "แนวทางการเก็บรักษา",
    en: "Preservation.statement",
  },
  "changeField.preservation.repository": { th: "คลังข้อมูล", en: "Repository" },
  "changeField.preservation.duration": {
    th: "ระยะเวลาเก็บรักษา",
    en: "Retention period",
  },
  "changeField.distribution": { th: "การเผยแพร่", en: "Distribution" },
  "changeField.distribution.license": { th: "สัญญาอนุญาต", en: "Licence" },
  "changeField.schema_fields": { th: "ฟิลด์ของ schema", en: "Schema fields" },
  "changeField.type": { th: "ประเภทผลผลิต", en: "Output type" },
  "changeField.is_contact": { th: "ผู้ติดต่อหลัก", en: "Primary contact" },
  "changeField.user_id": { th: "บัญชีที่เชื่อมไว้", en: "Linked account" },
  "changeField.orcid": { th: "ORCID", en: "ORCID" },
  "changeField.email": { th: "อีเมล", en: "Email" },
  "changeField.role": { th: "บทบาท", en: "Role" },
  "changeField.name": { th: "ชื่อ", en: "Name" },
  "changeField.surname": { th: "นามสกุล", en: "Surname" },
  "changeField.value": { th: "จำนวนเงิน", en: "Amount" },
  "changeField.currency_code": { th: "สกุลเงิน", en: "Currency" },
  "changeField.contributor.title": { th: "คำนำหน้าชื่อ", en: "Title" },
  "changeField.cost.title": { th: "ชื่อรายการ", en: "Title" },

  "changeWords.entryField": { th: "{entry}: {field}", en: "{entry}: {field}" },
  "changeWords.output": {
    th: "ผลผลิตงานวิจัยที่ {number}",
    en: "Research output {number}",
  },
  "changeWords.contributor": {
    th: "ผู้มีส่วนร่วมคนที่ {number}",
    en: "Contributor {number}",
  },
  "changeWords.cost": {
    th: "ค่าใช้จ่ายรายการที่ {number}",
    en: "Cost item {number}",
  },
  "changeWords.outputAdded": {
    th: "เพิ่มผลผลิตงานวิจัย: {name}",
    en: "Research output added: {name}",
  },
  "changeWords.outputRemoved": {
    th: "นำผลผลิตงานวิจัยออก: {name}",
    en: "Research output removed: {name}",
  },
  "changeWords.contributorAdded": {
    th: "เพิ่มผู้มีส่วนร่วม: {name}",
    en: "Contributor added: {name}",
  },
  "changeWords.contributorRemoved": {
    th: "นำผู้มีส่วนร่วมออก: {name}",
    en: "Contributor removed: {name}",
  },
  "changeWords.costAdded": {
    th: "เพิ่มรายการค่าใช้จ่าย: {name}",
    en: "Cost item added: {name}",
  },
  "changeWords.costRemoved": {
    th: "นำรายการค่าใช้จ่ายออก: {name}",
    en: "Cost item removed: {name}",
  },
  "changeWords.notSet": { th: "ไม่ได้ระบุ", en: "Not set" },
  "changeWords.untitled": { th: "ไม่มีชื่อ", en: "Untitled" },
  "changeWords.unnamed": { th: "ไม่ระบุชื่อ", en: "Unnamed" },
  "changeWords.noAccount": { th: "ไม่มีบัญชี", en: "No account" },
  "changeWords.unknownAccount": {
    th: "บัญชีที่ไม่รู้จัก",
    en: "Unknown account",
  },

  // Edits that send a plan in force back for sign-off
  "signOff.ofOutput": {
    th: "{field}ของผลผลิตงานวิจัย",
    en: "{field} of a research output",
  },
  "signOff.outputs": {
    th: "การเพิ่มหรือลบผลผลิตงานวิจัย",
    en: "Adding or removing a research output",
  },
  "signOff.contributors": {
    th: "การเปลี่ยนแปลงใด ๆ เกี่ยวกับผู้ร่วมโครงการ",
    en: "Any change to contributors",
  },
  "signOff.costs": {
    th: "การเปลี่ยนแปลงใด ๆ เกี่ยวกับค่าใช้จ่าย",
    en: "Any change to costs",
  },
} satisfies Record<string, Text>;
