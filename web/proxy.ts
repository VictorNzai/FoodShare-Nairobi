import { NextResponse, type NextRequest } from "next/server";

// A quick first gate: signed-in areas need a session cookie at all. The real
// check (valid session, right role, not banned) runs in each area's layout
// and in every Server Action, because a cookie can be forged or stale.
const COOKIE = process.env.NODE_ENV === "production" ? "__Host-fs_session" : "fs_session";

export function proxy(request: NextRequest) {
  if (!request.cookies.has(COOKIE)) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/donor/:path*", "/charity/:path*", "/admin/:path*"],
};
