import type {
  Assignment,
  AssignmentStatus,
  AssignmentView,
  Certification,
  DateTime,
  OrgRole,
  Person,
  SpecialistCandidate,
  StatusChange,
  TimeSlot,
} from "@/shared";

export interface IPersonMgt {
  verifyCredentials(email: string, password: string, at: DateTime): Promise<string>;
  getPerson(nexusId: string): Promise<Person | null>;
  hasOrgRole(nexusId: string, role: OrgRole): Promise<boolean>;
  isCertified(nexusId: string, skillCode: string, from: DateTime, to: DateTime): Promise<boolean>;
  getCertificationsAt(nexusId: string, at: DateTime): Promise<Certification[]>;
  isAvailable(nexusId: string, slot: TimeSlot, ignoreAssignmentId?: string): Promise<boolean>;
  addAssignment(
    nexusId: string,
    projectCode: string,
    installationId: string,
    skillCode: string,
    slot: TimeSlot,
    replacesId: string | null,
    at: DateTime,
  ): Promise<string>;
  setAssignmentStatus(assignmentId: string, status: AssignmentStatus, reason: string | null, at: DateTime): Promise<void>;
  getAssignment(assignmentId: string): Promise<Assignment | null>;

  findCertified(skillCode: string, slot: TimeSlot): Promise<SpecialistCandidate[]>;
  getPeopleWithOrgRole(role: OrgRole): Promise<string[]>;
  getAssignmentsAwaitingApproval(projectCodes: string[]): Promise<AssignmentView[]>;
  getAssignmentsFor(nexusId: string): Promise<AssignmentView[]>;
  getStatusHistory(assignmentId: string): Promise<StatusChange[]>;
}
