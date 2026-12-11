import { describe, expect, it } from "vitest";
import { auditActionLabel, formatDays, formatTime12, statusLabel } from "@/lib/admin/labels";

describe("formatDays", () => {
  it("names the common patterns", () => {
    expect(formatDays([0, 1, 2, 3, 4, 5, 6])).toBe("Every day");
    expect(formatDays([1, 2, 3, 4, 5])).toBe("Weekdays");
  });

  it("lists other days in week order, without duplicates", () => {
    expect(formatDays([5, 1, 3, 3])).toBe("Mon, Wed, Fri");
    expect(formatDays([0, 6])).toBe("Sun, Sat");
  });
});

describe("formatTime12", () => {
  it("converts 24-hour store times to 12-hour labels", () => {
    expect(formatTime12("10:30")).toBe("10:30 AM");
    expect(formatTime12("10:30:00")).toBe("10:30 AM");
    expect(formatTime12("00:05")).toBe("12:05 AM");
    expect(formatTime12("12:00")).toBe("12:00 PM");
    expect(formatTime12("23:00")).toBe("11:00 PM");
  });
});

describe("labels", () => {
  it("uses a readable label for known audit actions and the raw code otherwise", () => {
    expect(auditActionLabel("employee.approved")).toBe("Employee approved");
    expect(auditActionLabel("something.new")).toBe("something.new");
  });

  it("describes each account status in plain words", () => {
    expect(statusLabel("pending")).toBe("Waiting for approval");
    expect(statusLabel("deactivated")).toBe("Deactivated");
  });
});
