export type BloodGroup =
  | "A+"
  | "A-"
  | "B+"
  | "B-"
  | "AB+"
  | "AB-"
  | "O+"
  | "O-"
  | "Unknown";

export interface EmergencyProfileRequest {
  blood_group: BloodGroup | null;
  allergies: string | null;
  medical_conditions: string | null;
  current_medications: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  emergency_contact_relation: string | null;
  additional_notes: string | null;
}

export interface EmergencyProfile
  extends EmergencyProfileRequest {
  id: number;
  is_enabled: boolean;
  public_url: string | null;
}

export interface EmergencySharingResponse {
  message: string;
  is_enabled: boolean;
  public_url: string | null;
}

export interface EmergencyRegenerateResponse {
  message: string;
  public_url: string | null;
}

export interface EmergencyDeleteResponse {
  message: string;
}

export interface PublicEmergencyProfile
  extends EmergencyProfileRequest {
  patient_name: string;
  disclaimer: string;
}