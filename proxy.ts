import { NextResponse, type NextRequest } from "next/server";

// Optimistic check only: redirect requests without a session cookie. Every protected
// page and layout still verifies the session and role on the server (server/queries/profile.ts).
const PROTECTED_PREFIXES = ["/admin", "/app"];
const SESSION_COOKIES = ["better-auth.session_token", "__Secure-better-auth.session_token"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
  const hasSessionCookie = SESSION_COOKIES.some((name) => request.cookies.has(name));

  if (isProtected && !hasSessionCookie) {
    const signIn = new URL("/sign-in", request.url);
    return NextResponse.redirect(signIn);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/app/:path*"],
};
