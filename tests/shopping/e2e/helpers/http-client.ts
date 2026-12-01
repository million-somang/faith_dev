import type { HttpClientLike, HttpResponse } from '../types.js';

export class HttpClient implements HttpClientLike {
  public readonly baseUrl: string;
  private readonly cookies = new Map<string, string>();

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  public get cookieHeader(): string | null {
    if (this.cookies.size === 0) return null;
    return Array.from(this.cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');
  }

  public setCookie(name: string, value: string): void {
    this.cookies.set(name, value);
  }

  public getCookie(name: string): string | undefined {
    return this.cookies.get(name);
  }

  public clearCookies(): void {
    this.cookies.clear();
  }

  private captureSetCookies(headers: Headers): void {
    const getSetCookie = (headers as unknown as { getSetCookie?: () => string[] }).getSetCookie;
    const rawList = typeof getSetCookie === 'function' ? getSetCookie.call(headers) : [];
    for (const raw of rawList) {
      const firstPart = raw.split(';', 1)[0]?.trim();
      if (!firstPart) continue;
      const eqIdx = firstPart.indexOf('=');
      if (eqIdx <= 0) continue;
      const name = firstPart.slice(0, eqIdx).trim();
      const value = firstPart.slice(eqIdx + 1).trim();
      if (value === '') {
        this.cookies.delete(name);
      } else {
        this.cookies.set(name, value);
      }
    }
  }

  public async request<T = unknown>(
    method: string,
    reqPath: string,
    body?: unknown,
    extraHeaders: Record<string, string> = {}
  ): Promise<HttpResponse<T>> {
    const url =
      reqPath.startsWith('http://') || reqPath.startsWith('https://')
        ? reqPath
        : `${this.baseUrl}${reqPath.startsWith('/') ? '' : '/'}${reqPath}`;

    const headers: Record<string, string> = {
      'User-Agent': 'FaithPortal-E2E/1.0',
      ...extraHeaders,
    };

    const cookie = this.cookieHeader;
    if (cookie && !headers['Cookie'] && !headers['cookie']) {
      headers['Cookie'] = cookie;
    }

    let serializedBody: string | undefined;
    if (body !== undefined) {
      serializedBody = typeof body === 'string' ? body : JSON.stringify(body);
      if (!headers['Content-Type'] && !headers['content-type']) {
        headers['Content-Type'] = 'application/json';
      }
    }

    const res = await fetch(url, {
      method,
      headers,
      body: serializedBody,
      signal: AbortSignal.timeout(15000),
    });

    this.captureSetCookies(res.headers);
    const text = await res.text();
    let json: T | null = null;
    if (text.length > 0) {
      try {
        json = JSON.parse(text) as T;
      } catch {
        json = null;
      }
    }

    return {
      status: res.status,
      ok: res.ok,
      headers: res.headers,
      json,
      text,
    };
  }

  public async get<T = unknown>(
    reqPath: string,
    extraHeaders: Record<string, string> = {}
  ): Promise<HttpResponse<T>> {
    return this.request<T>('GET', reqPath, undefined, extraHeaders);
  }

  public async post<T = unknown>(
    reqPath: string,
    body?: unknown,
    extraHeaders: Record<string, string> = {}
  ): Promise<HttpResponse<T>> {
    return this.request<T>('POST', reqPath, body, extraHeaders);
  }

  public async put<T = unknown>(
    reqPath: string,
    body?: unknown,
    extraHeaders: Record<string, string> = {}
  ): Promise<HttpResponse<T>> {
    return this.request<T>('PUT', reqPath, body, extraHeaders);
  }
}
