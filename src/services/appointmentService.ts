import { apiRequest } from "./api";

import type {
  Appointment,
  AppointmentRequest,
  AppointmentStatus,
  AppointmentStatusRequest,
  AppointmentDeleteResponse,
} from "../types/appointments";


// Get all appointments

export function getAppointments(
  status?: AppointmentStatus
) {
  const query = status
    ? `?status=${encodeURIComponent(status)}`
    : "";

  return apiRequest<Appointment[]>(
    `/appointments/${query}`
  );
}


// Get upcoming appointments

export function getUpcomingAppointments() {
  return apiRequest<Appointment[]>(
    "/appointments/upcoming"
  );
}


// Get individual appointment

export function getAppointment(
  appointmentId: number
) {
  return apiRequest<Appointment>(
    `/appointments/${appointmentId}`
  );
}


// Create appointment

export function addAppointment(
  data: AppointmentRequest
) {
  return apiRequest<Appointment>(
    "/appointments/",
    {
      method: "POST",
      body: JSON.stringify(data),
    }
  );
}


// Edit appointment

export function updateAppointment(
  appointmentId: number,
  data: AppointmentRequest
) {
  return apiRequest<Appointment>(
    `/appointments/${appointmentId}`,
    {
      method: "PUT",
      body: JSON.stringify(data),
    }
  );
}


// Update appointment status

export function updateAppointmentStatus(
  appointmentId: number,
  status: AppointmentStatus
) {
  const data: AppointmentStatusRequest = {
    status,
  };

  return apiRequest<Appointment>(
    `/appointments/${appointmentId}/status`,
    {
      method: "PATCH",
      body: JSON.stringify(data),
    }
  );
}


// Delete appointment

export function deleteAppointment(
  appointmentId: number
) {
  return apiRequest<AppointmentDeleteResponse>(
    `/appointments/${appointmentId}`,
    {
      method: "DELETE",
    }
  );
}