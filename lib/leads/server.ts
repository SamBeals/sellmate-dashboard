import "server-only";

import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth, type DecodedIdToken } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { type NextRequest, NextResponse } from "next/server";

export const cookieName = "sellmate-leads";
export const lifetime = 60 * 60;

export class LeadError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export function adminApp() {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const origin = process.env.LEADS_ORIGIN;
  const auth = process.env.FIREBASE_AUTH_EMULATOR_HOST;
  const store = process.env.FIRESTORE_EMULATOR_HOST;
  const local = /^127\.0\.0\.1:\d{1,5}$/;
  // The Auth emulator accepts unsigned tokens. Never mix it with real data.
  const validTarget = auth || store || projectId?.startsWith("demo-")
    ? projectId?.startsWith("demo-") && local.test(auth ?? "") && local.test(store ?? "") &&
      /^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(origin ?? "")
    : origin?.startsWith("https://");
  if (!validTarget || !projectId || !process.env.LEADS_FOUNDER_UID?.trim()) {
    throw new LeadError(503, "Founder access is not configured.");
  }
  return getApps().find((app) => app.name === "leads") ??
    initializeApp({ projectId }, "leads");
}

export function requireFounder(token: DecodedIdToken) {
  if (!token.email_verified || token.uid !== process.env.LEADS_FOUNDER_UID) {
    throw new LeadError(403, "Founder access required.");
  }
}

export function requireOrigin(request: NextRequest) {
  if (!process.env.LEADS_ORIGIN || request.headers.get("origin") !== process.env.LEADS_ORIGIN) {
    throw new LeadError(403, "Invalid request origin.");
  }
}

export async function body(request: NextRequest) {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    throw new LeadError(415, "Use JSON.");
  }
  return request.json().catch(() => { throw new LeadError(400, "Invalid JSON."); });
}

export async function respond(action: () => Promise<NextResponse>) {
  let response;
  try {
    response = await action();
  } catch (error) {
    const known = error instanceof LeadError;
    response = NextResponse.json(
      { error: known ? error.message : "Leads are temporarily unavailable." },
      { status: known ? error.status : 503 }
    );
  }
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export function founderRequest(request: NextRequest, action: (db: Firestore) => Promise<unknown>) {
  return respond(async () => {
    const app = adminApp();
    const session = request.cookies.get(cookieName)?.value;
    const token = session && await getAuth(app).verifySessionCookie(session, true).catch(() => null);
    if (!token) throw new LeadError(401, "Sign in to view leads.");
    requireFounder(token);
    if (request.method === "PATCH") requireOrigin(request);
    return NextResponse.json(await action(getFirestore(app)));
  });
}
