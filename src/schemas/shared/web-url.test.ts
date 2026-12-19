import { describe, expect, it } from "vitest";
import { dmpDraftSchema } from "@/schemas/dmp/dmp.schema";
import { webUrlSchema } from "./web-url";

describe("webUrlSchema", () => {
  it.each([
    ["https://example.com", true],
    ["http://example.com", true],
    ["", true],
    ["javascript:alert(1)", false],
    ["JavaScript:alert(1)", false],
    [" javascript:alert(1)", false],
    ["data:text/html,<script>alert(1)</script>", false],
    ["vbscript:msgbox(1)", false],
    ["ftp://example.com", false],
    ["not-a-url", false],
  ])("%j → %s", (input, ok) => {
    expect(webUrlSchema.safeParse(input).success).toBe(ok);
  });

  it("guards the ethical issues report link in the draft", () => {
    const shape = dmpDraftSchema.shape.ethical_issues_report;
    expect(shape.safeParse("javascript:alert(1)").success).toBe(false);
    expect(shape.safeParse("https://ethics.example.edu/r/1").success).toBe(true);
  });
});
