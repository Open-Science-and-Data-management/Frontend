import type { Text } from "./text";

/**
 * The dashboards (researcher and committee), the first-visit welcome, the
 * public landing page, and the how-it-works pieces they share with Help.
 * English is word for word what these said before.
 */
export const dashboardMessages = {
  // Both dashboards.
  "dash.pageTitle": {
    th: "แดชบอร์ด | DMP-Researcher",
    en: "Dashboard | DMP-Researcher",
  },
  "dash.morning": { th: "อรุณสวัสดิ์", en: "Good morning" },
  "dash.afternoon": { th: "สวัสดีตอนบ่าย", en: "Good afternoon" },
  "dash.evening": { th: "สวัสดีตอนเย็น", en: "Good evening" },
  "dash.toName": { th: " คุณ{name}", en: ", {name}" },
  "dash.viewAll": { th: "ดูทั้งหมด", en: "View all" },
  "dash.overdue": { th: "เลยกำหนด {count}", en: "{count} overdue" },

  // The researcher's dashboard.
  "dash.nothingUrgent": {
    th: "ไม่มีเรื่องเร่งด่วน งานของคุณเรียบร้อยดี",
    en: "Nothing urgent. You're all caught up.",
  },
  "dash.youHave": { th: "คุณมี{list}", en: "You have {list}." },
  "dash.listSep": { th: ", ", en: ", " },
  "dash.listAnd": { th: " และ", en: " and " },
  "dash.dueThisWeek.one": {
    th: "งาน {count} งานครบกำหนดสัปดาห์นี้",
    en: "{count} task due this week",
  },
  "dash.dueThisWeek.other": {
    th: "งาน {count} งานครบกำหนดสัปดาห์นี้",
    en: "{count} tasks due this week",
  },
  "dash.overdueTasks": { th: "งานเลยกำหนด {count} งาน", en: "{count} overdue" },
  "dash.waitingApproval.one": {
    th: "แผน {count} แผนรอคณะกรรมการอนุมัติ",
    en: "{count} plan waiting on committee approval",
  },
  "dash.waitingApproval.other": {
    th: "แผน {count} แผนรอคณะกรรมการอนุมัติ",
    en: "{count} plans waiting on committee approval",
  },
  "dash.uploadProposal": { th: "อัปโหลดข้อเสนอโครงการ", en: "Upload proposal" },
  "dash.continue": { th: "ทำต่อ “{title}”", en: "Continue “{title}”" },
  "dash.untitled": { th: "DMP ไม่มีชื่อ", en: "Untitled DMP" },
  "dash.openTasksButton": { th: "เปิดงานของฉัน", en: "Open my tasks" },
  "dash.countSep": { th: " · ", en: " · " },
  "dash.inReview": { th: "รอพิจารณา {count}", en: "{count} in review" },
  "dash.approved": { th: "อนุมัติแล้ว {count}", en: "{count} approved" },
  "dash.draft": { th: "ฉบับร่าง {count}", en: "{count} draft" },
  "dash.noPlans": { th: "ยังไม่มีแผน", en: "No plans yet" },
  "dash.openTasks": { th: "งานที่ยังเปิดอยู่", en: "Open tasks" },
  "dash.nothingOpen": { th: "ไม่มีงานค้าง", en: "Nothing open" },
  "dash.inProgress": { th: "กำลังทำ {count}", en: "{count} in progress" },
  "dash.toDo": { th: "ยังไม่เริ่ม {count}", en: "{count} to do" },
  "dash.dueWeek": { th: "ครบกำหนดสัปดาห์นี้", en: "Due this week" },
  "dash.nextDue": { th: "ครบกำหนดถัดไป: {date}", en: "Next due: {date}" },
  "dash.nothingDue": {
    th: "ไม่มีงานใกล้ครบกำหนด",
    en: "Nothing due soon",
  },
  "dash.aiTokens": { th: "โทเคน AI", en: "AI tokens" },
  "dash.loading": { th: "กำลังโหลด…", en: "Loading…" },
  "dash.usedNoLimit": {
    th: "ใช้ไป {used} ไม่จำกัดจำนวน",
    en: "{used} used, no limit",
  },
  "dash.leftOf": { th: "เหลือจาก {limit}", en: "left of {limit}" },

  // Tasks coming up.
  "dash.upcoming.title": { th: "งานที่ใกล้เข้ามา", en: "Tasks coming up" },
  "dash.upcoming.hint": {
    th: "เรียงตามวันครบกำหนด คลิกงานเพื่อเปิด",
    en: "Sorted by due date. Click a task to open it.",
  },
  "dash.upcoming.none": {
    th: "ไม่มีกำหนดส่งที่ใกล้เข้ามา",
    en: "No upcoming deadlines",
  },
  "dash.upcoming.noneHint": {
    th: "งานที่มีวันครบกำหนดจะแสดงที่นี่",
    en: "Tasks with a due date show up here.",
  },
  "due.overdue": { th: "เลยกำหนด", en: "Overdue" },
  "due.due_soon": { th: "ใกล้ครบกำหนด", en: "Due soon" },
  "due.upcoming": { th: "กำลังจะถึง", en: "Upcoming" },

  // Plan approval.
  "dash.approvals.title": { th: "การอนุมัติแผน", en: "Plan approval" },
  "dash.approvals.hint": {
    th: "สถานะของแผนที่คุณส่งให้คณะกรรมการ",
    en: "Where your submitted plans stand with the committee.",
  },
  "dash.approvals.none": {
    th: "ยังไม่ได้ส่งแผน",
    en: "Nothing submitted yet",
  },
  "dash.approvals.noneHint": {
    th: "แผนที่คุณส่งขออนุมัติจะติดตามได้ที่นี่",
    en: "Plans you submit for approval are tracked here.",
  },
  "dash.approvals.in_review": { th: "รอพิจารณา", en: "In review" },
  "dash.approvals.returned": { th: "ส่งกลับแล้ว", en: "Sent back" },
  "dash.approvals.approved": { th: "อนุมัติแล้ว", en: "Approved" },
  "dash.approvals.chip": {
    th: "ฉบับที่ {number} · {state}",
    en: "v{number} · {state}",
  },
  "dash.approvals.yourCommittee": {
    th: "คณะกรรมการของคุณ",
    en: "your committee",
  },
  "dash.approvals.theCommittee": { th: "คณะกรรมการ", en: "the committee" },
  "dash.approvals.waitingOn": {
    th: "รอ {who} · ส่งเมื่อ {when}",
    en: "Waiting on {who} · submitted {when}.",
  },
  "dash.approvals.sentBackNote": {
    th: "{who} ส่งกลับ: “{note}”",
    en: "Sent back by {who}: “{note}”",
  },
  "dash.approvals.sentBack": {
    th: "{who} ส่งกลับแล้ว",
    en: "Sent back by {who}.",
  },
  "dash.approvals.approvedOn": {
    th: "{who} อนุมัติเมื่อ {date}",
    en: "Approved by {who} on {date}.",
  },
  "dash.approvals.approvedBy": {
    th: "{who} อนุมัติแล้ว",
    en: "Approved by {who}.",
  },

  // Project progress.
  "dash.progress.title": { th: "ความคืบหน้าโครงการ", en: "Project progress" },
  "dash.progress.hint": {
    th: "ความคืบหน้าตามวงจรชีวิตข้อมูลของแผนแต่ละโครงการ",
    en: "Lifecycle progress of each project's plan.",
  },
  "dash.progress.committeeHint": {
    th: "ความคืบหน้าของโครงการที่คุณดูแล",
    en: "How the projects you oversee are getting on.",
  },
  "dash.progress.none": {
    th: "ยังไม่มีโครงการที่มีแผน",
    en: "No projects with a plan yet",
  },
  "dash.progress.of": {
    th: "ความคืบหน้าของ {name}",
    en: "{name} progress",
  },
  "dash.progress.approvedNoTasks": {
    th: "แผนได้รับอนุมัติแล้ว ยังไม่ได้สร้างงาน",
    en: "Plan approved. No tasks generated yet.",
  },
  "dash.progress.tasksAfterApproval": {
    th: "งานจะถูกสร้างเมื่อแผนได้รับอนุมัติ",
    en: "Tasks are created once the plan is approved.",
  },
  "dash.progress.done": {
    th: "เสร็จแล้ว {done} จาก {total} งาน",
    en: "{done} of {total} tasks done",
  },

  // Where a plan's timeline stands (config/dashboard.ts timelineOf).
  "dashboard.timeline.week": {
    th: "สัปดาห์ที่ {current} จาก {total}",
    en: "Week {current} of {total}",
  },
  "dashboard.timeline.starts": { th: "เริ่ม {date}", en: "Starts {date}" },
  "dashboard.timeline.ended": {
    th: "สิ้นสุดช่วงเวลาแล้ว",
    en: "Timeline ended",
  },
  "dashboard.timeline.none": {
    th: "ยังไม่ได้กำหนดช่วงเวลา",
    en: "No timeline set",
  },

  // The committee's dashboard.
  "committee.nothingWaiting": {
    th: "ไม่มีแผนรอการตัดสินของคุณ พิจารณาครบทุกแผนแล้ว",
    en: "Nothing is waiting for your decision. You're all caught up.",
  },
  "committee.waitingOne": {
    th: "มี 1 แผนรอการตัดสินของคุณ",
    en: "1 plan is waiting for your decision.",
  },
  "committee.waitingOneSince": {
    th: "มี 1 แผนรอการตัดสินของคุณ ส่งมาเมื่อ {days}ที่แล้ว",
    en: "1 plan is waiting for your decision, submitted {days} ago.",
  },
  "committee.waitingMany": {
    th: "มี {count} แผนรอการตัดสินของคุณ แผนที่รอนานที่สุดรอมาแล้ว {days}",
    en: "{count} plans are waiting for your decision. The oldest has been waiting {days}.",
  },
  "committee.waitingManyPlain": {
    th: "มี {count} แผนรอการตัดสินของคุณ",
    en: "{count} plans are waiting for your decision.",
  },
  "committee.day.one": { th: "1 วัน", en: "1 day" },
  "committee.day.other": { th: "{count} วัน", en: "{count} days" },
  "committee.reviewNext": {
    th: "พิจารณาแผนถัดไป",
    en: "Review next plan",
  },
  "committee.browseProjects": { th: "ดูโครงการ", en: "Browse projects" },
  "committee.waitingMine": {
    th: "รอให้ฉันพิจารณา",
    en: "Waiting my review",
  },
  "committee.queueEmpty": { th: "คิวว่าง", en: "Queue is empty" },
  "committee.submittedThisWeek": {
    th: "ส่งมาสัปดาห์นี้ {count}",
    en: "{count} submitted this week",
  },
  "committee.approvedByYou": {
    th: "อนุมัติโดยคุณ",
    en: "Approved by you",
  },
  "committee.noDecisions": { th: "ยังไม่มีการตัดสิน", en: "No decisions yet" },
  "committee.ofDecisions.one": {
    th: "จากการตัดสิน {count} ครั้ง · ส่งกลับ {returned}",
    en: "of {count} decision · {returned} sent back",
  },
  "committee.ofDecisions.other": {
    th: "จากการตัดสิน {count} ครั้ง · ส่งกลับ {returned}",
    en: "of {count} decisions · {returned} sent back",
  },
  "committee.longestWaiting": { th: "รอนานที่สุด", en: "Longest waiting" },
  "committee.none": { th: "ไม่มี", en: "None" },
  "committee.planVersion": {
    th: "{title} · ฉบับที่ {number}",
    en: "{title} · v{number}",
  },
  "committee.nothingWaitingShort": {
    th: "ไม่มีแผนรอ",
    en: "Nothing waiting",
  },
  "committee.overseeing": {
    th: "โครงการที่ดูแล",
    en: "Projects overseeing",
  },
  "committee.withOverdue": {
    th: "มีงานเลยกำหนด {count} โครงการ",
    en: "{count} with overdue tasks",
  },
  "committee.noOverdue": { th: "ไม่มีงานเลยกำหนด", en: "No overdue tasks" },

  // Awaiting your review.
  "awaiting.title": { th: "รอให้คุณพิจารณา", en: "Awaiting your review" },
  "awaiting.hint": {
    th: "เรียงตามเวลาที่รอ คลิกแผนเพื่อเปิดหน้าพิจารณา",
    en: "Sorted by waiting time. Click a plan to open its review.",
  },
  "awaiting.noneHint": {
    th: "แผนที่ส่งใหม่และฉบับแก้ไขจะมาอยู่ที่นี่",
    en: "New submissions and revisions land here.",
  },
  "awaiting.version": { th: "DMP ฉบับที่ {number}", en: "DMP v{number}" },
  "awaiting.revision": {
    th: "ฉบับแก้ไข · สำคัญ {major}",
    en: "revision · {major} major",
  },
  "awaiting.first": { th: "ส่งครั้งแรก", en: "first submission" },
  "awaiting.today": { th: "วันนี้", en: "Today" },
  "awaiting.daysWaiting": {
    th: "รอมา {count} วัน",
    en: "{count} days waiting",
  },
  "awaiting.showing": {
    th: "แสดง {count} แผนที่รอนานที่สุดจากทั้งหมด {total} ",
    en: "Showing the {count} longest-waiting of {total}. ",
  },
  "awaiting.footer": {
    th: "คิวจะอัปเดตเมื่อคุณตัดสิน โดยแผนที่เก่าที่สุดอยู่ก่อน",
    en: "The queue updates as you decide, oldest plan first.",
  },

  // Recently decided by you.
  "decided.title": {
    th: "ตัดสินล่าสุดโดยคุณ",
    en: "Recently decided by you",
  },
  "decided.hint": {
    th: "การอนุมัติและการส่งกลับล่าสุดของคุณ",
    en: "Your latest approvals and returns.",
  },
  "decided.noneHint": {
    th: "แผนที่คุณอนุมัติหรือส่งกลับจะแสดงที่นี่",
    en: "Plans you approve or send back are listed here.",
  },

  // First visit, and the public landing page.
  "welcome.heading": {
    th: "เปลี่ยนข้อเสนอโครงการวิจัยของคุณให้เป็นแผนการจัดการข้อมูล",
    en: "Turn your research proposal into a Data Management Plan",
  },
  "welcome.body": {
    th: "AI ร่างแผนที่สอดคล้องกับ maDMP และหลัก FAIR จากข้อเสนอโครงการของคุณ คุณตรวจและยืนยันทุกช่องเอง และคณะกรรมการเป็นผู้ตัดสิน AI ไม่อนุมัติสิ่งใดเลย",
    en: "AI drafts a FAIRer maDMP-compliant plan from your proposal. You check and confirm every field, and your committee makes the decision. AI never approves anything.",
  },
  "welcome.createFirst": {
    th: "สร้าง DMP แรกของคุณ",
    en: "Create your first DMP",
  },
  "welcome.noSample": {
    th: "ยังไม่มีตัวอย่าง DMP แบบแนะนำทีละขั้น",
    en: "A sample DMP walkthrough isn't available yet.",
  },
  "landing.pageTitle": {
    th: "DMP-Researcher | แผนการจัดการข้อมูลที่ร่างด้วย AI",
    en: "DMP-Researcher | Data management plans, drafted with AI",
  },
  "landing.home": { th: "หน้าแรก", en: "Home" },
  "landing.openApp": { th: "เข้าสู่แอป", en: "Open app" },
  "landing.signIn": { th: "เข้าสู่ระบบ", en: "Sign in" },
  "landing.signUp": { th: "สมัครสมาชิก", en: "Sign up" },
  "landing.toDashboard": {
    th: "ไปที่แดชบอร์ดของคุณ",
    en: "Go to your dashboard",
  },
  "landing.createAccount": { th: "สร้างบัญชี", en: "Create an account" },
  "landing.howItWorks": { th: "ใช้งานอย่างไร", en: "How it works" },
  "landing.forResearchers": { th: "สำหรับนักวิจัย", en: "For researchers" },
  "landing.forResearchersBody": {
    th: "อัปโหลดข้อเสนอโครงการแล้วให้ AI ร่างแผน ตรวจทุกช่องด้วยตัวเอง ส่งแผน แล้วติดตามงานที่แตกออกมาจากแผน",
    en: "Upload a proposal and let AI draft the plan. Check every field yourself, submit it, then track the tasks it turns into.",
  },
  "landing.forCommittee": {
    th: "สำหรับกรรมการ",
    en: "For committee members",
  },
  "landing.forCommitteeBody": {
    th: "ดูแผนที่ส่งมาแต่ละแผนตามที่ส่งมาจริง ดูว่าฉบับแก้ไขเปลี่ยนอะไร แล้วอนุมัติหรือส่งกลับพร้อมความเห็น",
    en: "See each submitted plan exactly as it was sent, what changed in a revision, and approve it or send it back with comments.",
  },
  "landing.faq": { th: "คำถามที่พบบ่อย", en: "Frequently asked questions" },
  "landing.license": { th: "สัญญาอนุญาต MIT", en: "MIT License" },

  // How it works: shared by the landing page, the welcome and Help.
  "howItWorks.upload": { th: "อัปโหลด", en: "Upload" },
  "howItWorks.uploadBody": {
    th: "ส่งข้อเสนอโครงการวิจัยของคุณเป็นไฟล์ .docx",
    en: "Share your research proposal as a .docx file.",
  },
  "howItWorks.drafts": { th: "AI ร่างแผน", en: "AI drafts" },
  "howItWorks.draftsBody": {
    th: "AI อ่านข้อเสนอแล้วร่างแผนที่สอดคล้องกับ maDMP และหลัก FAIR",
    en: "AI reads it and drafts a FAIRer maDMP-compliant plan.",
  },
  "howItWorks.submit": { th: "ตรวจและส่ง", en: "Review & submit" },
  "howItWorks.submitBody": {
    th: "คุณตรวจ ยืนยัน และส่งแผนให้คณะกรรมการ",
    en: "You review, confirm, and submit it to your committee.",
  },
  "howItWorks.prepare": { th: "สิ่งที่ต้องเตรียม", en: "What to prepare" },
  "howItWorks.prepareBody": {
    th: "ข้อเสนอโครงการวิจัยเป็นไฟล์ .docx ขนาดไม่เกิน 20MB",
    en: "A research proposal in .docx format, up to 20MB.",
  },
  "faq.formats": {
    th: "อัปโหลดไฟล์รูปแบบใดได้บ้าง",
    en: "What file formats can I upload?",
  },
  "faq.formatsAnswer": {
    th: "ขณะนี้รองรับข้อเสนอโครงการไฟล์ .docx ขนาดไม่เกิน 20MB",
    en: "Currently .docx proposals, up to 20MB.",
  },
  "faq.aiSubmits": {
    th: "AI ส่งแผนเองได้หรือไม่",
    en: "Does AI ever submit a plan on its own?",
  },
  "faq.aiSubmitsAnswer": {
    th: "ไม่ได้ AI ทำได้เพียงร่างและเสนอแนะ คนต้องยืนยันช่องที่จำเป็นเสมอ และคณะกรรมการเป็นผู้ตัดสินอนุมัติขั้นสุดท้าย",
    en: "No. AI only drafts and suggests. A person always confirms required fields, and your committee makes the final approval decision.",
  },
  "faq.quota": {
    th: "โควตาการสร้างด้วย AI ของฉันเป็นอย่างไร",
    en: "What happens to my AI generation quota?",
  },
  "faq.quotaAnswer": {
    th: "คุณมีงบโทเคนสำหรับวิเคราะห์ข้อเสนอโครงการ สร้างช่องใหม่ และคุยกับผู้ช่วย มาตรวัดแสดงยอดที่เหลือตามที่บริการ AI นับ",
    en: "You have a token budget for analyzing proposals, regenerating fields and chatting with the assistant. The meter shows what's left, as the AI service counts it.",
  },
  "faq.editApproved": {
    th: "แก้ไขแผนหลังได้รับอนุมัติแล้วได้หรือไม่",
    en: "Can I edit a plan after it's approved?",
  },
  "faq.editApprovedAnswer": {
    th: "ได้ การแก้ไขแต่ละครั้งจะถูกจัดเป็นการแก้ไขเล็กน้อยหรือสำคัญตามสิ่งที่เปลี่ยน และการแก้ไขที่สำคัญต้องกลับไปให้คณะกรรมการอนุมัติ",
    en: "Yes. Each edit is classed as minor or major depending on what changed, and major edits go back to your committee for approval.",
  },
} satisfies Record<string, Text>;
