import type { Text } from "./text";

/**
 * Tasks: every view of them, a task's card, form, checklist and evidence, and
 * drafting them with the AI.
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
    th: "ผลผลิตงานวิจัยที่งานนี้สังกัดถูกลบไปแล้ว",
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

  // A task's card, and the marks every view shares.
  "task.priorityLabel.high": { th: "ความสำคัญสูง", en: "high priority" },
  "task.priorityLabel.medium": { th: "ความสำคัญกลาง", en: "medium priority" },
  "task.priorityLabel.low": { th: "ความสำคัญต่ำ", en: "low priority" },
  "task.lifecycleStage": {
    th: "ขั้นของวงจรชีวิตข้อมูล: {stage}",
    en: "Lifecycle stage: {stage}",
  },
  "task.openNamed": { th: "เปิด {title}", en: "Open {title}" },
  "task.cancelNamed": { th: "ยกเลิก {title}", en: "Cancel {title}" },
  "task.deleteNamed": { th: "ลบ {title}", en: "Delete {title}" },
  "task.stepsOf": {
    th: "{done} จาก {total} ขั้นตอน",
    en: "{done} of {total} steps",
  },
  "task.outputRemoved": { th: "ผลผลิตถูกลบแล้ว", en: "Output removed" },
  "task.outputRemovedHint": {
    th: "ผลผลิตงานวิจัยที่งานนี้สังกัดถูกลบออกจากแผนแล้ว",
    en: "The research output this task belonged to was removed from the plan",
  },
  "task.evidenceToClose": {
    th: "ต้องมีหลักฐานจึงปิดได้",
    en: "Evidence needed to close",
  },
  "task.dueOn": { th: "ครบกำหนด {date}", en: "Due {date}" },
  "task.cancelConfirm": { th: "ยกเลิกงานนี้หรือไม่", en: "Cancel this task?" },
  "task.cancelConfirmHint": {
    th: "มีการบันทึกงานไว้แล้ว งานนี้จึงยังอยู่บนบอร์ดพร้อมหลักฐาน โดยแสดงว่ายกเลิกแล้ว",
    en: "Work is recorded on it, so it's kept on the board, marked cancelled, with its evidence.",
  },

  // The views: which one, the board, the timeline, the read-only list.
  "task.view": { th: "มุมมองงาน", en: "Task view" },
  "task.view.list": { th: "รายการ", en: "List" },
  "task.view.table": { th: "ตาราง", en: "Table" },
  "task.view.board": { th: "บอร์ด", en: "Board" },
  "task.view.timeline": { th: "ไทม์ไลน์", en: "Timeline" },
  "task.board.emptyTodo": {
    th: "ไม่มีงานที่รอเริ่ม",
    en: "Nothing waiting to start.",
  },
  "task.board.emptyInProgress": {
    th: "ติ๊กขั้นตอนในรายการตรวจเพื่อย้ายงานมาที่นี่",
    en: "Tick a checklist step to move a task here.",
  },
  "task.board.emptyDone": {
    th: "งานที่ปิดแล้วจะมาอยู่ที่นี่เมื่อมีหลักฐานครบ",
    en: "Closed tasks land here once their evidence is in.",
  },
  "task.board.emptyCancelled": {
    th: "เก็บไว้เป็นบันทึก",
    en: "Kept for the record.",
  },
  "task.timeline.scheduled": {
    th: "กำหนดวันแล้ว {count} งาน",
    en: "{count} scheduled",
  },
  "task.timeline.bar": {
    th: "{title}, {start} ถึง {end}",
    en: "{title}, {start} to {end}",
  },
  "task.timeline.none": {
    th: "ยังไม่มีงานที่กำหนดวัน",
    en: "No tasks have dates yet.",
  },
  "task.timeline.unscheduled": {
    th: "ยังไม่กำหนดวัน ({count}) เปิดงานเพื่อกำหนดวัน",
    en: "Not scheduled ({count}). Open a task to give it dates.",
  },
  "task.due": { th: "ครบกำหนด", en: "Due" },
  "task.noDueDate": { th: "ไม่มีวันครบกำหนด", en: "No due date" },
  "task.noEvidenceYet": { th: "ยังไม่มี", en: "None yet" },

  // The form a task is made and edited in.
  "task.form.create": { th: "สร้างงานใหม่", en: "Create new task" },
  "task.form.editHint": {
    th: "แก้รายละเอียดทางซ้าย ความคืบหน้าทางขวามาจากหลักฐาน จึงพิมพ์เองไม่ได้",
    en: "Edit the details on the left. Progress on the right comes from evidence and can't be typed in.",
  },
  "task.form.filedUnder": {
    th: "อยู่ในแผน {plan} ใส่หลักฐานได้เมื่อสร้างงานแล้ว",
    en: "Filed under {plan}. Evidence opens once the task exists.",
  },
  "task.form.evidenceLater": {
    th: "ใส่หลักฐานได้เมื่อสร้างงานแล้ว",
    en: "Evidence opens once the task exists.",
  },
  "task.form.details": { th: "รายละเอียด", en: "Details" },
  "task.form.detailsNote": { th: "ส่วนนี้คุณแก้ได้", en: "Yours to edit." },
  "task.form.progressNote": {
    th: "กำหนดจากหลักฐานด้านล่าง",
    en: "Set by the evidence below.",
  },
  "task.form.startsAtZero": {
    th: "งานใหม่เริ่มที่ 0% บันทึกงานก่อน แล้วแนบหลักฐานที่นี่เพื่อให้งานคืบหน้า",
    en: "A new task starts at 0%. Save it, then attach evidence here to move it along.",
  },
  "task.form.title": { th: "ชื่องาน", en: "Title" },
  "task.form.titleRequired": { th: "ต้องใส่ชื่องาน", en: "Title is required" },
  "task.form.endBeforeStart": {
    th: "วันครบกำหนดต้องไม่อยู่ก่อนวันเริ่ม",
    en: "end_date should not be before start_date",
  },
  "task.form.stage": { th: "ขั้นของวงจรชีวิตข้อมูล", en: "Lifecycle Stage" },
  "task.form.output": {
    th: "ผลผลิตงานวิจัย (ไม่บังคับ)",
    en: "Research output (optional)",
  },
  "task.form.generalWork": {
    th: "งานทั่วไป (ไม่ผูกกับผลผลิต)",
    en: "General work (not tied to an output)",
  },
  "task.form.outputFixed": {
    th: "เปลี่ยนไม่ได้ขณะที่งานปิดอยู่ เพราะค่านี้กำหนดว่าใช้กฎหลักฐานข้อใด เปิดงานอีกครั้งเพื่อเปลี่ยน",
    en: "Fixed while the task is closed, because it decided which evidence rule applied. Reopen the task to change it.",
  },
  "task.form.start": {
    th: "วันเริ่ม (ไม่บังคับ)",
    en: "Start Date (Optional)",
  },
  "task.form.due": { th: "วันครบกำหนด (ไม่บังคับ)", en: "Due Date (Optional)" },
  "task.form.submitUpdate": { th: "บันทึกงาน", en: "Update Task" },
  "task.form.submitCreate": { th: "สร้างงาน", en: "Create Task" },

  // My Tasks.
  "task.page.tabTitle": {
    th: "งานของฉัน | DMP-Researcher",
    en: "My Tasks | DMP-Researcher",
  },
  "task.page.intro": {
    th: "ทุกอย่างที่คุณกำลังทำสัปดาห์นี้จากทุกแผน งานเป็นของคุณจัดการเอง มีเพียง DMP ที่ต้องขออนุมัติ",
    en: "Everything you're doing this week, across your plans. Tasks are yours to manage. Only the DMP needs approval.",
  },
  "task.page.regenerate": {
    th: "สร้างงานใหม่จากแผน",
    en: "Regenerate from plan",
  },
  "task.page.create": { th: "สร้างงานใหม่", en: "Create New Task" },
  "task.page.pickPlan": {
    th: "เลือกแผนในตัวกรองก่อน ทุกงานต้องอยู่ในแผน",
    en: "Pick a plan in the filter first. Every task belongs to one.",
  },
  "task.page.noProject": { th: "ไม่มีโครงการ", en: "No project" },
  "task.page.planGone": {
    th: "แผนที่ไม่อยู่ในรายการของคุณแล้ว",
    en: "Plan no longer in your library",
  },
  "task.page.noMatch": {
    th: "ไม่มีงานที่ตรงกับตัวกรองนี้",
    en: "No tasks match these filters.",
  },
  "task.page.approvedNoTasks": {
    th: "แผนนี้ได้รับอนุมัติแล้ว แต่ยังไม่ได้แตกเป็นงาน",
    en: "This plan is approved but hasn't been broken into tasks yet.",
  },
  "task.page.notApproved": {
    th: "แผนนี้ยังไม่ได้รับอนุมัติ งานจะถูกสร้างเมื่ออนุมัติแล้ว",
    en: "This plan isn't approved yet. Its tasks are created once it is.",
  },
  "task.page.projectNoPlan": {
    th: "โครงการนี้ยังไม่มีแผน อัปโหลดข้อเสนอโครงการเพื่อเริ่มแผน",
    en: "This project has no plan yet. Upload its proposal to start one.",
  },
  "task.page.projectNoTasks": {
    th: "แผนของโครงการนี้ยังไม่มีงาน งานจะถูกสร้างเมื่อแผนได้รับอนุมัติ",
    en: "None of this project's plans has tasks yet. They're created once a plan is approved.",
  },
  "task.page.none": {
    th: "ยังไม่มีงาน อนุมัติแผนเพื่อสร้างงานของแผน",
    en: "No tasks yet. Approve a plan to generate its tasks.",
  },

  // Drafting a plan's tasks again with the AI. A direction picked is put in
  // the box, and sent, in the words shown; its English is TASK_DIRECTIONS'.
  "task.regen.title": {
    th: "สร้างงานใหม่จากแผน",
    en: "Regenerate tasks from the plan",
  },
  "task.regen.intro": {
    th: "AI จะอ่าน {plan} อีกครั้งแล้วเสนอการแบ่งงานใหม่ บอกได้ว่าอยากให้แบ่งงานอย่างไร",
    en: "AI re-reads {plan} and proposes a fresh breakdown. Tell it how you want the work split.",
  },
  "task.regen.direction": { th: "แนวทาง", en: "Direction" },
  "task.regen.directionPlaceholder": {
    th: "เช่น เน้นการเก็บรักษา หรือแบ่งแต่ละขั้นเป็นขั้นตอนย่อย",
    en: "e.g. focus on preservation, or split each stage into smaller steps",
  },
  "task.regen.granular.label": { th: "แบ่งละเอียดขึ้น", en: "More granular" },
  "task.regen.granular.hint": {
    th: "แบ่งแต่ละขั้นเป็นสองงาน",
    en: "Split each stage in two",
  },
  "task.regen.broader.label": {
    th: "งานน้อยลง กว้างขึ้น",
    en: "Fewer, broader",
  },
  "task.regen.broader.hint": {
    th: "เฉพาะรวบรวม เก็บรักษา และเผยแพร่",
    en: "Collect, preserve, share only",
  },
  "task.regen.preservation.label": {
    th: "เน้นการเก็บรักษา",
    en: "Focus on preservation",
  },
  "task.regen.preservation.hint": {
    th: "เก็บรักษาและเผยแพร่ โดยให้ความสำคัญสูงขึ้น",
    en: "Preserve & share, raised priority",
  },
  "task.regen.sharing.label": { th: "เน้นการเผยแพร่", en: "Focus on sharing" },
  "task.regen.sharing.hint": {
    th: "ขั้นตอนการเผยแพร่โดยละเอียด",
    en: "Publishing steps in detail",
  },
  "task.regen.newOnly": {
    th: "เฉพาะผลผลิตที่ยังไม่มีงาน",
    en: "Only outputs without tasks yet",
  },
  "task.regen.newOnlyHint": {
    th: "({count} จาก {total}) เพิ่มงานให้ผลผลิตเหล่านี้ โดยไม่แตะงานอื่นบนบอร์ด",
    en: "({count} of {total}). Adds tasks for them and leaves the rest of the board alone.",
  },
  // After the count, shown in bold.
  "task.regen.replaced.one": {
    th: "งานจาก AI ที่ยังไม่ได้เริ่มจะถูกแทนที่",
    en: "untouched AI task will be replaced.",
  },
  "task.regen.replaced.other": {
    th: "งานจาก AI ที่ยังไม่ได้เริ่มจะถูกแทนที่",
    en: "untouched AI tasks will be replaced.",
  },
  "task.regen.kept": {
    th: "งานจะเก็บไว้ งานที่คุณเขียนเองหรือมีหลักฐานแล้วจะไม่ถูกทิ้ง",
    en: "kept. Anything you wrote yourself or already backed with evidence is never discarded.",
  },
  "task.regen.cost": {
    th: "ใช้ประมาณ {cost} โทเคน · โทเคนที่เหลือ: {left}",
    en: "Costs about {cost} tokens · {left} left.",
  },
  "task.regen.noOutputs": {
    th: "แผนนี้ยังไม่มีผลผลิตงานวิจัย จึงยังไม่มีอะไรให้แตกเป็นงาน",
    en: "This plan has no research outputs yet, so there's nothing to break into tasks.",
  },
  "task.regen.submit": { th: "สร้างใหม่", en: "Regenerate" },
  "task.regen.notEnough": {
    th: "โทเคนที่เหลือไม่พอ",
    en: "Not enough tokens left.",
  },
  "task.regen.none": { th: "ไม่ได้งานกลับมา", en: "No tasks came back" },
  "task.regen.noneHint": {
    th: "AI ไม่ได้ร่างงานที่ใช้ได้ ลองเปลี่ยนแนวทาง",
    en: "The AI didn't draft any usable tasks. Try a different direction.",
  },
  "task.regen.done": {
    th: "สร้างงานแล้ว {count} งาน",
    en: "{count} tasks generated",
  },
  "task.regen.doneHint": {
    th: "แทนที่ {removed} งาน เก็บไว้ {kept} งาน · {tokens} โทเคน",
    en: "{removed} replaced, {kept} kept · {tokens} tokens.",
  },
  "task.regen.failed": {
    th: "สร้างงานใหม่ไม่สำเร็จ",
    en: "Couldn't regenerate tasks",
  },
} satisfies Record<string, Text>;
