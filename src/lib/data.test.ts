import { describe, expect, it } from "vitest";
import { eventStatus, isExpiringSoon, safeSubmissionUrl, searchAll, shareSummary, events } from "./data";
import { queueSubmission } from "./storage";
import { repository } from "./repository";

describe("data safeguards", () => {
  it("searches aliases that are not part of the display name", () => {
    expect(searchAll("阿予").map((event) => event.id)).toContain("e-2");
  });

  it("marks ended events from endAt and flags events ending within 14 days", () => {
    const now = new Date("2026-10-30T12:00:00+08:00");
    expect(eventStatus({ endAt: "2020-01-01T00:00:00Z" }, now)).toBe("ended");
    expect(isExpiringSoon(events.find((event) => event.id === "e-3")!, now)).toBe(true);
    expect(isExpiringSoon(events.find((event) => event.id === "e-1")!, now)).toBe(false);
  });

  it("rejects private and non-http submission targets", () => {
    expect(safeSubmissionUrl("http://127.0.0.1/x").ok).toBe(false);
    expect(safeSubmissionUrl("http://10.1.2.3/x").ok).toBe(false);
    expect(safeSubmissionUrl("http://192.168.1.8/x").ok).toBe(false);
    expect(safeSubmissionUrl("http://172.16.0.4/x").ok).toBe(false);
    expect(safeSubmissionUrl("javascript:alert(1)").ok).toBe(false);
    expect(safeSubmissionUrl("https://example.com/event").ok).toBe(true);
  });

  it("keeps a public link in the pending queue and preserves notes", () => {
    const result = queueSubmission([], {
      url: "https://example.com/event",
      notes: "请核对日期",
      now: new Date("2026-10-30T00:00:00Z"),
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.list[0].moderationStatus).toBe("pending");
    expect(result.list[0].notes).toBe("请核对日期");
    expect(queueSubmission(result.list, { url: "http://127.0.0.1/secret", notes: "" }).ok).toBe(false);
  });

  it("puts restrictions and sources into the share summary", () => {
    const event = events.find((item) => item.id === "e-1")!;
    const summary = shareSummary(event, ["林知夏"], ["向野咖啡"], [{ publisher: "演示官方渠道", url: "https://example.com/demo/event" }]);
    expect(summary).toContain("限制：");
    expect(summary).toContain("来源：");
    expect(summary).toContain("https://example.com/demo/event");
  });

  it("filters expiring events without dropping the end-date rule", () => {
    const rows = repository.listEvents({ expiringSoon: true, now: new Date("2026-10-30T12:00:00+08:00") });
    expect(rows.map((event) => event.id)).toContain("e-3");
    expect(rows.every((event) => event.endAt)).toBe(true);
  });
});
