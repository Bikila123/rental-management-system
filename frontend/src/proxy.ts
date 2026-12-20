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

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
