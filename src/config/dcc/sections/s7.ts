// เนื้อหารอผู้เชี่ยวชาญ RDM ตรวจ (ร่างโดย AI, ธ.ค. 2026)
import type { DmpDraft } from "@/types/dmp";
import type { Bilingual, DccItem } from "../types";

const b = (th: string, en: string): Bilingual => ({ th, en });

const accessIs = (value: "open" | "shared" | "closed") => (draft: DmpDraft) => {
  const datasets = draft.dataset ?? [];
  return datasets.length > 0 && datasets.every((d) => d.access === value);
};

export const section7: DccItem[] = [
  {
    id: "7.1",
    section: 7,
    prompt: {
      th: "จะแชร์ข้อมูลกับใคร และภายใต้เงื่อนไขอะไร",
      en: "With whom will you share the data, and under what conditions?",
    },
    hint: {
      th: "ค่าที่เลือกจะเขียนเป็นระดับการเข้าถึง (access) ของชุดข้อมูลที่คุณเลือก",
      en: "Your choice is written as the access level of the datasets you select",
    },
    kind: "choice",
    options: [
      {
        id: "a",
        label: b("ทุกคนเข้าถึงได้โดยเสรี", "Anyone, openly"),
        summary: b("เผยแพร่ในคลังสาธารณะ ดาวน์โหลดได้โดยไม่ต้องขออนุญาต", "Publish in a public repository, downloadable without permission"),
        pros: [
          b("ถูกค้นเจอ ใช้ และอ้างอิงมากที่สุด", "Most findable, used and cited"),
          b("ตรงกับนโยบายเปิดข้อมูลของแหล่งทุนส่วนใหญ่", "Fits most funders' open data policies"),
        ],
        cons: [
          b("ควบคุมการนำไปใช้ไม่ได้ นอกจากผ่าน license", "Use cannot be controlled beyond the license"),
          b("ใช้ไม่ได้กับข้อมูลส่วนบุคคลที่ยังระบุตัวได้", "Unsuitable for data that still identify people"),
        ],
        writes: [{ target: "dataset", field: "access", value: "open" }],
        matches: accessIs("open"),
      },
      {
        id: "b",
        label: b("แชร์เมื่อมีผู้ขอ หรือภายใต้ข้อตกลงการใช้", "On request, or under a data use agreement"),
        summary: b("ผู้สนใจยื่นคำขอและลงนามข้อตกลงก่อนได้ข้อมูล", "Interested users apply and sign an agreement first"),
        pros: [
          b("ควบคุมผู้ใช้และวัตถุประสงค์ได้", "Control over who uses it and why"),
          b("ใช้กับข้อมูลอ่อนไหวที่ลบตัวตนไม่ครบได้", "Works for sensitive data that cannot be fully de-identified"),
        ],
        cons: [
          b("ผู้ใช้เข้าถึงช้ากว่าและมีบางส่วนถอดใจ", "Slower access, and some users give up"),
          b("ต้องมีคนพิจารณาคำขอตลอดหลังโครงการจบ", "Someone must handle requests after the project ends"),
        ],
        writes: [{ target: "dataset", field: "access", value: "shared" }],
        matches: accessIs("shared"),
      },
      {
        id: "c",
        label: b("ไม่แชร์ เก็บใช้ภายในทีมเท่านั้น", "Not shared; internal use only"),
        summary: b("ข้อมูลไม่ออกนอกทีมวิจัยและผู้ที่ได้รับอนุญาตในโครงการ", "Data stay with the research team and approved project members"),
        pros: [
          b("ปลอดภัยที่สุดสำหรับข้อมูลอ่อนไหวหรือมีข้อผูกพันทางสัญญา", "Safest for sensitive or contract-bound data"),
        ],
        cons: [
          b("ไม่ตรงกับนโยบายเปิดข้อมูลของแหล่งทุนบางแห่ง", "Conflicts with some funders' open data policies"),
          b("ผู้อื่นตรวจสอบหรือใช้ต่อไม่ได้", "Others cannot verify or reuse it"),
        ],
        writes: [{ target: "dataset", field: "access", value: "closed" }],
        matches: accessIs("closed"),
      },
    ],
  },
  {
    id: "7.2",
    section: 7,
    prompt: {
      th: "จะเปิดข้อมูลให้ใช้เมื่อใด",
      en: "When will you make the data available?",
    },
    kind: "choice",
    options: [
      {
        id: "a",
        label: b("พร้อมกับการตีพิมพ์บทความ", "At the time of publication"),
        summary: b("เผยแพร่ข้อมูลวันเดียวกับที่บทความออก", "Release the data the day the article appears"),
        pros: [
          b("ผู้อ่านตรวจสอบผลได้ทันที", "Readers can check results at once"),
          b("ข้อมูลและบทความอ้างอิงกันได้", "Data and article cite each other"),
        ],
        cons: [
          b("ต้องเตรียมข้อมูลให้เสร็จก่อนบทความตีพิมพ์", "Data must be ready before the paper is"),
        ],
      },
      {
        id: "b",
        label: b("เมื่อโครงการสิ้นสุด", "When the project ends"),
        summary: b("เปิดหลังเก็บและวิเคราะห์ข้อมูลครบทั้งโครงการ", "Release after all collection and analysis are done"),
        pros: [
          b("ข้อมูลครบถ้วน ไม่ต้องทยอยเปิดหลายรอบ", "Complete in one release"),
        ],
        cons: [
          b("ถ้าบทความออกก่อนจบโครงการ ผู้อ่านต้องรอ", "Readers wait if papers appear before the project ends"),
        ],
      },
      {
        id: "c",
        label: b("หลังช่วงเลื่อนการเปิด (embargo)", "After an embargo period"),
        summary: b("ถือไว้ช่วงหนึ่งเพื่อให้ทีมใช้ก่อน แล้วจึงเปิด", "Hold for a set period so the team uses it first, then release"),
        pros: [
          b("ทีมวิจัยได้สิทธิ์ใช้ก่อนใคร", "The team gets first use"),
        ],
        cons: [
          b("ต้องกำหนดวันที่ชัดเจนและติดตามให้เปิดตามกำหนด", "Needs a clear date and follow-through"),
        ],
      },
      {
        id: "d",
        label: b("ทยอยเปิดเป็นระยะระหว่างโครงการ", "Release in stages during the project"),
        summary: b("เปิดข้อมูลแต่ละชุดเมื่อเก็บและตรวจเสร็จ", "Release each dataset once collected and checked"),
        pros: [
          b("ได้รับผลตอบรับเร็ว และผู้อื่นใช้ได้ตั้งแต่ต้น", "Early feedback, and others can use it sooner"),
        ],
        cons: [
          b("ต้องจัดการเวอร์ชันและแก้ไขข้อมูลที่เปิดไปแล้ว", "Versions and corrections to released data must be managed"),
        ],
      },
    ],
  },
  {
    id: "7.3",
    section: 7,
    prompt: {
      th: "จำเป็นต้องจำกัดการแชร์ข้อมูลหรือไม่",
      en: "Are any restrictions on data sharing required?",
    },
    kind: "choice",
    options: [
      {
        id: "a",
        label: b("ไม่มีข้อจำกัด", "No restrictions"),
        summary: b("แชร์ได้เต็มที่ ไม่ติดเรื่องกฎหมายหรือสัญญา", "Free to share, with no legal or contractual limits"),
        pros: [
          b("ไม่มีภาระเพิ่มในการบริหารสิทธิ์", "No rights management overhead"),
        ],
        cons: [
          b("ควรตรวจซ้ำก่อนเปิดว่าไม่มีข้อมูลที่ไม่ควรเปิดปนอยู่", "Check again before release for anything that should not be public"),
        ],
      },
      {
        id: "b",
        label: b("จำกัดเพราะข้อมูลส่วนบุคคลหรือความยินยอม", "Restricted by personal data or consent"),
        summary: b("ผู้ร่วมวิจัยไม่ได้ยินยอมให้เปิดกว้าง หรือข้อมูลระบุตัวได้", "Participants did not agree to open release, or data identify them"),
        pros: [
          b("เคารพสิทธิ์ผู้ร่วมวิจัยและตรงตามกฎหมาย", "Respects participants and the law"),
        ],
        cons: [
          b("ข้อมูลถูกใช้ซ้ำน้อยลง", "Reduces reuse"),
        ],
      },
      {
        id: "c",
        label: b("จำกัดเพราะสัญญา สิทธิบัตร หรือผู้ร่วมทุน", "Restricted by contract, patent or sponsor"),
        summary: b("ข้อตกลงกับเจ้าของข้อมูลหรือผู้ร่วมทุนห้ามหรือเลื่อนการเปิด", "An agreement with a data owner or sponsor bars or delays release"),
        pros: [
          b("รักษาสัญญาและผลประโยชน์ของทุกฝ่าย", "Honours the agreement and each party's interests"),
        ],
        cons: [
          b("ต้องมีผู้ติดตามว่าเงื่อนไขหมดเมื่อใด", "Someone must track when the terms expire"),
        ],
      },
      {
        id: "d",
        label: b("จำกัดเพราะข้อมูลอ่อนไหวอื่น เช่น พิกัดสัตว์หายาก หรือความมั่นคง", "Restricted for other sensitivity, such as rare species locations"),
        summary: b("เปิดได้เฉพาะบางส่วน หรือลดความละเอียดของข้อมูลลง", "Release only part of it, or reduce its precision"),
        pros: [
          b("ป้องกันอันตรายต่อสิ่งมีชีวิตหรือชุมชน", "Prevents harm to species or communities"),
        ],
        cons: [
          b("ข้อมูลที่ลดความละเอียดอาจใช้ประโยชน์ได้น้อยลง", "Coarsened data may be less useful"),
        ],
      },
    ],
  },
  {
    id: "7.4",
    section: 7,
    prompt: {
      th: "จะทำอะไรเพื่อลดหรือแก้ข้อจำกัดในการแชร์",
      en: "What action will you take to overcome or minimise restrictions?",
    },
    hint: {
      th: "เลือกได้หลายวิธีที่ใช้ร่วมกัน ถ้าไม่มีข้อจำกัดในข้อก่อนหน้าให้เลือกข้อสุดท้าย",
      en: "Pick every action you will combine; if 7.3 had no restrictions choose the last option",
    },
    kind: "multi",
    options: [
      {
        id: "a",
        label: b("ลบตัวตนหรือลดความละเอียดของข้อมูล", "Anonymise or reduce detail"),
        summary: b("ตัดข้อมูลระบุตัวและปรับค่าให้หยาบลง แล้วจึงเปิด", "Strip identifiers and coarsen values, then release"),
        pros: [
          b("เปิดข้อมูลส่วนใหญ่ได้โดยไม่ละเมิดความเป็นส่วนตัว", "Most data can be released without privacy harm"),
        ],
        cons: [
          b("เสียรายละเอียดและย้อนกลับไม่ได้", "Loses detail and cannot be undone"),
        ],
      },
      {
        id: "b",
        label: b("ขอความยินยอมเพิ่มสำหรับการแชร์", "Ask for additional consent to share"),
        summary: b("กลับไปขออนุญาตผู้ร่วมวิจัยหรือเจ้าของข้อมูลให้ครอบคลุมการเปิด", "Go back to participants or owners for permission to release"),
        pros: [
          b("แก้ที่ต้นเหตุและแชร์ข้อมูลเต็มรูปแบบได้", "Fixes the cause and allows full sharing"),
        ],
        cons: [
          b("ติดต่อทุกคนได้ยากและใช้เวลา", "Hard and slow to reach everyone"),
        ],
      },
      {
        id: "c",
        label: b("เปิดให้เข้าถึงแบบควบคุมผ่านข้อตกลงการใช้", "Controlled access with a data use agreement"),
        summary: b("เก็บข้อมูลเต็มไว้ ผู้ขอใช้ลงนามเงื่อนไขก่อนรับ", "Keep the full data; requesters sign terms before receiving"),
        pros: [
          b("เปิดข้อมูลที่ลบตัวตนไม่ได้ให้ผู้ใช้ที่เหมาะสม", "Gets data that cannot be anonymised to suitable users"),
        ],
        cons: [
          b("ต้องมีกระบวนการและผู้พิจารณาคำขอ", "Needs a process and a reviewer"),
        ],
      },
      {
        id: "d",
        label: b("เปิดเฉพาะข้อมูลสรุปหรือข้อมูลที่ไม่อ่อนไหว", "Release only summary or non-sensitive data"),
        summary: b("เผยแพร่ตารางสรุปหรือชุดย่อย ส่วนข้อมูลดิบเก็บไว้", "Publish summary tables or a subset and keep the raw data"),
        pros: [
          b("ทำได้เร็วและเสี่ยงต่ำ", "Quick and low risk"),
        ],
        cons: [
          b("ผู้อื่นทำซ้ำหรือวิเคราะห์ใหม่ได้จำกัด", "Limits replication and reanalysis"),
        ],
      },
      {
        id: "e",
        label: b("ไม่มีข้อจำกัดที่ต้องแก้", "No restrictions to overcome"),
        summary: b("ไม่ต้องมีมาตรการเพิ่ม", "No further action is needed"),
        pros: [
          b("ไม่มีภาระงานเพิ่ม", "No extra work"),
        ],
        cons: [
          b("ควรทบทวนอีกครั้งหากขอบเขตข้อมูลเปลี่ยน", "Review again if the scope of the data changes"),
        ],
      },
    ],
  },
  {
    id: "7.5",
    section: 7,
    prompt: {
      th: "ผู้สนใจจะรู้ได้อย่างไรว่ามีข้อมูลนี้",
      en: "How will potential users find out about your data?",
    },
    hint: {
      th: "เลือกได้หลายช่องทาง",
      en: "Pick every channel you will use",
    },
    kind: "multi",
    options: [
      {
        id: "a",
        label: b("DOI และการอ้างอิงในบทความ", "DOI and citation in the article"),
        summary: b("ใส่ DOI ของชุดข้อมูลและประโยคแจ้งการเข้าถึงข้อมูลในบทความ", "Cite the dataset DOI and add a data availability statement"),
        pros: [
          b("ผู้อ่านบทความเข้าถึงข้อมูลได้ตรง ๆ", "Article readers reach the data directly"),
          b("ได้การอ้างอิงในชุดข้อมูลเอง", "The dataset itself can be cited"),
        ],
        cons: [
          b("ผู้ที่ไม่ได้อ่านบทความอาจไม่รู้", "People who never read the article may not know"),
        ],
      },
      {
        id: "b",
        label: b("ให้คลังข้อมูลทำดัชนีและเปิดให้ค้นหา", "Repository catalogue and search"),
        summary: b("ใช้ metadata ที่คลังเผยแพร่ ให้เครื่องมือค้นหาข้อมูลเก็บไปจัดทำดัชนี", "Metadata published by the repository gets indexed by data search tools"),
        pros: [
          b("คนนอกโครงการค้นพบได้เอง", "Strangers can discover it unaided"),
        ],
        cons: [
          b("ผลค้นหาขึ้นกับคุณภาพ metadata ที่เราใส่", "Visibility depends on the quality of your metadata"),
        ],
      },
      {
        id: "c",
        label: b("เขียนบทความข้อมูล (data paper)", "Publish a data paper"),
        summary: b("ตีพิมพ์บทความอธิบายชุดข้อมูลในวารสารที่รับ", "Publish a paper describing the dataset in a suitable journal"),
        pros: [
          b("ได้ผลงานตีพิมพ์และการอ้างอิงเพิ่ม", "Earns a publication and citations"),
        ],
        cons: [
          b("ใช้เวลาเขียนและผ่านการพิจารณา", "Takes time to write and review"),
        ],
      },
      {
        id: "d",
        label: b("ประชาสัมพันธ์ผ่านเว็บไซต์และเครือข่ายนักวิจัย", "Announce on websites and research networks"),
        summary: b("แจ้งในเว็บของโครงการ สถาบัน การประชุม และโซเชียลมีเดียทางวิชาการ", "Post on project and institute sites, at conferences and on academic social media"),
        pros: [
          b("ถึงกลุ่มเป้าหมายเฉพาะได้ตรง", "Reaches a specific audience directly"),
        ],
        cons: [
          b("ต้องมีคนอัปเดตข่าวสารต่อเนื่อง", "Someone must keep posting"),
        ],
      },
      {
        id: "e",
        label: b("ไม่เผยแพร่ ข้อมูลไม่เปิดให้ผู้อื่น", "No publicising; data are not shared"),
        summary: b("เนื่องจากไม่แชร์ จึงไม่ต้องประกาศการมีอยู่ของข้อมูล", "Since nothing is shared there is nothing to announce"),
        pros: [
          b("ไม่มีภาระงานประชาสัมพันธ์", "No outreach work"),
        ],
        cons: [
          b("ผู้อื่นไม่ทราบว่ามีข้อมูลเพื่อขอใช้ในกรณีที่เหมาะสม", "Others cannot know to request it where that would be appropriate"),
        ],
      },
    ],
  },
];
