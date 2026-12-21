import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("@/lib/db", () => {
  const store: Record<string, any[]> = {
    users: [],
    review_cards: [],
  };

  return {
    dbInsert: async (table: string, data: any) => {
      store[table].push(data);
      return data;
    },
    dbSelectOne: async (table: string, columns: string, filter?: string, filterValue?: any) => {
      const rows = store[table] ?? [];
      if (filter === undefined) return rows[0] ?? null;
      return rows.find((r: any) => r[filter] === filterValue) ?? null;
    },
    dbSelect: async (table: string, columns: string, filter?: string, filterValue?: any) => {
      const rows = store[table] ?? [];
      if (filter === undefined) return rows;
      return rows.filter((r: any) => r[filter] === filterValue);
    },
    dbUpdate: async (table: string, data: any, filter1: string, filterValue1: any, filter2?: string, filterValue2?: any) => {
      const rows = store[table] ?? [];
      const idx = rows.findIndex((r: any) => r[filter1] === filterValue1 && (filter2 === undefined || r[filter2] === filterValue2));
      if (idx >= 0) {
        rows[idx] = { ...rows[idx], ...data };
        return rows[idx];
      }
      return null;
    },
    dbDelete: async () => {},
    isDbConfigured: () => true,
    __store: store,
  };
});

import { __store } from "@/lib/db";
import { ingestGuestData } from "@/lib/user-data";

beforeEach(() => {
  for (const key of Object.keys(__store)) {
    __store[key].length = 0;
  }
});

describe("ingestGuestData", () => {
  it("does not overwrite user's saved cefr_level with guest data", async () => {
    __store.users.push({
      id: "user_1",
      target_language: "de",
      cefr_level: "B2",
      updated_at: new Date().toISOString(),
    });

    await ingestGuestData("user_1", {
      settings: {
        targetLanguage: "fr",
        cefrLevel: "A1",
      },
    });

    const user = __store.users.find((u: any) => u.id === "user_1");
    expect(user.cefr_level).toBe("B2");
    expect(user.target_language).toBe("de");
  });

  it("fills in missing cefr_level from guest data", async () => {
    __store.users.push({
      id: "user_2",
      target_language: null,
      cefr_level: null,
      updated_at: new Date().toISOString(),
    });

    await ingestGuestData("user_2", {
      settings: {
        targetLanguage: "es",
        cefrLevel: "B1",
      },
    });

    const user = __store.users.find((u: any) => u.id === "user_2");
    expect(user.cefr_level).toBe("B1");
    expect(user.target_language).toBe("es");
  });

  it("fills in only missing fields, preserving existing ones", async () => {
    __store.users.push({
      id: "user_3",
      target_language: "de",
      cefr_level: null,
      updated_at: new Date().toISOString(),
    });

    await ingestGuestData("user_3", {
      settings: {
        targetLanguage: "fr",
        cefrLevel: "A2",
      },
    });

    const user = __store.users.find((u: any) => u.id === "user_3");
    expect(user.target_language).toBe("de");
    expect(user.cefr_level).toBe("A2");
  });

  it("does nothing when guestData is null", async () => {
    __store.users.push({
      id: "user_4",
      target_language: "de",
      cefr_level: "C1",
      updated_at: new Date().toISOString(),
    });

    await ingestGuestData("user_4", null);

    const user = __store.users.find((u: any) => u.id === "user_4");
    expect(user.cefr_level).toBe("C1");
    expect(user.target_language).toBe("de");
  });

  it("does nothing when guestData has no settings", async () => {
    __store.users.push({
      id: "user_5",
      target_language: "de",
      cefr_level: "A1",
      updated_at: new Date().toISOString(),
    });

    await ingestGuestData("user_5", { cards: [] });

    const user = __store.users.find((u: any) => u.id === "user_5");
    expect(user.cefr_level).toBe("A1");
    expect(user.target_language).toBe("de");
  });
});
