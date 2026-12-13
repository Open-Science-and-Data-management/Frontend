// เนื้อหารอผู้เชี่ยวชาญ RDM ตรวจ (ร่างโดย AI, ธ.ค. 2026)
import type { DccItem } from "../types";

export const section2: DccItem[] = [
  {
    id: "2.1",
    section: 2,
    prompt: {
      th: "มีข้อมูลเดิมที่นำมาใช้ซ้ำได้หรือไม่",
      en: "Are there any existing data that you can reuse?",
    },
    hint: {
      th: "ลองหาก่อนว่ามีใครเก็บข้อมูลแบบเดียวกันไว้แล้วหรือยัง จะประหยัดเวลาและงบ",
      en: "Look first for data someone already collected; it saves time and money",
    },
    kind: "choice",
    options: [
      {
        id: "a",
        label: { th: "ใช้ข้อมูลเปิดจากคลังสาธารณะ", en: "Reuse open data from a public repository" },
        summary: {
          th: "นำชุดข้อมูลที่เผยแพร่แล้วมาใช้หรือเสริมกับข้อมูลใหม่",
          en: "Use published datasets, alone or to supplement new data",
        },
        pros: [
          { th: "ประหยัดเวลาและค่าใช้จ่ายในการเก็บข้อมูล", en: "Saves collection time and cost" },
          { th: "เห็นเงื่อนไขการใช้ชัดจาก license", en: "Terms of use are explicit in the license" },
        ],
        cons: [
          { th: "ควบคุมคุณภาพและขอบเขตข้อมูลไม่ได้", en: "No control over quality or scope" },
          { th: "ต้องอ้างอิงและทำตามเงื่อนไขของเจ้าของ", en: "Must cite and follow the owner's terms" },
        ],
      },
      {
        id: "b",
        label: { th: "ใช้ข้อมูลเดิมของทีมหรือของสถาบัน", en: "Reuse the team's or institution's own data" },
        summary: {
          th: "ต่อยอดจากข้อมูลที่ทีมหรือหน่วยงานเก็บไว้ก่อนหน้า",
          en: "Build on data the team or institution collected earlier",
        },
        pros: [
          { th: "รู้ที่มาและวิธีเก็บข้อมูลดี", en: "Provenance and methods are well known" },
          { th: "ขอสิทธิ์ใช้ได้ง่ายกว่าข้อมูลจากภายนอก", en: "Easier to get permission than outside data" },
        ],
        cons: [
          { th: "เอกสารประกอบอาจไม่ครบ", en: "Documentation may be incomplete" },
          { th: "ต้องตรวจว่า consent เดิมครอบคลุมการใช้ซ้ำ", en: "Original consent must cover reuse" },
        ],
      },
      {
        id: "c",
        label: { th: "ขอข้อมูลจากนักวิจัยหรือหน่วยงานอื่น", en: "Request data from other researchers or bodies" },
        summary: {
          th: "ติดต่อเจ้าของข้อมูลเพื่อขอสิทธิ์ใช้ตามข้อตกลง",
          en: "Contact data owners and agree terms of use",
        },
        pros: [
          { th: "เข้าถึงข้อมูลที่ไม่เปิดสาธารณะ", en: "Reaches data that are not public" },
        ],
        cons: [
          { th: "ใช้เวลาเจรจา และอาจถูกปฏิเสธ", en: "Negotiation takes time and may be refused" },
          { th: "ต้องมีข้อตกลงการใช้ข้อมูลเป็นลายลักษณ์อักษร", en: "Needs a written data use agreement" },
        ],
      },
      {
        id: "d",
        label: { th: "เก็บข้อมูลใหม่ทั้งหมด", en: "Collect all data from scratch" },
        summary: {
          th: "ไม่มีข้อมูลเดิมที่ใช้ได้ จึงเก็บข้อมูลใหม่เอง",
          en: "No suitable existing data, so collect new data",
        },
        pros: [
          { th: "ออกแบบให้ตรงกับคำถามวิจัยพอดี", en: "Designed to fit the research question exactly" },
          { th: "เป็นเจ้าของและกำหนดเงื่อนไขการแชร์เองได้", en: "You own the data and set the sharing terms" },
        ],
        cons: [
          { th: "ใช้เวลาและงบมากที่สุด", en: "Costs the most time and money" },
        ],
      },
    ],
  },
  {
    id: "2.2",
    section: 2,
    prompt: {
      th: "ใช้มาตรฐานหรือวิธีการใดในการสร้างข้อมูล",
      en: "What standards or methodologies will you use to create data?",
    },
    hint: {
      th: "เลือกได้หลายข้อ ถ้าใช้หลายวิธีในโครงการเดียวกัน",
      en: "Pick several if the project uses more than one method",
    },
    kind: "multi",
    options: [
      {
        id: "a",
        label: { th: "ขั้นตอนมาตรฐานที่เผยแพร่แล้ว", en: "Published standard protocols" },
        summary: {
          th: "ใช้โปรโตคอลหรือวิธีมาตรฐานของสาขาที่ตีพิมพ์แล้ว",
          en: "Use field-standard protocols that are already published",
        },
        pros: [
          { th: "ผู้อื่นเปรียบเทียบและทำซ้ำได้", en: "Others can compare and reproduce" },
          { th: "ผู้ประเมินยอมรับ", en: "Accepted by reviewers" },
        ],
        cons: [
          { th: "ยืดหยุ่นน้อย อาจไม่ตรงกับโจทย์เฉพาะ", en: "Less flexible for niche questions" },
        ],
      },
      {
        id: "b",
        label: { th: "วิธีของห้องปฏิบัติการหรือทีมเอง", en: "In-house lab or team methods" },
        summary: {
          th: "ใช้วิธีที่ทีมพัฒนาและใช้ประจำ พร้อมบันทึกขั้นตอน",
          en: "Use methods the team developed and uses routinely, with recorded steps",
        },
        pros: [
          { th: "ปรับให้เหมาะกับงานได้เต็มที่", en: "Fully adaptable to the work" },
        ],
        cons: [
          { th: "ผู้อื่นทำซ้ำยากถ้าไม่เขียนรายละเอียด", en: "Hard for others to repeat unless written up" },
          { th: "ต้องอธิบายและพิสูจน์ความน่าเชื่อถือเอง", en: "You must justify its reliability yourself" },
        ],
      },
      {
        id: "c",
        label: { th: "แบบสอบถามหรือเครื่องมือที่ผ่านการตรวจสอบแล้ว", en: "Validated questionnaires or instruments" },
        summary: {
          th: "ใช้เครื่องมือวัดที่มีงานวิจัยรองรับความเที่ยงและความตรง",
          en: "Use instruments backed by research on reliability and validity",
        },
        pros: [
          { th: "ผลเทียบกับงานอื่นได้", en: "Results compare with other studies" },
        ],
        cons: [
          { th: "บางชุดมีลิขสิทธิ์หรือค่าใช้จ่าย", en: "Some have copyright or fees" },
          { th: "อาจต้องแปลและตรวจสอบเป็นภาษาไทย", en: "May need translation and validation in Thai" },
        ],
      },
      {
        id: "d",
        label: { th: "ข้อกำหนดของเครื่องมือหรือชุดคำสั่ง", en: "Instrument or software specifications" },
        summary: {
          th: "ใช้การตั้งค่าและรูปแบบผลลัพธ์ตามเครื่องมือหรือโปรแกรมที่ใช้",
          en: "Follow the settings and output format of the instrument or software",
        },
        pros: [
          { th: "ข้อมูลออกมาเป็นระบบสม่ำเสมอ", en: "Output is consistent and systematic" },
        ],
        cons: [
          { th: "ผูกกับรุ่นของเครื่องหรือโปรแกรม", en: "Tied to a specific device or software version" },
        ],
      },
    ],
  },
  {
    id: "2.3",
    section: 2,
    prompt: {
      th: "รูปแบบไฟล์และซอฟต์แวร์ที่เลือกรองรับการแชร์และการเข้าถึงข้อมูลระยะยาวหรือไม่",
      en: "Do your chosen formats and software enable sharing and long-term access to the data?",
    },
    hint: {
      th: "ไฟล์ที่เปิดได้โดยไม่ต้องใช้โปรแกรมเฉพาะ จะอยู่ได้นานกว่า",
      en: "Files that open without special software last longer",
    },
    kind: "choice",
    options: [
      {
        id: "a",
        label: { th: "ใช้รูปแบบเปิดเป็นหลัก", en: "Open formats as the main working format" },
        summary: {
          th: "เก็บเป็น CSV, TXT, PDF/A, TIFF หรือรูปแบบเปิดอื่นตั้งแต่ต้น",
          en: "Store as CSV, TXT, PDF/A, TIFF or other open formats from the start",
        },
        pros: [
          { th: "เปิดได้นานและไม่ผูกกับโปรแกรมใด", en: "Readable for years, no vendor lock-in" },
          { th: "แชร์ให้ผู้อื่นง่าย", en: "Easy to share" },
        ],
        cons: [
          { th: "อาจสูญเสียสูตร สี หรือโครงสร้างบางอย่าง", en: "May lose formulas, formatting or structure" },
        ],
      },
      {
        id: "b",
        label: { th: "ทำงานด้วยรูปแบบเฉพาะ แล้วแปลงเป็นรูปแบบเปิดตอนส่งมอบ", en: "Work in native formats, convert to open on delivery" },
        summary: {
          th: "ใช้ไฟล์ของโปรแกรมที่ถนัดระหว่างวิจัย แล้วแปลงเก็บถาวรตอนจบ",
          en: "Use the preferred software's files during research, then convert for archiving",
        },
        pros: [
          { th: "ใช้ฟังก์ชันเต็มของโปรแกรมระหว่างทำงาน", en: "Full software features while working" },
        ],
        cons: [
          { th: "ต้องมีขั้นตอนแปลงและตรวจว่าข้อมูลไม่เสียหาย", en: "Needs a conversion step and a check that nothing is lost" },
          { th: "ถ้าลืมแปลง ข้อมูลอ่านไม่ได้ในอนาคต", en: "If forgotten, data may be unreadable later" },
        ],
      },
      {
        id: "c",
        label: { th: "ต้องใช้รูปแบบเฉพาะของเครื่องมือ", en: "Proprietary format required by the instrument" },
        summary: {
          th: "เครื่องมือบังคับรูปแบบไฟล์ จึงเก็บไว้พร้อมโปรแกรมอ่านหรือคู่มือ",
          en: "The instrument forces the format, so keep it with a reader or manual",
        },
        pros: [
          { th: "เก็บข้อมูลดิบครบ ไม่สูญเสียรายละเอียด", en: "Keeps the full raw data" },
        ],
        cons: [
          { th: "ผู้อื่นอาจเปิดไม่ได้ถ้าไม่มีโปรแกรมนั้น", en: "Others may not open it without the software" },
          { th: "เสี่ยงอ่านไม่ได้เมื่อโปรแกรมเลิกสนับสนุน", en: "Risk of becoming unreadable when support ends" },
        ],
      },
    ],
  },
  {
    id: "2.4",
    section: 2,
    prompt: {
      th: "จะจัดโครงสร้างโฟลเดอร์และตั้งชื่อไฟล์อย่างไร",
      en: "How will you structure and name your folders and files?",
    },
    hint: {
      th: "ตกลงกันตั้งแต่เริ่มโครงการ เปลี่ยนทีหลังเสียเวลามาก",
      en: "Agree early; changing later is costly",
    },
    kind: "choice",
    options: [
      {
        id: "a",
        label: { th: "เขียนข้อตกลงการตั้งชื่อและโครงสร้างโฟลเดอร์ไว้ล่วงหน้า", en: "Written naming and folder convention agreed in advance" },
        summary: {
          th: "กำหนดรูปแบบ เช่น วันที่_โครงการ_ชนิดข้อมูล_เวอร์ชัน ให้ทุกคนใช้เหมือนกัน",
          en: "Fix a pattern such as date_project_datatype_version for everyone",
        },
        pros: [
          { th: "ค้นหาและส่งต่องานได้ง่าย", en: "Easy to find and hand over" },
          { th: "ลดไฟล์ซ้ำและเวอร์ชันสับสน", en: "Fewer duplicates and version mix-ups" },
        ],
        cons: [
          { th: "ต้องใช้เวลาตกลงและฝึกทีมให้ทำตาม", en: "Takes time to agree and to train the team" },
        ],
      },
      {
        id: "b",
        label: { th: "ใช้ระบบจัดการเวอร์ชันหรือคลังกลางของทีม", en: "Version control or a shared team repository" },
        summary: {
          th: "ให้ระบบเช่น Git หรือพื้นที่ร่วมกันช่วยเก็บประวัติและโครงสร้าง",
          en: "Let a system such as Git or a shared drive hold history and structure",
        },
        pros: [
          { th: "ย้อนดูประวัติการแก้ไขได้", en: "Edit history can be traced" },
        ],
        cons: [
          { th: "ต้องเรียนรู้เครื่องมือ", en: "Requires learning the tool" },
          { th: "ไม่เหมาะกับไฟล์ขนาดใหญ่มากหรือไฟล์ไบนารี", en: "Poor fit for very large or binary files" },
        ],
      },
      {
        id: "c",
        label: { th: "ให้แต่ละคนจัดเองตามความถนัด", en: "Each person organises their own way" },
        summary: {
          th: "ไม่กำหนดกติกากลาง ใครทำส่วนไหนก็จัดส่วนนั้น",
          en: "No shared rule; whoever does a part organises that part",
        },
        pros: [
          { th: "ไม่ต้องเสียเวลาตกลง", en: "No time spent agreeing" },
        ],
        cons: [
          { th: "ส่งต่อหรือรวมข้อมูลของหลายคนยาก", en: "Hard to hand over or merge several people's data" },
          { th: "ข้อมูลหายหรือซ้ำได้ง่าย", en: "Data easily lost or duplicated" },
        ],
      },
    ],
  },
  {
    id: "2.5",
    section: 2,
    prompt: {
      th: "จะใช้กระบวนการประกันคุณภาพข้อมูลอะไรบ้าง",
      en: "What quality assurance processes will you adopt?",
    },
    hint: {
      th: "เลือกได้หลายข้อ ยิ่งตรวจหลายชั้น ยิ่งน่าเชื่อถือ แต่ใช้แรงมากขึ้น",
      en: "Pick several; more checks build trust but cost more effort",
    },
    kind: "multi",
    options: [
      {
        id: "a",
        label: { th: "ตรวจทานโดยบุคคลที่สอง", en: "Second-person review" },
        summary: {
          th: "ให้อีกคนตรวจข้อมูลหรือสุ่มตรวจบางส่วน",
          en: "Another person checks the data, or a sample of it",
        },
        pros: [
          { th: "จับข้อผิดพลาดที่คนเก็บมองไม่เห็น", en: "Catches errors the collector misses" },
        ],
        cons: [
          { th: "ต้องใช้คนและเวลาเพิ่ม", en: "Needs extra people and time" },
        ],
      },
      {
        id: "b",
        label: { th: "ตรวจอัตโนมัติด้วยโปรแกรม", en: "Automated validation scripts" },
        summary: {
          th: "เขียนกฎตรวจช่วงค่า ค่าที่ขาด และรูปแบบข้อมูล",
          en: "Rules that check ranges, missing values and formats",
        },
        pros: [
          { th: "ตรวจได้ทั้งชุดและทำซ้ำได้ทุกครั้ง", en: "Covers the whole set and repeats every time" },
        ],
        cons: [
          { th: "ต้องเขียนและดูแลกฎ", en: "Rules must be written and maintained" },
          { th: "จับได้เฉพาะความผิดที่นิยามไว้", en: "Only catches errors you defined" },
        ],
      },
      {
        id: "c",
        label: { th: "ตรวจสอบเครื่องมือและเก็บซ้ำ", en: "Instrument calibration and repeat measures" },
        summary: {
          th: "สอบเทียบเครื่องมือเป็นระยะ และวัดซ้ำเพื่อดูความคงที่",
          en: "Calibrate instruments regularly and repeat measures for consistency",
        },
        pros: [
          { th: "ป้องกันความคลาดเคลื่อนตั้งแต่ต้นทาง", en: "Prevents error at the source" },
        ],
        cons: [
          { th: "เสียเวลาและวัสดุเพิ่ม", en: "Costs extra time and materials" },
        ],
      },
      {
        id: "d",
        label: { th: "บันทึกการแก้ไขข้อมูลทุกครั้ง", en: "Log every data correction" },
        summary: {
          th: "เก็บบันทึกว่าใครแก้อะไร เมื่อไร เพราะอะไร",
          en: "Record who changed what, when and why",
        },
        pros: [
          { th: "ตรวจสอบย้อนหลังได้", en: "Auditable afterwards" },
        ],
        cons: [
          { th: "ต้องมีวินัยในการจดอย่างต่อเนื่อง", en: "Needs steady discipline to keep up" },
        ],
      },
    ],
  },
];
