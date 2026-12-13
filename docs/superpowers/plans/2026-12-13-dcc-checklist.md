# DCC Checklist Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** เพิ่มหน้า `/dmp/dcc` ให้นักวิจัยตอบ DCC Checklist v4 ครบ 33 ข้อด้วยตัวเลือกสำเร็จรูปที่มีข้อดีข้อเสีย คำตอบที่มีช่อง maDMP รองรับเขียนลงแผนร่าง และเก็บคำตอบผ่าน API ที่เรากำหนด (ใช้ localStorage แทนจนกว่า backend จะมี endpoint)

**Architecture:** registry ของ 33 ข้อเป็นข้อมูลล้วนใน `src/config/dcc/` (frontend เป็นต้นฉบับ) ตรรกะล้วน (การเขียนลงแผน, ความคืบหน้า, ป้าย "แผนร่างตรงกับ") แยกเป็นฟังก์ชันที่ทดสอบได้โดยไม่มี React
`src/api/dccApi.ts` เป็นจุดเดียวที่ตัดสินว่าใช้ server หรือ localStorage `src/store/dccStore.ts` ถือคำตอบของแผนที่เปิดอยู่และเรียก action เดิมของ `dmpStore` เพื่อเขียนแผนร่าง

**Tech Stack:** React 18, TypeScript, Zustand 4, React Router 7, Zod 3, Vitest 3 (jsdom, `renderToStaticMarkup` สำหรับ component), Playwright

**Spec:** `docs/superpowers/specs/2026-12-13-dcc-checklist-design.md` (อ่านคู่กับแผนนี้)

## Global Constraints

- ห้ามเพิ่ม dependency ใหม่
- ข้อความทุกตัวใน registry เป็น `Bilingual = { th: string; en: string }` ไม่มีภาษาไหนว่าง แสดงผลผ่าน `t()` ซึ่งคืน `.th` เท่านั้น
- ข้อความ UI อื่นของหน้า DCC เป็นภาษาไทย ส่วนหน้าที่มีอยู่แล้ว (editor rail, review) เพิ่มข้อความเป็นภาษาอังกฤษให้เข้ากับหน้านั้น
- โหมด localStorage ห้ามมีคำว่า "AI แนะนำ" หรือ "อ้างจาก proposal" ป้ายที่ใช้ได้คือ `แผนร่างตรงกับ {label}` เท่านั้น
- ห้ามให้ AI เขียนช่องที่ field policy เป็น `human` หรือ `locked` การเขียนจาก DCC มาจากการเลือกของผู้ใช้เท่านั้น
- `checklist_version` = `"dcc-v4"`, key ใน localStorage = `storageKey("dcc/" + dmpId)` (จาก `src/store/persist.ts`)
- ตรวจ route ที่ยังไม่มีด้วย `ApiError.status === 404 && code === "not_found_error"` เท่านั้น
- ทุก commit ลงท้ายด้วย `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`

## Review Focus

1. ผู้ใช้แก้ช่องในหน้าแก้ไขหลังตอบ DCC แล้วกลับมา ป้าย "แผนร่างตรงกับ" ต้องคำนวณจาก draft ปัจจุบัน ไม่ใช่ค่าที่จำไว้ (test ใน Task 4)
2. เปลี่ยนแผนที่เปิด (`currentDmpId` เปลี่ยน) คำตอบของแผนเก่าต้องไม่ติดมา (test ใน Task 6)
3. localStorage ใช้ไม่ได้ (private mode โยน error) หน้าต้องทำงานต่อด้วยหน่วยความจำ และแสดงคำเตือน (test ใน Task 5)
4. คำตอบที่ผูก `dataset_ids` ไว้ แต่ dataset นั้นถูกลบไปแล้ว ต้องข้ามโดยไม่ error (test ใน Task 3)
5. ย้ายคำตอบจาก localStorage ขึ้น server ต้องเกิดครั้งเดียว แม้เปิดหน้าซ้ำหรือสอง tab พร้อมกัน (test ใน Task 5)

---

## File Structure

| ไฟล์ | หน้าที่ |
|---|---|
| `src/config/dcc/types.ts` | `Bilingual`, `DccItem`, `DccOption`, `DccWrite`, `DccAnswer`, `DccSuggestion`, `t()` |
| `src/config/dcc/validate.ts` | `validateRegistry(items)` คืนรายการปัญหา ใช้ใน test |
| `src/config/dcc/sections/s1.ts` … `s8.ts` | เนื้อหาหมวดละไฟล์ |
| `src/config/dcc/index.ts` | `DCC_CHECKLIST: DccItem[]`, `DCC_SECTIONS`, `itemById()` |
| `src/config/dcc/writes.ts` | คำนวณว่าตัวเลือกจะเขียนอะไร, conflict, ใช้กับ draft |
| `src/config/dcc/progress.ts` | สถานะต่อข้อ ต่อหมวด และ `draftMatch()` |
| `src/api/dccApi.ts` | server หรือ localStorage, migration |
| `src/store/dccStore.ts` | คำตอบของแผนที่เปิดอยู่ + action |
| `src/components/dcc/*.tsx` | `DccOptionCard`, `DccItemCard`, `DccSectionTabs`, `DccSummary` |
| `src/pages/dcc/DccChecklist.tsx` (+ `index.ts`) | หน้า `/dmp/dcc` |
| `docs/frontend-api/dcc.md` | สเปกสำหรับ backend |
| `e2e/dcc.spec.ts` | e2e |

---

### Task 1: Types, `t()` และตัวตรวจ registry

**Files:**
- Create: `src/config/dcc/types.ts`, `src/config/dcc/validate.ts`
- Test: `src/config/dcc/validate.test.ts`

**Interfaces:**
- Produces:
  ```ts
  type Bilingual = { th: string; en: string };
  const t: (text: Bilingual) => string;                       // คืน text.th
  type DccWrite =
    | { target: "plan"; field: string; value: unknown }        // field = key ของ dmpFieldPolicy
    | { target: "dataset"; field: string; value: unknown };    // field = key ของ datasetFieldPolicy เช่น "access", "preservation.statement", "distribution.license"
  type DccOption = { id: string; label: Bilingual; summary: Bilingual; pros: Bilingual[]; cons: Bilingual[]; writes?: DccWrite[]; matches?: (draft: DmpDraft) => boolean };
  type DccItem = { id: string; section: 1|2|3|4|5|6|7|8; prompt: Bilingual; hint?: Bilingual; kind: "choice"|"multi"|"confirm"; options?: DccOption[]; confirmFields?: string[]; action?: "go-to-costs" };
  type DccAnswer = { item_id: string; status: "answered"|"skipped"; option_ids: string[]; other_text?: string; dataset_ids?: string[]; answered_by: string; answered_at: string };
  type DccSuggestion = { item_id: string; options?: DccOption[]; recommended_option_id?: string; quote?: string; section?: string };
  const validateRegistry: (items: DccItem[]) => string[];      // [] = ผ่าน
  ```
  `DccItem` ไม่มี `scope`: ถ้าตัวเลือกใดมี `writes` ที่ `target: "dataset"` ข้อนั้นถือเป็นข้อระดับ dataset

- [ ] **Step 1: เขียน test** ใน `validate.test.ts` ด้วย fixture เล็ก ๆ (สร้างใน test) แต่ละ test ตรวจว่า `validateRegistry` คืนปัญหาที่มีข้อความอ้าง id ที่ผิด:
  - `reports duplicate item ids` / `reports duplicate option ids within an item`
  - `reports an empty th or en string anywhere` (ใน prompt, hint, label, summary, pros, cons)
  - `reports a write to a path missing from the field policy` เช่น `{target:"dataset", field:"data_quality_assurance"}`
  - `reports a write to a locked field` เช่น `{target:"plan", field:"schema_version"}`
  - `reports two items writing the same target+field`
  - `reports choice/multi items with fewer than 2 options` และ `confirm items without confirmFields`
  - `reports pros or cons outside 1–3 entries`
  - `returns [] for a valid fixture`
- [ ] **Step 2:** `npx vitest run src/config/dcc/validate.test.ts` → FAIL (module not found)
- [ ] **Step 3:** เขียน `types.ts` และ `validate.ts` ตาม Interfaces ตรวจ path ด้วย `dmpFieldPolicy` / `datasetFieldPolicy` จาก `src/config/field-policy.ts` (`permission === "locked"` คือ locked)
- [ ] **Step 4:** รัน test เดิม → PASS
- [ ] **Step 5:** commit `feat(dcc): checklist types and registry validator`

---

### Task 2: เนื้อหาหมวด 1–4

**Files:**
- Create: `src/config/dcc/sections/s1.ts` … `s4.ts`
- Test: `src/config/dcc/sections.test.ts` (สร้างใน task นี้ Task 3 เพิ่ม test ต่อ)

**Interfaces:**
- Consumes: `DccItem`, `DccOption`, `validateRegistry` จาก Task 1
- Produces: `export const section1: DccItem[]` … `section4`

แต่ละไฟล์เริ่มด้วย comment `// เนื้อหารอผู้เชี่ยวชาญ RDM ตรวจ (ร่างโดย AI, ธ.ค. 2026)` `prompt.en` ใช้ข้อความจาก flyer ตามที่อยู่ใน spec §6 แต่ละ choice/multi มีตัวเลือก 2–4 ตัว ตัวเลือกละ pros/cons 1–3 ข้อ

| ID | kind | writes (ตัวเลือกที่เกี่ยวข้อง) | matches |
|---|---|---|---|
| 1.1 | confirm | `confirmFields: ["title","contributor","begin_date","end_date"]` | |
| 1.2 | confirm | `confirmFields: ["description"]` | |
| 1.3 | choice | ไม่มี | |
| 2.1–2.4 | 2.2 multi, ที่เหลือ choice | ไม่มี | |
| 2.5 | multi | ไม่มี (ตาม spec) | |
| 3.1 | multi | ไม่มี | |
| 3.2, 3.3 | choice | ไม่มี | |
| 4.1 | choice | ตัวเลือก "ไม่มีผู้ร่วมวิจัยที่เป็นมนุษย์" → `{plan, "ethical_issues_exist", false}` ตัวเลือกอื่น → `{plan, "ethical_issues_exist", true}` | `draft.ethical_issues_exist === <value>` |
| 4.2 | choice | `{dataset, "personal_data_plan", <ข้อความภาษาอังกฤษของตัวเลือก>}` ตัวเลือก "ไม่มีข้อมูลส่วนบุคคล" ไม่เขียน | ทุก dataset มี `personal_data_plan` เท่ากับข้อความนั้น |
| 4.3 | choice | ไม่มี | |
| 4.4 | choice | `{dataset, "distribution.license", URL}`: CC BY 4.0 `https://creativecommons.org/licenses/by/4.0/`, CC0 `https://creativecommons.org/publicdomain/zero/1.0/`, CC BY-NC 4.0 `https://creativecommons.org/licenses/by-nc/4.0/` ตัวเลือก "เงื่อนไขเฉพาะ/ไม่เปิด" ไม่เขียน | ทุก distribution มี license เท่ากับ URL นั้น |

- [ ] **Step 1:** test `sections 1–4 pass validateRegistry` และ `sections 1–4 have the 15 ids 1.1–1.3, 2.1–2.5, 3.1–3.3, 4.1–4.4 in order`
- [ ] **Step 2:** รัน → FAIL
- [ ] **Step 3:** เขียนเนื้อหา
- [ ] **Step 4:** รัน → PASS
- [ ] **Step 5:** commit `feat(dcc): checklist content for sections 1–4`

---

### Task 3: เนื้อหาหมวด 5–8, index และ writes ของ dataset ที่หายไป

**Files:**
- Create: `src/config/dcc/sections/s5.ts` … `s8.ts`, `src/config/dcc/index.ts`
- Modify: `src/config/dcc/sections.test.ts`

**Interfaces:**
- Produces:
  ```ts
  const DCC_CHECKLIST: DccItem[];                      // 33 ข้อ เรียงตาม id
  const DCC_SECTIONS: { section: number; title: Bilingual }[];  // 8 หมวด ชื่อตาม flyer
  const itemById: (id: string) => DccItem | undefined;
  ```

| ID | kind | writes | matches |
|---|---|---|---|
| 5.1–5.4 | 5.3 multi, ที่เหลือ choice | ไม่มี | |
| 6.1, 6.2, 6.5 | 6.2 multi, ที่เหลือ choice | ไม่มี | |
| 6.3 | choice | `{dataset, "preservation.statement", <ข้อความภาษาอังกฤษของตัวเลือก>}` | |
| 6.4 | choice | `{dataset, "preservation.repository", ชื่อคลัง}` และ `{dataset, "preservation.duration", "10 years"}` (ตัวเลือก: คลังของสถาบัน, Zenodo, คลังเฉพาะสาขา) | repository ของทุก dataset เท่ากับชื่อนั้น |
| 7.1 | choice | ใครก็ได้ → `{dataset, "access", "open"}`, เมื่อขอ/มีข้อตกลง → `"shared"`, ไม่แชร์ → `"closed"` | ทุก dataset มี access เท่ากับค่านั้น |
| 7.2–7.5 | 7.4, 7.5 multi, ที่เหลือ choice | ไม่มี | |
| 8.1, 8.2, 8.4 | choice | ไม่มี | |
| 8.3 | choice | ไม่มี; `action: "go-to-costs"` | |

หมายเหตุ: spec §6 ระบุ access ไว้ที่ 7.2 แผนนี้แก้เป็น 7.1 เพราะตามลำดับใน flyer ข้อ 7.1 คือ "แชร์กับใครภายใต้เงื่อนไขอะไร" (spec แก้ตามแล้วใน commit เดียวกับแผน)

- [ ] **Step 1:** เพิ่ม test: `the full checklist passes validateRegistry`, `has exactly 33 items with ids 1.1…8.4 per spec §6`, `DCC_SECTIONS has 8 entries`, `itemById("7.1") returns the access item`
- [ ] **Step 2:** รัน → FAIL
- [ ] **Step 3:** เขียนเนื้อหาและ `index.ts`
- [ ] **Step 4:** รัน → PASS
- [ ] **Step 5:** commit `feat(dcc): checklist content for sections 5–8`

---

### Task 4: ตรรกะการเขียนลงแผนและความคืบหน้า

**Files:**
- Create: `src/config/dcc/writes.ts`, `src/config/dcc/progress.ts`
- Test: `src/config/dcc/writes.test.ts`, `src/config/dcc/progress.test.ts`

**Interfaces:**
- Consumes: types จาก Task 1, `DCC_CHECKLIST` จาก Task 3, `DmpDraft`, `Dataset` จาก `src/types/dmp`
- Produces:
  ```ts
  type DccFieldChange = { write: DccWrite; datasetId?: string; distributionId?: string; from: unknown; to: unknown };
  type WritePlan = {
    changes: DccFieldChange[];        // เฉพาะช่องที่ค่าจะเปลี่ยน
    conflicts: DccFieldChange[];      // ส่วนหนึ่งของ changes ที่ต้อง confirm
    majorTrigger: boolean;         // มี change ที่ field policy เป็น isMajorTrigger
    skippedForNoDataset: boolean;  // ข้อระดับ dataset แต่แผนไม่มี dataset
  };
  const planWrites: (args: { item: DccItem; optionIds: string[]; previousOptionIds?: string[]; draft: DmpDraft; datasetIds?: string[] }) => WritePlan;

  type ItemStatus = "unanswered" | "answered" | "skipped";
  type SectionStatus = "done" | "partial" | "empty";
  const itemStatus: (answers: Record<string, DccAnswer>, itemId: string) => ItemStatus;
  const sectionStatus: (answers: Record<string, DccAnswer>, section: number) => SectionStatus; // done = ทุกข้อ answered หรือ skipped
  const answeredCount: (answers: Record<string, DccAnswer>) => number;                       // นับ answered เท่านั้น
  const draftMatch: (item: DccItem, draft: DmpDraft) => DccOption | undefined;              // ตัวแรกที่ matches(draft) เป็นจริง
  ```

- [ ] **Step 1:** เขียน test ใน `writes.test.ts`:
  - `writes access to every dataset when datasetIds is omitted` (draft 2 dataset, 7.1 → open ⇒ changes 2 รายการ)
  - `writes only the chosen datasets` (`datasetIds: ["d2"]` ⇒ 1 รายการ)
  - `ignores dataset ids that no longer exist` ⇒ ไม่ throw, changes ว่าง (Review Focus 4)
  - `flags a conflict when the draft holds a different value` (access เดิม closed → open ⇒ conflicts 1)
  - `no conflict when the current value came from the previous option of the same item` (`previousOptionIds` ชี้ตัวเลือกที่เขียน shared, draft เป็น shared ⇒ conflicts ว่าง)
  - `no change when the value is already equal`
  - `writes license to every distribution of the chosen datasets`; dataset ที่ไม่มี distribution ⇒ ไม่มี change
  - `skippedForNoDataset is true for a dataset item on a plan with no datasets`
  - `majorTrigger is true for access and false for preservation.statement`
  - `other/skip (optionIds []) produces no changes`
- [ ] **Step 2:** เขียน test ใน `progress.test.ts`: สถานะข้อ/หมวดตามคำนิยามด้านบน, `answeredCount` ไม่นับ skipped, และ `draftMatch recomputes from the draft it is given` (เรียกด้วย draft สองแบบได้ผลต่างกัน, Review Focus 1)
- [ ] **Step 3:** รัน → FAIL
- [ ] **Step 4:** เขียน `writes.ts` และ `progress.ts` (เทียบค่าด้วย `sameValue` จาก `src/utils/sameValue.ts`)
- [ ] **Step 5:** รัน → PASS
- [ ] **Step 6:** commit `feat(dcc): plan writes and progress`

---

### Task 5: `dccApi` (server หรือ localStorage)

**Files:**
- Create: `src/api/dccApi.ts`
- Test: `src/api/dccApi.test.ts`

**Interfaces:**
- Consumes: `http`, `ApiError` จาก `src/api/http.ts`, `storageKey` จาก `src/store/persist.ts`, types จาก Task 1
- Produces:
  ```ts
  type DccMode = "server" | "local" | "memory";   // memory = localStorage ใช้ไม่ได้
  type DccRecord = { answers: DccAnswer[]; suggestions: DccSuggestion[]; mode: DccMode };
  const dccApi: {
    load: (dmpId: string) => Promise<DccRecord>;                 // ตัดสิน mode ครั้งแรกแล้วจำไว้ทั้ง session
    save: (dmpId: string, answer: DccAnswer) => Promise<DccAnswer>;
    clear: (dmpId: string, itemId: string) => Promise<void>;
  };
  const resetDccModeForTests: () => void;
  ```
  Endpoint ตาม spec §7.2: `GET /dmps/:id/dcc`, `PUT /dmps/:id/dcc/:item_id`, `DELETE /dmps/:id/dcc/:item_id`

- [ ] **Step 1:** เขียน test (mock `http` ด้วย `vi.mock("@/api/http")`, ใช้ localStorage ของ jsdom):
  - `uses the server when GET succeeds` ⇒ mode `server`
  - `falls back to local on 404 not_found_error and remembers it` (เรียก load สองครั้ง ⇒ `http.get` ถูกเรียกครั้งเดียว)
  - `throws on 404 dmp_not_found and on 403` ⇒ ไม่เปลี่ยน mode
  - `local mode round-trips save/load/clear under storageKey("dcc/<id>")`
  - `keeps plans apart` (บันทึกให้แผน A แล้ว load แผน B ได้ว่าง)
  - `falls back to memory when localStorage throws` (`vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error() })`) ⇒ mode `memory`, save/load ยังทำงาน (Review Focus 3)
  - `migrates local answers to the server once` เมื่อ server mode และมีของ local ที่ server ยังไม่มี ⇒ `PUT` ต่อข้อ แล้วลบ key local; เรียก `load` ซ้ำสองครั้งพร้อมกัน (`Promise.all`) ⇒ `PUT` แต่ละข้อเกิดครั้งเดียว (Review Focus 5)
  - `does not overwrite an answer the server already has`
- [ ] **Step 2:** รัน → FAIL
- [ ] **Step 3:** เขียน `dccApi.ts` กัน migration ซ้ำด้วย promise ต่อ `dmpId` ที่ถือไว้ใน module
- [ ] **Step 4:** รัน → PASS
- [ ] **Step 5:** commit `feat(dcc): answers API with local fallback`

---

### Task 6: `dccStore`

**Files:**
- Create: `src/store/dccStore.ts`
- Test: `src/store/dccStore.test.ts`

**Interfaces:**
- Consumes: `dccApi` (Task 5), `planWrites` (Task 4), `itemById` (Task 3), `useDmpStore` actions `setField`, `updateDataset`, state `draft`, `currentDmpId`, `status`, `activeVersion()`; `useCurrentUser` user id จาก `src/store/authStore.ts`
- Produces:
  ```ts
  type ConfirmWrite = (plan: WritePlan) => Promise<boolean>;   // หน้าเป็นคนแสดง dialog
  interface DccState {
    dmpId: string | null;
    mode: DccMode | null;
    answers: Record<string, DccAnswer>;
    suggestions: Record<string, DccSuggestion>;
    status: "idle" | "loading" | "ready" | "error";
    load: (dmpId: string) => Promise<void>;
    choose: (itemId: string, optionIds: string[], opts: { datasetIds?: string[]; confirm: ConfirmWrite }) => Promise<"saved" | "cancelled">;
    answerOther: (itemId: string, text: string) => Promise<void>;
    skip: (itemId: string) => Promise<void>;
    clear: (itemId: string) => Promise<void>;
    confirmItem: (itemId: string) => Promise<void>;   // สำหรับ kind "confirm"
    reapplyAll: (confirm: ConfirmWrite) => Promise<void>;   // ใช้หลังร่างใหม่ทั้งแผน (Task 8)
    freshFromAnalysis: boolean;                              // Upload ตั้งเป็น true ก่อนนำทางมา
    setFreshFromAnalysis: (fresh: boolean) => void;
  }
  const useDccStore: UseBoundStore<StoreApi<DccState>>;
  const isDccEditable: (status: DmpStatus) => boolean;   // false เมื่อ "pending"
  ```
  `choose`: เรียก `planWrites` → ถ้ามี `conflicts` หรือ `majorTrigger` บนแผนที่มี `activeVersion()` ให้เรียก `confirm`; ได้ false ⇒ คืน `"cancelled"` ไม่บันทึกอะไร
  เขียน plan field ด้วย `setField`, dataset field ด้วย `updateDataset(id, patch)` (patch ซ้อนสำหรับ `preservation.*`, แทนทั้ง array สำหรับ `distribution.license`) แล้ว `dccApi.save`

- [ ] **Step 1:** เขียน test (mock `dccApi`, ใช้ `useDmpStore.setState` ใส่ draft):
  - `choose writes through dmpStore actions and saves the answer` (spy `updateDataset`, ไม่แก้ state ตรง)
  - `choose returns cancelled and writes nothing when confirm resolves false`
  - `answerOther, skip and clear never touch the draft`
  - `load for a different dmp replaces the answers` (Review Focus 2)
  - `refuses to write when the plan is pending`: `isDccEditable("pending") === false` และ `choose` คืน `"cancelled"` โดยไม่เรียก `confirm` และไม่เขียนอะไร
  - `reapplyAll writes every saved answer's option again`
- [ ] **Step 2:** รัน → FAIL
- [ ] **Step 3:** เขียน store
- [ ] **Step 4:** รัน → PASS
- [ ] **Step 5:** commit `feat(dcc): store for answers and plan writes`

---

### Task 7: หน้า `/dmp/dcc` และ components

**Files:**
- Create: `src/components/dcc/DccOptionCard.tsx`, `DccItemCard.tsx`, `DccSectionTabs.tsx`, `src/pages/dcc/DccChecklist.tsx`, `src/pages/dcc/index.ts`
- Modify: `src/routes/AppRoutes.tsx` (เพิ่ม `<Route path="/dmp/dcc" element={researcher(<DccChecklist />)} />` ข้าง `/dmp/create`)
- Test: `src/components/dcc/DccOptionCard.test.tsx`

**Interfaces:**
- Consumes: `useDccStore`, `isDccEditable` (Task 6), `DCC_CHECKLIST`, `DCC_SECTIONS`, `t` (Task 1–3), `draftMatch`, `sectionStatus`, `answeredCount` (Task 4), `useConfirm` จาก `src/components/ui/confirm-provider.tsx`
- Produces: `DccOptionCard` props `{ option: DccOption; selected: boolean; multi: boolean; badge?: string; disabled?: boolean; onSelect: () => void }`, `DccChecklist` page

ข้อความที่ spec กำหนด:
- หัวหน้า `เช็คตาม DCC Checklist v4`, ตัวนับ `ตอบแล้ว {n}/33`
- แถบโหมด local/memory: `คำตอบเก็บไว้ในเครื่องนี้เท่านั้น จะไม่ตามไปเครื่องอื่น และกรรมการยังไม่เห็น` (memory เพิ่ม `และจะหายเมื่อปิดหน้า`)
- ตัวเลือกท้ายทุกข้อ `อื่น ๆ (พิมพ์เอง)`, `ยังไม่แน่ใจ ข้ามไปก่อน`
- ป้าย `แผนร่างตรงกับ {label}`; บรรทัดเมื่อข้าม/อื่น ๆ ทั้งที่มี writes: `แผนร่างยังตั้งไว้เป็น {value}`
- confirm: title `เปลี่ยนค่าในแผนร่าง?` เนื้อหา `แผนร่างตั้งไว้เป็น {from} จะเปลี่ยนเป็น {to}` (+ `การเปลี่ยนช่องนี้ต้องส่งแก้ไขแบบ major` เมื่อ majorTrigger บนแผนที่มีผลบังคับ) ปุ่ม `เปลี่ยน`
- ข้อ dataset บนแผนที่ไม่มี dataset: `บันทึกคำตอบแล้ว เพิ่มชุดข้อมูลในหน้าแก้ไขเพื่อให้ค่าถูกเขียนลงแผน`
- แผนที่มีมากกว่า 1 dataset: ตัวเลือก `ใช้กับทุกชุดข้อมูล` (ค่าเริ่ม) / `เลือกชุดข้อมูล`
- `action: "go-to-costs"` แสดงปุ่ม `ไปเพิ่มค่าใช้จ่าย` → `/dmp/create` แล้วเปิด section ค่าใช้จ่าย (ใช้วิธีเดียวกับ `goToSection` ใน `ReviewSubmit.tsx`)
- confirm item: ปุ่ม `ถูกต้อง` และ `แก้` (`แก้` → section ที่เกี่ยวข้องในหน้าแก้ไข)
- ปุ่มท้ายหน้า `ไปหน้าแก้ไข` → `/dmp/create`
- แผน pending: ทุกอย่าง disabled และแสดง `แผนนี้รอการพิจารณาอยู่ แก้คำตอบไม่ได้จนกว่าจะมีคำตัดสิน`

- [ ] **Step 1:** test ด้วย `renderToStaticMarkup`: `DccOptionCard renders label, summary, every pro and con` และ `shows the write target line ("→ เขียนลง:") only for options with writes` และ `renders the badge text when given`
- [ ] **Step 2:** รัน → FAIL
- [ ] **Step 3:** เขียน components และหน้า (ใช้ `Button`, `Chip`, `ProgressBar`, `Toggle` จาก `src/components/ui/`) เปิดหน้า: ถ้า `currentDmpId` ว่าง ให้ redirect ไป `/dmps`; มิฉะนั้นเรียก `load(currentDmpId)`
- [ ] **Step 4:** รัน → PASS, แล้ว `npm run typecheck && npm run lint`
- [ ] **Step 5:** commit `feat(dcc): checklist page`

---

### Task 8: เชื่อม flow upload และปุ่ม AI

**Files:**
- Modify: `src/pages/upload/Upload.tsx` (หลังวิเคราะห์สำเร็จ ไป `/dmp/dcc` ทุกกรณี, ลบ `LowCoverageFallback` และ stage `"low-coverage"`)
- Modify: `src/api/aiApi.ts` (ลบ `coverageGaps` และ `CoverageGap`)
- Modify: `src/pages/dcc/DccChecklist.tsx` (ปุ่ม AI สองตัว)
- Modify: `src/api/dccApi.ts` (`suggest`)
- Test: `src/config/dcc/direction.test.ts`
- Create: `src/config/dcc/direction.ts`

**Interfaces:**
- Consumes: `useDmpStore.analyzeProposal({ projectId, fileId, direction, replace })`, `coverage`, `eligibleBatchTargets()`; `useChatStore.suggestChanges({ source: "current", direction, targetIds })`; `estimateCost` / `hasTokensFor` แบบที่ `Upload.tsx` ใช้; `reapplyAll` (Task 6)
- Produces:
  ```ts
  const answersToDirection: (answers: Record<string, DccAnswer>) => string; // ภาษาอังกฤษ: "DCC 7.1 (With whom...): Anyone. ..." ใช้ prompt.en กับ label.en ของตัวเลือก ข้าม skipped
  // dccApi.suggest: (dmpId: string, signal?: AbortSignal) => Promise<DccSuggestion[]>  // POST /dmps/:id/ai/dcc-options ผ่าน streamAiAction เดิม; เรียกได้เฉพาะ mode "server"
  ```
- ปุ่ม `ให้ AI ปรับคำอธิบายตามคำตอบ`: `suggestChanges` กับ `targetIds = eligibleBatchTargets().map(t => t.id)` disabled เมื่อไม่มีคำตอบหรือโทเค็นไม่พอ
- ปุ่ม `ให้ AI ร่างใหม่ทั้งแผนด้วยคำตอบเหล่านี้`: แสดงเมื่อ `coverage === "low"` และ `freshFromAnalysis === true` (เงื่อนไขเดียวกับกล่องเดิม คือยังอยู่ใน flow ต่อจากการวิเคราะห์)
  `Upload.tsx` เรียก `setFreshFromAnalysis(true)` ก่อนนำทางมา หน้า DCC เรียก `setFreshFromAnalysis(false)` เมื่อไปหน้าแก้ไขหรือออกจากหน้า
  เรียก `analyzeProposal({ projectId, fileId: proposal_file_id ของโปรเจกต์, direction: answersToDirection(answers), replace: currentDmpId })` แล้ว `reapplyAll`
- ปุ่ม `ขอตัวเลือกจาก AI` แสดงเฉพาะ mode `server` เรียก `dccApi.suggest` แล้วเก็บใน `suggestions` ป้ายเปลี่ยนเป็น `AI แนะนำ {label}` และแสดง quote

- [ ] **Step 1:** test `answersToDirection`: ใช้ข้อความอังกฤษ, ข้าม skipped, ใส่ `other_text` แทน label เมื่อเลือกอื่น ๆ, คืน `""` เมื่อไม่มีคำตอบ
- [ ] **Step 2:** รัน → FAIL
- [ ] **Step 3:** เขียน `direction.ts`, แก้ไฟล์ที่เหลือ
- [ ] **Step 4:** รัน → PASS แล้ว `npm test && npm run typecheck && npm run lint` (test เดิมที่อ้าง `coverageGaps` ต้องลบหรือย้ายตาม)
- [ ] **Step 5:** commit `feat(dcc): route upload through the checklist and add AI actions`

---

### Task 9: สรุปในหน้าแก้ไข หน้าส่ง และหน้ากรรมการ

**Files:**
- Create: `src/components/dcc/DccSummary.tsx`
- Modify: `src/pages/createDMP/CreateDmp.tsx` (ใน `rail` ใต้ `ReadyChecklist`), `src/pages/createDMP/ReviewSubmit.tsx` (ใต้ `ReadyChecklist`), `src/pages/review/ReviewDetail.tsx` (section ใหม่ก่อน "Completeness")
- Test: `src/components/dcc/DccSummary.test.tsx`

**Interfaces:**
- Consumes: `useDccStore`, `answeredCount`, `sectionStatus`, `DCC_SECTIONS`
- Produces: `DccSummary` props `{ dmpId: string; variant: "rail" | "review" | "committee" }`
  - rail/review (อังกฤษ ให้เข้ากับหน้า): `DCC checklist: {n}/33 answered` + ลิงก์ `Open checklist` → `/dmp/dcc`
  - committee: แสดงคำตอบแบบอ่านอย่างเดียวรายหมวด (ใช้ `t()` ภาษาไทย) ถ้า mode ไม่ใช่ `server`: `The researcher's checklist answers aren't on the server yet.`
  - ไม่บล็อกการส่งในทุก variant

- [ ] **Step 1:** test: `rail variant shows the count and link`, `committee variant shows the not-on-server note in local mode`, `committee variant lists answers by section in server mode`
- [ ] **Step 2:** รัน → FAIL
- [ ] **Step 3:** เขียน component และใส่ในสามหน้า
- [ ] **Step 4:** รัน → PASS แล้ว `npm run typecheck`
- [ ] **Step 5:** commit `feat(dcc): checklist summary in editor, submit and review`

---

### Task 10: สเปกสำหรับ backend

**Files:**
- Create: `docs/frontend-api/dcc.md`
- Modify: `docs/frontend-api/README.md` (แถว Resources), `docs/frontend-api/ai.md` (หัวข้อ "Suggest DCC options"), `docs/frontend-api/pages/researcher.md`, `docs/frontend-api/pages/committee.md`

เขียนตามรูปแบบหน้าอื่นใน `docs/frontend-api/` (endpoint list, object, request/response, errors, **Frontend today** ทุก endpoint) เนื้อหาตาม spec §7.2 ทั้งหมด รวมกฎ:
- ห้ามตอบ `not_found_error` สำหรับแผนหรือคำตอบที่หาไม่เจอ (frontend ใช้ code นี้ตัดสินว่า route ยังไม่มี)
- คำตอบเก็บแยกจาก `dmps.draft` (ADR-0031)
- validate `item_id`/`option_ids` กับ registry ที่ port จาก `src/config/dcc/` (อ้างแบบเดียวกับ ADR-0027)
- ตัวเลือกจาก `dcc-options` ต้องมีทั้ง `th` และ `en`
- open items จาก spec §11

- [ ] **Step 1:** เขียนเอกสาร
- [ ] **Step 2:** ตรวจว่า path, ชื่อฟิลด์ และ code ตรงกับ `src/api/dccApi.ts` และ types ใน Task 1 ทุกตัว (`grep` ชื่อฟิลด์ในทั้งสองที่)
- [ ] **Step 3:** commit `docs(frontend-api): DCC checklist contract`

---

### Task 11: e2e

**Files:**
- Create: `e2e/dcc.spec.ts`

ใช้ `apiAs`, `signIn`, `goTo`, `requireAccounts` จาก `e2e/support.ts` สร้างแผนผ่าน API ด้วย `e2e/fixtures/complete-draft.json` แบบ `plan-review.spec.ts` (ไม่เรียก AI)

- [ ] **Step 1:** test `answers a checklist item that writes to the plan`: เปิดแผน → `/dmp/dcc` → หมวด 7 → เลือกตัวเลือก "ใครก็ได้" ของ 7.1 → confirm ถ้าขึ้น → ไป `/dmp/create` แท็บ dataset เห็น access = open
- [ ] **Step 2:** test `keeps answers after a reload`: ตอบ 1.3 → reload → ยังเลือกอยู่ และตัวนับไม่ลดลง
- [ ] **Step 3:** test `skipping leaves the plan untouched`: ข้าม 7.1 → access ในหน้าแก้ไขเท่าเดิม และขึ้น `แผนร่างยังตั้งไว้เป็น`
- [ ] **Step 4:** รัน `npm run test:e2e -- dcc` กับ backend จริงตาม `e2e/README.md` → PASS
- [ ] **Step 5:** commit `test(e2e): DCC checklist`
