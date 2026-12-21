import type { Text } from "./text";

/**
 * Projects: the list, one project with its proposal, plans, tasks, files and
 * team, and making one. English is word for word what these said before. A
 * project's status, a member's role and a file's purpose stay as they are in
 * what's saved; only what's shown is translated.
 */
export const projectMessages = {
  // The list.
  "project.pageTitle": {
    th: "โครงการ | DMP-Researcher",
    en: "Projects | DMP-Researcher",
  },
  "project.intro": {
    th: "แต่ละโครงการมีข้อเสนอโครงการหนึ่งฉบับ พร้อม DMP ไฟล์ และทีม",
    en: "Each project holds one proposal, its DMP, files, and team.",
  },
  "project.introReviewer": {
    th: "โครงการที่คณะกรรมการของคุณเป็นผู้อนุมัติแผน พร้อมแผน ไฟล์ และความคืบหน้า",
    en: "Projects whose plans your committee approves, with their plans, files and progress.",
  },
  "project.new": { th: "โครงการใหม่", en: "New project" },
  "project.none": { th: "ยังไม่มีโครงการ", en: "No projects yet" },
  "project.noneHint": {
    th: "สร้างโครงการ แล้วอัปโหลดข้อเสนอโครงการเพื่อสร้าง DMP",
    en: "Create a project, then upload its proposal to generate a DMP.",
  },
  "project.noneHintReviewer": {
    th: "โครงการจะแสดงที่นี่เมื่อนักวิจัยสร้างแล้ว",
    en: "Projects appear here once researchers create them.",
  },
  "project.status.draft": { th: "ฉบับร่าง", en: "draft" },
  "project.status.active": { th: "กำลังดำเนินการ", en: "active" },
  "project.status.done": { th: "เสร็จสิ้น", en: "done" },
  "project.files.one": { th: "{count} ไฟล์", en: "{count} file" },
  "project.files.other": { th: "{count} ไฟล์", en: "{count} files" },
  "project.members.one": { th: "สมาชิก {count} คน", en: "{count} member" },
  "project.members.other": { th: "สมาชิก {count} คน", en: "{count} members" },
  "project.noProposal": {
    th: "ยังไม่ได้อัปโหลดข้อเสนอโครงการ",
    en: "No proposal uploaded",
  },
  "project.waiting": {
    th: "รอคณะกรรมการพิจารณา",
    en: "Waiting on the committee",
  },

  // One project.
  "project.notFound": { th: "ไม่พบโครงการ", en: "Project not found" },
  "project.back": { th: "กลับไปที่โครงการ", en: "Back to projects" },
  "project.researcher": {
    th: "นักวิจัย: {name} · {email}",
    en: "Researcher: {name} · {email}",
  },
  "project.proposal": { th: "ข้อเสนอโครงการ", en: "Proposal" },
  "project.earlierProposals.one": {
    th: "เก็บฉบับก่อนหน้า {count} ฉบับไว้ด้านล่างเพื่อให้ตรวจสอบที่มาได้",
    en: "{count} earlier version kept below for provenance.",
  },
  "project.earlierProposals.other": {
    th: "เก็บฉบับก่อนหน้า {count} ฉบับไว้ด้านล่างเพื่อให้ตรวจสอบที่มาได้",
    en: "{count} earlier versions kept below for provenance.",
  },
  "project.draftedFrom": {
    th: "ข้อเสนอโครงการที่ใช้ร่างแผนของโครงการนี้",
    en: "The proposal this project's plan was drafted from.",
  },
  "project.oneProposal": {
    th: "โครงการมีข้อเสนอโครงการที่ใช้อยู่ได้ฉบับเดียว ถ้าอัปโหลดฉบับอื่น ฉบับนี้จะถูกเก็บไว้เป็นฉบับก่อนหน้า",
    en: "A project has one active proposal. Uploading another keeps this one as a previous version.",
  },
  "project.replaceProposal": {
    th: "เปลี่ยนข้อเสนอโครงการ",
    en: "Replace proposal",
  },
  "project.noProposalYet": {
    th: "ยังไม่ได้อัปโหลดข้อเสนอโครงการ",
    en: "No proposal uploaded yet.",
  },
  "project.noProposalYetOwn": {
    th: "ยังไม่ได้อัปโหลดข้อเสนอโครงการ DMP จะสร้างจากข้อเสนอนี้",
    en: "No proposal uploaded yet. The DMP is generated from it.",
  },
  "project.plans.one": { th: "แผนการจัดการข้อมูล", en: "Data Management Plan" },
  "project.plans.other": {
    th: "แผนการจัดการข้อมูล",
    en: "Data Management Plans",
  },
  "project.planInForce": {
    th: "ฉบับที่ {number} มีผลอยู่",
    en: "v{number} in force",
  },
  "project.planWaiting": {
    th: "ฉบับที่ {number} รอพิจารณา",
    en: "v{number} awaiting decision",
  },
  "project.noPlanReviewer": {
    th: "นักวิจัยยังไม่ได้เริ่มแผนของโครงการนี้",
    en: "The researcher hasn't started a plan for this project yet.",
  },
  "project.noPlan": {
    th: "ยังไม่มี DMP สร้างจากข้อเสนอโครงการ หรือกรอกเอง",
    en: "No DMP yet. Generate one from the proposal, or fill it in by hand.",
  },
  "project.generate": { th: "สร้าง DMP", en: "Generate DMP" },
  "project.team": { th: "ทีม", en: "Team" },
  "project.you": { th: "(คุณ)", en: "(you)" },
  "project.role.researcher": { th: "นักวิจัย", en: "researcher" },
  "project.role.committee": { th: "กรรมการ", en: "committee" },
  "project.role.chief": { th: "ประธานกรรมการ", en: "chief" },

  // Its tasks.
  "project.tasks": { th: "ความคืบหน้าและงาน", en: "Progress & tasks" },
  "project.tasksCount.one": {
    th: "โครงการนี้มี {count} งาน",
    en: "{count} task for this project.",
  },
  "project.tasksCount.other": {
    th: "โครงการนี้มี {count} งาน",
    en: "{count} tasks for this project.",
  },
  "project.openTasks": { th: "เปิดงานของฉัน", en: "Open My Tasks" },
  "project.noTasks": { th: "ยังไม่มีงาน", en: "No tasks yet" },
  "project.noTasksHint": {
    th: "งานจะถูกสร้างเมื่อ DMP ของโครงการนี้ได้รับอนุมัติ",
    en: "Tasks are generated once this project's DMP is approved.",
  },
  "project.lifecycle": {
    th: "ความคืบหน้าตามวงจรชีวิตข้อมูล",
    en: "Lifecycle progress",
  },
  "project.lifecycleLabel": {
    th: "ความคืบหน้าตามวงจรชีวิตข้อมูลของโครงการ",
    en: "Project lifecycle progress",
  },
  "project.outputs": { th: "ผลผลิต: {statuses}", en: "Outputs: {statuses}" },

  // Making one.
  "project.create.intro": {
    th: "โครงการเก็บข้อเสนอโครงการของคุณ พร้อม DMP ไฟล์ และทีม",
    en: "A project holds your proposal, its DMP, files, and team.",
  },
  "project.create.submit": { th: "สร้างโครงการ", en: "Create project" },
  "project.create.failed": {
    th: "สร้างโครงการไม่สำเร็จ",
    en: "Project not created",
  },
  "project.create.name": { th: "ชื่อโครงการ", en: "Project name" },
  "project.create.namePlaceholder": {
    th: "เช่น จีโนมของแมลงผสมเกสรในเมือง",
    en: "e.g. Urban Pollinator Genomics",
  },
  "project.create.description": {
    th: "คำอธิบาย (ไม่บังคับ)",
    en: "Description (optional)",
  },
  "project.create.descriptionPlaceholder": {
    th: "โครงการนี้เกี่ยวกับอะไร",
    en: "What is this project about?",
  },
  "project.create.citizen": {
    th: "ในฐานะนักวิจัยภาคประชาชน คุณยืนยันแผนของโครงการนี้ด้วยตนเอง ไม่มีคณะกรรมการพิจารณา",
    en: "As a citizen researcher you finalize this project's plans yourself. There's no committee review.",
  },
  "project.create.institutional": {
    th: "แผนของโครงการนี้จะส่งให้คณะกรรมการของสถาบันคุณอนุมัติ",
    en: "This project's plans go to your institution's committee for approval.",
  },

  // Its files.
  "file.title": { th: "ไฟล์", en: "Files" },
  "file.intro": {
    th: "ข้อเสนอโครงการ ผลงานจากงาน และหลักฐานประกอบ",
    en: "Proposals, task deliverables, and supporting evidence.",
  },
  "file.purpose": { th: "ประเภทของไฟล์", en: "File purpose" },
  "file.purpose.proposal": { th: "ข้อเสนอโครงการ", en: "Proposal" },
  "file.purpose.task_deliverable": { th: "ผลงานจากงาน", en: "Deliverable" },
  "file.purpose.evidence": { th: "หลักฐาน", en: "Evidence" },
  "file.upload": { th: "อัปโหลดไฟล์", en: "Upload file" },
  "file.uploadLabel": {
    th: "อัปโหลดไฟล์ไปยังโครงการนี้",
    en: "Upload a file to this project",
  },
  "file.none": { th: "ยังไม่มีไฟล์", en: "No files yet" },
  "file.noneHint": {
    th: "อัปโหลดข้อเสนอโครงการ ผลงานจากงาน หรือหลักฐานประกอบ",
    en: "Upload a proposal, a task deliverable, or supporting evidence.",
  },
  "file.noneHintReadOnly": {
    th: "ยังไม่มีการอัปโหลดไฟล์ในโครงการนี้",
    en: "Nothing has been uploaded to this project.",
  },
  "file.sizeUnknown": { th: "ไม่ทราบขนาด", en: "Size unknown" },
  "file.replaced": { th: "ถูกแทนที่ {date}", en: "replaced {date}" },
  "file.superseded": { th: "ถูกแทนที่แล้ว", en: "Superseded" },
  "file.downloadNamed": { th: "ดาวน์โหลด {name}", en: "Download {name}" },
  "file.removeNamed": { th: "ลบ {name}", en: "Remove {name}" },
  "file.removeConfirm": { th: "ลบ {name} หรือไม่", en: "Remove {name}?" },
  "file.removeConfirmHint": {
    th: "ไฟล์นี้และทุกอย่างที่อ้างถึงไฟล์จะไม่มีไฟล์แนบนี้อีก",
    en: "The file and anything referencing it lose this attachment.",
  },
  "file.remove": { th: "ลบไฟล์", en: "Remove file" },
  "file.uploaded": { th: "อัปโหลด {name} แล้ว", en: "{name} uploaded" },
  "file.downloadFailed": {
    th: "ดาวน์โหลด {name} ไม่สำเร็จ",
    en: "Couldn't download {name}",
  },
  "file.noCopy": {
    th: "ไม่มีสำเนาในเครื่องนี้",
    en: "No local copy available",
  },
  "file.noCopyHint": {
    th: "เนื้อหาไฟล์ไม่ได้เก็บไว้ข้ามเซสชัน อัปโหลดอีกครั้งเพื่อดาวน์โหลด",
    en: "File contents aren't kept between sessions. Upload it again to download it.",
  },
  "file.removed": { th: "ลบ {name} แล้ว", en: "{name} removed" },
  "file.inUse": {
    th: "{name} เป็นหลักฐานของงาน",
    en: "{name} is a task's evidence",
  },
  "file.inUseHint": {
    th: "จึงลบไม่ได้ เก็บถาวรเพื่อเอาออกจากรายการนี้โดยยังอยู่กับงาน",
    en: "It can't be deleted. Archive it to take it out of this list and keep it with the task.",
  },
  "file.removeFailed": {
    th: "ลบ {name} ไม่สำเร็จ",
    en: "{name} wasn't removed",
  },
  "file.archive": { th: "เก็บถาวร", en: "Archive" },
  "file.archived": { th: "เก็บถาวร {name} แล้ว", en: "{name} archived" },
  "file.archiveFailed": {
    th: "เก็บถาวร {name} ไม่สำเร็จ",
    en: "{name} wasn't archived",
  },
} satisfies Record<string, Text>;
