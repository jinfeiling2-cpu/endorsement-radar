import { describe, expect, it } from "vitest";
import seed from "../../data/official-seed.json";
import { officialEndorsements, officialEvents, officialImportError } from "./catalog";
import { importOfficialBatch } from "./import";

describe("official import", () => {
  it("publishes the checked sports batch", () => {
    expect(officialImportError).toBeNull();
    const count = officialEvents.length + officialEndorsements.length;
    expect(count).toBeGreaterThanOrEqual(8);
    expect(count).toBeLessThanOrEqual(12);
    expect(officialEvents.every((event) => event.demo === false && event.sourceIds.length > 0)).toBe(true);
    expect(repositoryHasWang()).toBe(true);
  });

  it("rejects the whole batch when any source excerpt is missing", () => {
    const broken = structuredClone(seed);
    broken.sources[0].excerpt = "";
    const result = importOfficialBatch(broken);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("整批不发布");
  });

  it("rejects the whole batch when a record points at a missing person", () => {
    const broken = structuredClone(seed);
    broken.events[0].personIds = ["missing-person"];
    const result = importOfficialBatch(broken);
    expect(result.ok).toBe(false);
  });
});

function repositoryHasWang() {
  return officialEvents.some((event) => event.personIds.includes("p-wang"));
}
