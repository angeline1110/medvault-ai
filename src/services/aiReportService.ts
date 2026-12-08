
import { apiRequest } from "./api";

import type {
  AIReportResponse,
  AIChatHistoryResponse,
  AIChatRequest,
  AIChatResponse,
  AIClearChatResponse,
} from "../types/aiReports";

// Retrieve previously saved AI summary

export async function getSavedSummary(
  recordId: number
): Promise<AIReportResponse> {
  return apiRequest<AIReportResponse>(
    `/ai-reports/${recordId}/summary`
  );
}

// Generate or regenerate AI summary

export async function generateReportSummary(
  recordId: number,
  confirmFictionalReport: boolean,
  regenerate: boolean = false
): Promise<AIReportResponse> {
  return apiRequest<AIReportResponse>(
    `/ai-reports/${recordId}/summarize?regenerate=${regenerate}`,
    {
      method: "POST",
      body: JSON.stringify({
        confirm_fictional_report: confirmFictionalReport,
      }),
    }
  );
}

// Retrieve saved conversation history

export async function getReportChatHistory(
  recordId: number
): Promise<AIChatHistoryResponse> {
  return apiRequest<AIChatHistoryResponse>(
    `/ai-reports/${recordId}/chat`
  );
}

// Send a question to the AI

export async function sendReportChatMessage(
  recordId: number,
  question: string,
  confirmFictionalReport: boolean
): Promise<AIChatResponse> {

  const request: AIChatRequest = {
    question,
    confirm_fictional_report: confirmFictionalReport,
  };

  return apiRequest<AIChatResponse>(
    `/ai-reports/${recordId}/chat`,
    {
      method: "POST",
      body: JSON.stringify(request),
    }
  );
}

// Clear conversation history

export async function clearReportChatHistory(
  recordId: number
): Promise<AIClearChatResponse> {
  return apiRequest<AIClearChatResponse>(
    `/ai-reports/${recordId}/chat`,
    {
      method: "DELETE",
    }
  );
}
