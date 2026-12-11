import { describe, expect, it } from "vitest";
import {
  auditFilterSchema,
  createTaskSchema,
  employeeFilterSchema,
  isValidTimeZone,
  settingsSchema,
  stripLikeWildcards,
  updateChecklistSchema,
} from "@/lib/validators/admin";

const taskId = "3f1c1d2e-7a4b-4c8d-9e0f-1a2b3c4d5e6f";

const validTask = {
  checklistId: taskId,
  title: "Check water",
  description: "",
  scheduledTime: "10:45",
  daysOfWeek: [1, 3, 3, 5],
  requiresNote: false,
  requiresPhoto: false,
};

describe("isValidTimeZone", () => {
  it("accepts IANA names and rejects anything else", () => {
    expect(isValidTimeZone("America/Chicago")).toBe(true);
    expect(isValidTimeZone("Europe/London")).toBe(true);
    expect(isValidTimeZone("Chicago")).toBe(false);
    expect(isValidTimeZone("")).toBe(false);
  });
});

describe("settingsSchema", () => {
  const valid = {
    storeName: "Sunset Grill",
    timezone: "America/Chicago",
    graceMinutes: 15,
    undoMinutes: 2,
  };

  it("accepts valid settings", () => {
    expect(settingsSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects an unknown timezone", () => {
    const result = settingsSchema.safeParse({ ...valid, timezone: "Mars/Olympus" });
    expect(result.success).toBe(false);
  });

  it("rejects grace and undo values outside their ranges", () => {
    expect(settingsSchema.safeParse({ ...valid, graceMinutes: -1 }).success).toBe(false);
    expect(settingsSchema.safeParse({ ...valid, graceMinutes: 121 }).success).toBe(false);
    expect(settingsSchema.safeParse({ ...valid, undoMinutes: 31 }).success).toBe(false);
    expect(settingsSchema.safeParse({ ...valid, undoMinutes: 2.5 }).success).toBe(false);
  });
});

describe("createTaskSchema", () => {
  it("turns an empty description into null and removes duplicate days", () => {
    const parsed = createTaskSchema.parse(validTask);
    expect(parsed.description).toBeNull();
    expect(parsed.daysOfWeek).toEqual([1, 3, 5]);
  });

  it("requires a time in 24-hour HH:MM form", () => {
    expect(createTaskSchema.safeParse({ ...validTask, scheduledTime: "25:00" }).success).toBe(
      false,
    );
    expect(createTaskSchema.safeParse({ ...validTask, scheduledTime: "9:00" }).success).toBe(false);
    expect(createTaskSchema.safeParse({ ...validTask, scheduledTime: "23:59" }).success).toBe(true);
  });

  it("requires at least one day and days from 0 to 6", () => {
    expect(createTaskSchema.safeParse({ ...validTask, daysOfWeek: [] }).success).toBe(false);
    expect(createTaskSchema.safeParse({ ...validTask, daysOfWeek: [7] }).success).toBe(false);
  });

  it("requires a title", () => {
    expect(createTaskSchema.safeParse({ ...validTask, title: "   " }).success).toBe(false);
  });

  it("rejects a checklist id that is not a uuid", () => {
    expect(createTaskSchema.safeParse({ ...validTask, checklistId: "abc" }).success).toBe(false);
  });
});

describe("updateChecklistSchema", () => {
  it("trims the name and keeps the active flag", () => {
    const parsed = updateChecklistSchema.parse({
      checklistId: taskId,
      name: "  Opening  ",
      isActive: false,
    });
    expect(parsed.name).toBe("Opening");
    expect(parsed.isActive).toBe(false);
  });
});

describe("filters", () => {
  it("strips LIKE wildcards from search text", () => {
    expect(stripLikeWildcards("100% _ok\\")).toBe("100 ok");
    expect(employeeFilterSchema.parse({ q: " a%b ", status: "all" }).q).toBe("ab");
  });

  it("defaults the audit entity to all and rejects unknown entities", () => {
    expect(auditFilterSchema.parse({}).entity).toBe("all");
    expect(auditFilterSchema.safeParse({ entity: "users" }).success).toBe(false);
  });
});
