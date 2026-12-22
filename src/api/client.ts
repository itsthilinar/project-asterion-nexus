import type {
  ApiError,
  AssignmentList,
  BookingReceipt,
  ClientDecision,
  DateTime,
  DecisionReceipt,
  DemoStatus,
  EvidenceReport,
  ExceptionReceipt,
  HealthResponse,
  PersonList,
  PublicationReceipt,
  ResultList,
  ReviewDecision,
  ReviewReceipt,
  SessionView,
  SubmissionReceipt,
  TimeSlot,
  VersionList,
  VersionView,
} from "@/shared";
import { record } from "./trail.ts";

export class ApiFailure extends Error {
  readonly status: number;
  readonly rule?: string;
  readonly method: string;
  readonly path: string;

  constructor(status: number, body: ApiError, method: string, path: string) {
    super(body.error);
    this.name = "ApiFailure";
    this.status = status;
    this.rule = body.rule;
    this.method = method;
    this.path = path;
  }
}

export const UNAUTHENTICATED_EVENT = "nexus:unauthenticated";

let ambientSignal: AbortSignal | undefined;

export function withSignal<T>(signal: AbortSignal, fn: () => Promise<T>): Promise<T> {
  const previous = ambientSignal;
  ambientSignal = signal;
  try {
    return fn();
  } finally {
    ambientSignal = previous;
  }
}

async function call<T>(method: "GET" | "POST" | "PUT", path: string, body?: unknown): Promise<{ status: number; data: T }> {
  const signal = ambientSignal;
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let res: Response;
  try {
    res = await fetch(path, { method, headers, signal, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch (error) {
    if (signal?.aborted) throw error;
    record({ method, path, status: "network" });
    throw new ApiFailure(0, { error: "The server could not be reached. Check the connection and try again." }, method, path);
  }

  const data = (await res.json().catch(() => ({ error: `HTTP ${res.status} with no JSON body` }))) as T | ApiError;
  if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
  const rule = !res.ok ? (data as ApiError).rule : undefined;
  record({ method, path, status: res.status, rule });
  // A 401 outside sign-in means the cookie expired, so tell the session provider.
  if (res.status === 401 && !path.startsWith("/api/auth/")) window.dispatchEvent(new Event(UNAUTHENTICATED_EVENT));
  if (!res.ok) throw new ApiFailure(res.status, data as ApiError, method, path);
  return { status: res.status, data: data as T };
}

const get = async <T>(path: string) => (await call<T>("GET", path)).data;
const post = async <T>(path: string, body?: unknown) => (await call<T>("POST", path, body ?? {})).data;
const q = (params: Record<string, string>) => new URLSearchParams(params).toString();
const seg = encodeURIComponent;

// Typed calls for the endpoints the screens use, grouped by CW1 interface name.
export const api = {
  health: () => get<HealthResponse>("/api/health"),
  me: () => get<SessionView>("/api/me"),

  auth: {
    login: (email: string, password: string) => post<{ nexusId: string; name: string }>("/api/auth/login", { email, password }),
    logout: () => post<{ signedOut: boolean }>("/api/auth/logout"),
  },

  demo: {
    session: (nexusId: string) => post<{ nexusId: string; name: string }>("/api/demo/session", { nexusId }),
    status: () => get<DemoStatus>("/api/demo"),
    reset: () => post<DemoStatus & { resetAt: string }>("/api/demo/reset"),
    setDirectory: (available: boolean) => post<DemoStatus>("/api/demo/directory", { available }),
  },

  searchProcedures: {
    search: (query: string) => get<ResultList>(`/api/procedures?${q({ q: query })}`),
    getVersion: (versionId: string) => get<VersionView>(`/api/versions/${seg(versionId)}`),
  },

  reviewRevision: {
    getReviewQueue: () => get<VersionList>("/api/review-queue"),
    recordReview: (versionId: string, contentHash: string, decision: ReviewDecision, comment: string) =>
      post<ReviewReceipt>(`/api/versions/${seg(versionId)}/reviews`, { contentHash, decision, comment }),
  },

  publishVersion: {
    publishVersion: (versionId: string) => post<PublicationReceipt>(`/api/versions/${seg(versionId)}/publication`),
  },

  bookSpecialist: {
    findSuitableSpecialists: (projectCode: string, installationId: string, skill: string, slot: TimeSlot) =>
      get<PersonList>(`/api/projects/${seg(projectCode)}/suitable-specialists?${q({ installationId, skill, start: slot.start, end: slot.end })}`),
    bookSpecialist: (nexusId: string, projectCode: string, installationId: string, skill: string, slot: TimeSlot) =>
      post<BookingReceipt>("/api/assignments", { nexusId, projectCode, installationId, skill, slot }),
  },

  approveAssignment: {
    getPendingApprovals: () => get<AssignmentList>("/api/approvals"),
    recordClientDecision: (assignmentId: string, decision: ClientDecision) =>
      post<DecisionReceipt>(`/api/assignments/${seg(assignmentId)}/client-decision`, { decision }),
  },

  recordInspection: {
    grantException: (projectCode: string, versionId: string, sectionId: string, reason: string, window: TimeSlot) =>
      post<ExceptionReceipt>(`/api/projects/${seg(projectCode)}/exceptions`, { versionId, sectionId, reason, window }),
    submitInspectionRecord: async (
      submissionId: string,
      record: {
        assignmentId: string;
        versionId: string;
        exceptionId: string | null;
        startedAt: DateTime;
        observations: string;
        signature: string | null;
      },
    ) => {
      const { status, data } = await call<SubmissionReceipt>("PUT", `/api/inspection-records/${seg(submissionId)}`, record);
      return { ...data, httpStatus: status };
    },
  },

  produceEvidence: {
    getEvidence: (recordId: string) => get<EvidenceReport>(`/api/inspection-records/${seg(recordId)}/evidence`),
  },
};
