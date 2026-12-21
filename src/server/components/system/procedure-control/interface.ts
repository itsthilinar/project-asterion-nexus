import type { PublicationReceipt, ResultList, ReviewDecision, ReviewReceipt, VersionList, VersionView } from "@/shared";

export type { PublicationReceipt };

export interface SectionEdit {
  sectionId: string;
  text: string;
}

export interface ISearchProcedures {
  search(personId: string, query: string): Promise<ResultList>;
  getVersion(personId: string, versionId: string): Promise<VersionView>;
}

export interface IReviseProcedure {
  draftRevision(authorId: string, procedureId: string, sectionChanges: SectionEdit[]): Promise<string>;
  submitForReview(authorId: string, versionId: string): Promise<string[]>;
}

export interface IReviewRevision {
  getReviewQueue(reviewerId: string): Promise<VersionList>;
  recordReview(
    reviewerId: string,
    versionId: string,
    contentHash: string,
    decision: ReviewDecision,
    comment: string,
  ): Promise<ReviewReceipt>;
}

export interface IPublishVersion {
  publishVersion(stewardId: string, versionId: string): Promise<PublicationReceipt>;
  createVariant(leadId: string, baseVersionId: string, installationId: string, sectionChanges?: SectionEdit[]): Promise<string>;
  withdrawContribution(stewardId: string, organisationId: string, sectionIds: string[]): Promise<void>;
}
