import type { DateTime, EvidenceReport, SubmissionReceipt, TimeSlot } from "@/shared";

export interface IRecordInspection {
  grantException(supervisorId: string, projectCode: string, versionId: string, sectionId: string, reason: string, window: TimeSlot): Promise<string>;
  submitInspectionRecord(
    specialistId: string,
    submissionId: string,
    assignmentId: string,
    versionId: string,
    exceptionId: string | null,
    startedAt: DateTime,
    observations: string,
    signature: string | null,
    previousRevisionId?: string | null,
  ): Promise<SubmissionReceipt>;
}

export interface IProduceEvidence {
  getEvidence(requesterId: string, recordId: string): Promise<EvidenceReport>;
}
