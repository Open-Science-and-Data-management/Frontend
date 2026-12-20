import type { Text } from "./text";

/**
 * Tasks: the table, the filter bar, and a task's checklist and evidence.
 * English is word for word what these said before. Stage, priority and
 * status values stay as they are in what's saved; only what's shown is
 * translated.
 */
export const taskMessages = {
  // What a task is, shown wherever tasks are.
  "task.stage.collect": { th: "รวบรวม", en: "collect" },
  "task.stage.process": { th: "ประมวลผล", en: "process" },
  "task.stage.analyse": { th: "วิเคราะห์", en: "analyse" },
  "task.stage.preserve": { th: "เก็บรักษา", en: "preserve" },
  "task.stage.share": { th: "เผยแพร่", en: "share" },
  "task.priority.high": { th: "สูง", en: "high" },
  "task.priority.medium": { th: "กลาง", en: "medium" },
  "task.priority.low": { th: "ต่ำ", en: "low" },
  "task.requirement.declared.label": {
    th: "ยืนยันด้วยตนเอง",
    en: "Self-declared",
  },
  "task.requirement.declared.hint": {
    th: "งานทั่วไปที่ไม่มีผลลัพธ์จับต้องได้ ติ๊กว่าเสร็จได้เมื่อทำเสร็จแล้ว",
    en: "General work with no tangible output. Tick it off when it's done.",
  },
  "task.requirement.evidence_linked.label": {
    th: "ต้องมีหลักฐาน",
    en: "Evidence required",
  },
  "task.requirement.evidence_linked.hint": {
    th: "แนบไฟล์ผลลัพธ์หรือลิงก์ไปยังผลลัพธ์ก่อนปิดงานนี้",
    en: "Attach the output file or a link to it before closing this task.",
  },
  "task.requirement.system_verified.label": {
    th: "ต้องมีบันทึกจากคลังข้อมูล",
    en: "Repository record required",
  },
  "task.requirement.system_verified.hint": {
    th: "การปิดงานนี้ต้องใช้ DOI หรือ URL ที่คลังข้อมูลออกให้",
    en: "Closing this needs the DOI or URL the repository issued.",
  },
  "task.requirement.system_verified.independentHint": {
    th: "การปิดงานนี้ต้องใช้ DOI ที่คลังข้อมูลออกให้ เมื่อไม่มีคณะกรรมการตรวจแผน ลิงก์ธรรมดาจึงไม่พอ",
    en: "Closing this needs the DOI the repository issued. With no committee reviewing the plan, a plain link isn't enough.",
  },
  "task.progressOf": { th: "ความคืบหน้าของ {title}", en: "{title} progress" },

  // Notices.
  "task.closed": { th: "ปิดงานแล้ว", en: "Task closed" },
  "task.evidenceNeeded": {
    th: "ต้องมีหลักฐานก่อน",
    en: "Evidence needed first",
  },
  "task.datesBackwards": {
    th: "วันสิ้นสุดอยู่ก่อนวันเริ่ม",
    en: "That ends before it starts",
  },
  "task.datesBackwardsHint": {
    th: "เลื่อนวันอีกช่องก่อน",
    en: "Move the other date first.",
  },
  "task.noProject": {
    th: "ไม่มีโครงการให้แนบหลักฐาน",
    en: "No project to attach evidence to",
  },
  "task.noProjectHint": {
    th: "สร้างโครงการก่อน",
    en: "Create a project first.",
  },
  "task.fileAttached": { th: "แนบ {name} แล้ว", en: "{name} attached" },
  "task.noStepsBack": {
    th: "ไม่ได้ขั้นตอนกลับมา",
    en: "No steps came back",
  },
  "task.noStepsBackHint": {
    th: "ลองเปลี่ยนแนวทางดู",
    en: "Try a different direction.",
  },
  "task.stepsDrafted": {
    th: "ร่างขั้นตอนแล้ว {count} ขั้น",
    en: "{count} steps drafted",
  },
  "task.stepsDraftedHint": {
    th: "ขั้นตอนที่ติ๊กไว้แล้วยังอยู่ · {tokens} โทเคน",
    en: "Steps already ticked were kept · {tokens} tokens.",
  },
  "task.draftStepsFailed": {
    th: "ร่างขั้นตอนไม่สำเร็จ",
    en: "Couldn't draft the steps",
  },

  // The table.
  "task.column.status": { th: "เสร็จ", en: "Done" },
  "task.column.name": { th: "งาน", en: "Task" },
  "task.column.state": { th: "สถานะ", en: "Status" },
  "task.column.stage": { th: "ขั้น", en: "Stage" },
  "task.column.priority": { th: "ความสำคัญ", en: "Priority" },
  "task.column.dates": { th: "วันที่", en: "Dates" },
  "task.column.progress": { th: "ความคืบหน้า", en: "Progress" },
  "task.column.evidence": { th: "หลักฐาน", en: "Evidence" },
  "task.column.plan": { th: "แผน", en: "Plan" },
  "task.state.todo": { th: "ยังไม่เริ่ม", en: "To Do" },
  "task.state.in_progress": { th: "กำลังทำ", en: "In Progress" },
  "task.state.done": { th: "เสร็จแล้ว", en: "Done" },
  "task.state.cancelled": { th: "ยกเลิกแล้ว", en: "Cancelled" },
  "task.sortBy": { th: "เรียงตาม{label}", en: "Sort by {label}" },
  "task.properties": { th: "คุณสมบัติ", en: "Properties" },
  "task.showHideProperties": {
    th: "แสดงหรือซ่อนคุณสมบัติ",
    en: "Show or hide properties",
  },
  "task.reopenNamed": { th: "เปิด {title} อีกครั้ง", en: "Reopen {title}" },
  "task.markNamedDone": {
    th: "ทำเครื่องหมายว่า {title} เสร็จ",
    en: "Mark {title} done",
  },
  "task.renameNamed": { th: "เปลี่ยนชื่อ {title}", en: "Rename {title}" },
  "task.editTitleOf": {
    th: "แก้ชื่อของ {title}",
    en: "Edit title of {title}",
  },
  "task.open": { th: "เปิด", en: "Open" },
  "task.stageOf": { th: "ขั้นของ {title}", en: "Stage of {title}" },
  "task.priorityOf": {
    th: "ความสำคัญของ {title}",
    en: "Priority of {title}",
  },
  "task.datesOf": { th: "วันที่ของ {title}", en: "Dates of {title}" },
  "task.noDates": { th: "ไม่มีวันที่", en: "No dates" },
  "task.start": { th: "เริ่ม", en: "Start" },
  "task.end": { th: "สิ้นสุด", en: "End" },
  "task.noSteps": { th: "ไม่มีขั้นตอน", en: "No steps" },
  "task.progressFromChecklist": {
    th: "คำนวณจากรายการตรวจ ติ๊กขั้นตอนได้ในหน้างาน",
    en: "Calculated from the checklist. Tick steps inside the task.",
  },
  "task.stepsCount": {
    th: "{done}/{total} ขั้นตอน",
    en: "{done}/{total} steps",
  },
  "task.evidenceNotNeeded": { th: "ไม่ต้องมี", en: "Not needed" },
  "task.evidenceNeededToClose": {
    th: "ต้องมีจึงปิดได้",
    en: "Needed to close",
  },
  "task.noPlan": { th: "ไม่มีแผน", en: "No plan" },
  "task.orphan": { th: "ไร้ต้นทาง", en: "orphan" },
  "task.orphanHint": {
    th: "ผลลัพธ์การวิจัยที่งานนี้สังกัดถูกลบไปแล้ว",
    en: "The research output this task belonged to was removed",
  },
  "task.actionsFor": {
    th: "การทำงานสำหรับ {title}",
    en: "Actions for {title}",
  },
  "task.openTask": { th: "เปิดงาน", en: "Open task" },
  "task.cancelTask": { th: "ยกเลิกงาน", en: "Cancel task" },
  "task.deleteTask": { th: "ลบงาน", en: "Delete task" },
  "task.deleteConfirm": { th: "ลบงานนี้หรือไม่", en: "Delete this task?" },
  "task.deleteConfirmHint": {
    th: "ยังไม่มีงานที่บันทึกไว้ในงานนี้",
    en: "No work is recorded on it yet.",
  },
  "task.keep": { th: "เก็บไว้", en: "Keep" },
  "task.newTask": { th: "งานใหม่", en: "New task" },
  "task.count": { th: "จำนวน {count}", en: "Count {count}" },

  // The filter bar.
  "task.filter.search": { th: "ค้นหา", en: "Search" },
  "task.filter.searchTasks": { th: "ค้นหางาน", en: "Search tasks" },
  "task.filter.filter": { th: "ตัวกรอง", en: "Filter" },
  "task.filter.filterCount": {
    th: "ตัวกรอง · {count}",
    en: "Filter · {count}",
  },
  "task.filter.narrowBy": { th: "กรองตาม", en: "Narrow by" },
  "task.filter.project": { th: "โครงการ", en: "Project" },
  "task.filter.plan": { th: "แผน", en: "Plan" },
  "task.filter.priority": { th: "ความสำคัญ", en: "Priority" },
  "task.filter.stage": { th: "ขั้น", en: "Stage" },
  "task.filter.status": { th: "สถานะ", en: "Status" },
  "task.filter.allProjects": {
    th: "ทุกโครงการ ({count})",
    en: "All projects ({count})",
  },
  "task.filter.allPlans": { th: "ทุกแผน ({count})", en: "All plans ({count})" },
  "task.filter.anyPriority": { th: "ความสำคัญใดก็ได้", en: "Any priority" },
  "task.filter.anyStage": { th: "ขั้นใดก็ได้", en: "Any stage" },
  "task.filter.active": { th: "ที่ยังดำเนินอยู่", en: "Active" },
  "task.filter.status.todo": { th: "ยังไม่เริ่ม", en: "To do" },
  "task.filter.status.in_progress": { th: "กำลังทำ", en: "In progress" },
  "task.filter.status.done": { th: "เสร็จแล้ว", en: "Done" },
  "task.filter.status.cancelled": { th: "ยกเลิกแล้ว", en: "Cancelled" },
  "task.filter.allStatuses": { th: "ทุกสถานะ", en: "All statuses" },
  "task.filter.sort": { th: "เรียง", en: "Sort" },
  "task.filter.sort.priority": { th: "ความสำคัญ", en: "Priority" },
  "task.filter.sort.due": { th: "วันครบกำหนด", en: "Due date" },
  "task.filter.sort.stage": { th: "ขั้น", en: "Stage" },
  "task.filter.sort.title": { th: "ชื่อ", en: "Title" },
  "task.filter.sortAscending": {
    th: "เรียงจากน้อยไปมาก",
    en: "Sort ascending",
  },
  "task.filter.sortDescending": {
    th: "เรียงจากมากไปน้อย",
    en: "Sort descending",
  },
  "task.filter.ascending": { th: "น้อยไปมาก", en: "Ascending" },
  "task.filter.descending": { th: "มากไปน้อย", en: "Descending" },
  "task.filter.shown": { th: "{shown} จาก {total}", en: "{shown} of {total}" },
  "task.filter.clearAll": { th: "ล้างทั้งหมด", en: "Clear all" },
  "task.filter.remove": {
    th: "เอาตัวกรอง {label} ออก",
    en: "Remove {label} filter",
  },

  // A task's checklist and evidence.
  "task.stepsDone.one": {
    th: "เสร็จ {done} จาก {total} ขั้นตอน",
    en: "{done} of {total} step done",
  },
  "task.stepsDone.other": {
    th: "เสร็จ {done} จาก {total} ขั้นตอน",
    en: "{done} of {total} steps done",
  },
  "task.renameStep": { th: "เปลี่ยนชื่อ {label}", en: "Rename {label}" },
  "task.removeStep": { th: "ลบ {label}", en: "Remove {label}" },
  "task.newStep": { th: "ขั้นตอนใหม่ในรายการตรวจ", en: "New checklist step" },
  "task.addStep": { th: "เพิ่มขั้นตอน", en: "Add a step" },
  "task.evidence": { th: "หลักฐาน", en: "Evidence" },
  "task.removeEvidence": { th: "เอาหลักฐานออก", en: "Remove evidence" },
  "task.attachFile": { th: "แนบไฟล์", en: "Attach a file" },
  "task.attachOutputFile": {
    th: "แนบไฟล์ผลลัพธ์",
    en: "Attach output file",
  },
  "task.evidenceLink": {
    th: "ลิงก์หลักฐานหรือ DOI",
    en: "Evidence link or DOI",
  },
  "task.evidenceLinkPlaceholder": {
    th: "…หรือวางลิงก์ / DOI",
    en: "…or paste a link / DOI",
  },
  "task.add": { th: "เพิ่ม", en: "Add" },
  "task.doiUnverified": {
    th: "DOI อย่างเดียวไม่ได้บอกว่าชี้ไปที่อะไร จึงนับเป็นลิงก์ไปก่อน จะยืนยันแล้วเมื่อคลังข้อมูลยืนยันการฝากข้อมูล",
    en: "A DOI on its own doesn't say what it identifies, so this counts as a link for now. It becomes verified when the repository confirms the deposit.",
  },
  "task.linkUnverified": {
    th: "รับไว้ก่อน จะยืนยันแล้วเมื่อคลังข้อมูลยืนยันการฝากข้อมูล",
    en: "Accepted for now. It becomes verified once the repository confirms the deposit.",
  },
  "task.closedPlain": { th: "ปิดแล้ว", en: "Closed." },
  "task.closedOn": { th: "ปิดเมื่อ {date}", en: "Closed {date}." },
  "task.closedBy": { th: "ปิดโดย {name}", en: "Closed by {name}." },
  "task.closedOnBy": {
    th: "ปิดเมื่อ {date} โดย {name}",
    en: "Closed {date} by {name}.",
  },
  "task.closedByYou": { th: "คุณ", en: "you" },
  "task.reopen": { th: "เปิดอีกครั้ง", en: "Reopen" },
  "task.markDone": { th: "ทำเครื่องหมายว่างานเสร็จ", en: "Mark task done" },
  "task.redraftTitle": {
    th: "ร่างขั้นตอนเหล่านี้ใหม่จากแผน",
    en: "Redraft these steps from the plan",
  },
  "task.direction": { th: "แนวทางสำหรับ AI", en: "Direction for the AI" },
  "task.directionPlaceholder": {
    th: "เช่น ละเอียดขึ้น หรือเน้นการเก็บรักษา",
    en: "e.g. more detail, or focus on preservation",
  },
  "task.direction.moreDetail": { th: "ละเอียดขึ้น", en: "More detail" },
  "task.direction.brief": { th: "ให้กระชับ", en: "Keep it brief" },
  "task.direction.preservation": {
    th: "เน้นการเก็บรักษา",
    en: "Focus on preservation",
  },
  "task.direction.qualityChecks": {
    th: "เพิ่มการตรวจคุณภาพ",
    en: "Add quality checks",
  },
  "task.redraft": { th: "ร่างขั้นตอนใหม่", en: "Redraft steps" },
  "task.redraftKeepsTicked": {
    th: "ขั้นตอนที่ติ๊กไว้แล้วจะยังอยู่",
    en: "Steps you've already ticked are kept.",
  },
} satisfies Record<string, Text>;
