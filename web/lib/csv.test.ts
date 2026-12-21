import { describe, expect, it } from "vitest";
import { toCsv } from "./csv";

describe("toCsv", () => {
  it("writes a header and quotes fields that need it", () => {
    expect(toCsv(["a", "b"], [{ a: "x,y", b: 'say "hi"' }, { a: null, b: 3 }])).toBe('a,b\r\n"x,y","say ""hi"""\r\n,3');
  });
  it("defuses spreadsheet formulas but keeps negative numbers", () => {
    expect(toCsv(["a"], [{ a: "=HYPERLINK(1)" }, { a: "@SUM(A1)" }, { a: "-5" }, { a: "-2.5" }])).toBe("a\r\n'=HYPERLINK(1)\r\n'@SUM(A1)\r\n-5\r\n-2.5");
  });
});
