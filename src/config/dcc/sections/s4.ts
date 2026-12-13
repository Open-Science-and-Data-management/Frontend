// เนื้อหารอผู้เชี่ยวชาญ RDM ตรวจ (ร่างโดย AI, ธ.ค. 2026)
import type { DmpDraft } from "@/types/dmp";
import type { DccItem } from "../types";

type Dataset = NonNullable<DmpDraft["dataset"]>[number];

const everyDataset = (draft: DmpDraft, test: (d: Dataset) => boolean) => {
  const datasets = draft.dataset ?? [];
  return datasets.length > 0 && datasets.every(test);
};

const personalDataIs = (text: string) => (draft: DmpDraft) =>
  everyDataset(draft, (d) => d.personal_data_plan === text);

const licenseIs = (url: string) => (draft: DmpDraft) =>
  everyDataset(
    draft,
    (d) => (d.distribution ?? []).length > 0 && (d.distribution ?? []).every((x) => x.license === url),
  );

const PLAN_ANONYMISE = "Personal data will be anonymised before sharing.";
const PLAN_PSEUDONYMISE = "Personal data will be pseudonymised; the key is stored separately under restricted access.";
const PLAN_RESTRICT = "Data containing personal information will not be shared openly; access is controlled through an application process.";

const CC_BY = "https://creativecommons.org/licenses/by/4.0/";
const CC0 = "https://creativecommons.org/publicdomain/zero/1.0/";
const CC_BY_NC = "https://creativecommons.org/licenses/by-nc/4.0/";

export const section4: DccItem[] = [
  {
    id: "4.1",
    section: 4,
    prompt: {
      th: "ได้รับความยินยอม (consent) สำหรับการแชร์และเก็บรักษาข้อมูลแล้วหรือไม่",
      en: "Have you gained consent for data sharing and preservation?",
    },
    hint: {
      th: "ข้อนี้กำหนดว่าแผนมีประเด็นจริยธรรมหรือไม่ ถ้ามีผู้ร่วมวิจัยเป็นมนุษย์ ต้องมีความยินยอมที่ครอบคลุมการแชร์ด้วย",
      en: "This sets whether the plan has ethical issues; research with people needs consent that covers sharing",
    },
    kind: "choice",
    options: [
      {
        id: "a",
        label: { th: "ขอความยินยอมครอบคลุมการแชร์และเก็บรักษาไว้แล้ว", en: "Consent covers sharing and preservation" },
        summary: {
          th: "เอกสารยินยอมระบุชัดว่าข้อมูลอาจถูกแชร์และเก็บระยะยาว",
          en: "The consent form states that data may be shared and kept long term",
        },
        pros: [
          { th: "แชร์และเก็บข้อมูลได้โดยไม่ต้องกลับไปขอใหม่", en: "Share and keep data without asking again" },
          { th: "ผ่านเกณฑ์ของคณะกรรมการจริยธรรมง่ายขึ้น", en: "Easier to satisfy the ethics committee" },
        ],
        cons: [
          { th: "ผู้เข้าร่วมบางคนอาจไม่ยอมรับ ทำให้ได้กลุ่มตัวอย่างน้อยลง", en: "Some participants may decline, shrinking the sample" },
        ],
        writes: [{ target: "plan", field: "ethical_issues_exist", value: true }],
        matches: (draft) => draft.ethical_issues_exist === true,
      },
      {
        id: "b",
        label: { th: "ขอความยินยอมแล้ว แต่ยังไม่ครอบคลุมการแชร์", en: "Consent obtained but not covering sharing" },
        summary: {
          th: "ผู้เข้าร่วมยินยอมให้ใช้ในงานวิจัยนี้เท่านั้น",
          en: "Participants agreed to use in this study only",
        },
        pros: [
          { th: "ผู้เข้าร่วมสบายใจ เพราะข้อมูลใช้จำกัด", en: "Participants are comfortable with limited use" },
        ],
        cons: [
          { th: "แชร์ข้อมูลระดับบุคคลไม่ได้ ต้องขอความยินยอมเพิ่ม", en: "Cannot share individual-level data without more consent" },
          { th: "อาจขัดกับเงื่อนไขของแหล่งทุนหรือวารสาร", en: "May conflict with funder or journal requirements" },
        ],
        writes: [{ target: "plan", field: "ethical_issues_exist", value: true }],
        matches: (draft) => draft.ethical_issues_exist === true,
      },
      {
        id: "c",
        label: { th: "ยังไม่ได้ขอ จะขอก่อนเก็บข้อมูล", en: "Not yet; will obtain before collecting" },
        summary: {
          th: "วางแผนเพิ่มข้อความเรื่องการแชร์ในเอกสารยินยอมก่อนเริ่มเก็บ",
          en: "Plan to add sharing wording to the consent form before collection",
        },
        pros: [
          { th: "ยังแก้เอกสารให้ครอบคลุมได้ทันก่อนเริ่ม", en: "Still time to make the form cover sharing" },
        ],
        cons: [
          { th: "ต้องผ่านการพิจารณาจริยธรรมก่อนจึงเริ่มเก็บได้", en: "Ethics approval must come before collection" },
        ],
        writes: [{ target: "plan", field: "ethical_issues_exist", value: true }],
        matches: (draft) => draft.ethical_issues_exist === true,
      },
      {
        id: "d",
        label: { th: "ไม่มีผู้ร่วมวิจัยที่เป็นมนุษย์", en: "No human participants" },
        summary: {
          th: "งานนี้ไม่ได้เก็บข้อมูลจากคน จึงไม่ต้องขอความยินยอม",
          en: "The work collects no data from people, so no consent is needed",
        },
        pros: [
          { th: "แชร์และเก็บข้อมูลได้คล่อง ไม่ติดเรื่องความยินยอม", en: "Sharing and keeping data is straightforward" },
        ],
        cons: [
          { th: "ยังต้องตรวจว่าข้อมูลไม่แฝงข้อมูลส่วนบุคคล เช่น พิกัดหรือภาพถ่าย", en: "Still check for hidden personal data such as locations or photos" },
        ],
        writes: [{ target: "plan", field: "ethical_issues_exist", value: false }],
        matches: (draft) => draft.ethical_issues_exist === false,
      },
    ],
  },
  {
    id: "4.2",
    section: 4,
    prompt: {
      th: "จะปกป้องตัวตนของผู้ร่วมวิจัยอย่างไรหากจำเป็น เช่น ด้วยการลบตัวตน (anonymisation)",
      en: "How will you protect the identity of participants if required? e.g. via anonymisation",
    },
    hint: {
      th: "ค่าที่เลือกจะเขียนเป็นข้อความ personal data plan ของทุกชุดข้อมูลที่คุณเลือก",
      en: "Your choice is written as the personal data plan of the datasets you select",
    },
    kind: "choice",
    options: [
      {
        id: "a",
        label: { th: "ลบตัวตนออกก่อนแชร์", en: "Anonymise before sharing" },
        summary: {
          th: "ตัดชื่อและข้อมูลที่ระบุตัวบุคคลออกอย่างถาวร",
          en: "Permanently remove names and identifying details",
        },
        pros: [
          { th: "แชร์ข้อมูลได้กว้าง ความเสี่ยงต่ำ", en: "Can share widely at low risk" },
        ],
        cons: [
          { th: "ย้อนกลับไม่ได้ และอาจเสียรายละเอียดที่มีประโยชน์", en: "Irreversible and may lose useful detail" },
          { th: "การรวมตัวแปรบางอย่างยังระบุตัวคนได้", en: "Combined variables may still identify people" },
        ],
        writes: [{ target: "dataset", field: "personal_data_plan", value: PLAN_ANONYMISE }],
        matches: personalDataIs(PLAN_ANONYMISE),
      },
      {
        id: "b",
        label: { th: "ใช้รหัสแทนตัวตน (pseudonymisation)", en: "Pseudonymise with a separate key" },
        summary: {
          th: "แทนชื่อด้วยรหัส เก็บตารางจับคู่แยกไว้และจำกัดผู้เข้าถึง",
          en: "Replace names with codes; keep the lookup table apart with limited access",
        },
        pros: [
          { th: "ติดตามผู้เข้าร่วมซ้ำหรือถอนข้อมูลได้เมื่อมีคนขอ", en: "Can follow up or withdraw a participant on request" },
        ],
        cons: [
          { th: "ยังนับเป็นข้อมูลส่วนบุคคล ต้องดูแลตามกฎหมาย", en: "Still personal data under the law and must be protected" },
          { th: "ต้องรักษาตารางจับคู่ให้ปลอดภัย", en: "The key table must be kept safe" },
        ],
        writes: [{ target: "dataset", field: "personal_data_plan", value: PLAN_PSEUDONYMISE }],
        matches: personalDataIs(PLAN_PSEUDONYMISE),
      },
      {
        id: "c",
        label: { th: "ไม่แชร์ข้อมูลส่วนบุคคล เปิดให้ขอใช้เป็นราย ๆ", en: "Do not share openly; controlled access on request" },
        summary: {
          th: "เก็บข้อมูลดิบไว้ ผู้สนใจต้องยื่นคำขอและทำข้อตกลง",
          en: "Keep raw data closed; interested users apply and sign an agreement",
        },
        pros: [
          { th: "คงรายละเอียดข้อมูลครบ และควบคุมผู้ใช้ได้", en: "Keeps full detail and controls who uses it" },
        ],
        cons: [
          { th: "ผู้ใช้เข้าถึงยากกว่า ผลงานถูกนำไปใช้ซ้ำน้อยลง", en: "Harder to reach, so less reuse" },
          { th: "ต้องมีคนพิจารณาคำขอ", en: "Someone must review the requests" },
        ],
        writes: [{ target: "dataset", field: "personal_data_plan", value: PLAN_RESTRICT }],
        matches: personalDataIs(PLAN_RESTRICT),
      },
      {
        id: "d",
        label: { th: "ไม่มีข้อมูลส่วนบุคคล", en: "No personal data" },
        summary: {
          th: "ข้อมูลไม่เกี่ยวกับตัวบุคคล จึงไม่ต้องมีมาตรการปกป้อง",
          en: "The data are not about individuals, so no protection is needed",
        },
        pros: [
          { th: "ไม่มีภาระด้านความเป็นส่วนตัว", en: "No privacy burden" },
        ],
        cons: [
          { th: "ถ้าตรวจไม่ละเอียด อาจมีข้อมูลระบุตัวคนปนอยู่", en: "A careless check may miss identifying data" },
        ],
      },
    ],
  },
  {
    id: "4.3",
    section: 4,
    prompt: {
      th: "จะเลื่อนหรือจำกัดการแชร์ข้อมูลหรือไม่ เช่น เพื่อรอตีพิมพ์หรือขอสิทธิบัตร",
      en: "Will data sharing be postponed / restricted? e.g. to publish or seek patents",
    },
    hint: {
      th: "ข้อนี้บันทึกในบันทึก DCC เท่านั้น ไม่ได้เขียนลงช่องใดในแผน",
      en: "Recorded in the DCC record only; no plan field is written",
    },
    kind: "choice",
    options: [
      {
        id: "a",
        label: { th: "ไม่เลื่อน แชร์ได้เมื่อวิจัยเสร็จ", en: "No delay; share when the research ends" },
        summary: {
          th: "เปิดข้อมูลทันทีที่โครงการจบหรือพร้อมกับบทความ",
          en: "Release the data as the project ends or with the article",
        },
        pros: [
          { th: "ผลงานถูกใช้และอ้างอิงเร็ว", en: "Gets used and cited sooner" },
        ],
        cons: [
          { th: "ผู้อื่นอาจใช้ข้อมูลตีพิมพ์ก่อนทีมวิจัย", en: "Others could publish from it before the team does" },
        ],
      },
      {
        id: "b",
        label: { th: "เลื่อนช่วงสั้นจนกว่าจะตีพิมพ์", en: "Short embargo until publication" },
        summary: {
          th: "เก็บไว้ก่อน แล้วเปิดเมื่อบทความหลักตีพิมพ์ ระยะเวลาไม่นาน",
          en: "Hold the data and release when the main paper appears, within a short period",
        },
        pros: [
          { th: "ทีมวิจัยได้ใช้ข้อมูลตีพิมพ์ก่อน", en: "The team publishes first" },
        ],
        cons: [
          { th: "ต้องกำหนดวันสิ้นสุดและติดตามให้เปิดจริง", en: "Needs an end date and follow-through to release" },
        ],
      },
      {
        id: "c",
        label: { th: "เลื่อนนานเพราะมีเรื่องสิทธิบัตรหรือผลประโยชน์เชิงพาณิชย์", en: "Long embargo for patents or commercial interest" },
        summary: {
          th: "ถือไว้จนกว่าจะยื่นจดสิทธิบัตรหรือตกลงกับผู้ร่วมทุนเรียบร้อย",
          en: "Hold until a patent is filed or a partner agreement is settled",
        },
        pros: [
          { th: "ปกป้องสิทธิประโยชน์ของสถาบันและผู้ร่วมทุน", en: "Protects institutional and partner interests" },
        ],
        cons: [
          { th: "ขัดกับนโยบายเปิดข้อมูลของแหล่งทุนบางแห่ง", en: "May clash with some funders' open data policies" },
          { th: "เสี่ยงที่ข้อมูลไม่ถูกเปิดเลย", en: "Risk the data never get released" },
        ],
      },
      {
        id: "d",
        label: { th: "จำกัดการแชร์ถาวรเพราะข้อมูลอ่อนไหวหรือมีข้อตกลงกับเจ้าของข้อมูล", en: "Permanent restriction due to sensitivity or agreements" },
        summary: {
          th: "ไม่เปิดสาธารณะ ใช้เฉพาะผู้ที่ได้รับอนุญาต",
          en: "Never public; only authorised users",
        },
        pros: [
          { th: "ทำตามสัญญาและป้องกันผลกระทบต่อผู้เกี่ยวข้อง", en: "Honours agreements and protects those involved" },
        ],
        cons: [
          { th: "ผู้อื่นตรวจสอบหรือต่อยอดงานได้น้อย", en: "Others can verify or build on the work less" },
        ],
      },
    ],
  },
  {
    id: "4.4",
    section: 4,
    prompt: {
      th: "จะอนุญาตให้นำข้อมูลไปใช้ซ้ำภายใต้ license ใด",
      en: "How will the data be licensed for reuse?",
    },
    hint: {
      th: "ค่าที่เลือกจะเขียนเป็น license ของทุกไฟล์ในชุดข้อมูลที่คุณเลือก",
      en: "Your choice is written as the license on every distribution of the datasets you select",
    },
    kind: "choice",
    options: [
      {
        id: "a",
        label: { th: "CC BY 4.0", en: "CC BY 4.0" },
        summary: {
          th: "ใช้ได้อย่างเสรี ขอเพียงให้เครดิตเจ้าของ",
          en: "Free to use as long as credit is given",
        },
        pros: [
          { th: "นำไปใช้ซ้ำได้กว้าง และเป็นที่นิยมในคลังข้อมูล", en: "Broad reuse and widely used in repositories" },
          { th: "ได้เครดิตและการอ้างอิงกลับมา", en: "You keep attribution and citations" },
        ],
        cons: [
          { th: "ผู้อื่นใช้เชิงพาณิชย์ได้", en: "Others may use it commercially" },
        ],
        writes: [{ target: "dataset", field: "distribution.license", value: CC_BY }],
        matches: licenseIs(CC_BY),
      },
      {
        id: "b",
        label: { th: "CC0 (สละสิทธิ์สู่สาธารณสมบัติ)", en: "CC0 (public domain dedication)" },
        summary: {
          th: "ไม่มีเงื่อนไขใด ใช้ได้โดยไม่ต้องให้เครดิต",
          en: "No conditions; use without attribution",
        },
        pros: [
          { th: "ผสมกับข้อมูลอื่นได้ง่ายที่สุด", en: "Easiest to combine with other data" },
        ],
        cons: [
          { th: "ไม่มีข้อบังคับให้ให้เครดิต (แต่ยังมีธรรมเนียมการอ้างอิง)", en: "No legal duty to credit, though citing is still the norm" },
          { th: "สละสิทธิ์แล้วเรียกคืนไม่ได้", en: "The waiver cannot be taken back" },
        ],
        writes: [{ target: "dataset", field: "distribution.license", value: CC0 }],
        matches: licenseIs(CC0),
      },
      {
        id: "c",
        label: { th: "CC BY-NC 4.0", en: "CC BY-NC 4.0" },
        summary: {
          th: "ใช้ได้โดยให้เครดิต แต่ห้ามใช้เชิงพาณิชย์",
          en: "Use with credit, but no commercial use",
        },
        pros: [
          { th: "กันการนำไปหาประโยชน์เชิงพาณิชย์โดยไม่ขอ", en: "Blocks commercial use without asking" },
        ],
        cons: [
          { th: "คำว่า \"เชิงพาณิชย์\" ตีความได้หลายแบบ ทำให้ผู้ใช้ลังเล", en: "\"Commercial\" is open to interpretation, which deters users" },
          { th: "รวมกับข้อมูลที่เปิดกว้างกว่าได้ยาก", en: "Hard to combine with more openly licensed data" },
        ],
        writes: [{ target: "dataset", field: "distribution.license", value: CC_BY_NC }],
        matches: licenseIs(CC_BY_NC),
      },
      {
        id: "d",
        label: { th: "เงื่อนไขเฉพาะ หรือไม่เปิดให้ใช้ซ้ำ", en: "Custom terms, or no reuse permitted" },
        summary: {
          th: "ใช้สัญญาหรือข้อตกลงเฉพาะราย หรือไม่เผยแพร่ข้อมูล",
          en: "Use a bespoke agreement, or do not release the data",
        },
        pros: [
          { th: "กำหนดผู้ใช้และวัตถุประสงค์ได้ละเอียด", en: "Fine control over who uses it and why" },
        ],
        cons: [
          { th: "ภาระจัดการสัญญาสูง ผู้ใช้เข้าถึงช้า", en: "Heavy contract handling and slow access for users" },
          { th: "ระบบค้นหาและคลังข้อมูลอ่านเงื่อนไขอัตโนมัติไม่ได้", en: "Repositories cannot read the terms automatically" },
        ],
      },
    ],
  },
];
