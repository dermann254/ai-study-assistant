import { NextResponse } from "next/server";
import { apiError, originAllowed } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth";
import { verifyNeonAuthToken } from "@/lib/neon-auth";

export const runtime = "nodejs";

function neonAuthUserFromClaims(sub: string, email: string | undefined) {
  return {
    id: sub,
    email: email ?? null,
    displayName: email ? email.split("@")[0] : sub,
    targetLanguage: "de",
    nativeLanguage: "en",
    cefrLevel: "A2",
    bio: null,
    isPublicProfile: false,
    isGuest: false,
  };
}

export async function GET(request: Request) {
  if (!originAllowed(request)) {
    return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  }
  const sessionUser = await getCurrentUser();
  if (sessionUser) return NextResponse.json({ user: sessionUser });

  // Fall back to a Neon Auth bearer token.
  const authHeader = request.headers.get("authorization") ?? "";
  const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice("Bearer ".length) : null;
  if (bearer) {
    const claims = await verifyNeonAuthToken(bearer);
    if (claims) {
      return NextResponse.json({ user: neonAuthUserFromClaims(claims.sub, claims.email) });
    }
  }
  return NextResponse.json({ user: null });
}
