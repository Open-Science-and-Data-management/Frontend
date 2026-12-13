// เนื้อหารอผู้เชี่ยวชาญ RDM ตรวจ (ร่างโดย AI, ธ.ค. 2026)
import type { DccItem } from "../types";

export const section1: DccItem[] = [
  {
    id: "1.1",
    section: 1,
    prompt: {
      th: "ข้อมูลพื้นฐาน เช่น ชื่อโครงการ ชื่อผู้วิจัย ช่องทางติดต่อ เลขอ้างอิงหรือรหัสโครงการ",
      en: "Basic information e.g. project title, your name, contact details, reference numbers / IDs",
    },
    hint: {
      th: "ตรวจว่าข้อมูลที่กรอกไว้ในแผนถูกต้องและเป็นปัจจุบัน",
      en: "Check that what is already in the plan is correct and up to date",
    },
    kind: "confirm",
    confirmFields: ["title", "contributor", "begin_date", "end_date"],
  },
  {
    id: "1.2",
    section: 1,
    prompt: {
      th: "สรุปงานวิจัยเพื่ออธิบายวัตถุประสงค์ของการเก็บข้อมูล",
      en: "A summary of the research to explain the purpose for which data are being collected.",
    },
    hint: {
      th: "อ่านคำอธิบายโครงการในแผนว่าบอกเหตุผลที่ต้องเก็บข้อมูลชัดเจนพอหรือยัง",
      en: "Check the project description says clearly why the data are collected",
    },
    kind: "confirm",
    confirmFields: ["description"],
  },
  {
    id: "1.3",
    section: 1,
    prompt: {
      th: "รายละเอียดนโยบายและระเบียบที่เกี่ยวข้อง เช่น นโยบายข้อมูลของสถาบันหรือแนวปฏิบัติของภาควิชา",
      en: "Details of related policies and procedures e.g. institutional data policy or departmental guidelines.",
    },
    hint: {
      th: "เลือกแหล่งนโยบายที่มีผลกับโครงการนี้มากที่สุด",
      en: "Pick the policy source that applies most to this project",
    },
    kind: "choice",
    options: [
      {
        id: "a",
        label: { th: "นโยบายข้อมูลของสถาบัน", en: "Institutional data policy" },
        summary: {
          th: "ทำตามนโยบายจัดการข้อมูลวิจัยที่สถาบันประกาศใช้",
          en: "Follow the research data policy issued by the institution",
        },
        pros: [
          { th: "ชัดเจน มีผลผูกพันกับทุกโครงการในสถาบัน", en: "Clear and binding for every project at the institution" },
          { th: "ขอคำปรึกษาจากหน่วยงานกลางได้", en: "Central units can advise" },
        ],
        cons: [
          { th: "อาจเขียนกว้าง ไม่ตรงกับงานเฉพาะสาขา", en: "May be too general for a specific field" },
        ],
      },
      {
        id: "b",
        label: { th: "แนวปฏิบัติของภาควิชาหรือหน่วยวิจัย", en: "Departmental or lab guidelines" },
        summary: {
          th: "ใช้แนวปฏิบัติภายในของภาควิชาหรือกลุ่มวิจัย",
          en: "Use the internal guidelines of the department or research group",
        },
        pros: [
          { th: "ตรงกับวิธีทำงานจริงของสาขา", en: "Matches how the field actually works" },
          { th: "สมาชิกในทีมคุ้นเคยอยู่แล้ว", en: "Team members already know it" },
        ],
        cons: [
          { th: "มักไม่เป็นลายลักษณ์อักษร ตรวจสอบยาก", en: "Often unwritten and hard to verify" },
        ],
      },
      {
        id: "c",
        label: { th: "เงื่อนไขของแหล่งทุน", en: "Funder requirements" },
        summary: {
          th: "ทำตามข้อกำหนดด้านข้อมูลที่ระบุในสัญญาทุน",
          en: "Follow the data requirements stated in the funding agreement",
        },
        pros: [
          { th: "เป็นเงื่อนไขที่ต้องทำตามอยู่แล้ว", en: "Already mandatory" },
          { th: "ช่วยให้ผ่านการตรวจของผู้ให้ทุน", en: "Helps pass the funder's checks" },
        ],
        cons: [
          { th: "ไม่ครอบคลุมทุกเรื่อง เช่น การเก็บรักษาหลังจบทุน", en: "Does not cover everything, e.g. keeping data after the grant ends" },
        ],
      },
      {
        id: "d",
        label: { th: "ยังไม่มีนโยบายที่ใช้ได้", en: "No applicable policy yet" },
        summary: {
          th: "ยังไม่พบนโยบายที่เกี่ยวข้อง จะกำหนดแนวปฏิบัติเองในแผน",
          en: "No relevant policy found; the plan sets its own practices",
        },
        pros: [
          { th: "กำหนดให้เหมาะกับโครงการได้อิสระ", en: "Free to tailor the rules to the project" },
        ],
        cons: [
          { th: "ไม่มีหลักอ้างอิงเมื่อมีข้อโต้แย้ง", en: "Nothing to point to when disputes arise" },
          { th: "อาจขัดกับระเบียบที่ยังไม่รู้", en: "May conflict with rules you have not found" },
        ],
      },
    ],
  },
];
