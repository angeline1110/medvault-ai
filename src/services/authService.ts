
import {
  apiRequest,
  saveToken,
  clearToken,
} from "./api";

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  full_name: string;
  email: string;
  password: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
}

export interface UserProfile {
  id: number;
  full_name: string;
  email: string;
  is_active?: boolean;
}

export async function login(
  data: LoginRequest
): Promise<LoginResponse> {
  const result = await apiRequest<LoginResponse>(
    "/users/login",
    {
      method: "POST",
      body: JSON.stringify(data),
    },
    false
  );

  saveToken(result.access_token);

  return result;
}

export async function registerUser(
  data: RegisterRequest
): Promise<UserProfile> {
  return apiRequest<UserProfile>(
    "/users/register",
    {
      method: "POST",
      body: JSON.stringify(data),
    },
    false
  );
}

export async function getCurrentUser(): Promise<UserProfile> {
  return apiRequest<UserProfile>("/users/me");
}

export function logout(): void {
  clearToken();
}
