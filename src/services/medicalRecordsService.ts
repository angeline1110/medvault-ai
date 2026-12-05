
import {
  apiRequest,
  apiBlobRequest,
} from "./api";

import type {
  MedicalRecord,
  MedicalRecordUpload,
} from "../types/medicalRecords";

// Fetch user's medical records
export async function getMedicalRecords(): Promise<MedicalRecord[]> {
  return apiRequest<MedicalRecord[]>(
    "/medical-records/"
  );
}

// Upload medical document
export async function uploadMedicalRecord(
  data: MedicalRecordUpload
): Promise<unknown> {
  const formData = new FormData();

  formData.append("title", data.title);
  formData.append("record_type", data.record_type);
  formData.append("record_date", data.record_date);
  formData.append("file", data.file);

  return apiRequest<unknown>(
    "/medical-records/upload",
    {
      method: "POST",
      body: formData,
    }
  );
}

// View medical document
export async function viewMedicalRecord(
  recordId: number
): Promise<Blob> {
  return apiBlobRequest(
    `/medical-records/${recordId}/view`
  );
}

// Download medical document
export async function downloadMedicalRecord(
  recordId: number
): Promise<Blob> {
  return apiBlobRequest(
    `/medical-records/${recordId}/download`
  );
}

// Delete medical record
export async function deleteMedicalRecord(
  recordId: number
): Promise<unknown> {
  return apiRequest<unknown>(
    `/medical-records/${recordId}`,
    {
      method: "DELETE",
    }
  );
}
