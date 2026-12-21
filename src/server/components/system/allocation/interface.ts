import type { AssignmentList, AssignmentStatus, ClientDecision, PersonList, TimeSlot } from "@/shared";

export interface IBookSpecialist {
  findSuitableSpecialists(pmId: string, projectCode: string, installationId: string, skill: string, slot: TimeSlot): Promise<PersonList>;
  bookSpecialist(pmId: string, nexusId: string, projectCode: string, installationId: string, skill: string, slot: TimeSlot): Promise<string>;
  replaceSpecialist(pmId: string, assignmentId: string, newNexusId: string): Promise<string>;
  suspendAssignment(pmId: string, assignmentId: string, reason: string): Promise<AssignmentStatus>;
}

export interface IApproveAssignment {
  getPendingApprovals(clientRepId: string): Promise<AssignmentList>;
  recordClientDecision(clientRepId: string, assignmentId: string, decision: ClientDecision): Promise<AssignmentStatus>;
}
