
export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  "http://127.0.0.1:8000"
).replace(/\/+$/, "");

export function getToken(): string | null {
  return localStorage.getItem("access_token");
}

export function saveToken(token: string): void {
  localStorage.setItem("access_token", token);
}

export function clearToken(): void {
  localStorage.removeItem("access_token");
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

// Shared request function
async function sendRequest(
  endpoint: string,
  options: RequestInit = {},
  authenticated = true
): Promise<Response> {
  const headers = new Headers(options.headers);

  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  if (authenticated) {
    const token = getToken();

    if (!token) {
      throw new ApiError("Please log in first.", 401);
    }

    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;

  try {
    response = await fetch(
      `${API_BASE_URL}${endpoint}`,
      {
        ...options,
        headers,
        cache: "no-store",
      }
    );
  } catch {
    throw new Error(
      "Unable to connect to the server. Make sure the backend is running."
    );
  }

  if (!response.ok) {
    const result = await response.json().catch(() => null);

    if (
      response.status === 401 &&
      authenticated &&
      headers.get("Authorization") === `Bearer ${getToken()}`
    ) {
      clearToken();
    }

    let message = "Something went wrong.";

    if (typeof result?.detail === "string") {
      message = result.detail;
    } else if (Array.isArray(result?.detail)) {
      message = result.detail
        .map((item: { msg?: string }) =>
          item.msg || "Invalid input"
        )
        .join(", ");
    }

    throw new ApiError(message, response.status);
  }

  return response;
}

// JSON API requests
export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {},
  authenticated = true
): Promise<T> {
  const response = await sendRequest(
    endpoint,
    options,
    authenticated
  );

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

// Binary file requests
export async function apiBlobRequest(
  endpoint: string,
  options: RequestInit = {},
  authenticated = true
): Promise<Blob> {
  const response = await sendRequest(
    endpoint,
    options,
    authenticated
  );

  return response.blob();
}
