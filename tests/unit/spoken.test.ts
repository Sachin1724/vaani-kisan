import { describe, expect, it } from "vitest";
import kitJson from "@/data/languages/numbers.or.json";
import { numberKitSchema, numberWords, spokenText } from "@/domain/messages/spoken";

const kit = numberKitSchema.parse(kitJson);

describe("spoken form of a line (what the voice model reads)", () => {
  it("composes amounts and years from number words", () => {
    expect(numberWords(2000, kit)).toBe("ଦୁଇ ହଜାର");
    expect(numberWords(2026, kit)).toBe("ଦୁଇ ହଜାର ଛବିଶ");
    expect(numberWords(2500, kit)).toBe("ଦୁଇ ହଜାର ପାଞ୍ଚ ଶହ");
  });

  it("M04 has no digits, rupee sign or hyphen left", () => {
    const t = spokenText({ messageId: "M04", params: { schemeId: "state", amount: "2000", date: "2026-10-14", bank: "1234" } }, "or", kit)!;
    expect(t).toContain("ଦୁଇ ହଜାର ଟଙ୍କା");
    expect(t).toContain("ଚଉଦ ଅକ୍ଟୋବର ଦୁଇ ହଜାର ଛବିଶ");
    expect(t).toContain("ଏକ ଦୁଇ ତିନି ଚାରି");
    expect(t).not.toMatch(/[0-9୦-୯₹-]/);
  });

  it("the code is read digit by digit", () => {
    expect(spokenText({ messageId: "M03", params: { digits: "4729" } }, "or", kit)).toContain("ଚାରି ସାତ ଦୁଇ ନଅ");
  });

  it("digits written into a line are spoken too (M12: press 1 for yes)", () => {
    const t = spokenText({ messageId: "M12" }, "or", kit)!;
    expect(t).toContain("ହଁ ପାଇଁ ଏକ");
    expect(t).not.toMatch(/[0-9୦-୯]/);
  });

  it("a language with no text has nothing to speak", () => {
    expect(spokenText({ messageId: "M01" }, "ta", kit)).toBeNull();
  });
});
