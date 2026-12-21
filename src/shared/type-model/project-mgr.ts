import type { DateTime, IsoDate, OrgKind, ProjectRole } from "../enums.ts";

export interface Organisation {
  orgId: string;
  name: string;
  kind: OrgKind;
}

export interface Installation {
  installationId: string;
  site: string;
}

export interface Project {
  projectCode: string;
  title: string;
  restricted: boolean;
  clientOrgId: string;
  installationIds: string[];
}

export interface Membership {
  projectCode: string;
  nexusId: string;
  role: ProjectRole;
  from: IsoDate;
  to: IsoDate | null;
}

export interface TemporaryException {
  exceptionId: string;
  projectCode: string;
  authoriserId: string;
  versionId: string;
  sectionId: string;
  reason: string;
  validFrom: DateTime;
  validTo: DateTime;
}

export interface InspectionRecord {
  recordId: string;
  submissionId: string;
  projectCode: string;
  assignmentId: string;
  versionId: string;
  exceptionId: string | null;
  previousRevisionId: string | null;
  revisionNo: number;
  startedAt: DateTime;
  observations: string;
  signedHash: string | null;
  signedAt: DateTime | null;
  flagged: boolean;
  flagReason: string | null;
}
