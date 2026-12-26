import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isProfileComplete } from "@/lib/profile";
import { getSupabaseConfig } from "@/lib/supabase/config";

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.replace(/\/$/, "") === "/tournaments") {
    return NextResponse.next();
  }

  const config = getSupabaseConfig();
  if (!config) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(config.url, config.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(
        cookiesToSet: { name: string; value: string; options: CookieOptions }[]
      ) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    if (authError) {
      console.error("Could not verify a protected service session:", authError.message);
    }
    return redirectWithCookies(new URL("/sign-in", request.url), response);
  }

  const { data: accountAccess, error: accountAccessError } = await supabase
    .from("user_account_access")
    .select("status")
    .eq("user_id", user.id)
    .maybeSingle();
  if (accountAccessError) {
    console.error("Could not verify platform service access:", accountAccessError.message);
    return redirectWithCookies(
      new URL("/account-suspended?status=unavailable", request.url),
      response
    );
  }
  if (accountAccess?.status === "suspended" || accountAccess?.status === "banned") {
    return redirectWithCookies(
      new URL(`/account-suspended?status=${accountAccess.status}`, request.url),
      response
    );
  }

  const pathname = request.nextUrl.pathname;
  const requiresCompleteProfile =
    pathname.startsWith("/tournaments") ||
    pathname.startsWith("/joined-tournaments") ||
    pathname.startsWith("/wallet");
  if (!requiresCompleteProfile) return response;

  const { data: team, error: teamError } = await supabase
    .from("teams")
    .select("*")
    .eq("owner_id", user.id)
    .maybeSingle();

  if (teamError) {
    console.error("Could not load a team profile for service access:", teamError.message);
    return redirectWithCookies(new URL("/profile?setup=database", request.url), response);
  }

  const { data: players, error: playersError } = team
    ? await supabase.from("players").select("*").eq("team_id", team.id)
    : { data: [], error: null };

  if (playersError) {
    console.error("Could not load players for service access:", playersError.message);
    return redirectWithCookies(new URL("/profile?setup=database", request.url), response);
  }

  if (!isProfileComplete(team, players ?? [])) {
    return redirectWithCookies(new URL("/profile/edit", request.url), response);
  }

  return response;
}

function redirectWithCookies(url: URL, source: NextResponse) {
  const response = NextResponse.redirect(url);
  source.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
  return response;
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/tournaments/:path*",
    "/joined-tournaments/:path*",
    "/wallet/:path*",
    "/profile/:path*",
  ],
};
