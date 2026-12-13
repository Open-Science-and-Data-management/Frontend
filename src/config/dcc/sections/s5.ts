// เนื้อหารอผู้เชี่ยวชาญ RDM ตรวจ (ร่างโดย AI, ธ.ค. 2026)
import type { Bilingual, DccItem } from "../types";

const b = (th: string, en: string): Bilingual => ({ th, en });

export const section5: DccItem[] = [
  {
    id: "5.1",
    section: 5,
    prompt: {
      th: "พื้นที่จัดเก็บที่มีพอหรือไม่ หรือต้องตั้งงบสำหรับบริการเพิ่มเติม",
      en: "Do you have sufficient storage or will you need to include charges for additional services?",
    },
    hint: {
      th: "ประเมินขนาดข้อมูลทั้งโครงการรวมสำเนาสำรอง แล้วเทียบกับโควตาที่สถาบันให้",
      en: "Estimate total data volume including backups and compare it with your institutional quota",
    },
    kind: "choice",
    options: [
      {
        id: "a",
        label: b("พื้นที่ของสถาบันเพียงพอ", "Institutional storage is enough"),
        summary: b("ใช้โควตาที่มหาวิทยาลัยหรือหน่วยงานจัดให้ ไม่ต้องจ่ายเพิ่ม", "Use the quota the institution provides at no extra charge"),
        pros: [
          b("ไม่มีค่าใช้จ่ายเพิ่ม", "No added cost"),
          b("มีทีมไอทีดูแลระบบให้", "IT staff look after the system"),
        ],
        cons: [
          b("โควตาอาจเต็มกลางโครงการถ้าข้อมูลโตเร็ว", "The quota may fill up mid-project if data grow quickly"),
        ],
      },
      {
        id: "b",
        label: b("ต้องซื้อพื้นที่เพิ่มจากสถาบัน", "Buy extra space from the institution"),
        summary: b("ขอขยายโควตาและตั้งค่าใช้จ่ายไว้ในงบโครงการ", "Request a larger quota and budget the fee in the project"),
        pros: [
          b("ข้อมูลอยู่ในระบบที่สถาบันดูแลต่อ", "Data stay on a system the institution maintains"),
          b("ขยายได้ตามขนาดข้อมูลจริง", "Scales with the real data volume"),
        ],
        cons: [
          b("ต้องเตรียมงบตั้งแต่ตอนเขียนข้อเสนอโครงการ", "Must be budgeted when writing the proposal"),
        ],
      },
      {
        id: "c",
        label: b("ใช้บริการคลาวด์ภายนอกโดยตั้งงบเอง", "Pay for external cloud storage"),
        summary: b("เช่าพื้นที่จากผู้ให้บริการคลาวด์ตามปริมาณที่ใช้", "Rent space from a cloud provider by usage"),
        pros: [
          b("ขยายได้เร็วและไม่จำกัดขนาด", "Fast to expand with no fixed ceiling"),
        ],
        cons: [
          b("ค่าใช้จ่ายต่อเนื่องและผันแปรตามการใช้", "Ongoing cost that varies with use"),
          b("ต้องตรวจนโยบายสถาบันเรื่องข้อมูลที่เก็บนอกประเทศ", "Check institutional rules on data stored abroad"),
        ],
      },
      {
        id: "d",
        label: b("ยังประเมินไม่ได้ว่าต้องใช้เท่าไร", "Volume not yet known"),
        summary: b("เริ่มด้วยพื้นที่ที่มี แล้วทบทวนเมื่อรู้ขนาดข้อมูลจริง", "Start with what is available and review once the volume is clear"),
        pros: [
          b("ไม่ต้องจองงบเกินจำเป็นล่วงหน้า", "No need to reserve budget in advance"),
        ],
        cons: [
          b("ถ้าไม่พอจะเสียเวลาและอาจไม่มีงบรองรับ", "A shortfall costs time and may have no budget behind it"),
        ],
      },
    ],
  },
  {
    id: "5.2",
    section: 5,
    prompt: {
      th: "ใครเป็นผู้รับผิดชอบการสำรองและกู้คืนข้อมูล",
      en: "Who will be responsible for backup and recovery?",
    },
    hint: {
      th: "ระบุทั้งผู้ทำ ความถี่ และเคยทดสอบกู้คืนหรือไม่",
      en: "Say who does it, how often, and whether restores are ever tested",
    },
    kind: "choice",
    options: [
      {
        id: "a",
        label: b("ระบบสำรองอัตโนมัติของสถาบัน", "Automatic institutional backup"),
        summary: b("หน่วยไอทีสำรองไฟล์ให้ตามรอบที่กำหนด", "The IT unit backs files up on a fixed schedule"),
        pros: [
          b("ไม่ต้องจำ และมีผู้ดูแลมืออาชีพ", "Nothing to remember, run by professionals"),
        ],
        cons: [
          b("ครอบคลุมเฉพาะไฟล์ที่อยู่ในระบบของสถาบัน", "Covers only files kept on institutional systems"),
          b("กู้คืนต้องผ่านการขอ อาจใช้เวลา", "Restores go through a request and may take time"),
        ],
      },
      {
        id: "b",
        label: b("ผู้วิจัยหลักสำรองเอง", "Principal investigator backs up"),
        summary: b("หัวหน้าโครงการคัดลอกข้อมูลไปที่เก็บสำรองตามรอบ", "The lead researcher copies data to a backup location regularly"),
        pros: [
          b("ควบคุมเองได้ว่าสำรองอะไรเมื่อไร", "Full control over what is saved and when"),
        ],
        cons: [
          b("ขึ้นกับความสม่ำเสมอของคนคนเดียว", "Depends on one person's discipline"),
          b("เสี่ยงลืมเมื่อโครงการยุ่ง", "Easy to forget when the project gets busy"),
        ],
      },
      {
        id: "c",
        label: b("ผู้ช่วยวิจัยหรือผู้จัดการข้อมูลที่มอบหมาย", "A designated assistant or data manager"),
        summary: b("กำหนดคนรับผิดชอบพร้อมตารางสำรองและทดสอบกู้คืน", "A named person runs a schedule and tests restores"),
        pros: [
          b("มีผู้รับผิดชอบชัดเจน", "Clear ownership"),
          b("ทดสอบกู้คืนเป็นประจำได้", "Restores can be tested routinely"),
        ],
        cons: [
          b("ต้องส่งต่องานเมื่อคนเปลี่ยน", "A handover is needed when staff change"),
        ],
      },
      {
        id: "d",
        label: b("ใช้ระบบซิงก์อัตโนมัติของคลาวด์", "Automatic cloud sync"),
        summary: b("ไฟล์ซิงก์ไปคลาวด์เองพร้อมประวัติเวอร์ชัน", "Files sync to the cloud with version history"),
        pros: [
          b("ย้อนเวอร์ชันและกู้ไฟล์ที่ลบได้", "Roll back versions and recover deleted files"),
        ],
        cons: [
          b("ซิงก์ไม่เท่ากับสำรอง ไฟล์เสียหายอาจซิงก์ตามไปด้วย", "Sync is not backup; corruption can sync too"),
        ],
      },
    ],
  },
  {
    id: "5.3",
    section: 5,
    prompt: {
      th: "ความเสี่ยงด้านความปลอดภัยของข้อมูลมีอะไรบ้าง และจะจัดการอย่างไร",
      en: "What are the risks to data security and how will these be managed?",
    },
    hint: {
      th: "เลือกได้หลายมาตรการที่จะใช้ร่วมกัน",
      en: "Pick every measure you will combine",
    },
    kind: "multi",
    options: [
      {
        id: "a",
        label: b("เข้ารหัสไฟล์และอุปกรณ์จัดเก็บ", "Encrypt files and devices"),
        summary: b("เปิดการเข้ารหัสดิสก์และเข้ารหัสไฟล์ที่อ่อนไหว", "Turn on disk encryption and encrypt sensitive files"),
        pros: [
          b("ข้อมูลอ่านไม่ได้แม้อุปกรณ์หาย", "Data stay unreadable if a device is lost"),
        ],
        cons: [
          b("ลืมรหัสผ่านหมายถึงเปิดข้อมูลไม่ได้", "A lost key means lost data"),
          b("เปิดไฟล์ช้าลงเล็กน้อย", "Slightly slower to open files"),
        ],
      },
      {
        id: "b",
        label: b("จำกัดสิทธิ์ตามบทบาท", "Role-based access control"),
        summary: b("ให้สิทธิ์อ่านหรือแก้เฉพาะคนที่จำเป็น และทบทวนเป็นรอบ", "Grant read or write only to those who need it, and review it"),
        pros: [
          b("ลดโอกาสข้อมูลรั่วหรือถูกแก้โดยไม่ตั้งใจ", "Fewer leaks and accidental edits"),
        ],
        cons: [
          b("ต้องมีคนดูแลรายชื่อผู้ใช้อยู่เสมอ", "Someone must keep the user list current"),
        ],
      },
      {
        id: "c",
        label: b("ยืนยันตัวตนสองชั้นและอัปเดตระบบ", "Two-factor login and patching"),
        summary: b("บังคับ 2FA และอัปเดตซอฟต์แวร์สม่ำเสมอ", "Require 2FA and keep software up to date"),
        pros: [
          b("ป้องกันบัญชีถูกขโมยได้ดี", "Strong protection against stolen accounts"),
        ],
        cons: [
          b("ผู้ใช้บางคนรู้สึกยุ่งยาก", "Some users find it a nuisance"),
        ],
      },
      {
        id: "d",
        label: b("แยกเก็บข้อมูลอ่อนไหวในที่ปิด", "Keep sensitive data in a restricted area"),
        summary: b("เก็บข้อมูลระบุตัวบุคคลแยกจากข้อมูลทั่วไป ในระบบที่เข้าถึงได้น้อยคน", "Store identifiable data apart, on a system few can reach"),
        pros: [
          b("ลดผลกระทบหากส่วนอื่นถูกเจาะ", "Limits damage if another part is breached"),
        ],
        cons: [
          b("ทำงานข้ามชุดข้อมูลยากขึ้น", "Harder to work across datasets"),
        ],
      },
      {
        id: "e",
        label: b("ข้อมูลไม่อ่อนไหว ใช้มาตรการพื้นฐาน", "Data not sensitive; basic measures only"),
        summary: b("ใช้รหัสผ่านและการตั้งค่าปกติของระบบสถาบัน", "Rely on passwords and the institution's default setup"),
        pros: [
          b("ภาระต่ำ ไม่รบกวนการทำงาน", "Low overhead, no disruption"),
        ],
        cons: [
          b("ถ้าภายหลังพบว่ามีข้อมูลอ่อนไหว ต้องย้อนมาจัดการ", "If sensitive data turn up later, it must be fixed after the fact"),
        ],
      },
    ],
  },
  {
    id: "5.4",
    section: 5,
    prompt: {
      th: "จะให้ผู้ร่วมงานเข้าถึงข้อมูลอย่างปลอดภัยได้อย่างไร",
      en: "How will you ensure that collaborators can access your data securely?",
    },
    kind: "choice",
    options: [
      {
        id: "a",
        label: b("พื้นที่ร่วมของสถาบันพร้อมบัญชีรายคน", "Shared institutional space with personal accounts"),
        summary: b("เชิญผู้ร่วมงานเข้าโฟลเดอร์กลางด้วยบัญชีของแต่ละคน", "Invite collaborators to a central folder using their own accounts"),
        pros: [
          b("ตรวจสอบได้ว่าใครเข้าถึงอะไร", "You can see who accessed what"),
        ],
        cons: [
          b("ผู้ร่วมงานนอกสถาบันอาจขอบัญชีได้ยาก", "External partners may struggle to get an account"),
        ],
      },
      {
        id: "b",
        label: b("แพลตฟอร์มคลาวด์ที่แชร์ด้วยลิงก์จำกัดสิทธิ์", "Cloud platform with restricted sharing"),
        summary: b("แชร์เป็นรายคนพร้อมกำหนดสิทธิ์อ่านหรือแก้ไข", "Share per person with read or edit rights"),
        pros: [
          b("ใช้ง่าย ผู้ร่วมงานต่างสถาบันเข้าถึงได้เลย", "Easy to use, reaches partners at other institutions"),
        ],
        cons: [
          b("ต้องตั้งค่าไม่ให้ลิงก์เปิดสาธารณะโดยไม่ตั้งใจ", "Must avoid links that are accidentally public"),
        ],
      },
      {
        id: "c",
        label: b("เชื่อมผ่าน VPN หรือเครื่องเสมือน", "Connect through VPN or a virtual machine"),
        summary: b("เข้าถึงข้อมูลบนเซิร์ฟเวอร์กลางผ่านช่องทางเข้ารหัส", "Reach data on a central server through an encrypted channel"),
        pros: [
          b("ข้อมูลไม่ต้องกระจายไปอยู่ในเครื่องผู้ร่วมงาน", "Data need not be copied to partners' machines"),
        ],
        cons: [
          b("ตั้งค่าและดูแลยาก ต้องพึ่งทีมไอที", "Complex setup that relies on IT staff"),
        ],
      },
      {
        id: "d",
        label: b("ส่งสำเนาที่เข้ารหัสให้เป็นครั้งคราว", "Send encrypted copies occasionally"),
        summary: b("ส่งเฉพาะชุดที่จำเป็นเมื่อมีคนขอ", "Send only the needed subset when asked"),
        pros: [
          b("ไม่ต้องเปิดระบบกลางให้คนนอก", "No need to open the central system to outsiders"),
        ],
        cons: [
          b("เกิดหลายสำเนา ควบคุมเวอร์ชันและการลบได้ยาก", "Multiple copies make versions and deletion hard to control"),
        ],
      },
    ],
  },
];
