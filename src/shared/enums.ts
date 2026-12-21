export const VERSION_STATUSES = ["Draft", "InReview", "Approved", "InForce", "Superseded"] as const;
export type VersionStatus = (typeof VERSION_STATUSES)[number];

export const ASSIGNMENT_STATUSES = [
  "Proposed",
  "Confirmed",
  "ClientApproved",
  "Suspended",
  "Cancelled",
  "Completed",
] as const;
export type AssignmentStatus = (typeof ASSIGNMENT_STATUSES)[number];

export const REVIEW_DECISIONS = ["Approve", "Reject"] as const;
export type ReviewDecision = (typeof REVIEW_DECISIONS)[number];

export const ORG_ROLES = ["Author", "Reviewer", "KnowledgeSteward", "RegionalLead"] as const;
export type OrgRole = (typeof ORG_ROLES)[number];

export const PROJECT_ROLES = ["ProjectManager", "Supervisor"] as const;
export type ProjectRole = (typeof PROJECT_ROLES)[number];

export const ORG_KINDS = ["Asterion", "Partner", "Client"] as const;
export type OrgKind = (typeof ORG_KINDS)[number];

export const EMPLOYMENT_STATUSES = ["Active", "Ended"] as const;
export type EmploymentStatus = (typeof EMPLOYMENT_STATUSES)[number];

export const CLIENT_DECISIONS = ["Approve", "Reject"] as const;
export type ClientDecision = (typeof CLIENT_DECISIONS)[number];

export type DateTime = string;
export type IsoDate = string;

export interface TimeSlot {
  start: DateTime;
  end: DateTime;
}
