import { safeSubmissionUrl } from "./data";

export const BOOKMARKS_KEY = "endorsement-radar-bookmarks";
export const SUBMISSIONS_KEY = "endorsement-radar-submissions";

export type Submission = {
  id: string;
  url: string;
  notes: string;
  createdAt: string;
  moderationStatus: "pending";
};

export function toggleId(ids: string[], id: string) {
  return ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id];
}

export function queueSubmission(
  list: Submission[],
  input: { url: string; notes: string; now?: Date },
): { ok: true; list: Submission[] } | { ok: false; error: string } {
  const checked = safeSubmissionUrl(input.url);
  if (!checked.ok) return checked;
  if (list.some((item) => item.url === checked.url)) {
    return { ok: false, error: "这条链接已在待审队列，不会公开。" };
  }
  const now = input.now ?? new Date();
  const next: Submission = {
    id: `sub-${now.getTime()}`,
    url: checked.url,
    notes: input.notes.trim(),
    createdAt: now.toISOString(),
    moderationStatus: "pending",
  };
  return { ok: true, list: [next, ...list] };
}
