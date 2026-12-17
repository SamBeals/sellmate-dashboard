import type { NextRequest } from "next/server";
import { body, founderRequest } from "@/lib/leads/server";
import { getLead, updateLead } from "@/lib/leads/store";

type Context = { params: Promise<{ id: string }> };

export function GET(request: NextRequest, { params }: Context) {
  return founderRequest(request, async (db) => getLead(db, (await params).id));
}

export function PATCH(request: NextRequest, { params }: Context) {
  return founderRequest(request, async (db) => updateLead(db, (await params).id, await body(request)));
}
