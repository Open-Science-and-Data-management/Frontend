/**
 * The line shown under one AI button: its token cost, and when the button is
 * off, why. The first applicable reason wins.
 */
export const aiButtonHint = (input: {
  cost: number;
  hasTokens: boolean;
  /** The cost is a lower bound: the real call can use more. */
  floor?: boolean;
  /** Needs at least one answer to work from. */
  needsAnswers?: boolean;
  hasAnswers?: boolean;
  /** The adjust button needs fields it may rewrite. */
  noTargets?: boolean;
  editable?: boolean;
}): { text: string; warn: boolean } => {
  if (input.editable === false)
    return { text: "แผนนี้รอการพิจารณาอยู่ จึงใช้ปุ่มนี้ไม่ได้", warn: true };
  if (input.needsAnswers && !input.hasAnswers)
    return { text: "ตอบอย่างน้อย 1 ข้อก่อน AI จึงจะมีข้อมูลให้ใช้", warn: true };
  if (input.noTargets)
    return { text: "ไม่มีช่องคำอธิบายที่ AI ปรับได้ในแผนนี้", warn: true };
  const cost = `${input.cost.toLocaleString()} โทเค็น${input.floor ? "ขึ้นไป" : ""}`;
  if (!input.hasTokens)
    return {
      text: `โทเค็นไม่พอ (ปุ่มนี้ใช้ประมาณ ${cost}) แต่ยังแก้แผนเองได้`,
      warn: true,
    };
  return { text: `ปุ่มนี้ใช้ประมาณ ${cost}`, warn: false };
};
