import { describe, expect, it } from "vitest";
import { formatName, importable, parseOdometer, parseType, parseVehicleList, splitCells, guessType } from "@/utils/vehicleImport";
import { isValidVin, vinCheckDigit } from "@/utils/vin";

// Real-format VINs with correct check digits
const vinWithCheck = (v: string) => v.slice(0, 8) + vinCheckDigit(v) + v.slice(9);
const V1 = vinWithCheck("1FTBR1C80PKA12345");
const V2 = vinWithCheck("3C6LRVDG0PE512345");
const V3 = vinWithCheck("7FCEHBB10PN012345");

describe("vin check digit", () => {
  it("accepts a VIN whose 9th character matches", () => {
    expect(isValidVin(V1)).toBe(true);
    expect(isValidVin("11111111111111111")).toBe(true); // the textbook example
  });

  it("rejects a one-character typo", () => {
    expect(isValidVin(V1.slice(0, 16) + (V1[16] === "1" ? "2" : "1"))).toBe(false);
  });

  it("rejects I, O and Q", () => {
    expect(isValidVin("1FTBR1C8OPKA12345")).toBe(false);
  });
});

describe("splitCells", () => {
  it("splits spreadsheet tabs", () => {
    expect(splitCells("a\tb\t c ")).toEqual(["a", "b", "c"]);
  });

  it("splits CSV with quoted commas", () => {
    expect(splitCells('117,"Bozeman, MT",42,000')).toEqual(["117", "Bozeman, MT", "42", "000"]);
  });

  it("splits semicolon CSV (Excel in some locales), quoted commas included", () => {
    expect(splitCells('117;"Bozeman, MT";42000')).toEqual(["117", "Bozeman, MT", "42000"]);
    expect(splitCells("Van 9; plate")).toEqual(["Van 9", "plate"]);
  });
});

describe("parseOdometer and formatName", () => {
  it("reads odometers with commas and units", () => {
    expect(parseOdometer("42,118")).toBe(42118);
    expect(parseOdometer("42118 mi")).toBe(42118);
    expect(parseOdometer("n/a")).toBeUndefined();
  });

  it("turns bare numbers into unit names", () => {
    expect(formatName("117")).toBe("Unit 117");
    expect(formatName("#117")).toBe("Unit 117");
    expect(formatName("BZN-14")).toBe("BZN-14");
  });
});

describe("parseVehicleList", () => {
  it("reads a header row in any column order", () => {
    const rows = parseVehicleList(
      `Unit #\tPlate\tVIN\tStation\tOdometer\n117\tABC 1234\t${V1}\tBozeman\t42,118`
    );
    expect(rows).toEqual([
      { line: 2, vin: V1, name: "Unit 117", plate: "ABC 1234", site: "Bozeman", odometer: 42118, issues: [] },
    ]);
  });

  it("without a header, finds the VIN in any column and reads the rest in order", () => {
    const [row] = parseVehicleList(`117, ${V1.toLowerCase()}, ABC 1234, Billings, 900`);
    expect(row).toMatchObject({ vin: V1, name: "Unit 117", plate: "ABC 1234", site: "Billings", odometer: 900 });
  });

  it("accepts a bare list of VINs", () => {
    const rows = parseVehicleList(`${V1}\n\n${V2}\n`);
    expect(rows.map((r) => [r.vin, r.name])).toEqual([[V1, ""], [V2, ""]]);
    expect(rows.every(importable)).toBe(true);
  });

  it("flags duplicates in the paste and vehicles already in the garage", () => {
    const rows = parseVehicleList(`${V1}\n${V2}\n${V1}`, [V2]);
    expect(importable(rows[0])).toBe(true);
    expect(rows[1].issues).toContainEqual({ level: "error", message: "Already in the garage" });
    expect(rows[2].issues).toContainEqual({ level: "error", message: "Same VIN as line 1" });
  });

  it("rejects lines without a VIN, warns on a bad check digit", () => {
    const typo = V3.slice(0, 16) + (V3[16] === "1" ? "2" : "1");
    const rows = parseVehicleList(`117, nope\n${typo}`);
    expect(importable(rows[0])).toBe(false);
    expect(importable(rows[1])).toBe(true);
    expect(rows[1].issues[0].level).toBe("warning");
  });

  it("warns and leaves the odometer blank when it isn't a number", () => {
    const [row] = parseVehicleList(`${V1}, 117, , , unknown`);
    expect(row.odometer).toBeUndefined();
    expect(row.issues).toEqual([{ level: "warning", message: 'Odometer "unknown" isn\'t a number — left blank' }]);
  });

  it("takes things without a VIN when there's a header to describe them", () => {
    const rows = parseVehicleList(`Name,Type,Year,Make,Model\nBack 40 mower,Riding mower,2019,John Deere,X350\n,Side by side,2017,Polaris,RZR 4`);
    expect(rows.every(importable)).toBe(true);
    expect(rows[0]).toMatchObject({ name: "Back 40 mower", type: "mower", year: 2019, make: "John Deere", model: "X350", vin: "" });
    expect(rows[1]).toMatchObject({ name: "", type: "utv", make: "Polaris", model: "RZR 4" });
  });

  it("still wants something to go on", () => {
    const [row] = parseVehicleList(`Name,VIN,Plate\n,,ABC 123`);
    expect(importable(row)).toBe(false);
  });

  it("reads the kind of vehicle from everyday words", () => {
    expect(["Box truck", "ATV", "four-wheeler", "Snow blower", "Trailer"].map(parseType)).toEqual(["auto", "atv", "atv", "snowblower", "other"]);
  });
});

describe("guessing the type when the list doesn't say", () => {
  it.each([
    [{ name: "Blue truck", make: "Ford", model: "F-150" }, "auto"],
    [{ make: "Ford", model: "Ranger" }, "auto"],
    [{ make: "Polaris", model: "Ranger XP" }, "utv"],
    [{ make: "Polaris", model: "Sportsman 570" }, "atv"],
    [{ make: "Honda", model: "CR-V" }, "auto"],
    [{ make: "Honda", model: "Pioneer 1000" }, "utv"],
    [{ name: "Dirt bike", make: "Honda", model: "CRF" }, "motorcycle"],
    [{ make: "John Deere", model: "X350" }, "mower"],
    [{ make: "John Deere", model: "Gator" }, "utv"],
    [{ name: "Boat hauler", make: "Ram", model: "2500" }, "auto"],
    [{ name: "Snow blower", make: "Toro", model: "824" }, "snowblower"],
    [{ name: "Utility trailer", make: "Ford" }, "other"],
    [{ name: "Generator", make: "Generac" }, undefined],
  ])("%o is %s", (row, type) => expect(guessType(row)).toBe(type));
});
