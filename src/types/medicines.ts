export type DoseStatus = "Pending" | "Taken" | "Missed";

export type ReminderStatus =
  | DoseStatus
  | "Upcoming"
  | "Due"
  | "Overdue";

export interface Medicine {
  id: number;
  name: string;
  dosage: string;
  frequency: string;
  time: string | null;
  times: string[];
  start_date: string | null;
  end_date: string | null;
  status: string;
  user_id: number;
}

export interface MedicineRequest {
  name: string;
  dosage: string;
  frequency: string;
  times: string[];
  start_date: string;
  end_date: string;
}

export interface MedicineCreateResponse {
  message: string;
  medicine_id: number;
  times: string[];
}

export interface MedicineUpdateResponse {
  message: string;
  medicine: Medicine;
}

export interface MedicineDeleteResponse {
  message: string;
}

export interface MedicineDose {
  medicine_id: number;
  medicine_name: string;
  dosage: string;
  dose_date: string;
  dose_time: string;
  status: DoseStatus;
}

export interface MedicineReminder extends MedicineDose {
  reminder_status: ReminderStatus;
}

export interface MedicineRemindersResponse {
  date: string;
  current_time: string;
  total_reminders: number;
  reminders: MedicineReminder[];
}

export interface MedicineProgress {
  date: string;
  total_doses: number;
  taken: number;
  missed: number;
  pending: number;
  upcoming: number;
  due: number;
  overdue: number;
  completion_percentage: number;
}

export interface DoseUpdateResponse {
  message: string;
  medicine_id: number;
  dose_date: string;
  dose_time: string;
  status: DoseStatus;
}