export type AppointmentStatus =
  | "Scheduled"
  | "Completed"
  | "Cancelled";

export interface Appointment {
  id: number;
  doctor_name: string;
  specialization: string;
  hospital_name: string;
  appointment_date: string;
  appointment_time: string;
  reason: string | null;
  notes: string | null;
  status: AppointmentStatus;
  user_id: number;
}

export interface AppointmentRequest {
  doctor_name: string;
  specialization: string;
  hospital_name: string;
  appointment_date: string;
  appointment_time: string;
  reason: string | null;
  notes: string | null;
}

export interface AppointmentStatusRequest {
  status: AppointmentStatus;
}

export interface AppointmentDeleteResponse {
  message: string;
  appointment_id: number;
}