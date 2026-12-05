
import { apiRequest } from "./api";
import type { DashboardData } from "../types/dashboard";

export async function getDashboard(): Promise<DashboardData> {
  return apiRequest<DashboardData>("/dashboard/");
}
