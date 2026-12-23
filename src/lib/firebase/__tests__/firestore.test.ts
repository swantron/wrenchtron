import { describe, it, expect, vi, beforeEach } from "vitest";
import { addMaintenanceLog } from "@/lib/firebase/firestore";

const mocks = vi.hoisted(() => ({ addDoc: vi.fn(), getDoc: vi.fn(), updateDoc: vi.fn() }));

vi.mock("@/lib/firebase/config", () => ({ getFirebaseDb: () => ({}) }));
vi.mock("firebase/firestore", () => ({
  ...mocks,
  collection: vi.fn(),
  doc: vi.fn(),
  deleteDoc: vi.fn(),
  getDocs: vi.fn(),
  query: vi.fn(),
  orderBy: vi.fn(),
  onSnapshot: vi.fn(),
  serverTimestamp: vi.fn(),
  deleteField: vi.fn(),
}));

function save(mileage: number) {
  return addMaintenanceLog("u1", "v1", { mileage } as Parameters<typeof addMaintenanceLog>[2]);
}

describe("addMaintenanceLog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getDoc.mockResolvedValue({ data: () => ({ currentMileage: 50000 }) });
  });

  it("moves the odometer forward", async () => {
    await save(51000);
    expect(mocks.updateDoc.mock.calls[0][1]).toMatchObject({ currentMileage: 51000 });
  });

  it("leaves the odometer alone for an older job or no mileage", async () => {
    await save(48000);
    await save(0);
    expect(mocks.addDoc).toHaveBeenCalledTimes(2);
    expect(mocks.updateDoc).not.toHaveBeenCalled();
  });
});
