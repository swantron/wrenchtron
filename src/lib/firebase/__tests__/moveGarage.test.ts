import { describe, expect, it } from "vitest";
import { convertLog, ownGarageName } from "@/lib/firebase/moveGarage";

const me = { uid: "u", name: "Kayla" };

describe("convertLog", () => {
  it("keeps every old field and turns attachments into photos", () => {
    const old = { maintenanceType: "oil_change", cost: 4000, notes: "Mobil 1", receiptPaths: ["a.jpg", "gone.jpg"] };
    expect(convertLog("l1", old, me, new Map([["a.jpg", "https://x/a"]]))).toEqual({
      ...old,
      visitId: "l1",
      loggedBy: me,
      siteId: "",
      photos: [{ path: "a.jpg", url: "https://x/a", kind: "other" }],
      receiptPaths: ["gone.jpg"],
    });
  });

  it("doesn't overwrite who logged it, or its visit", () => {
    const log = convertLog("l1", { visitId: "v", loggedBy: { uid: "b", name: "B" } }, me, new Map());
    expect(log).toMatchObject({ visitId: "v", loggedBy: { uid: "b" }, photos: [], receiptPaths: [] });
  });
});

describe("ownGarageName", () => {
  it("uses a first name when there is one", () => {
    expect(ownGarageName({ displayName: "Kayla Smith" })).toBe("Kayla's garage");
    expect(ownGarageName({ displayName: null })).toBe("My garage");
  });
});
