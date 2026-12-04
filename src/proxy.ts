import { NextResponse, type NextRequest } from "next/server";
import { accessCookie, refreshCookie } from "@/lib/auth/tokens";

export function proxy(request: NextRequest) {
  if (request.method !== "GET" && request.method !== "HEAD") return NextResponse.next();
  const { pathname, search } = request.nextUrl;
  if (!request.cookies.has(accessCookie)) {
    const hasRefresh = request.cookies.has(refreshCookie);
    const target = new URL(hasRefresh ? "/refresh" : "/login", request.url);
    target.searchParams.set("next", pathname + search);
    return NextResponse.redirect(target);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/owner/:path*", "/agent/:path*", "/security/:path*"],
};
