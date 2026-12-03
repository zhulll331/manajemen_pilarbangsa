export interface SessionCookieOptions {
  maxAge?: number;
  expires?: Date | string | number;
  [key: string]: unknown;
}

export function isSupabaseAuthCookieName(name: string): boolean {
  return name.startsWith("sb-");
}

export function hasSupabaseAuthCookie(
  cookies: ReadonlyArray<{ name: string; value: string }>
): boolean {
  return cookies.some((c) => isSupabaseAuthCookieName(c.name) && c.value.length > 0);
}

export function isCookieDeletion(
  value: string,
  options?: { maxAge?: number; expires?: Date | string | number }
): boolean {
  if (value === "") return true;
  if (options?.maxAge === 0) return true;
  if (options?.expires !== undefined) {
    const expiresMs = new Date(options.expires).getTime();
    if (!Number.isNaN(expiresMs) && expiresMs <= 0) {
      return true;
    }
  }
  return false;
}

export function normalizeSessionCookieOptions<
  T extends { maxAge?: number; expires?: Date | number }
>(value: string, options?: T): T & { maxAge?: number; expires?: Date | number } {
  if (isCookieDeletion(value, options)) {
    return {
      ...options,
      maxAge: 0,
      expires: new Date(0),
    } as T & { maxAge?: number; expires?: Date | number };
  }

  return {
    ...options,
    maxAge: undefined,
    expires: undefined,
  } as T & { maxAge?: number; expires?: Date | number };
}

export function getLogoutCookieNames(
  cookies: ReadonlyArray<{ name: string }>,
  periodCookieName?: string
): string[] {
  const names = new Set<string>();

  for (const cookie of cookies) {
    if (isSupabaseAuthCookieName(cookie.name)) {
      names.add(cookie.name);
    }
  }

  if (periodCookieName && cookies.some((cookie) => cookie.name === periodCookieName)) {
    names.add(periodCookieName);
  }

  return Array.from(names);
}
