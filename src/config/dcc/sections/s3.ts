// เนื้อหารอผู้เชี่ยวชาญ RDM ตรวจ (ร่างโดย AI, ธ.ค. 2026)
import type { DccItem } from "../types";

export const section3: DccItem[] = [
  {
    id: "3.1",
    section: 3,
    prompt: {
      th: "จะมีเอกสารและ metadata อะไรบ้างประกอบข้อมูล",
      en: "What documentation and metadata will accompany the data?",
    },
    hint: {
      th: "คิดว่าคนที่ไม่เคยร่วมโครงการต้องรู้อะไรบ้างจึงจะใช้ข้อมูลได้",
      en: "Think what an outsider must know to use the data",
    },
    kind: "multi",
    options: [
      {
        id: "a",
        label: { th: "README อธิบายชุดข้อมูล", en: "README describing the dataset" },
        summary: {
          th: "ไฟล์สั้น ๆ บอกที่มา เนื้อหา โครงสร้างไฟล์ และผู้ติดต่อ",
          en: "A short file covering origin, contents, file layout and contact",
        },
        pros: [
          { th: "ทำง่าย ใช้เวลาไม่นาน", en: "Quick and easy to write" },
        ],
        cons: [
          { th: "เครื่องอ่านและค้นหาอัตโนมัติไม่ได้", en: "Machines cannot read or search it" },
        ],
      },
      {
        id: "b",
        label: { th: "พจนานุกรมข้อมูล (data dictionary)", en: "Data dictionary" },
        summary: {
          th: "ตารางอธิบายตัวแปร หน่วย ค่าที่เป็นไปได้ และรหัสแทนค่า",
          en: "A table of variables, units, allowed values and codes",
        },
        pros: [
          { th: "ผู้ใช้ตีความตัวแปรได้ถูกต้อง", en: "Users interpret variables correctly" },
        ],
        cons: [
          { th: "ต้องอัปเดตทุกครั้งที่โครงสร้างข้อมูลเปลี่ยน", en: "Must be updated whenever the structure changes" },
        ],
      },
      {
        id: "c",
        label: { th: "คู่มือวิธีการเก็บและประมวลผลข้อมูล", en: "Methods and processing documentation" },
        summary: {
          th: "บันทึกวิธีเก็บ เครื่องมือ ขั้นตอนทำความสะอาด และโค้ดที่ใช้",
          en: "Notes on collection, instruments, cleaning steps and code used",
        },
        pros: [
          { th: "ทำให้ทำซ้ำผลการวิจัยได้", en: "Makes the results reproducible" },
        ],
        cons: [
          { th: "เขียนละเอียดแล้วใช้เวลามาก", en: "Time-consuming to write in detail" },
        ],
      },
      {
        id: "d",
        label: { th: "metadata ที่เครื่องอ่านได้ตามมาตรฐาน", en: "Machine-readable metadata in a standard" },
        summary: {
          th: "บันทึกในรูปแบบ XML หรือ JSON ที่คลังข้อมูลนำเข้าได้ตรง ๆ",
          en: "Recorded as XML or JSON that repositories can ingest directly",
        },
        pros: [
          { th: "ค้นพบข้อมูลได้ง่ายและเชื่อมกับระบบอื่นได้", en: "Easier discovery and linking with other systems" },
        ],
        cons: [
          { th: "ต้องรู้มาตรฐานหรือใช้เครื่องมือช่วย", en: "Needs knowledge of the standard or a helper tool" },
        ],
      },
    ],
  },
  {
    id: "3.2",
    section: 3,
    prompt: {
      th: "จะบันทึกหรือสร้างเอกสารและ metadata อย่างไร",
      en: "How will you capture / create this documentation and metadata?",
    },
    hint: {
      th: "ยิ่งบันทึกใกล้เวลาเก็บข้อมูลมากเท่าไร ยิ่งครบและแม่น",
      en: "The closer to collection time, the more complete and accurate",
    },
    kind: "choice",
    options: [
      {
        id: "a",
        label: { th: "บันทึกไปพร้อมกับการเก็บข้อมูล", en: "Record as the data are collected" },
        summary: {
          th: "จดรายละเอียดทันทีในสมุดบันทึก ฟอร์ม หรือระบบบันทึกอิเล็กทรอนิกส์",
          en: "Write details straight away in a notebook, form or electronic lab notebook",
        },
        pros: [
          { th: "ครบและแม่น ไม่ต้องอาศัยความจำ", en: "Complete and accurate, no reliance on memory" },
        ],
        cons: [
          { th: "เพิ่มภาระระหว่างเก็บข้อมูล", en: "Adds load during collection" },
        ],
      },
      {
        id: "b",
        label: { th: "ใช้แม่แบบหรือเครื่องมือที่สร้าง metadata อัตโนมัติ", en: "Templates or tools that generate metadata automatically" },
        summary: {
          th: "ให้เครื่องมือหรือโปรแกรมดึงข้อมูลจากไฟล์และการตั้งค่ามาเติมให้",
          en: "Tools pull details from files and settings to fill in the record",
        },
        pros: [
          { th: "สม่ำเสมอและเร็ว", en: "Consistent and fast" },
        ],
        cons: [
          { th: "ได้เฉพาะรายละเอียดทางเทคนิค ไม่ได้บริบท", en: "Captures technical details, not context" },
          { th: "ต้องตั้งค่าเครื่องมือก่อน", en: "Tool must be set up first" },
        ],
      },
      {
        id: "c",
        label: { th: "เขียนรวบรวมตอนจบโครงการ", en: "Compile at the end of the project" },
        summary: {
          th: "เก็บข้อมูลก่อน แล้วค่อยเขียนเอกสารทั้งหมดตอนใกล้ส่งมอบ",
          en: "Collect first, then write all documentation near delivery",
        },
        pros: [
          { th: "ไม่รบกวนงานภาคสนามหรือห้องแล็บ", en: "Does not disturb fieldwork or lab work" },
        ],
        cons: [
          { th: "รายละเอียดหลุดหาย เพราะจำไม่ได้", en: "Details get lost as memory fades" },
          { th: "ถ้าผู้เก็บข้อมูลลาออก ข้อมูลอาจใช้ไม่ได้", en: "If the collector leaves, data may become unusable" },
        ],
      },
    ],
  },
  {
    id: "3.3",
    section: 3,
    prompt: {
      th: "จะใช้มาตรฐาน metadata อะไร และเพราะเหตุใด",
      en: "What metadata standards will you use and why?",
    },
    hint: {
      th: "ถ้าจะเผยแพร่ในคลังข้อมูล ให้ดูก่อนว่าคลังนั้นรองรับมาตรฐานไหน",
      en: "If you will deposit in a repository, check which standard it supports",
    },
    kind: "choice",
    options: [
      {
        id: "a",
        label: { th: "มาตรฐานทั่วไป เช่น DataCite หรือ Dublin Core", en: "General standard such as DataCite or Dublin Core" },
        summary: {
          th: "ใช้ชุดฟิลด์พื้นฐานที่คลังข้อมูลส่วนใหญ่รองรับ",
          en: "Use the basic field set that most repositories support",
        },
        pros: [
          { th: "ใช้ได้กับข้อมูลทุกสาขา", en: "Works for data in any field" },
          { th: "คลังส่วนใหญ่รับได้ทันที", en: "Most repositories accept it directly" },
        ],
        cons: [
          { th: "ไม่ลงรายละเอียดเฉพาะสาขา", en: "Lacks field-specific detail" },
        ],
      },
      {
        id: "b",
        label: { th: "มาตรฐานเฉพาะสาขา", en: "Discipline-specific standard" },
        summary: {
          th: "ใช้มาตรฐานของสาขาตนเอง เช่น DDI สำหรับสังคมศาสตร์หรือ EML สำหรับนิเวศวิทยา",
          en: "Use your field's standard, such as DDI for social science or EML for ecology",
        },
        pros: [
          { th: "อธิบายข้อมูลของสาขาได้ละเอียดและตรงจุด", en: "Describes field data in detail" },
          { th: "คนในสาขาเดียวกันเข้าใจตรงกัน", en: "Peers in the field read it the same way" },
        ],
        cons: [
          { th: "เรียนรู้ยากกว่า และบางคลังไม่รองรับ", en: "Harder to learn; some repositories do not support it" },
        ],
      },
      {
        id: "c",
        label: { th: "ตามรูปแบบของคลังข้อมูลที่จะฝาก", en: "Follow the target repository's own schema" },
        summary: {
          th: "กรอกตามแบบฟอร์ม metadata ที่คลังปลายทางกำหนด",
          en: "Fill in the metadata form set by the destination repository",
        },
        pros: [
          { th: "ไม่ต้องแปลงรูปแบบ ฝากข้อมูลได้เลย", en: "No conversion; deposit right away" },
        ],
        cons: [
          { th: "ย้ายไปคลังอื่นต้องแปลงใหม่", en: "Moving to another repository means conversion" },
          { th: "ยังต้องตัดสินใจเรื่องคลังก่อน", en: "Requires choosing the repository first" },
        ],
      },
      {
        id: "d",
        label: { th: "ยังไม่ใช้มาตรฐาน ใช้คำอธิบายของโครงการเอง", en: "No standard; use the project's own description" },
        summary: {
          th: "เขียนคำอธิบายข้อมูลตามรูปแบบที่ทีมกำหนดเอง",
          en: "Describe data in a format the team defines itself",
        },
        pros: [
          { th: "เริ่มได้ทันที ไม่ต้องเรียนรู้เพิ่ม", en: "Start at once, nothing new to learn" },
        ],
        cons: [
          { th: "คลังและระบบอื่นนำเข้าอัตโนมัติไม่ได้", en: "Repositories and other systems cannot ingest it automatically" },
          { th: "ค้นพบข้อมูลได้ยากกว่า", en: "Harder to discover" },
        ],
      },
    ],
  },
];
