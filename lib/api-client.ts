"use client";

import { supabase } from "./supabase";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.NODE_ENV === "production" ? "/backend" : "http://localhost:4000")
).replace(/\/+$/, "");

export class ApiClientError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

async function getAccessToken(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

export async function apiRequest<T = unknown>(
  path: string,
  options: RequestInit & { auth?: boolean } = {}
): Promise<T> {
  const { auth = true, headers, body, ...rest } = options;
  const token = auth ? await getAccessToken() : null;
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;

  const mergedHeaders = new Headers(headers);
  if (!isFormData && !mergedHeaders.has("Content-Type")) {
    mergedHeaders.set("Content-Type", "application/json");
  }
  if (token) {
    mergedHeaders.set("Authorization", `Bearer ${token}`);
  }

  const url = path.startsWith("http") ? path : `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
  const response = await fetch(url, {
    ...rest,
    headers: mergedHeaders,
    body,
    cache: "no-store",
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      (payload && (payload.message || payload.error)) ||
      `Request failed with status ${response.status}`;
    throw new ApiClientError(String(message), response.status, payload);
  }
  return payload as T;
}

export async function uploadImageToApi(
  bucket: "venue-images" | "cafe-images" | "event-posters" | "avatars",
  file: File
): Promise<{ bucket: string; path: string; publicUrl: string }> {
  const form = new FormData();
  form.append("file", file);
  return apiRequest(`/uploads/${bucket}`, {
    method: "POST",
    body: form,
  });
}

export function getApiBaseUrl(): string {
  return API_BASE_URL;
}

