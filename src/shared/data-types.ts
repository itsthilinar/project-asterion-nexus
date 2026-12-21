import type { AssignmentStatus, DateTime, OrgRole, ProjectRole, TimeSlot, VersionStatus } from "./enums.ts";
import type { AuditEvent } from "./type-model/audit-log.ts";
import type { Certification, StatusChange } from "./type-model/person-mgr.ts";
import type { InspectionRecord, TemporaryException } from "./type-model/project-mgr.ts";
import type { Review } from "./type-model/procedure-mgr.ts";

export interface VersionSummary {
  versionId: string;
  procedureId: string;
  procedureTitle: string;
  versionNo: number;
  status: VersionStatus;
  scopeInstallationId: string | null;
}

export type ResultList = VersionSummary[];
export type VersionList = VersionSummary[];

export interface SectionView {
  sectionId: string;
  heading: string;
  text: string;
  ownerOrgId: string;
  withdrawn: boolean;
}

export interface VersionView extends VersionSummary {
  contentHash: string;
  approvedAt: DateTime | null;
  inForceFrom: DateTime | null;
  sections: SectionView[];
}

export interface SpecialistCandidate {
  nexusId: string;
  name: string;
  certificateNo: string;
  certifiedUntil: string;
  inspectionsCompleted: number;
}

export type PersonList = SpecialistCandidate[];

export interface AssignmentView {
  assignmentId: string;
  nexusId: string;
  specialistName: string;
  projectCode: string;
  installationId: string;
  skillCode: string;
  slot: TimeSlot;
  status: AssignmentStatus;
}

export type AssignmentList = AssignmentView[];

export interface EvidenceReport {
  record: InspectionRecord;
  version: VersionView;
  reviews: Review[];
  exception: TemporaryException | null;
  specialist: { nexusId: string; name: string; certificationsAtStart: Certification[] };
  versionInForceAtStart: VersionSummary | null;
  assignmentHistory: StatusChange[];
  clientApproval: { approvedFor: string; at: DateTime } | null;
  history: AuditEvent[];
}

export interface ApiError {
  error: string;
  rule?: string;
}

export interface ReviewReceipt {
  reviewId: string;
  versionStatus: VersionStatus;
}

export interface SubmissionReceipt {
  recordId: string;
  created: boolean;
  flagged: boolean;
  flagReason: string | null;
}

export interface PublicationReceipt {
  versionId: string;
  status: VersionStatus;
  inForceFrom: string;
}

export interface BookingReceipt {
  assignmentId: string;
  status: AssignmentStatus;
}

export interface DecisionReceipt {
  assignmentId: string;
  status: AssignmentStatus;
}

export interface ExceptionReceipt {
  exceptionId: string;
}

export interface SessionView {
  nexusId: string;
  name: string;
  employerOrgId: string;
  orgRoles: OrgRole[];
  projects: { projectCode: string; role: ProjectRole }[];
  assignments: AssignmentList;
}

export interface DemoStatus {
  enabled: boolean;
  directoryAvailable: boolean;
}
