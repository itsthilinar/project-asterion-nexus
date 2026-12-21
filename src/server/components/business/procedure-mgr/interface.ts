import type {
  DateTime,
  ProcedureVersion,
  Review,
  ReviewDecision,
  SectionRevision,
  VersionStatus,
  VersionSummary,
} from "@/shared";

export interface SectionChange {
  sectionId: string;
  authorId: string;
  text: string;
}

export interface VersionSection extends SectionRevision {
  heading: string;
  ownerOrgId: string;
  withdrawn: boolean;
  reuseAllowed: boolean;
}

export interface VersionContent {
  version: ProcedureVersion;
  procedureTitle: string;
  sections: VersionSection[];
}

export interface IProcedureMgt {
  getVersion(versionId: string): Promise<ProcedureVersion | null>;
  getVersionInForce(procedureId: string, installationId: string | null, at: DateTime): Promise<ProcedureVersion | null>;
  getSectionAuthors(versionId: string): Promise<string[]>;
  addVersion(
    procedureId: string,
    sectionChanges: SectionChange[],
    baseVersionId: string | null,
    scopeInstallationId: string | null,
  ): Promise<string>;
  addReview(
    versionId: string,
    reviewerId: string,
    decision: ReviewDecision,
    contentHash: string,
    comment: string,
    at: DateTime,
  ): Promise<string>;
  setVersionStatus(versionId: string, status: VersionStatus, at: DateTime): Promise<void>;
  withdrawSections(organisationId: string, sectionIds: string[], at: DateTime): Promise<void>;

  getVersionContent(versionId: string): Promise<VersionContent | null>;
  searchVersions(query: string, at: DateTime): Promise<VersionSummary[]>;
  getVersionsAwaitingReview(reviewerId: string): Promise<VersionSummary[]>;
  setRequiredReviewers(versionId: string, reviewerIds: string[]): Promise<void>;
  getRequiredReviewers(versionId: string): Promise<string[]>;
  getReviews(versionId: string): Promise<Review[]>;
}
