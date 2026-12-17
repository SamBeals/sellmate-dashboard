import { getAuth } from "firebase-admin/auth";
import { type NextRequest, NextResponse } from "next/server";
import {
  adminApp, body, cookieName, LeadError, lifetime, requireFounder, requireOrigin, respond,
} from "@/lib/leads/server";

function sessionResponse(value: string) {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(cookieName, value, {
    httpOnly: true, sameSite: "strict", path: "/api/leads",
    secure: process.env.LEADS_ORIGIN?.startsWith("https://"),
    maxAge: value ? lifetime : 0,
  });
  return response;
}

export function POST(request: NextRequest) {
  return respond(async () => {
    requireOrigin(request);
    const auth = getAuth(adminApp());
    const idToken = (await body(request))?.idToken;
    const token = typeof idToken === "string" &&
      await auth.verifyIdToken(idToken, true).catch(() => null);
    if (!token || !token.auth_time || Date.now() / 1000 - token.auth_time > 300) {
      throw new LeadError(401, "Sign in again.");
    }
    requireFounder(token);
    return sessionResponse(await auth.createSessionCookie(idToken, { expiresIn: lifetime * 1000 }));
  });
}

export function DELETE(request: NextRequest) {
  return respond(async () => {
    requireOrigin(request);
    return sessionResponse("");
  });
}
