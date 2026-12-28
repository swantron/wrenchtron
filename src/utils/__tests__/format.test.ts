import { describe, expect, it } from "vitest";
import { formatCost, parseCost, parseMiles } from "@/utils/format";

describe("parseCost", () => {
  it("reads amounts the way people type them", () => {
    expect(parseCost("")).toBe(0);
    expect(parseCost("84.5")).toBe(8450);
    expect(parseCost("$1,234.50")).toBe(123450);
    expect(parseCost(".99")).toBe(99);
  });
  it("refuses to guess", () => {
    for (const text of ["1.2.3", "-5", "abc", "."]) expect(parseCost(text)).toBeNull();
  });
});

describe("parseMiles", () => {
  it("doesn't turn tenths into another digit", () => {
    expect(parseMiles("482.5")).toBeLessThan(484);
    expect(parseMiles("42,118 mi")).toBe(42118);
    expect(parseMiles(" ")).toBe(0);
  });
  it("refuses to guess", () => {
    for (const text of ["-5", "12-3", "n/a"]) expect(parseMiles(text)).toBeNull();
  });
});

it("formats costs with thousands separators", () => {
  expect(formatCost(127950)).toBe("$1,279.50");
  expect(formatCost(0)).toBe("—");
});
