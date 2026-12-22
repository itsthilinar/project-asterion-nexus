import { ApiFailure } from "@/api/client.ts";
import { nameOf } from "@/lib/personas.ts";

const STATUS: Record<string, string> = {
  Draft: "Draft",
  InReview: "In review",
  Approved: "Approved",
  InForce: "In force",
  Superseded: "Superseded",
  Proposed: "Proposed",
  Confirmed: "Awaiting client approval",
  ClientApproved: "Approved by the client",
  Suspended: "Suspended",
  Cancelled: "Cancelled",
  Completed: "Completed",
};

export const statusLabel = (status: string) => STATUS[status] ?? status.replace(/([a-z])([A-Z])/g, "$1 $2");

export const withNames = (text: string) => text.replace(/\bnx-[a-z]+\b/g, (id) => nameOf(id));

export function plainMessage(f: ApiFailure): string {
  const text = withNames(f.message);
  const has = (re: RegExp) => re.test(text);

  switch (f.rule) {
    case "BR7":
      return `${text.replace(/ is already booked for an overlapping slot.*/, "")} is already booked for part of that time. Choose another slot or specialist.`;
    case "BR8":
      return `${text.replace(/ is not certified in .*/, "")} is not certified for the whole of that slot. Choose another specialist or a shorter slot.`;
    case "BR13":
      if (has(/does not represent a client/)) return "This account does not represent a client with projects, so there is nothing to approve.";
      if (has(/another client's project/)) return "That assignment belongs to another client's project.";
      return "You are not authorised to see or use this client's information.";
    case "BR3":
      if (has(/different copy/)) return "The copy you reviewed is not the current version. Review the version on screen and try again.";
      if (has(/matching approval/)) return "Every required reviewer must approve this exact version before it can be published.";
      return "This version is not approved yet, so it cannot be published.";
    case "BR2":
      return "You wrote a changed section in this version, so you cannot review it. Another reviewer will be assigned.";
    case "BR5":
      return has(/Assignment /)
        ? "The client had not approved this assignment when the inspection started, so the record was not accepted. Tell your supervisor: the record stays on this device."
        : "That procedure version was not in force when the inspection started, so the record was not accepted. Tell your supervisor: the record stays on this device.";
    case "BR12":
      if (has(/needs a reason/)) return "Add the reason for the exception.";
      if (has(/validity window/)) return "The exception must end after it starts.";
      if (has(/not a Supervisor/)) return "Only the project supervisor can grant an exception.";
      if (has(/different version/)) return "That exception applies to a different version of the procedure.";
      if (has(/not valid when/)) return "That exception was not valid when the inspection started.";
      return "That exception cannot be used here.";
    case "BR4":
      return "Only one version can be in force for a procedure and scope at a time.";
    case "BR1":
      return "An approved version is never edited. Create a new version for any change.";
    case "BR11":
      return "A signed record is locked. A later finding is added as a new linked revision.";
    case "BR6":
      return "That section was withdrawn and cannot be used in a new version.";
    case "BR14":
      return "That section cannot be copied into another procedure.";
  }

  switch (f.status) {
    case 0:
      return "No connection. Check your network and try again.";
    case 400:
      return "Some details are missing or not valid. Check the form and try again.";
    case 401:
      return "Your session has ended. Sign in again.";
    case 403:
      if (has(/not the specialist/)) return "You are not the specialist on that assignment.";
      if (has(/not a Project Manager/)) return "You are not the project manager for that project.";
      if (has(/must be a Project Manager/)) return "Only the project manager or a Knowledge Steward can produce this report.";
      return "Your role does not allow this.";
    case 404:
      return "We could not find that. Check the details and try again.";
    case 409:
      if (has(/not awaiting approval/)) return "This assignment is no longer waiting for a decision. Refresh the list.";
      if (has(/already reviewed/)) return "You have already reviewed this version.";
      if (has(/not a required reviewer/)) return "You are not one of the required reviewers for this version.";
      if (has(/not in review/)) return "This version is not in review.";
      if (has(/not a draft/)) return "This version is no longer a draft.";
      return "That is no longer possible because something changed. Refresh and try again.";
    case 429:
      return "Too many attempts. Wait a few minutes and try again.";
    case 503:
      return "The Corporate Directory is unavailable, so access cannot be checked. Try again shortly.";
  }
  return "Something went wrong. Try again.";
}
