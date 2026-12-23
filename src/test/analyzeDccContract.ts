export const QUOTE_STORAGE =
  "ข้อมูลทั้งหมดจะเก็บบนเซิร์ฟเวอร์ของคณะ และสำรองทุกสัปดาห์";
export const SECTION_STORAGE = "3. วิธีดำเนินการวิจัย > 3.4 การจัดเก็บข้อมูล";
export const QUOTE_PEOPLE = "งานนี้ไม่เก็บข้อมูลจากมนุษย์";
export const SECTION_PEOPLE = "2. วิธีดำเนินการวิจัย > 2.3 จริยธรรมการวิจัย";

export const SOURCE = {
  analysis_id: "an-01",
  file_id: "file-30",
  file_sha256: "9f2c",
  analyzed_at: "2026-12-23T08:00:00Z",
};

export const contractDone = () => ({
  provenance: {
    ethical_issues_exist: {
      source: "proposal",
      section: SECTION_PEOPLE,
      quote: QUOTE_PEOPLE,
    },
    title: { source: "none" },
  },
  dcc: {
    checklist_version: "dcc-v4",
    source: { ...SOURCE },
    in_draft: [
      { item_id: "4.1", draft_paths: ["ethical_issues_exist"], option_id: "d" },
    ],
    suggestions: [
      {
        item_id: "5.1",
        recommended_option_id: "a",
        quote: QUOTE_STORAGE,
        section: SECTION_STORAGE,
        chunk_index: 12,
      },
    ],
  },
});
