
export interface AbnormalFinding {
  parameter: string;
  result: string;
  reference_range: string;
  status: string;
  explanation: string;
}

export interface MedicalReportSummary {
  report_type: string;
  overall_summary: string;
  key_findings: string[];
  abnormal_findings: AbnormalFinding[];
  normal_findings: string[];
  medical_terms_explained: string[];
  questions_for_doctor: string[];
  model: string;
  disclaimer: string;
}

export interface AIReportResponse {
  record_id: number;
  title: string;
  source: "database" | "gemini";
  created_at?: string;
  updated_at?: string;
  summary: MedicalReportSummary;
}

// AI Report Chat

export interface AIChatMessage {
  id: number;
  role: "user" | "assistant";
  message: string;
  created_at: string;
}

export interface AIChatHistoryResponse {
  record_id: number;
  title: string;
  total_messages: number;
  messages: AIChatMessage[];
}

export interface AIChatRequest {
  question: string;
  confirm_fictional_report: boolean;
}

export interface AIChatResponse {
  record_id: number;
  title: string;
  user_message: AIChatMessage;
  assistant_message: AIChatMessage;
  model: string;
  disclaimer: string;
}

export interface AIClearChatResponse {
  message: string;
  record_id: number;
  deleted_messages: number;
}
