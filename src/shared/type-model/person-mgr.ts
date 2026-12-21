import type { AssignmentStatus, DateTime, IsoDate, OrgRole, TimeSlot } from "../enums.ts";

export interface Skill {
  code: string;
  name: string;
}

export interface SourceId {
  source: string;
  sourceId: string;
}

export interface Person {
  nexusId: string;
  name: string;
  employerOrgId: string;
  sourceIds: SourceId[];
  orgRoles: OrgRole[];
}

export interface Certification {
  certificateNo: string;
  nexusId: string;
  skillCode: string;
  validFrom: IsoDate;
  validTo: IsoDate;
}

export interface Experience {
  nexusId: string;
  skillCode: string;
  inspectionsCompleted: number;
}

export interface Assignment {
  assignmentId: string;
  nexusId: string;
  projectCode: string;
  installationId: string;
  skillCode: string;
  slot: TimeSlot;
  status: AssignmentStatus;
  accessIssued: boolean;
  replacesId: string | null;
}

export interface StatusChange {
  assignmentId: string;
  status: AssignmentStatus;
  at: DateTime;
  reason: string | null;
}
