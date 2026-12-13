// เนื้อหารอผู้เชี่ยวชาญ RDM ตรวจ (ร่างโดย AI, ธ.ค. 2026)
import type { DmpDraft } from "@/types/dmp";
import type { Bilingual, DccItem } from "../types";

type Dataset = NonNullable<DmpDraft["dataset"]>[number];

const b = (th: string, en: string): Bilingual => ({ th, en });

const everyDataset = (draft: DmpDraft, test: (d: Dataset) => boolean) => {
  const datasets = draft.dataset ?? [];
  return datasets.length > 0 && datasets.every(test);
};

const repositoryIs = (name: string) => (draft: DmpDraft) =>
  everyDataset(draft, (d) => d.preservation?.repository === name);

const STATEMENT_ALL =
  "All data underlying the findings will be preserved and made available, together with documentation.";
const STATEMENT_SELECTED =
  "Only the data needed to validate the published findings will be preserved; raw and intermediate files will be discarded.";
const STATEMENT_RAW =
  "Raw data and processed data will both be preserved so that analyses can be reproduced from the start.";

const REPO_INSTITUTIONAL = "Institutional repository";
const REPO_ZENODO = "Zenodo";
const REPO_DISCIPLINE = "Discipline-specific repository";
const DURATION = "10 years";

export const section6: DccItem[] = [
  {
    id: "6.1",
    section: 6,
    prompt: {
      th: "ข้อมูลใดต้องเก็บไว้หรือทำลายตามข้อกำหนดของสัญญา กฎหมาย หรือระเบียบ",
      en: "Which data must be retained or destroyed for contractual, legal, or regulatory purposes?",
    },
    kind: "choice",
    options: [
      {
        id: "a",
        label: b("ต้องเก็บตามระยะเวลาที่แหล่งทุนหรือสถาบันกำหนด", "Retain for a period set by funder or institution"),
        summary: b("เก็บข้อมูลหลักฐานไว้ตามจำนวนปีที่ข้อกำหนดระบุ แล้วจึงทบทวน", "Keep the evidence for the stated number of years, then review"),
        pros: [
          b("ตอบข้อกำหนดของแหล่งทุนได้ครบ", "Meets funder requirements"),
        ],
        cons: [
          b("ต้องมีที่เก็บและผู้ดูแลตลอดช่วงนั้น", "Needs storage and a custodian throughout"),
        ],
      },
      {
        id: "b",
        label: b("ต้องทำลายข้อมูลส่วนบุคคลเมื่อวิจัยเสร็จ", "Destroy personal data when the research ends"),
        summary: b("ตามความยินยอมหรือกฎหมาย ลบข้อมูลที่ระบุตัวบุคคลเมื่อหมดความจำเป็น", "Delete identifiable data once no longer needed, as consent or law requires"),
        pros: [
          b("ลดความเสี่ยงข้อมูลรั่วในระยะยาว", "Lowers long-term leak risk"),
          b("สอดคล้องกับกฎหมายคุ้มครองข้อมูลส่วนบุคคล", "Aligns with personal data protection law"),
        ],
        cons: [
          b("ตรวจสอบผลย้อนหลังจากข้อมูลดิบไม่ได้", "Results cannot be re-checked from raw data later"),
        ],
      },
      {
        id: "c",
        label: b("มีทั้งส่วนที่ต้องเก็บและส่วนที่ต้องทำลาย", "Some data kept, some destroyed"),
        summary: b("แยกชุดข้อมูลตามข้อกำหนดแล้วจัดการต่างกัน", "Split datasets by requirement and treat each differently"),
        pros: [
          b("เก็บเท่าที่จำเป็น ลดภาระและความเสี่ยง", "Keep only what is needed, less burden and risk"),
        ],
        cons: [
          b("ต้องทำรายการและติดตามว่าไฟล์ไหนอยู่ฝั่งไหน", "Need an inventory of which file falls where"),
        ],
      },
      {
        id: "d",
        label: b("ไม่มีข้อกำหนดเฉพาะ", "No specific requirement"),
        summary: b("ไม่มีสัญญา กฎหมาย หรือระเบียบที่บังคับระยะเวลาเก็บ", "No contract, law or rule sets a retention period"),
        pros: [
          b("ตัดสินใจเองได้ว่าเก็บอะไรนานเท่าไร", "Free to decide what to keep and for how long"),
        ],
        cons: [
          b("ควรตรวจกับสำนักงานวิจัยก่อน เพราะข้อกำหนดบางอย่างไม่ชัดเจน", "Check with the research office first, as some rules are easy to miss"),
        ],
      },
    ],
  },
  {
    id: "6.2",
    section: 6,
    prompt: {
      th: "ข้อมูลนี้คาดว่าจะถูกนำไปใช้ในงานวิจัยอะไรได้บ้าง",
      en: "What are the foreseeable research uses for your data?",
    },
    hint: {
      th: "เลือกได้หลายแบบ ข้อนี้ช่วยตัดสินว่าควรเก็บอะไรและเตรียมเอกสารระดับไหน",
      en: "Pick all that apply; it guides what to keep and how much to document",
    },
    kind: "multi",
    options: [
      {
        id: "a",
        label: b("ตรวจสอบและทำซ้ำผลของงานนี้", "Validate and replicate this study"),
        summary: b("ผู้อื่นใช้ข้อมูลยืนยันผลที่ตีพิมพ์", "Others use the data to confirm published results"),
        pros: [
          b("เพิ่มความน่าเชื่อถือของผลงาน", "Strengthens credibility"),
        ],
        cons: [
          b("ต้องเก็บโค้ดและขั้นตอนวิเคราะห์ไว้ด้วย", "Code and analysis steps must be kept too"),
        ],
      },
      {
        id: "b",
        label: b("ต่อยอดโดยทีมวิจัยเอง", "Follow-up work by our own team"),
        summary: b("ใช้ข้อมูลเดิมในโครงการต่อไปหรือการศึกษาระยะยาว", "Reuse the data in later projects or longitudinal work"),
        pros: [
          b("ประหยัดต้นทุนการเก็บข้อมูลใหม่", "Saves the cost of collecting again"),
        ],
        cons: [
          b("อาจเตรียมเอกสารน้อยเกินไปเพราะคิดว่าจำได้เอง", "Tempting to under-document because you think you will remember"),
        ],
      },
      {
        id: "c",
        label: b("นักวิจัยอื่นนำไปวิเคราะห์ใหม่หรือรวมกับข้อมูลอื่น", "Reanalysis or pooling by other researchers"),
        summary: b("ผู้อื่นตั้งคำถามใหม่หรือรวมกับชุดข้อมูลอื่น", "Others ask new questions or combine it with other datasets"),
        pros: [
          b("ได้ผลงานต่อยอดและการอ้างอิงเพิ่ม", "More follow-on work and citations"),
        ],
        cons: [
          b("ต้องมี metadata และ license ที่ชัดเจน", "Needs clear metadata and a license"),
        ],
      },
      {
        id: "d",
        label: b("การเรียนการสอนหรืออบรม", "Teaching and training"),
        summary: b("ใช้เป็นตัวอย่างข้อมูลในรายวิชาหรือการอบรม", "Used as example data in courses or workshops"),
        pros: [
          b("ขยายผลกระทบของงานไปสู่นักศึกษา", "Extends impact to students"),
        ],
        cons: [
          b("ต้องตัดข้อมูลอ่อนไหวออกก่อน", "Sensitive content must be removed first"),
        ],
      },
      {
        id: "e",
        label: b("ไม่คาดว่าจะมีการใช้ซ้ำ", "No reuse expected"),
        summary: b("ข้อมูลเฉพาะกิจมากหรือใช้ต่อไม่ได้", "Too specific or otherwise not reusable"),
        pros: [
          b("ลดภาระการเตรียมข้อมูลเพื่อแชร์", "Less preparation for sharing"),
        ],
        cons: [
          b("แหล่งทุนหรือวารสารอาจขอเหตุผลประกอบ", "Funders or journals may ask for a justification"),
        ],
      },
    ],
  },
  {
    id: "6.3",
    section: 6,
    prompt: {
      th: "ข้อมูลใดควรเก็บรักษาไว้และอาจนำไปแชร์ต่อ",
      en: "Which data should be preserved and potentially shared?",
    },
    hint: {
      th: "ค่าที่เลือกจะเขียนเป็นข้อความ preservation statement ของชุดข้อมูลที่คุณเลือก",
      en: "Your choice is written as the preservation statement of the datasets you select",
    },
    kind: "choice",
    options: [
      {
        id: "a",
        label: b("เก็บข้อมูลทั้งหมดที่รองรับผลวิจัย", "Preserve all data behind the findings"),
        summary: b("เก็บทั้งข้อมูลและเอกสารประกอบ", "Keep the data and its documentation"),
        pros: [
          b("ตรวจสอบและต่อยอดได้เต็มที่", "Full verification and reuse"),
        ],
        cons: [
          b("ใช้พื้นที่และเวลาเตรียมข้อมูลมากที่สุด", "Highest storage and preparation effort"),
        ],
        writes: [{ target: "dataset", field: "preservation.statement", value: STATEMENT_ALL }],
      },
      {
        id: "b",
        label: b("เก็บเฉพาะข้อมูลที่ยืนยันผลตีพิมพ์", "Preserve only data needed to validate published results"),
        summary: b("ทิ้งไฟล์ดิบและไฟล์ระหว่างทางเมื่อวิจัยจบ", "Discard raw and intermediate files at the end"),
        pros: [
          b("ประหยัดพื้นที่และเวลาเตรียม", "Saves storage and preparation time"),
        ],
        cons: [
          b("วิเคราะห์ใหม่จากต้นทางไม่ได้", "Cannot reanalyse from the start"),
        ],
        writes: [{ target: "dataset", field: "preservation.statement", value: STATEMENT_SELECTED }],
      },
      {
        id: "c",
        label: b("เก็บทั้งข้อมูลดิบและข้อมูลที่ประมวลผลแล้ว", "Preserve raw and processed data"),
        summary: b("เก็บไว้ทั้งสองระดับเพื่อให้ทำซ้ำได้ตั้งแต่ต้น", "Keep both levels so work can be reproduced from the start"),
        pros: [
          b("ทำซ้ำได้ครบทุกขั้นตอน", "Every step can be reproduced"),
        ],
        cons: [
          b("ไฟล์ดิบมักใหญ่และมีข้อมูลอ่อนไหวมากกว่า", "Raw files are usually larger and more sensitive"),
        ],
        writes: [{ target: "dataset", field: "preservation.statement", value: STATEMENT_RAW }],
      },
      {
        id: "d",
        label: b("ยังไม่ตัดสินใจ รอดูผลวิจัย", "Undecided until results are in"),
        summary: b("เลื่อนการเลือกไปจนเห็นว่าข้อมูลส่วนไหนสำคัญ", "Defer until it is clear which data matter"),
        pros: [
          b("ตัดสินใจจากข้อมูลจริงได้แม่นกว่า", "Decide from real information"),
        ],
        cons: [
          b("เสี่ยงลืมกลับมาตัดสินใจและไฟล์สำคัญสูญหาย", "Risk of never deciding and losing important files"),
        ],
      },
    ],
  },
  {
    id: "6.4",
    section: 6,
    prompt: {
      th: "แผนการเก็บรักษาชุดข้อมูลระยะยาวเป็นอย่างไร",
      en: "What is the long-term preservation plan for the dataset?",
    },
    hint: {
      th: "ค่าที่เลือกจะเขียนชื่อคลังและระยะเวลา 10 ปีลงชุดข้อมูลที่คุณเลือก",
      en: "Your choice writes the repository name and a 10 year duration to the datasets you select",
    },
    kind: "choice",
    options: [
      {
        id: "a",
        label: b("คลังข้อมูลของสถาบัน", "Institutional repository"),
        summary: b("ฝากข้อมูลกับคลังที่มหาวิทยาลัยหรือหน่วยงานดูแล", "Deposit with a repository run by your university or institute"),
        pros: [
          b("มีเจ้าหน้าที่คอยช่วยและไม่มีค่าฝาก", "Staff support and usually no deposit fee"),
        ],
        cons: [
          b("ผู้สนใจนอกสถาบันอาจค้นไม่พบ", "Outsiders may not find it"),
          b("คลังบางแห่งยังไม่มี DOI ให้", "Some repositories do not mint DOIs"),
        ],
        writes: [
          { target: "dataset", field: "preservation.repository", value: REPO_INSTITUTIONAL },
          { target: "dataset", field: "preservation.duration", value: DURATION },
        ],
        matches: repositoryIs(REPO_INSTITUTIONAL),
      },
      {
        id: "b",
        label: b("Zenodo", "Zenodo"),
        summary: b("คลังสาธารณะทั่วไปที่ออก DOI ให้ทุกชุดข้อมูล", "A general public repository that issues a DOI for each deposit"),
        pros: [
          b("ฟรี ได้ DOI และใช้ได้ทุกสาขา", "Free, gives a DOI, open to every discipline"),
        ],
        cons: [
          b("ไม่มีผู้ตรวจสอบคุณภาพเนื้อหา", "No curation of content quality"),
          b("ไฟล์ขนาดใหญ่มากมีข้อจำกัด", "Very large files are limited"),
        ],
        writes: [
          { target: "dataset", field: "preservation.repository", value: REPO_ZENODO },
          { target: "dataset", field: "preservation.duration", value: DURATION },
        ],
        matches: repositoryIs(REPO_ZENODO),
      },
      {
        id: "c",
        label: b("คลังเฉพาะสาขา", "Discipline-specific repository"),
        summary: b("คลังที่นักวิจัยในสาขาเดียวกันใช้และมีมาตรฐานของสาขา", "The repository your field uses, with field standards"),
        pros: [
          b("ผู้ใช้ในสาขาค้นเจอและเชื่อถือ", "Peers find and trust it"),
          b("มักมีผู้ดูแลช่วยตรวจ metadata", "Often curators check the metadata"),
        ],
        cons: [
          b("บางแห่งรับเฉพาะข้อมูลรูปแบบเฉพาะหรือมีค่าฝาก", "Some accept only certain formats or charge fees"),
        ],
        writes: [
          { target: "dataset", field: "preservation.repository", value: REPO_DISCIPLINE },
          { target: "dataset", field: "preservation.duration", value: DURATION },
        ],
        matches: repositoryIs(REPO_DISCIPLINE),
      },
      {
        id: "d",
        label: b("เก็บเองในระบบของโครงการ ไม่ฝากคลัง", "Keep in project storage, no repository"),
        summary: b("เก็บไว้ในที่เก็บของทีมหลังโครงการจบ", "Hold on the team's storage after the project ends"),
        pros: [
          b("ไม่ต้องเตรียมข้อมูลเพื่อฝาก", "No preparation for deposit"),
        ],
        cons: [
          b("เสี่ยงสูญหายเมื่อคนย้ายงานหรือเครื่องเสีย", "Easily lost when people move on or hardware fails"),
          b("ไม่ตรงกับความคาดหวังของแหล่งทุนส่วนใหญ่", "Falls short of most funders' expectations"),
        ],
      },
    ],
  },
  {
    id: "6.5",
    section: 6,
    prompt: {
      th: "ได้คิดเวลาและแรงงานที่ต้องใช้เตรียมข้อมูลเพื่อเก็บรักษาและแชร์ไว้ในแผนแล้วหรือยัง",
      en: "Have you costed in the time and effort required to prepare the data for preservation and sharing?",
    },
    kind: "choice",
    options: [
      {
        id: "a",
        label: b("คิดไว้แล้วและตั้งงบแล้ว", "Yes, time and budget are included"),
        summary: b("ระบุชั่วโมงทำงานและค่าใช้จ่ายไว้ในแผนงานและงบ", "Hours and costs are in the work plan and budget"),
        pros: [
          b("งานเตรียมข้อมูลไม่ถูกเบียดตอนท้ายโครงการ", "Data preparation will not be squeezed out at the end"),
        ],
        cons: [
          b("ต้องประมาณการล่วงหน้า ซึ่งอาจคลาดเคลื่อน", "Needs an up-front estimate that may be off"),
        ],
      },
      {
        id: "b",
        label: b("คิดเวลาไว้แล้ว แต่ยังไม่ได้ตั้งงบ", "Time planned, no budget yet"),
        summary: b("ทีมวิจัยจัดเวลาทำเอง ไม่มีค่าใช้จ่ายแยก", "The team absorbs the work with no separate funds"),
        pros: [
          b("ไม่ต้องแก้ข้อเสนอโครงการ", "No need to change the proposal"),
        ],
        cons: [
          b("งานนี้มักถูกเลื่อนเมื่อมีงานด่วนอื่น", "Tends to slip when urgent work arrives"),
        ],
      },
      {
        id: "c",
        label: b("ยังไม่ได้คิด", "Not yet considered"),
        summary: b("จะประเมินเมื่อใกล้เสร็จโครงการ", "Will estimate near the end of the project"),
        pros: [
          b("ประเมินจากขนาดข้อมูลจริงได้แม่นกว่า", "A better estimate once the real volume is known"),
        ],
        cons: [
          b("มักประเมินต่ำเกินไป และเสี่ยงไม่มีงบเหลือ", "Usually underestimated, with a risk of no funds left"),
        ],
      },
      {
        id: "d",
        label: b("ใช้บริการจากหน่วยสนับสนุนข้อมูลของสถาบัน", "Use the institution's data support service"),
        summary: b("ให้เจ้าหน้าที่ช่วยเตรียมและฝากข้อมูล", "Staff help prepare and deposit the data"),
        pros: [
          b("ได้คำแนะนำจากผู้ชำนาญและลดภาระทีม", "Expert advice and less load on the team"),
        ],
        cons: [
          b("อาจมีคิวหรือค่าบริการ", "May involve a queue or a fee"),
        ],
      },
    ],
  },
];
