import { isSupabaseAuthCookieName } from "./cookies";

export function clearLocalSupabaseCookies(): void {
  if (typeof document === "undefined") return;

  const rawCookies = document.cookie ? document.cookie.split(";") : [];
  for (const entry of rawCookies) {
    const separatorIndex = entry.indexOf("=");
    const rawName = (separatorIndex >= 0 ? entry.slice(0, separatorIndex) : entry).trim();
    if (!rawName || !isSupabaseAuthCookieName(rawName)) continue;
    document.cookie = `${rawName}=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax`;
  }
}

export async function performClientLogout(): Promise<void> {
  try {
    const signal =
      typeof AbortSignal !== "undefined" && "timeout" in AbortSignal
        ? AbortSignal.timeout(5000)
        : undefined;

    const response = await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      signal,
    });

    if (!response.ok) {
      clearLocalSupabaseCookies();
    }
  } catch {
    clearLocalSupabaseCookies();
  }

  if (typeof window !== "undefined") {
    window.location.replace("/");
  }
}
