import { describe, expect, it } from "vitest";
import { computeTaskStatus, storeLocalToInstant, statusLabel } from "@/lib/time";

const TZ = "America/Chicago";
// 2026-06-10 is in daylight time (UTC-5) in Chicago.
const base = {
  storeDate: "2026-06-10",
  scheduledTime: "10:30",
  storeTimezone: TZ,
  graceMinutes: 15,
  todayStoreDate: "2026-06-10",
};
const at = (iso: string) => new Date(iso);

describe("storeLocalToInstant", () => {
  it("converts store-local time to UTC using the store timezone", () => {
    expect(storeLocalToInstant("2026-06-10", "10:30", TZ).toISOString()).toBe(
      "2026-06-10T15:30:00.000Z",
    );
  });

  it("accepts HH:MM:SS from the database", () => {
    expect(storeLocalToInstant("2026-06-10", "10:30:00", TZ).toISOString()).toBe(
      "2026-06-10T15:30:00.000Z",
    );
  });

  it("uses standard time in winter", () => {
    expect(storeLocalToInstant("2026-01-10", "10:30", TZ).toISOString()).toBe(
      "2026-01-10T16:30:00.000Z",
    );
  });
});

describe("computeTaskStatus", () => {
  it("is on time when completed exactly at the grace deadline", () => {
    const result = computeTaskStatus({
      ...base,
      now: at("2026-06-10T15:45:00.000Z"),
      completedAt: at("2026-06-10T15:45:00.000Z"),
    });
    expect(result.status).toBe("on_time");
  });

  it("is on time when completed at the scheduled time", () => {
    const result = computeTaskStatus({
      ...base,
      now: at("2026-06-10T15:31:00.000Z"),
      completedAt: at("2026-06-10T15:30:00.000Z"),
    });
    expect(result.status).toBe("on_time");
    expect(result.minutesLate).toBe(0);
  });

  it("is late one second after the grace deadline, with minutes late", () => {
    const result = computeTaskStatus({
      ...base,
      now: at("2026-06-10T15:50:00.000Z"),
      completedAt: at("2026-06-10T15:50:01.000Z"),
    });
    expect(result.status).toBe("late");
    expect(result.minutesLate).toBe(20);
  });

  it("is pending before the grace deadline when not done", () => {
    const result = computeTaskStatus({
      ...base,
      now: at("2026-06-10T15:45:00.000Z"),
      completedAt: null,
    });
    expect(result.status).toBe("pending");
  });

  it("is missed one second after the grace deadline when not done", () => {
    const result = computeTaskStatus({
      ...base,
      now: at("2026-06-10T15:45:01.000Z"),
      completedAt: null,
    });
    expect(result.status).toBe("missed");
  });

  it("is missed for an earlier store day even if the time has not passed in UTC", () => {
    const result = computeTaskStatus({
      ...base,
      storeDate: "2026-06-09",
      todayStoreDate: "2026-06-10",
      now: at("2026-06-09T15:00:00.000Z"),
      completedAt: null,
    });
    expect(result.status).toBe("missed");
  });

  it("uses the store date at midnight, not the UTC date", () => {
    // 03:00 UTC on 11 June is 22:00 on 10 June in Chicago. A task at 22:00 is still pending.
    const result = computeTaskStatus({
      storeDate: "2026-06-10",
      scheduledTime: "22:00",
      storeTimezone: TZ,
      graceMinutes: 15,
      todayStoreDate: "2026-06-10",
      now: at("2026-06-11T03:00:00.000Z"),
      completedAt: null,
    });
    expect(result.status).toBe("pending");
  });

  it("marks a late-night task missed after midnight in the store timezone", () => {
    // 23:00 task, grace 15 min. At 05:00 UTC on 11 June it is 00:00 on 11 June in Chicago.
    const result = computeTaskStatus({
      storeDate: "2026-06-10",
      scheduledTime: "23:00",
      storeTimezone: TZ,
      graceMinutes: 15,
      todayStoreDate: "2026-06-11",
      now: at("2026-06-11T05:00:00.000Z"),
      completedAt: null,
    });
    expect(result.status).toBe("missed");
  });

  it("respects a custom grace period", () => {
    const result = computeTaskStatus({
      ...base,
      graceMinutes: 0,
      now: at("2026-06-10T15:31:00.000Z"),
      completedAt: null,
    });
    expect(result.status).toBe("missed");
  });
});

describe("statusLabel", () => {
  it("returns text for every status", () => {
    expect(statusLabel("on_time")).toBe("On time");
    expect(statusLabel("late")).toBe("Late");
    expect(statusLabel("missed")).toBe("Missed");
    expect(statusLabel("pending")).toBe("To do");
  });
});
