import { NextResponse, type NextRequest } from "next/server";

const AUTH_COOKIE = "access_token";
const APP_ROUTES = ["/dashboard", "/buildings", "/rooms", "/tenants", "/leases", "/invoices", "/payments", "/maintenance", "/settings"];
const GUEST_ROUTES = ["/login", "/register"];

/**
 * Fast session gate: sends visitors without a session cookie to the login page
 * and signed-in users away from the auth pages. The API still verifies the token
 * on every request; an expired cookie is cleared by the client on its first 401.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathname.startsWith("/api/")) return forwardToApi(request);

  const hasSession = request.cookies.has(AUTH_COOKIE);

  if (!hasSession && APP_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`))) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(url);
  }
  if (hasSession && GUEST_ROUTES.includes(pathname)) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }
  return NextResponse.next();
}

/**
 * Requests to /api/v1/* are passed on to the API by the rewrite in next.config.ts, headers included.
 * Phusion Passenger (cPanel's "Setup Node.js App") adds internal "!~" headers to the requests it
 * hands this app; a Passenger in front of the API rejects requests that carry them ("A secure header
 * was provided..."), so they are dropped here. Elsewhere there are none and nothing changes.
 */
function forwardToApi(request: NextRequest) {
  const names = [...request.headers.keys()].filter((name) => name.startsWith("!~"));
  if (names.length === 0) return NextResponse.next();
  const headers = new Headers(request.headers);
  for (const name of names) headers.delete(name);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
