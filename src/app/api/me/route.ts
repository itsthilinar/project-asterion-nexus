import type { ProjectRole, SessionView } from "@/shared";
import { endpoint, ok } from "@/server/http/handler.ts";
import { nowOf } from "@/server/lib/clock.ts";
import { NotFound } from "@/server/lib/errors.ts";

export const dynamic = "force-dynamic";

const PROJECT_ROLES: ProjectRole[] = ["ProjectManager", "Supervisor"];

// Not a CW1 operation: tells the client who's signed in and which screens they get.
export const GET = endpoint(async ({ app, actor }) => {
  const person = await app.personMgt.getPerson(actor);
  if (!person) throw new NotFound("Person", actor);
  const now = nowOf(app.clock);
  const projects = [];
  for (const projectCode of await app.projectMgt.getProjectsWithMember(actor, now)) {
    for (const role of PROJECT_ROLES) {
      if (await app.projectMgt.hasRole(actor, projectCode, role, now)) projects.push({ projectCode, role });
    }
  }
  const body: SessionView = {
    nexusId: actor,
    name: person.name,
    employerOrgId: person.employerOrgId,
    orgRoles: person.orgRoles,
    projects,
    assignments: await app.personMgt.getAssignmentsFor(actor),
  };
  return ok(body);
});
