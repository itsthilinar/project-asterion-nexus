import type { EmploymentStatus } from "@/shared";

export interface IDirectory {
  getEmploymentStatus(nexusId: string): Promise<EmploymentStatus | null>;
  getProjectMembership(nexusId: string): Promise<string[]>;
  isClientAuthorised(clientId: string, nexusId: string): Promise<boolean>;
}
