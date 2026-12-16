const API_BASE = '/api';

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function getAdminToken(): string | null {
  return localStorage.getItem('mgd_admin_token');
}

export function setAdminToken(token: string | null): void {
  if (token) {
    localStorage.setItem('mgd_admin_token', token);
  } else {
    localStorage.removeItem('mgd_admin_token');
  }
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit & { isAdmin?: boolean } = {}
): Promise<T> {
  const { isAdmin, headers, ...rest } = options;
  const reqHeaders = new Headers(headers);

  if (!(rest.body instanceof FormData)) {
    reqHeaders.set('Content-Type', 'application/json');
  }

  if (isAdmin) {
    const token = getAdminToken();
    if (token) {
      reqHeaders.set('Authorization', `Bearer ${token}`);
    }
  }

  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...rest,
    headers: reqHeaders,
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(json.message || 'حدث خطأ في الاتصال بالخادم', res.status, json.code);
  }
  return json as T;
}
