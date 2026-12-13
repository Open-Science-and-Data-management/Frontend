// เนื้อหารอผู้เชี่ยวชาญ RDM ตรวจ (ร่างโดย AI, ธ.ค. 2026)
import type { Bilingual, DccItem } from "../types";

const b = (th: string, en: string): Bilingual => ({ th, en });

export const section8: DccItem[] = [
  {
    id: "8.1",
    section: 8,
    prompt: {
      th: "ใครรับผิดชอบดำเนินการตามแผนจัดการข้อมูล (DMP) และดูแลให้มีการทบทวนและปรับปรุง",
      en: "Who is responsible for implementing the DMP, and ensuring it is reviewed and revised?",
    },
    kind: "choice",
    options: [
      {
        id: "a",
        label: b("หัวหน้าโครงการ", "Principal investigator"),
        summary: b("หัวหน้าโครงการรับผิดชอบแผนและทบทวนเป็นรอบ", "The PI owns the plan and reviews it on a schedule"),
        pros: [
          b("ความรับผิดชอบชัดและตัดสินใจได้เร็ว", "Clear accountability and quick decisions"),
        ],
        cons: [
          b("งานบริหารข้อมูลอาจถูกเลื่อนเมื่อหัวหน้ามีภารกิจมาก", "Data tasks may slip when the PI is busy"),
        ],
      },
      {
        id: "b",
        label: b("ผู้จัดการข้อมูลหรือผู้ประสานงานโครงการ", "Data manager or project coordinator"),
        summary: b("มอบหมายคนที่ดูแลข้อมูลโดยตรงให้ติดตามแผน โดยหัวหน้าโครงการอนุมัติ", "A person who handles the data tracks the plan, with PI sign-off"),
        pros: [
          b("มีคนทำงานนี้เป็นหลักและสม่ำเสมอ", "Someone does it routinely"),
        ],
        cons: [
          b("ต้องมีงบหรือเวลาของบุคลากรเพิ่ม", "Needs extra staff time or budget"),
          b("ต้องส่งต่อเมื่อคนเปลี่ยน", "A handover is needed when staff change"),
        ],
      },
      {
        id: "c",
        label: b("แบ่งกันตามส่วนงานในทีม", "Shared by team members for their own parts"),
        summary: b("แต่ละคนดูแลข้อมูลที่ตนเก็บ มีหัวหน้าโครงการรวบรวมภาพรวม", "Each member looks after their own data, the PI keeps the overview"),
        pros: [
          b("ผู้ที่ใกล้ชิดข้อมูลที่สุดเป็นคนดูแล", "Those closest to the data look after it"),
        ],
        cons: [
          b("มาตรฐานอาจต่างกันระหว่างคน", "Standards may differ between people"),
        ],
      },
      {
        id: "d",
        label: b("ให้หน่วยสนับสนุนข้อมูลของสถาบันช่วยดูแล", "Supported by the institution's data service"),
        summary: b("เจ้าหน้าที่ของสถาบันช่วยทบทวนแผนและให้คำปรึกษา", "Institutional staff help review the plan and advise"),
        pros: [
          b("ได้ผู้เชี่ยวชาญและมาตรฐานของสถาบัน", "Expertise and institutional standards"),
        ],
        cons: [
          b("ความรับผิดชอบสุดท้ายยังเป็นของทีมวิจัย", "Final responsibility still sits with the team"),
        ],
      },
    ],
  },
  {
    id: "8.2",
    section: 8,
    prompt: {
      th: "ในโครงการร่วมหลายหน่วยงาน จะแบ่งความรับผิดชอบระหว่างแต่ละแห่งอย่างไร",
      en: "How will responsibilities be split across partner sites in collaborative research projects?",
    },
    kind: "choice",
    options: [
      {
        id: "a",
        label: b("หน่วยงานแม่ข่ายดูแลข้อมูลรวม", "Lead site manages the combined data"),
        summary: b("ทุกแห่งส่งข้อมูลให้หน่วยงานหลัก ซึ่งเป็นผู้จัดเก็บและแชร์", "All sites send data to the lead, who stores and shares it"),
        pros: [
          b("มาตรฐานเดียวกันและจุดติดต่อเดียว", "One standard and one contact point"),
        ],
        cons: [
          b("ภาระกระจุกที่หน่วยงานหลัก", "Burden concentrates on the lead"),
          b("ต้องมีข้อตกลงเรื่องความเป็นเจ้าของข้อมูล", "Needs an agreement on data ownership"),
        ],
      },
      {
        id: "b",
        label: b("แต่ละแห่งดูแลข้อมูลที่ตนเก็บ", "Each site manages its own data"),
        summary: b("ทุกแห่งเก็บ สำรอง และแชร์ข้อมูลของตนตามแผนกลางร่วมกัน", "Each site stores, backs up and shares its own under a common plan"),
        pros: [
          b("กระจายภาระ และแต่ละแห่งดูแลตามระเบียบของตน", "Spreads the load and respects local rules"),
        ],
        cons: [
          b("ข้อมูลกระจัดกระจายและรูปแบบอาจไม่ตรงกัน", "Data are scattered and formats may differ"),
        ],
      },
      {
        id: "c",
        label: b("ใช้ที่เก็บกลางที่ใช้ร่วมกัน", "A shared central repository"),
        summary: b("ทุกแห่งฝากข้อมูลในระบบกลางที่ตกลงร่วมกัน ทุกฝ่ายเข้าถึงได้", "Every site deposits to an agreed system that all can access"),
        pros: [
          b("เห็นข้อมูลของทุกแห่งในที่เดียว", "All sites' data in one place"),
        ],
        cons: [
          b("ต้องตกลงว่าใครดูแลระบบและออกค่าใช้จ่าย", "Must agree who runs it and pays"),
        ],
      },
      {
        id: "d",
        label: b("ไม่ใช่โครงการร่วมหลายหน่วยงาน", "Not a multi-site project"),
        summary: b("โครงการอยู่ในหน่วยงานเดียว ไม่ต้องแบ่งความรับผิดชอบข้ามแห่ง", "A single-site project, so nothing to split"),
        pros: [
          b("ไม่ต้องทำข้อตกลงระหว่างหน่วยงาน", "No inter-site agreement needed"),
        ],
        cons: [
          b("ควรปรับข้อนี้หากภายหลังมีผู้ร่วมจากที่อื่น", "Revisit this if outside partners join later"),
        ],
      },
    ],
  },
  {
    id: "8.3",
    section: 8,
    prompt: {
      th: "ต้องใช้ทรัพยากรอะไรบ้างเพื่อทำตามแผนนี้",
      en: "What resources will you require to deliver your plan?",
    },
    hint: {
      th: "ค่าใช้จ่ายจริงบันทึกในหน้ารายการค่าใช้จ่าย ข้อนี้ไม่เขียนลงแผนอัตโนมัติ",
      en: "Actual costs are entered on the costs page; this item does not write to the plan",
    },
    kind: "choice",
    action: "go-to-costs",
    options: [
      {
        id: "a",
        label: b("ใช้ทรัพยากรที่สถาบันมีอยู่แล้ว", "Existing institutional resources"),
        summary: b("พื้นที่เก็บ ระบบ และบุคลากรที่มีอยู่เพียงพอ ไม่มีค่าใช้จ่ายเพิ่ม", "Current storage, systems and staff suffice at no added cost"),
        pros: [
          b("ไม่ต้องของบเพิ่ม", "No added funding to request"),
        ],
        cons: [
          b("ต้องแข่งขันกับงานอื่นเพื่อใช้ทรัพยากรเดียวกัน", "Competes with other work for the same resources"),
        ],
      },
      {
        id: "b",
        label: b("ต้องตั้งงบเพิ่ม", "Additional budget needed"),
        summary: b("มีค่าจัดเก็บ ค่าคลังข้อมูล ค่าแรงเตรียมข้อมูล หรือซอฟต์แวร์ที่ต้องบันทึกในงบ", "Storage, repository, preparation labour or software must be costed"),
        pros: [
          b("ประเมินค่าใช้จ่ายครบ ไม่เหลือภาระซ่อนเร้น", "Costs are visible, with no hidden load"),
        ],
        cons: [
          b("ต้องประเมินล่วงหน้าและอาจต้องของบเพิ่ม", "Needs an up-front estimate and perhaps extra funding"),
        ],
      },
      {
        id: "c",
        label: b("ขอรับการสนับสนุนจากแหล่งทุนหรือหน่วยงานอื่น", "Seek support from a funder or another body"),
        summary: b("ขอทุนเฉพาะสำหรับการจัดการข้อมูล หรือขอใช้ทรัพยากรของเครือข่าย", "Apply for data management funding or use a network's resources"),
        pros: [
          b("แบ่งเบางบของโครงการหลัก", "Eases the main project budget"),
        ],
        cons: [
          b("ไม่แน่นอนว่าจะได้รับอนุมัติ", "Approval is not guaranteed"),
        ],
      },
      {
        id: "d",
        label: b("ยังไม่ได้ประเมิน", "Not yet assessed"),
        summary: b("จะรวบรวมความต้องการเมื่อรู้ขนาดข้อมูลชัดขึ้น", "Will gather needs once the data volume is clearer"),
        pros: [
          b("ประเมินจากข้อมูลจริงได้แม่นกว่า", "A more accurate estimate from real figures"),
        ],
        cons: [
          b("เสี่ยงขาดงบกลางโครงการ", "Risk of a funding gap mid-project"),
        ],
      },
    ],
  },
  {
    id: "8.4",
    section: 8,
    prompt: {
      th: "ต้องการผู้เชี่ยวชาญหรืออุปกรณ์เฉพาะเพิ่มเติมหรือไม่",
      en: "Is additional specialist expertise or equipment required?",
    },
    kind: "choice",
    options: [
      {
        id: "a",
        label: b("ไม่ต้อง ทีมมีความรู้และอุปกรณ์เพียงพอ", "No, the team has what it needs"),
        summary: b("ทีมจัดการข้อมูลตามแผนได้เอง", "The team can handle the plan itself"),
        pros: [
          b("ไม่มีค่าใช้จ่ายและการประสานงานเพิ่ม", "No added cost or coordination"),
        ],
        cons: [
          b("ควรทบทวนเมื่อประเภทหรือขนาดข้อมูลเปลี่ยน", "Review if data type or volume changes"),
        ],
      },
      {
        id: "b",
        label: b("ต้องการผู้เชี่ยวชาญด้านข้อมูลหรือสถิติ", "Need data or statistical specialists"),
        summary: b("จ้างหรือขอความช่วยเหลือจากผู้ชำนาญการจัดการข้อมูล", "Hire or borrow someone skilled in data management"),
        pros: [
          b("ข้อมูลมีคุณภาพและเอกสารที่ดีขึ้น", "Better data quality and documentation"),
        ],
        cons: [
          b("มีค่าใช้จ่ายและหาคนยาก", "Costs money and is hard to staff"),
        ],
      },
      {
        id: "c",
        label: b("ต้องการอุปกรณ์หรือซอฟต์แวร์เฉพาะ", "Need specific equipment or software"),
        summary: b("เช่น เซิร์ฟเวอร์ที่ปลอดภัย ซอฟต์แวร์เข้ารหัส หรือเครื่องมือจัดการข้อมูล", "For example a secure server, encryption tools or data management software"),
        pros: [
          b("ตอบความต้องการด้านความปลอดภัยและการจัดเก็บได้ตรงจุด", "Meets security and storage needs precisely"),
        ],
        cons: [
          b("ต้องจัดซื้อ ติดตั้ง และดูแลต่อเนื่อง", "Must be bought, installed and maintained"),
        ],
      },
      {
        id: "d",
        label: b("ต้องการทั้งผู้เชี่ยวชาญและอุปกรณ์", "Need both expertise and equipment"),
        summary: b("ต้องเพิ่มทั้งคนและเครื่องมือเพื่อทำตามแผน", "Both people and tools must be added to deliver the plan"),
        pros: [
          b("แก้ได้ครบทั้งด้านทักษะและเทคนิค", "Covers both skills and technology"),
        ],
        cons: [
          b("งบสูงและต้องของบตั้งแต่เริ่มโครงการ", "A high cost to secure from the start"),
        ],
      },
    ],
  },
];
