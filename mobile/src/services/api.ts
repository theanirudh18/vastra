import { getApiBaseUrl, REQUEST_TIMEOUT_MS } from "@/config/env";
import type { AuthResponse, ProfileResponse } from "@/types/auth";

export class ApiError extends Error {
  status: number | null;
  isUnreachable: boolean;

  constructor(
    message: string,
    { status = null, isUnreachable = false }: { status?: number | null; isUnreachable?: boolean } = {}
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.isUnreachable = isUnreachable;
  }
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  token?: string | null;
  timeoutMs?: number;
}

async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  let baseUrl: string;
  try {
    baseUrl = getApiBaseUrl();
  } catch (err) {
    throw new ApiError(err instanceof Error ? err.message : "API URL is not configured.", {
      isUnreachable: true,
    });
  }

  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? REQUEST_TIMEOUT_MS;
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new ApiError(
        "Can't reach server (request timed out). Check your Wi-Fi connection and that the backend is running.",
        { isUnreachable: true }
      );
    }
    throw new ApiError(
      "Can't reach server. Make sure your phone and computer are on the same Wi-Fi and the backend is running.",
      { isUnreachable: true }
    );
  } finally {
    clearTimeout(timeoutId);
  }

  const text = await response.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    data = {};
  }

  if (!response.ok) {
    const serverMessage = typeof data.error === "string" ? data.error : null;
    if (response.status >= 500) {
      throw new ApiError(
        serverMessage ?? "Server error. Please try again shortly.",
        { status: response.status, isUnreachable: true }
      );
    }
    throw new ApiError(serverMessage ?? `Request failed (${response.status}).`, {
      status: response.status,
    });
  }

  return data as T;
}

export function registerRequest(payload: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthResponse> {
  return apiRequest<AuthResponse>("/auth/signup", {
    method: "POST",
    body: payload,
  });
}

export function loginRequest(payload: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  return apiRequest<AuthResponse>("/auth/login", {
    method: "POST",
    body: payload,
  });
}

export function fetchMeRequest(token: string): Promise<ProfileResponse> {
  return apiRequest<ProfileResponse>("/user/me", {
    method: "GET",
    token,
  });
}
