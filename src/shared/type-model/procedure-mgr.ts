import type { DateTime, ReviewDecision, VersionStatus } from "../enums.ts";

export interface Procedure {
  procedureId: string;
  title: string;
  discipline: string;
}

export interface Section {
  sectionId: string;
  procedureId: string;
  heading: string;
  ownerOrgId: string;
  withdrawn: boolean;
  withdrawnAt: DateTime | null;
  reuseAllowed: boolean;
}

export interface ProcedureVersion {
  versionId: string;
  procedureId: string;
  versionNo: number;
  status: VersionStatus;
  contentHash: string;
  approvedAt: DateTime | null;
  inForceFrom: DateTime | null;
  supersededAt: DateTime | null;
  baseVersionId: string | null;
  scopeInstallationId: string | null;
}

export interface SectionRevision {
  versionId: string;
  sectionId: string;
  authorId: string;
  text: string;
}

export interface RequiredReviewer {
  versionId: string;
  reviewerId: string;
}

export interface Review {
  reviewId: string;
  versionId: string;
  reviewerId: string;
  decision: ReviewDecision;
  contentHash: string;
  reviewedAt: DateTime;
  comment: string;
}
