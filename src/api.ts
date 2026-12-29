import type {
  BatchPredictResponse,
  HealthResponse,
  PredictResponse,
  QuarantineItem,
  QuarantineListResponse,
  QuarantineStatus,
  StatsResponse,
} from './types';

// Uses Vite's /api dev proxy by default; override with VITE_API_BASE_URL for direct deployment.
const DEFAULT_API_BASE = import.meta.env.DEV
  ? '/api'
  : 'https://email-spam-ham-detection-backend.onrender.com';
export const API_BASE = (import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE).replace(/\/+$/, '');

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    const headers = new Headers(init?.headers);
    if (init?.body != null && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers,
    });
  } catch {
    throw new Error(
      'Unable to reach the FastAPI backend. Start it with: uvicorn src.api.app:app --reload'
    );
  }

  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const body = (await response.json()) as { detail?: string };
      if (body.detail) detail = body.detail;
    } catch {
      // keep fallback message
    }
    throw new Error(detail);
  }

  return (await response.json()) as T;
}

export const api = {
  health: () => request<HealthResponse>('/health'),

  predict: (text: string) =>
    request<PredictResponse>('/predict', {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),

  predictBatch: (emails: string[]) =>
    request<BatchPredictResponse>('/predict/batch', {
      method: 'POST',
      body: JSON.stringify({ emails }),
    }),

  listQuarantine: (status: QuarantineStatus | 'all' = 'all') =>
    request<QuarantineListResponse>(`/quarantine?status=${encodeURIComponent(status)}`),

  releaseEmail: (id: string) =>
    request<QuarantineItem>(`/quarantine/${encodeURIComponent(id)}/release`, {
      method: 'POST',
    }),

  restoreEmail: (id: string) =>
    request<QuarantineItem>(`/quarantine/${encodeURIComponent(id)}/restore`, {
      method: 'POST',
    }),

  deleteEmail: (id: string) =>
    request<{ deleted: boolean; id: string }>(`/quarantine/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  stats: () => request<StatsResponse>('/stats'),
};
