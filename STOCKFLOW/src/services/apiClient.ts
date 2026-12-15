export interface ApiErrorPayload {
  code: string;
  message: string;
  details?: unknown;
}

export interface ApiPaginationMeta {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  meta?: ApiPaginationMeta;
  unreadCount?: number;
  error?: ApiErrorPayload;
}

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  params?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  skipAuthRefresh?: boolean;
}

export class ApiClientError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(message: string, status: number, code: string, details?: unknown) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api/v1';

export const USE_MOCK_FALLBACK =
  (import.meta.env.VITE_USE_MOCK_FALLBACK as string | undefined) === 'true';

/**
 * Recursively converts backend MongoDB documents (`_id` and populated references)
 * into clean domain objects carrying `id` while preserving populated object fields.
 */
export function normalizeEntity<T = unknown>(input: unknown): T {
  if (Array.isArray(input)) {
    return input.map((item) => normalizeEntity(item)) as unknown as T;
  }
  if (input && typeof input === 'object' && !(input instanceof Date)) {
    const obj = input as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (k === '_id') {
        out.id = String(v);
        out._id = String(v);
      } else {
        out[k] = normalizeEntity(v);
      }
    }
    return out as T;
  }
  return input as T;
}

export class ApiClient {
  private authToken: string | null = null;
  private companyId: string | null = null;
  private refreshPromise: Promise<string | null> | null = null;
  private unauthorizedHandler: (() => void) | null = null;

  setAuthToken(token: string | null): void {
    this.authToken = token;
  }

  getAuthToken(): string | null {
    return this.authToken;
  }

  setCompanyId(companyId: string | null): void {
    this.companyId = companyId;
  }

  getCompanyId(): string | null {
    return this.companyId;
  }

  setUnauthorizedHandler(handler: (() => void) | null): void {
    this.unauthorizedHandler = handler;
  }

  private buildUrl(
    path: string,
    params?: Record<string, string | number | boolean | undefined>
  ): string {
    const base = API_BASE_URL.replace(/\/$/, '');
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    const url = new URL(`${base}${normalizedPath}`, window.location.origin);

    if (params) {
      for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== '') {
          url.searchParams.set(key, String(value));
        }
      }
    }
    return `${url.pathname}${url.search}`;
  }

  private async tryRefreshAccessToken(): Promise<string | null> {
    if (this.refreshPromise) return this.refreshPromise;
    this.refreshPromise = (async () => {
      try {
        const res = await fetch(this.buildUrl('/auth/refresh'), {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
        });
        if (!res.ok) return null;
        const json = (await res.json()) as ApiResponse<{ accessToken?: string }>;
        const nextToken = json?.data?.accessToken ?? null;
        this.authToken = nextToken;
        return nextToken;
      } catch {
        return null;
      } finally {
        this.refreshPromise = null;
      }
    })();
    return this.refreshPromise;
  }

  async request<T>(path: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
    const { params, body, headers: customHeaders, skipAuthRefresh, ...init } = options;

    const executeFetch = (tokenOverride?: string | null) => {
      const headers = new Headers(customHeaders);
      if (body !== undefined && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      const token = tokenOverride !== undefined ? tokenOverride : this.authToken;
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      if (this.companyId) {
        headers.set('x-company-id', this.companyId);
      }

      return fetch(this.buildUrl(path, params), {
        ...init,
        credentials: 'include',
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    };

    let response = await executeFetch();

    if (
      response.status === 401 &&
      !skipAuthRefresh &&
      !path.startsWith('/auth/login') &&
      !path.startsWith('/auth/refresh') &&
      !path.startsWith('/auth/bootstrap')
    ) {
      const refreshedToken = await this.tryRefreshAccessToken();
      if (refreshedToken) {
        response = await executeFetch(refreshedToken);
      } else {
        this.authToken = null;
        this.unauthorizedHandler?.();
      }
    }

    const payload = (await response.json().catch(() => null)) as ApiResponse<T> | null;

    if (!response.ok || !payload?.success) {
      throw new ApiClientError(
        payload?.error?.message || `HTTP ${response.status}`,
        response.status,
        payload?.error?.code || 'API_ERROR',
        payload?.error?.details
      );
    }

    return {
      ...payload,
      data: normalizeEntity<T>(payload.data),
    };
  }

  async downloadBlob(
    path: string,
    params?: Record<string, string | number | boolean | undefined>
  ): Promise<Blob> {
    const headers = new Headers();
    if (this.authToken) headers.set('Authorization', `Bearer ${this.authToken}`);
    if (this.companyId) headers.set('x-company-id', this.companyId);

    const response = await fetch(this.buildUrl(path, params), {
      method: 'GET',
      credentials: 'include',
      headers,
    });
    if (!response.ok) {
      throw new ApiClientError(`Export failed (HTTP ${response.status})`, response.status, 'EXPORT_ERROR');
    }
    return response.blob();
  }

  get<T>(path: string, options?: RequestOptions) {
    return this.request<T>(path, { ...options, method: 'GET' });
  }

  post<T>(path: string, body?: unknown, options?: RequestOptions) {
    return this.request<T>(path, { ...options, method: 'POST', body });
  }

  patch<T>(path: string, body?: unknown, options?: RequestOptions) {
    return this.request<T>(path, { ...options, method: 'PATCH', body });
  }

  put<T>(path: string, body?: unknown, options?: RequestOptions) {
    return this.request<T>(path, { ...options, method: 'PUT', body });
  }

  delete<T>(path: string, options?: RequestOptions) {
    return this.request<T>(path, { ...options, method: 'DELETE' });
  }
}

export const apiClient = new ApiClient();
