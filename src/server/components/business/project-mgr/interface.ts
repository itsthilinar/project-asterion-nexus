import type { DateTime, InspectionRecord, Project, ProjectRole, TemporaryException } from "@/shared";

export type NewException = Omit<TemporaryException, "exceptionId" | "projectCode">;

export type NewInspectionRecord = Omit<InspectionRecord, "recordId" | "projectCode" | "revisionNo">;

export interface IProjectMgt {
  getProject(projectCode: string): Promise<Project | null>;
  hasRole(nexusId: string, projectCode: string, role: ProjectRole, at: DateTime): Promise<boolean>;
  addException(projectCode: string, exception: NewException, at: DateTime): Promise<string>;
  getException(exceptionId: string): Promise<TemporaryException | null>;
  findBySubmissionId(submissionId: string): Promise<InspectionRecord | null>;
  addInspectionRecord(projectCode: string, record: NewInspectionRecord): Promise<string>;
  getInspectionRecord(recordId: string): Promise<InspectionRecord | null>;

  getProjectsForClient(clientOrgId: string): Promise<string[]>;
  getProjectsWithMember(nexusId: string, at: DateTime): Promise<string[]>;
  getRevisionChain(recordId: string): Promise<InspectionRecord[]>;
  installationExists(installationId: string): Promise<boolean>;
}
