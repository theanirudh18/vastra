import { getApiBaseUrl, REQUEST_TIMEOUT_MS } from "@/config/env";
import {
  authResponseSchema,
  binSchema,
  binsListSchema,
  changePasswordResponseSchema,
  claimRewardResponseSchema,
  impactSchema,
  leaderboardListSchema,
  passwordResetMessageResponseSchema,
  pickupMutationResponseSchema,
  pickupsListResponseSchema,
  profileResponseSchema,
  rewardsListResponseSchema,
  scanResponseSchema,
  updateProfileResponseSchema,
  type ChangePasswordResponse,
  type ClaimRewardResponse,
  type ImpactSummary,
  type LeaderboardEntry,
  type PasswordResetMessageResponse,
  type PickupMutationResponse,
  type PickupsListResponse,
  type RewardsListResponse,
  type ScanResponse,
  type UpdateProfileResponse,
} from "@/schemas/api";
import type { AuthResponse, ProfileResponse } from "@/types/auth";
import type { Bin } from "@/types/bin";
import type { z } from "zod";

export class ApiError extends Error {
  status: number | null;
  isUnreachable: boolean;
  reason: string | null;
  retryAfterSeconds: number | null;

  constructor(
    message: string,
    {
      status = null,
      isUnreachable = false,
      reason = null,
      retryAfterSeconds = null,
    }: {
      status?: number | null;
      isUnreachable?: boolean;
      reason?: string | null;
      retryAfterSeconds?: number | null;
    } = {}
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.isUnreachable = isUnreachable;
    this.reason = reason;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  token?: string | null;
  timeoutMs?: number;
}

async function apiRequest<T>(
  path: string,
  schema: z.ZodType<T>,
  options: RequestOptions = {}
): Promise<T> {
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
  let data: unknown = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = {};
  }

  if (!response.ok) {
    const bodyObj = data && typeof data === "object" ? (data as Record<string, unknown>) : null;
    const serverMessage = bodyObj && typeof bodyObj.error === "string" ? bodyObj.error : null;
    const reason = bodyObj && typeof bodyObj.reason === "string" ? bodyObj.reason : null;
    const headerRetry = response.headers?.get?.("retry-after");
    const bodyRetry =
      bodyObj && typeof bodyObj.retryAfterSeconds === "number"
        ? bodyObj.retryAfterSeconds
        : headerRetry && Number.isFinite(Number(headerRetry))
          ? Number(headerRetry)
          : null;

    if (response.status >= 500) {
      throw new ApiError(serverMessage ?? "Server error. Please try again shortly.", {
        status: response.status,
        isUnreachable: true,
        reason,
      });
    }
    throw new ApiError(serverMessage ?? `Request failed (${response.status}).`, {
      status: response.status,
      reason,
      retryAfterSeconds: bodyRetry,
    });
  }

  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    throw new ApiError("Unexpected response from server. Please try again.", {
      status: response.status,
    });
  }

  return parsed.data;
}

export function registerRequest(payload: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthResponse> {
  return apiRequest("/auth/signup", authResponseSchema, {
    method: "POST",
    body: payload,
  });
}

export function loginRequest(payload: { email: string; password: string }): Promise<AuthResponse> {
  return apiRequest("/auth/login", authResponseSchema, {
    method: "POST",
    body: payload,
  });
}

export function forgotPasswordRequest(payload: {
  email: string;
}): Promise<PasswordResetMessageResponse> {
  return apiRequest("/auth/forgot-password", passwordResetMessageResponseSchema, {
    method: "POST",
    body: payload,
  });
}

export function resetPasswordRequest(payload: {
  email: string;
  code: string;
  newPassword: string;
}): Promise<PasswordResetMessageResponse> {
  return apiRequest("/auth/reset-password", passwordResetMessageResponseSchema, {
    method: "POST",
    body: payload,
  });
}

export function fetchMeRequest(token: string): Promise<ProfileResponse> {
  return apiRequest("/user/me", profileResponseSchema, {
    method: "GET",
    token,
  });
}

export function fetchBinsRequest(): Promise<Bin[]> {
  return apiRequest("/bins", binsListSchema, { method: "GET" });
}

export function fetchBinByCodeRequest(binCode: string): Promise<Bin> {
  const encoded = encodeURIComponent(binCode);
  return apiRequest(`/bins/code/${encoded}`, binSchema, { method: "GET" });
}

export function submitScanRequest(
  token: string,
  payload: { binCode: string; items: number; kg: number }
): Promise<ScanResponse> {
  return apiRequest("/scan", scanResponseSchema, {
    method: "POST",
    token,
    body: payload,
  });
}

export function updateProfileRequest(
  token: string,
  payload: { name: string; email: string; currentPassword?: string }
): Promise<UpdateProfileResponse> {
  return apiRequest("/user/me", updateProfileResponseSchema, {
    method: "PUT",
    token,
    body: payload,
  });
}

export function changePasswordRequest(
  token: string,
  payload: { currentPassword: string; newPassword: string }
): Promise<ChangePasswordResponse> {
  return apiRequest("/user/me/password", changePasswordResponseSchema, {
    method: "PUT",
    token,
    body: payload,
  });
}

export function fetchLeaderboardRequest(): Promise<LeaderboardEntry[]> {
  return apiRequest("/leaderboard", leaderboardListSchema, { method: "GET" });
}

export function fetchImpactRequest(): Promise<ImpactSummary> {
  return apiRequest("/leaderboard/impact", impactSchema, { method: "GET" });
}

export function fetchMyPickupsRequest(token: string): Promise<PickupsListResponse> {
  return apiRequest("/pickups/mine", pickupsListResponseSchema, {
    method: "GET",
    token,
  });
}

export function createPickupRequest(
  token: string,
  payload: {
    address: string;
    phone: string;
    estimatedKg: number;
    preferredDate: string;
    notes: string;
  }
): Promise<PickupMutationResponse> {
  return apiRequest("/pickups", pickupMutationResponseSchema, {
    method: "POST",
    token,
    body: payload,
  });
}

export function cancelPickupRequest(token: string, id: number): Promise<PickupMutationResponse> {
  return apiRequest(
    `/pickups/${encodeURIComponent(String(id))}/cancel`,
    pickupMutationResponseSchema,
    {
      method: "PATCH",
      token,
    }
  );
}

export function fetchMyRewardsRequest(token: string): Promise<RewardsListResponse> {
  return apiRequest("/rewards/mine", rewardsListResponseSchema, {
    method: "GET",
    token,
  });
}

export function claimRewardRequest(token: string, badgeKey: string): Promise<ClaimRewardResponse> {
  return apiRequest("/rewards/claim", claimRewardResponseSchema, {
    method: "POST",
    token,
    body: { badgeKey },
  });
}
