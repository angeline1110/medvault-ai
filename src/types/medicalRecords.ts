
export interface MedicalRecord {
  id: number;
  title: string;
  record_type: string;
  record_date: string | null;
  status: string;
  user_id: number;
  file_name: string | null;
}

export interface MedicalRecordUpload {
  title: string;
  record_type: string;
  record_date: string;
  file: File;
}
