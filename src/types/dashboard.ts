
export interface DashboardUser {
  id: number;
  full_name: string;
  email: string;
}

export interface DashboardOverview {
  total_medical_records: number;
  active_medicines: number;
  upcoming_appointments: number;
  ai_report_summaries: number;
}

export interface MedicationProgress {
  total_doses: number;
  taken: number;
  missed: number;
  pending: number;
  upcoming: number;
  due: number;
  overdue: number;
  completion_percentage: number;
}

export interface MedicineReminder {
  medicine_id: number;
  medicine_name: string;
  dosage: string;
  dose_date: string;
  dose_time: string;
  status: string;
  reminder_status: string;
}

export interface DashboardMedicalRecord {
  id: number;
  title: string;
  record_type: string;
  record_date: string | null;
  status: string;
  has_file: boolean;
}

export interface DashboardAppointment {
  id: number;
  doctor_name: string;
  specialization: string;
  hospital_name: string;
  appointment_date: string;
  appointment_time: string;
  status: string;
}

export interface NextAppointment {
  id: number;
  doctor_name: string;
  hospital_name: string;
  appointment_date: string;
  appointment_time: string;
}

export interface EmergencyProfileStatus {
  profile_created: boolean;
  sharing_enabled: boolean;
}

export interface DashboardData {
  user: DashboardUser;
  date: string;
  overview: DashboardOverview;
  medication_progress: MedicationProgress;
  medicine_reminders: MedicineReminder[];
  recent_medical_records: DashboardMedicalRecord[];
  upcoming_appointments: DashboardAppointment[];
  next_appointment: NextAppointment | null;
  emergency_profile: EmergencyProfileStatus;
}
