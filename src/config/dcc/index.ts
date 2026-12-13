import { section1 } from "./sections/s1";
import { section2 } from "./sections/s2";
import { section3 } from "./sections/s3";
import { section4 } from "./sections/s4";
import { section5 } from "./sections/s5";
import { section6 } from "./sections/s6";
import { section7 } from "./sections/s7";
import { section8 } from "./sections/s8";
import type { Bilingual, DccItem } from "./types";

export const DCC_CHECKLIST: DccItem[] = [
  ...section1,
  ...section2,
  ...section3,
  ...section4,
  ...section5,
  ...section6,
  ...section7,
  ...section8,
];

export const DCC_SECTIONS: { section: number; title: Bilingual }[] = [
  { section: 1, title: { th: "ข้อมูลเชิงบริหาร", en: "Administrative Data" } },
  { section: 2, title: { th: "การเก็บรวบรวมข้อมูล", en: "Data Collection" } },
  { section: 3, title: { th: "เอกสารและเมทาดาทา", en: "Documentation and Metadata" } },
  { section: 4, title: { th: "จริยธรรมและการปฏิบัติตามกฎหมาย", en: "Ethics and Legal Compliance" } },
  { section: 5, title: { th: "การจัดเก็บและการสำรองข้อมูล", en: "Storage and Backup" } },
  { section: 6, title: { th: "การคัดเลือกและการเก็บรักษาข้อมูล", en: "Selection and Preservation" } },
  { section: 7, title: { th: "การแชร์ข้อมูล", en: "Data Sharing" } },
  { section: 8, title: { th: "ความรับผิดชอบและทรัพยากร", en: "Responsibilities and Resources" } },
];

export const itemById = (id: string): DccItem | undefined =>
  DCC_CHECKLIST.find((item) => item.id === id);
