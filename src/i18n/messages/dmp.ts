import type { Text } from "./text";

/**
 * A researcher's plans: the list (with its cards), a plan's status page,
 * and uploading a proposal (with its drop zone). English is word for word
 * what these said before. Status, filter and sort values stay as they are
 * in what's chosen and saved; only what's shown is translated.
 */
export const dmpMessages = {
  "dmp.myDmps": { th: "DMP ของฉัน", en: "My DMPs" },
  "dmp.backHome": { th: "กลับหน้าแรก", en: "Back to home" },
  "dmp.cancel": { th: "ยกเลิก", en: "Cancel" },

  // My DMPs.
  "mydmps.pageTitle": {
    th: "DMP ของฉัน | DMP-Researcher",
    en: "My DMPs | DMP-Researcher",
  },
  "mydmps.intro": {
    th: "แผนทั้งหมดที่คุณเป็นเจ้าของ ทั้งฉบับร่าง แผนที่รออนุมัติ และแผนที่อนุมัติแล้ว",
    en: "Every plan you own: drafts, plans awaiting approval and approved ones.",
  },
  "mydmps.newDmp": { th: "สร้าง DMP ใหม่", en: "New DMP" },
  "mydmps.search": { th: "ค้นหา DMP", en: "Search DMPs" },
  "mydmps.searchPlaceholder": {
    th: "ค้นหาจากชื่อ คำอธิบาย หรือโครงการ",
    en: "Search by title, description, or project",
  },
  "mydmps.filterStatus": { th: "กรองตามสถานะ", en: "Filter by status" },
  "mydmps.status.all": { th: "ทุกสถานะ", en: "All statuses" },
  "mydmps.status.draft": { th: "ฉบับร่าง", en: "Draft" },
  "mydmps.status.pending": { th: "รออนุมัติ", en: "Pending approval" },
  "mydmps.status.approved": { th: "อนุมัติแล้ว", en: "Approved" },
  "mydmps.status.archived": { th: "เก็บถาวรแล้ว", en: "Archived" },
  "mydmps.filterProject": { th: "กรองตามโครงการ", en: "Filter by project" },
  "mydmps.allProjects": { th: "ทุกโครงการ", en: "All projects" },
  "mydmps.sort": { th: "เรียง DMP", en: "Sort DMPs" },
  "mydmps.sortOption": { th: "เรียง: {label}", en: "Sort: {label}" },
  "mydmps.sort.updated": { th: "แก้ไขล่าสุด", en: "Last updated" },
  "mydmps.sort.created": { th: "ใหม่สุดก่อน", en: "Newest first" },
  "mydmps.sort.title": { th: "ชื่อ ก–ฮ", en: "Title A–Z" },
  "mydmps.sort.status": { th: "สถานะ", en: "Status" },
  "mydmps.showing.one": {
    th: "แสดง {shown} จาก {total} แผน",
    en: "Showing {shown} of {total} plan",
  },
  "mydmps.showing.other": {
    th: "แสดง {shown} จาก {total} แผน",
    en: "Showing {shown} of {total} plans",
  },
  "mydmps.clearFilters": { th: "ล้างตัวกรอง", en: "Clear filters" },
  "mydmps.none": { th: "ยังไม่มี DMP", en: "No DMPs yet" },
  "mydmps.noneHint": {
    th: "เริ่มจากอัปโหลดข้อเสนอโครงการ หรือสร้างแผนเปล่า",
    en: "Start from uploading a proposal or creating a blank plan.",
  },
  "mydmps.start": { th: "เริ่มทำ DMP", en: "Start a DMP" },
  "mydmps.noMatch": {
    th: "ไม่มี DMP ที่ตรงกับตัวกรองนี้",
    en: "No DMPs match these filters",
  },
  "mydmps.noMatchHint": {
    th: "ลองเปลี่ยนคำค้น สถานะ หรือโครงการ",
    en: "Try a different search term, status, or project.",
  },
  "mydmps.unarchiveTitle": {
    th: "นำแผนนี้กลับมาหรือไม่",
    en: "Bring this plan back?",
  },
  "mydmps.unarchiveHint": {
    th: "แผนจะกลับมาอยู่ในรายการแผนของคุณตามสภาพตอนที่เก็บถาวร",
    en: "It returns to your plans as it was when archived.",
  },
  "mydmps.unarchive": { th: "เลิกเก็บถาวร", en: "Unarchive" },
  "mydmps.keep": { th: "เก็บไว้ก่อน", en: "Keep" },

  // A plan's card in the list.
  "dmpCard.status.draft": { th: "ฉบับร่าง", en: "draft" },
  "dmpCard.status.pending": { th: "รออนุมัติ", en: "pending" },
  "dmpCard.status.approved": { th: "อนุมัติแล้ว", en: "approved" },
  "dmpCard.hint.draft": { th: "ยังแก้ไขได้", en: "Still editable" },
  "dmpCard.hint.pending": {
    th: "รอคณะกรรมการพิจารณา",
    en: "Waiting on the committee",
  },
  "dmpCard.hint.approved": {
    th: "มีผลบังคับใช้แล้ว การแก้ไขเล็กน้อยมีผลทันที ส่วนการแก้ไขใหญ่ต้องได้รับอนุมัติ",
    en: "In force. Minor edits apply now; major ones need sign-off.",
  },
  "dmpCard.hint.archived": {
    th: "เก็บถาวรแล้ว เปิดเพื่อนำกลับมา",
    en: "Archived. Open it to bring it back.",
  },
  "dmpCard.openInEditor": { th: "เปิดอยู่ในตัวแก้ไข", en: "Open in editor" },
  "dmpCard.noDescription": {
    th: "ยังไม่มีคำอธิบาย",
    en: "No description yet.",
  },
  "dmpCard.datasets.one": { th: "{count} ชุดข้อมูล", en: "{count} dataset" },
  "dmpCard.datasets.other": { th: "{count} ชุดข้อมูล", en: "{count} datasets" },
  "dmpCard.contributors.one": {
    th: "ผู้ร่วมงาน {count} คน",
    en: "{count} contributor",
  },
  "dmpCard.contributors.other": {
    th: "ผู้ร่วมงาน {count} คน",
    en: "{count} contributors",
  },
  "dmpCard.updated": { th: "อัปเดต {when}", en: "Updated {when}" },

  // A plan's status page.
  "statusPage.pageTitle": {
    th: "สถานะ | DMP-Researcher",
    en: "Status | DMP-Researcher",
  },
  "statusPage.stage.submitted": { th: "ส่งแล้ว", en: "Submitted" },
  "statusPage.stage.underReview": { th: "กำลังพิจารณา", en: "Under review" },
  "statusPage.stage.decision": { th: "ผลการพิจารณา", en: "Decision" },
  "statusPage.stage.drafted": { th: "ร่างแล้ว", en: "Drafted" },
  "statusPage.stage.finalized": { th: "ยืนยันแล้ว", en: "Finalized" },
  "statusPage.step.drafting": {
    th: "AI กำลังร่างงาน",
    en: "Drafting tasks with AI",
  },
  "statusPage.step.saving": {
    th: "กำลังบันทึกลงในแผน",
    en: "Saving them to the plan",
  },
  "statusPage.openPlanFirst": { th: "เปิดแผนก่อน", en: "Open a plan first" },
  "statusPage.noTasksBack": {
    th: "ไม่ได้งานกลับมา",
    en: "No tasks came back",
  },
  "statusPage.noTasksBackHint": {
    th: "AI ไม่ได้ร่างงานที่ใช้ได้เลย ลองอีกครั้ง",
    en: "The AI didn't draft any usable tasks. Try again.",
  },
  "statusPage.tasksGenerated": {
    th: "สร้างงานแล้ว {count} งาน",
    en: "{count} tasks generated",
  },
  "statusPage.tokensUsed": {
    th: "ใช้ไป {tokens} โทเคน",
    en: "Used {tokens} tokens.",
  },
  "statusPage.generateFailed": {
    th: "สร้างงานไม่สำเร็จ",
    en: "Couldn't generate tasks",
  },
  "statusPage.sentBack": {
    th: "ส่งกลับมาให้แก้ไข",
    en: "Sent back for changes",
  },
  "statusPage.returnedBy": {
    th: "{who} ส่งฉบับที่ {number} กลับมา คุณแก้ไขฉบับร่างต่อได้ แต่เซิร์ฟเวอร์ยังไม่รับการส่งซ้ำของแผนที่ยังไม่เคยได้รับอนุมัติ โปรดขอให้ผู้ดูแลระบบเปิดแผนนี้อีกครั้ง",
    en: "{who} returned version {number}. You can keep editing the draft, but the server doesn't accept a second submission of a plan that was never approved yet. Ask your administrator to reopen it.",
  },
  "statusPage.returnedByCommittee": {
    th: "คณะกรรมการของคุณส่งฉบับที่ {number} กลับมา คุณแก้ไขฉบับร่างต่อได้ แต่เซิร์ฟเวอร์ยังไม่รับการส่งซ้ำของแผนที่ยังไม่เคยได้รับอนุมัติ โปรดขอให้ผู้ดูแลระบบเปิดแผนนี้อีกครั้ง",
    en: "Your committee returned version {number}. You can keep editing the draft, but the server doesn't accept a second submission of a plan that was never approved yet. Ask your administrator to reopen it.",
  },
  "statusPage.openDraft": { th: "เปิดฉบับร่าง", en: "Open the draft" },
  "statusPage.pendingReview": { th: "รอการพิจารณา", en: "Pending review" },
  "statusPage.readyToFinalize": {
    th: "พร้อมยืนยันแผน",
    en: "Ready to finalize",
  },
  "statusPage.approvedBySelf": {
    th: "คุณยืนยันแผนนี้แล้ว ตอนนี้แบ่งแผนออกเป็นงานได้",
    en: "You finalized this plan. You can now break it into tasks.",
  },
  "statusPage.approvedBy": {
    th: "{name} ({position}) อนุมัติแผนนี้แล้ว ตอนนี้แบ่งแผนออกเป็นงานได้",
    en: "{name} ({position}) approved this plan. You can now break it into tasks.",
  },
  "statusPage.approvedByCommittee": {
    th: "คณะกรรมการของคุณอนุมัติแผนนี้แล้ว ตอนนี้แบ่งแผนออกเป็นงานได้",
    en: "Your committee approved this plan. You can now break it into tasks.",
  },
  "statusPage.willNotify": {
    th: "เราจะแจ้งให้คุณทราบทันทีที่คณะกรรมการมีผลการพิจารณา",
    en: "We’ll notify you as soon as your committee makes a decision.",
  },
  "statusPage.noCommittee": {
    th: "แผนนี้ไม่มีคณะกรรมการพิจารณา ยืนยันแผนเองได้เมื่อพร้อม หลักฐานของคุณคือสิ่งที่รองรับแผนนี้",
    en: "No committee reviews this plan. Finalize it yourself when you're ready; your evidence is what backs it up.",
  },
  "statusPage.revisionWaiting": {
    th: "ฉบับที่ {number} รอผลการพิจารณา",
    en: "Version {number} is waiting on a decision",
  },
  "statusPage.revisionMeanwhile": {
    th: "ระหว่างนี้ฉบับที่ {number} ยังมีผลบังคับใช้ และงานของฉบับนั้นยังดำเนินต่อไป",
    en: "Version {number} stays in force meanwhile, and its tasks keep running.",
  },
  "statusPage.versionInForce": {
    th: "ฉบับที่ {number} มีผลบังคับใช้แล้ว",
    en: "Version {number} is now in force",
  },
  "statusPage.finalizeVersion": {
    th: "ยืนยันฉบับที่ {number}",
    en: "Finalize version {number}",
  },
  "statusPage.committeeHasIt": {
    th: "คณะกรรมการได้รับแล้ว คุณจะได้รับแจ้งเมื่อมีผลการพิจารณา",
    en: "Your committee has it. You'll be notified when they decide.",
  },
  "statusPage.generating": { th: "กำลังสร้างงาน…", en: "Generating tasks…" },
  "statusPage.tasksCreated": { th: "สร้างงานแล้ว", en: "Tasks created" },
  "statusPage.tasksCreatedHint": {
    th: "แผนของคุณถูกแบ่งเป็นงานที่ติดตามได้แล้ว",
    en: "Your plan has been broken into tasks you can track.",
  },
  "statusPage.viewTasks": { th: "ดูงาน", en: "View tasks" },
  "statusPage.breakIntoTasks": {
    th: "แบ่งแผนนี้ออกเป็นงาน",
    en: "Break this plan into tasks",
  },
  "statusPage.breakIntoTasksHint.one": {
    th: "AI จะร่างงานหนึ่งงานต่อหนึ่งขั้นของวงจรชีวิตข้อมูล สำหรับผลผลิตงานวิจัยแต่ละรายการของคุณ {count} รายการ คุณแก้ไขได้ภายหลัง",
    en: "AI drafts one task per lifecycle stage for each of your {count} research output. You can edit them after.",
  },
  "statusPage.breakIntoTasksHint.other": {
    th: "AI จะร่างงานหนึ่งงานต่อหนึ่งขั้นของวงจรชีวิตข้อมูล สำหรับผลผลิตงานวิจัยแต่ละรายการของคุณ {count} รายการ คุณแก้ไขได้ภายหลัง",
    en: "AI drafts one task per lifecycle stage for each of your {count} research outputs. You can edit them after.",
  },
  "statusPage.generateTasks": { th: "สร้างงาน", en: "Generate tasks" },
  "statusPage.needsTokens": {
    th: "ต้องใช้ประมาณ {cost} โทเคน คุณเหลือ {left}",
    en: "Needs about {cost} tokens; you have {left} left.",
  },
  "statusPage.finalizeNote": {
    th: "การยืนยันทำให้แผนมีผลและเปิดให้ใช้งานได้ คุณยังส่งฉบับใหม่ได้ในภายหลัง",
    en: "Finalizing makes the plan active and unlocks its tasks. You can still raise a new version later.",
  },
  "statusPage.planFinalized": { th: "ยืนยันแผนแล้ว", en: "Plan finalized" },
  "statusPage.nothingToDo": {
    th: "ตอนนี้ยังไม่มีอะไรต้องทำ คณะกรรมการกำลังพิจารณาฉบับที่คุณส่ง คุณแก้ไขต่อได้ คณะกรรมการจะเห็นฉบับที่คุณส่งไป",
    en: "Nothing to do for now. Your committee is reviewing the version you submitted. You can keep editing; they'll see what you sent.",
  },
  "statusPage.confirmTitle": {
    th: "สร้างงานจากแผนนี้หรือไม่",
    en: "Generate tasks from this plan?",
  },
  "statusPage.confirmBody.one": {
    th: "จะใช้ประมาณ {cost} จากโทเคนที่เหลือ {left} และเพิ่มงานสำหรับผลผลิตงานวิจัย {count} รายการ คุณแก้ไขหรือลบงานได้ภายหลัง",
    en: "This will use about {cost} of your {left} remaining tokens and add tasks for {count} research output. You can edit or delete them afterwards.",
  },
  "statusPage.confirmBody.other": {
    th: "จะใช้ประมาณ {cost} จากโทเคนที่เหลือ {left} และเพิ่มงานสำหรับผลผลิตงานวิจัย {count} รายการ คุณแก้ไขหรือลบงานได้ภายหลัง",
    en: "This will use about {cost} of your {left} remaining tokens and add tasks for {count} research outputs. You can edit or delete them afterwards.",
  },

  // Exporting the plan
  "export.label": { th: "ส่งออก", en: "Export" },
  "export.heading": {
    th: "ส่งออกเป็น DMP ที่เครื่องอ่านได้",
    en: "Export as machine-actionable DMP",
  },
  "export.finishFirst": {
    th: "ทำรายการความพร้อมให้ครบก่อน ทั้งสองมาตรฐานต้องใช้ข้อมูลเหล่านั้น",
    en: "Finish the readiness list first. Both standards require those fields.",
  },
  "export.versionInForce": {
    th: "ส่งออกฉบับที่ {number} ซึ่งมีผลบังคับใช้อยู่ เป็นไฟล์ JSON ที่ตรงตาม schema ที่แต่ละมาตรฐานเผยแพร่",
    en: "Exports version {number}, the version in force, as JSON that validates against each standard's published schema.",
  },
  "export.files": {
    th: "ไฟล์ JSON ที่ตรงตาม schema ที่แต่ละมาตรฐานเผยแพร่",
    en: "JSON files that validate against each standard's published schema.",
  },
  "export.withoutWaiting": {
    th: "ไม่รวมฉบับที่ {number} ซึ่งยังรอผลการพิจารณา จนกว่าจะมีผลบังคับใช้",
    en: "Version {number}, still waiting on a decision, isn't included until it's in force.",
  },
  "export.withoutEdits": {
    th: "ไม่รวมการแก้ไขที่คุณยังไม่ได้บันทึกหรือส่ง",
    en: "Edits you haven't saved or submitted yet aren't included.",
  },
  "export.detail.madmp": {
    th: "มาตรฐาน GCWG-RDA พร้อมข้อมูลการอนุมัติและระดับการจำแนก",
    en: "GCWG-RDA standard, with approval and classifications",
  },
  "export.detail.rda": {
    th: "RDA DMP Common Standard ข้อมูลหลักที่รองรับอย่างแพร่หลาย",
    en: "RDA DMP Common Standard, the widely supported core",
  },
  "export.done": { th: "ส่งออกแล้ว", en: "Exported" },
  "export.notYet": { th: "ยังส่งออกไม่ได้", en: "Can't export yet" },
  "export.incomplete": {
    th: "ทำรายการความพร้อมให้ครบก่อน ทั้งสองมาตรฐานต้องใช้ข้อมูลเหล่านั้น",
    en: "Finish the items on the readiness list first. Both standards require them.",
  },
  "export.contributorWithoutId": {
    th: "ผู้ร่วมงานต่อไปนี้ยังไม่มีรหัสในแผน จึงระบุตัวในไฟล์ไม่ได้: {names} ลบแล้วเพิ่มใหม่ในหน้าผู้ร่วมงาน แล้วบันทึกแผน",
    en: "These contributors have no id in the plan, so the file can't identify them: {names}. Remove and add them again under People, then save the plan.",
  },
  "export.notConverted": {
    th: "แปลงแผนเป็นมาตรฐานนี้ไม่ได้ จึงไม่มีไฟล์ถูกดาวน์โหลด",
    en: "The plan couldn't be converted to this standard. Nothing was downloaded.",
  },

  // The plan's versions (words shared with the review page: reviewPages.ts)
  "versions.superseded": {
    th: "เคยอนุมัติก่อนหน้านี้",
    en: "Approved earlier",
  },
  "versions.waiting": { th: "รอผลการพิจารณา", en: "Waiting on a decision" },
  "versions.changes.one": { th: "เปลี่ยน {count} จุด", en: "{count} change" },
  "versions.changes.other": {
    th: "เปลี่ยน {count} จุด",
    en: "{count} changes",
  },
  "versions.minorEdits.one": {
    th: "แก้ไขเล็กน้อย {count} ครั้งหลังจากนั้น",
    en: "{count} minor edit since",
  },
  "versions.minorEdits.other": {
    th: "แก้ไขเล็กน้อย {count} ครั้งหลังจากนั้น",
    en: "{count} minor edits since",
  },
  "versions.restores": {
    th: "กู้คืนจากฉบับที่ {number}",
    en: "restores version {number}",
  },
  "versions.restore": { th: "กู้คืน", en: "Restore" },
  "versions.restoreNumber": {
    th: "กู้คืนฉบับที่ {number}",
    en: "Restore version {number}",
  },
  "versions.restoreTitle": {
    th: "กู้คืนฉบับที่ {number} หรือไม่",
    en: "Restore version {number}?",
  },
  "versions.restoreSentBack": {
    th: "การเปลี่ยนแปลงของฉบับนี้จะกลับมาในหน้าแก้ไขเพื่อให้คุณแก้แล้วส่งอีกครั้ง ระหว่างนี้ฉบับที่ {active} ยังมีผลบังคับใช้ การแก้ไขที่ยังไม่ได้ส่งจะถูกแทนที่",
    en: "Its changes come back into the editor so you can fix them and submit again. Version {active} stays in force meanwhile. Unsubmitted edits are replaced.",
  },
  "versions.restoreEarlier": {
    th: "เนื้อหาของฉบับนี้จะแทนที่ร่างที่คุณกำลังทำ ถ้าต่างจากฉบับที่ {active} ในส่วนที่ต้องขออนุมัติ จะกลับไปขออนุมัติเหมือนการเปลี่ยนแปลงอื่น การแก้ไขที่ยังไม่ได้ส่งจะถูกแทนที่",
    en: "Its content replaces your working draft. If that differs from version {active} in a way that needs sign-off, it goes back for approval like any other change. Unsubmitted edits are replaced.",
  },
  "versions.loaded": {
    th: "โหลดฉบับที่ {number} เข้าหน้าแก้ไขแล้ว",
    en: "Version {number} loaded into the editor",
  },
  "versions.loadedHint": {
    th: "ตรวจการเปลี่ยนแปลง แล้วบันทึกหรือส่ง",
    en: "Review the changes, then save or submit them.",
  },

  // Tasks cancelled with their output, now that it's back
  "reopen.label": {
    th: "เปิดงานที่ยกเลิกอีกครั้ง",
    en: "Reopen cancelled tasks",
  },
  "reopen.heading": {
    th: "ผลผลิตที่กลับมามีงานที่ถูกยกเลิกไว้",
    en: "An output came back with cancelled tasks",
  },
  "reopen.intro": {
    th: "งานเหล่านี้ถูกยกเลิกเมื่อลบผลผลิต เลือกงานที่ต้องการเปิดอีกครั้ง แต่ละงานจะกลับไปเป็นสถานะเดิม งานที่ไม่ได้เลือกจะยังถูกยกเลิก",
    en: "They were cancelled when the output was removed. Choose any to reopen. Each goes back to the status it had; the rest stay cancelled.",
  },
  "reopen.backTo": { th: "กลับเป็น “{status}”", en: "Back to {status}" },
  "reopen.relinked": {
    th: "เชื่อมใหม่แล้ว เพราะผลผลิตกลับมาด้วยรหัสใหม่",
    en: "Relinked, since the output came back under a new id",
  },
  "reopen.chosenNone": { th: "เปิดงานที่เลือกอีกครั้ง", en: "Reopen selected" },
  "reopen.chosen": {
    th: "เปิดงานที่เลือก {count} งานอีกครั้ง",
    en: "Reopen {count} selected",
  },
  "reopen.keep": {
    th: "คงสถานะยกเลิกไว้ทุกงาน",
    en: "Keep them all cancelled",
  },
  "reopen.done.one": {
    th: "เปิดงานอีกครั้งแล้ว {count} งาน",
    en: "{count} task reopened",
  },
  "reopen.done.other": {
    th: "เปิดงานอีกครั้งแล้ว {count} งาน",
    en: "{count} tasks reopened",
  },
  "reopen.doneHint": {
    th: "แต่ละงานกลับเป็นสถานะเดิมแล้ว",
    en: "Each is back to the status it had before.",
  },

  // Uploading a proposal.
  "upload.pageTitle": {
    th: "อัปโหลดข้อเสนอโครงการ | DMP-Researcher",
    en: "Upload proposal | DMP-Researcher",
  },
  "upload.step.uploading": {
    th: "กำลังอัปโหลดข้อเสนอโครงการ",
    en: "Uploading the proposal",
  },
  "upload.step.analyzing": {
    th: "AI กำลังวิเคราะห์",
    en: "Analyzing it with AI",
  },
  "upload.step.opening": { th: "กำลังเปิดฉบับร่าง", en: "Opening the draft" },
  "upload.analyzeFailed": {
    th: "วิเคราะห์ข้อเสนอโครงการไม่สำเร็จ",
    en: "Couldn't analyze the proposal",
  },
  "upload.heading": {
    th: "อัปโหลดข้อเสนอโครงการของคุณ",
    en: "Upload your proposal",
  },
  "upload.intro": {
    th: "AI จะอ่านข้อเสนอโครงการและร่างแผนการจัดการข้อมูลให้คุณตรวจทาน",
    en: "AI will read it and draft a Data Management Plan for you to review.",
  },
  "upload.analyzingNow": {
    th: "กำลังวิเคราะห์ข้อเสนอโครงการของคุณ…",
    en: "Analyzing your proposal…",
  },
  "upload.stopNote": {
    th: "การหยุดจะไม่คืนโทเคนที่ AI ใช้ไปแล้ว",
    en: "Stopping won't refund tokens the AI has already used.",
  },
  "upload.stop": { th: "หยุด", en: "Stop" },
  "upload.project": { th: "โครงการ", en: "Project" },
  "upload.projectHint": {
    th: "ข้อเสนอโครงการและ DMP ของข้อเสนอนั้นอยู่ในโครงการ",
    en: "The proposal and its DMP belong to a project.",
  },
  "upload.createProjectFirst": {
    th: "สร้างโครงการก่อน",
    en: "Create a project first",
  },
  "upload.newProject": { th: "ใหม่", en: "New" },
  "upload.replacesProposal": {
    th: "โครงการนี้มีข้อเสนอโครงการอยู่แล้ว ({filename}) การอัปโหลดไฟล์ใหม่จะแทนที่ไฟล์เดิม และไฟล์เดิมจะถูกเก็บไว้เป็นฉบับก่อนหน้า",
    en: "This project already has a proposal ({filename}). Uploading another replaces it, and the old one is kept as a previous version.",
  },
  "upload.tokens": { th: "โทเคน AI", en: "AI tokens" },
  "upload.fileCost": {
    th: "การวิเคราะห์ไฟล์นี้ใช้ประมาณ {cost} โทเคน",
    en: "Analyzing this file costs about {cost} tokens",
  },
  "upload.tokensSpentOn": {
    th: "ใช้สำหรับการวิเคราะห์และการสร้างใหม่",
    en: "Spent on analyzing and regenerating",
  },
  "upload.analyze": {
    th: "วิเคราะห์และสร้าง DMP",
    en: "Analyze & generate DMP",
  },
  "upload.skipAi": {
    th: "ข้าม AI และกรอกเอง",
    en: "Skip AI and fill it in myself",
  },
  "upload.notEnoughTokens": {
    th: "โทเคนเหลือไม่พอ คุณยังกรอก DMP เองได้",
    en: "Not enough tokens left. You can still fill in the DMP manually.",
  },
  "upload.confirmTitle": {
    th: "วิเคราะห์ข้อเสนอโครงการนี้หรือไม่",
    en: "Analyze this proposal?",
  },
  "upload.confirmBody": {
    th: "จะใช้ประมาณ {cost} จากโทเคนที่เหลือ {left} AI จะร่าง DMP ให้คุณตรวจทาน และจะไม่มีการส่งอะไรโดยอัตโนมัติ",
    en: "This will use about {cost} of your {left} remaining tokens. AI drafts a DMP for you to review, and nothing is submitted automatically.",
  },
  "upload.confirmAnalyze": {
    th: "วิเคราะห์และสร้าง",
    en: "Analyze & generate",
  },

  // The drop zone, and its checks on the file.
  "upload.file.onlyDocx": {
    th: "รองรับเฉพาะไฟล์ .docx",
    en: "Only .docx files are supported.",
  },
  "upload.file.tooLarge": {
    th: "ไฟล์นี้ใหญ่เกินไป จำกัดไม่เกิน 20 MB",
    en: "This file is too large. The limit is 20 MB.",
  },
  "upload.file.remove": { th: "นำ {name} ออก", en: "Remove {name}" },
  "upload.file.drop": {
    th: "วางไฟล์ข้อเสนอโครงการที่นี่ หรือ",
    en: "Drop your proposal here, or",
  },
  "upload.file.browse": { th: "เลือกไฟล์", en: "browse" },
  "upload.file.limits": {
    th: "ไฟล์ .docx ไม่เกิน 20 MB",
    en: ".docx, up to 20MB",
  },
} satisfies Record<string, Text>;
