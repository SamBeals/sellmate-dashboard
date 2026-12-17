import type { NextRequest } from "next/server";
import { founderRequest } from "@/lib/leads/server";
import { listLeads } from "@/lib/leads/store";

export function GET(request: NextRequest) {
  return founderRequest(request, (db) => listLeads(db, request.nextUrl.searchParams));
}
