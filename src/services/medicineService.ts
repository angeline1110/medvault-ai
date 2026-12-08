import { apiRequest } from "./api";

import type {
  Medicine,
  MedicineRequest,
  MedicineCreateResponse,
  MedicineUpdateResponse,
  MedicineDeleteResponse,
  MedicineDose,
  MedicineRemindersResponse,
  MedicineProgress,
  DoseStatus,
  DoseUpdateResponse,
} from "../types/medicines";


// Get all medicines
export function getMedicines() {
  return apiRequest<Medicine[]>("/medicines/");
}


// Get individual medicine
export function getMedicine(medicineId: number) {
  return apiRequest<Medicine>(
    `/medicines/${medicineId}`
  );
}


// Add medicine
export function addMedicine(data: MedicineRequest) {
  return apiRequest<MedicineCreateResponse>(
    "/medicines/",
    {
      method: "POST",
      body: JSON.stringify(data),
    }
  );
}


// Update medicine
export function updateMedicine(
  medicineId: number,
  data: MedicineRequest
) {
  return apiRequest<MedicineUpdateResponse>(
    `/medicines/${medicineId}`,
    {
      method: "PUT",
      body: JSON.stringify(data),
    }
  );
}


// Delete medicine
export function deleteMedicine(medicineId: number) {
  return apiRequest<MedicineDeleteResponse>(
    `/medicines/${medicineId}`,
    {
      method: "DELETE",
    }
  );
}


// Get doses for a selected date
export function getMedicineDoses(doseDate: string) {
  return apiRequest<MedicineDose[]>(
    `/medicines/doses/?dose_date=${encodeURIComponent(doseDate)}`
  );
}


// Get today's reminders
export function getTodayReminders() {
  return apiRequest<MedicineRemindersResponse>(
    "/medicines/reminders/today"
  );
}


// Get today's progress
export function getTodayProgress() {
  return apiRequest<MedicineProgress>(
    "/medicines/progress/today"
  );
}


// Update individual dose status
export function updateDoseStatus(
  medicineId: number,
  doseDate: string,
  doseTime: string,
  status: DoseStatus
) {
  return apiRequest<DoseUpdateResponse>(
    `/medicines/${medicineId}/doses/${encodeURIComponent(doseDate)}/${encodeURIComponent(doseTime)}?status=${encodeURIComponent(status)}`,
    {
      method: "PUT",
    }
  );
}