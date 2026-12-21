import type { AssignmentList, AssignmentStatus, ClientDecision, PersonList, Project, TimeSlot } from "@/shared";
import type { IAuditLog } from "../../business/audit-log/interface.ts";
import type { IPersonMgt } from "../../business/person-mgr/interface.ts";
import type { IProjectMgt } from "../../business/project-mgr/interface.ts";
import type { IDirectory } from "../../external/corporate-directory/interface.ts";
import { nowOf, type Clock } from "../../../lib/clock.ts";
import { Forbidden, InvalidState, NotFound, RuleViolation } from "../../../lib/errors.ts";
import type { IApproveAssignment, IBookSpecialist } from "./interface.ts";

export interface AllocationDeps {
  personMgt: IPersonMgt;
  projectMgt: IProjectMgt;
  directory: IDirectory;
  auditLog: IAuditLog;
  clock: Clock;
}

// 6 of the 18 CW1 operations: booking (IBookSpecialist) and client approval (IApproveAssignment).
export class Allocation implements IBookSpecialist, IApproveAssignment {
  readonly #d: AllocationDeps;

  constructor(deps: AllocationDeps) {
    this.#d = deps;
  }

  async #managedProject(pmId: string, projectCode: string, installationId?: string): Promise<Project> {
    const { projectMgt } = this.#d;
    const project = await projectMgt.getProject(projectCode);
    if (!project) throw new NotFound("Project", projectCode);
    if (!(await projectMgt.hasRole(pmId, projectCode, "ProjectManager", nowOf(this.#d.clock)))) {
      throw new Forbidden(`${pmId} is not a Project Manager on ${projectCode}`);
    }
    if (installationId && !project.installationIds.includes(installationId)) {
      throw new InvalidState(`Installation ${installationId} is not part of ${projectCode}`);
    }
    return project;
  }

  // Same checks for search, booking and replacement: active employee, then BR13, BR8 and BR7.
  async #suitabilityProblem(project: Project, nexusId: string, skill: string, slot: TimeSlot, ignoreAssignmentId?: string) {
    const { directory, personMgt } = this.#d;
    if ((await directory.getEmploymentStatus(nexusId)) !== "Active") {
      return new InvalidState(`${nexusId} is not an active employee`);
    }
    if (!(await directory.isClientAuthorised(project.clientOrgId, nexusId))) {
      return new Forbidden(`${nexusId} is not authorised by the client of ${project.projectCode}`, "BR13");
    }
    if (!(await personMgt.isCertified(nexusId, skill, slot.start, slot.end))) {
      return new RuleViolation("BR8", `${nexusId} is not certified in ${skill} for the whole slot`);
    }
    if (!(await personMgt.isAvailable(nexusId, slot, ignoreAssignmentId))) {
      return new RuleViolation("BR7", `${nexusId} is already booked for an overlapping slot`);
    }
    return null;
  }

  async findSuitableSpecialists(pmId: string, projectCode: string, installationId: string, skill: string, slot: TimeSlot): Promise<PersonList> {
    const project = await this.#managedProject(pmId, projectCode, installationId);
    const suitable: PersonList = [];
    for (const candidate of await this.#d.personMgt.findCertified(skill, slot)) {
      if (!(await this.#suitabilityProblem(project, candidate.nexusId, skill, slot))) suitable.push(candidate);
    }
    return suitable;
  }

  async bookSpecialist(pmId: string, nexusId: string, projectCode: string, installationId: string, skill: string, slot: TimeSlot) {
    const project = await this.#managedProject(pmId, projectCode, installationId);
    if (!(await this.#d.personMgt.getPerson(nexusId))) throw new NotFound("Person", nexusId);
    const problem = await this.#suitabilityProblem(project, nexusId, skill, slot);
    if (problem) throw problem;

    const now = nowOf(this.#d.clock);
    const assignmentId = await this.#d.personMgt.addAssignment(nexusId, projectCode, installationId, skill, slot, null, now);
    await this.#d.auditLog.append(pmId, "bookSpecialist", assignmentId, now);
    return assignmentId;
  }

  async replaceSpecialist(pmId: string, assignmentId: string, newNexusId: string) {
    const { personMgt } = this.#d;
    const old = await personMgt.getAssignment(assignmentId);
    if (!old) throw new NotFound("Assignment", assignmentId);
    const project = await this.#managedProject(pmId, old.projectCode);
    if (!(await personMgt.getPerson(newNexusId))) throw new NotFound("Person", newNexusId);
    const problem = await this.#suitabilityProblem(project, newNexusId, old.skillCode, old.slot, assignmentId);
    if (problem) throw problem;

    const now = nowOf(this.#d.clock);
    const replacementId = await personMgt.addAssignment(newNexusId, old.projectCode, old.installationId, old.skillCode, old.slot, assignmentId, now);
    await this.#d.auditLog.append(pmId, "replaceSpecialist", replacementId, now);
    return replacementId;
  }

  async suspendAssignment(pmId: string, assignmentId: string, reason: string): Promise<AssignmentStatus> {
    const assignment = await this.#d.personMgt.getAssignment(assignmentId);
    if (!assignment) throw new NotFound("Assignment", assignmentId);
    await this.#managedProject(pmId, assignment.projectCode);

    const now = nowOf(this.#d.clock);
    await this.#d.personMgt.setAssignmentStatus(assignmentId, "Suspended", reason, now);
    await this.#d.auditLog.append(pmId, "suspendAssignment", assignmentId, now);
    return "Suspended";
  }

  async #clientOrganisation(clientRepId: string) {
    const person = await this.#d.personMgt.getPerson(clientRepId);
    if (!person) throw new NotFound("Person", clientRepId);
    const projects = await this.#d.projectMgt.getProjectsForClient(person.employerOrgId);
    if (projects.length === 0) throw new Forbidden(`${clientRepId} does not represent a client with projects`, "BR13");
    return { orgId: person.employerOrgId, projects };
  }

  async getPendingApprovals(clientRepId: string): Promise<AssignmentList> {
    const { projects } = await this.#clientOrganisation(clientRepId);
    return this.#d.personMgt.getAssignmentsAwaitingApproval(projects);
  }

  async recordClientDecision(clientRepId: string, assignmentId: string, decision: ClientDecision): Promise<AssignmentStatus> {
    const { personMgt } = this.#d;
    const { projects } = await this.#clientOrganisation(clientRepId);
    const assignment = await personMgt.getAssignment(assignmentId);
    if (!assignment) throw new NotFound("Assignment", assignmentId);
    if (!projects.includes(assignment.projectCode)) {
      throw new Forbidden(`Assignment ${assignmentId} belongs to another client's project`, "BR13");
    }
    if (assignment.status !== "Confirmed") {
      throw new InvalidState(`Assignment ${assignmentId} is ${assignment.status}, not awaiting approval`);
    }

    const now = nowOf(this.#d.clock);
    // BR9: a rejection cancels the assignment; only an approval lets site access be issued.
    const status: AssignmentStatus = decision === "Approve" ? "ClientApproved" : "Cancelled";
    await personMgt.setAssignmentStatus(assignmentId, status, decision === "Approve" ? null : "Rejected by the client", now);
    await this.#d.auditLog.append(clientRepId, "recordClientDecision", assignmentId, now);
    return status;
  }
}
