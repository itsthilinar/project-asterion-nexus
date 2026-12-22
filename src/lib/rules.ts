export const RULES: Record<string, string> = {
  BR1: "An Approved or later version is never edited; changes create a new version.",
  BR2: "A reviewer may not have authored a changed section.",
  BR3: "A version is Approved only when every review carries its contentHash.",
  BR4: "At most one In Force version per procedure and installation scope.",
  BR5: "No inspection starts under a Suspended assignment or a version not In Force; earlier records keep their version and are flagged.",
  BR6: "Withdrawn sections leave search and new versions but stay readable through records that used them.",
  BR7: "No two Confirmed or Client Approved assignments of one person overlap.",
  BR8: "Confirmation requires certification valid for the whole slot.",
  BR9: "Approval names one assignment; replacement cancels it and its access; access requires Client Approved.",
  BR10: "A repeated submissionId returns the existing record.",
  BR11: "A signed revision is locked; later findings create a linked revision.",
  BR12: "An exception needs a project Supervisor, reason, window, version and section.",
  BR13: "Client-restricted resources, including titles and expert history, are visible only to members the Directory authorises; any conflict denies.",
  BR14: "Sections with reuseAllowed false cannot be copied into another procedure.",
};

export interface UseCaseException {
  ref: string;
  text: string;
}

export type ExceptionMap = Partial<Record<string, UseCaseException>>;

export const statusMeaning = (status: number) =>
  ({
    0: "Network",
    400: "Bad request",
    401: "No acting person",
    403: "Forbidden",
    404: "Not found",
    409: "Conflict",
    422: "Rule violated",
    503: "Directory unavailable",
  })[status] ?? `HTTP ${status}`;
