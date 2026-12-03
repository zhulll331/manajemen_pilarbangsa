import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { after, NextResponse, type NextRequest } from "next/server";
import { getLogoutCookieNames } from "@/lib/auth/cookies";
import { PERIOD_COOKIE_NAME } from "@/lib/periods/types";
import { createClient } from "@/utils/supabase/server";

export async function POST(request: NextRequest) {
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const cookieStore = await cookies();
  let accessToken: string | null = null;

  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getSession();
    accessToken = data.session?.access_token ?? null;
  } catch {
    accessToken = null;
  }

  const response = NextResponse.json(
    { ok: true },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );

  for (const cookieName of getLogoutCookieNames(
    cookieStore.getAll(),
    PERIOD_COOKIE_NAME
  )) {
    response.cookies.set(cookieName, "", {
      path: "/",
      sameSite: "lax",
      httpOnly: cookieName === PERIOD_COOKIE_NAME,
      maxAge: 0,
      expires: new Date(0),
    });
  }

  revalidatePath("/dashboard", "layout");

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (accessToken && supabaseUrl && supabaseAnonKey) {
    after(async () => {
      try {
        await fetch(`${supabaseUrl}/auth/v1/logout?scope=local`, {
          method: "POST",
          headers: {
            apikey: supabaseAnonKey,
            Authorization: `Bearer ${accessToken}`,
          },
          signal: AbortSignal.timeout(4000),
        });
      } catch {
        // Session cookies are already cleared; ignore background revocation network errors
      }
    });
  }

  return response;
}
