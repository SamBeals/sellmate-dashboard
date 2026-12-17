import "server-only";

import { FieldValue, type DocumentSnapshot, type Firestore } from "firebase-admin/firestore";
import { isLeadId, isStatus, type Lead, type LeadRow, parseUpdate } from "./model";
import { LeadError } from "./server";

function reference(db: Firestore, id: string) {
  if (!isLeadId(id)) throw new LeadError(400, "Invalid lead ID.");
  return db.collection("rental_inquiries").doc(id);
}

// Explicit projections keep contact fields out of lists and fingerprints off the wire.
function summary(doc: DocumentSnapshot): LeadRow {
  const data = doc.data();
  if (!data) throw new LeadError(404, "This lead could not be found.");
  return {
    id: doc.id, status: data.status, business_or_venue: data.business_or_venue,
    city: data.city, concept: data.concept, created_at: data.created_at.toDate().toISOString(),
  };
}

export async function listLeads(db: Firestore, params: URLSearchParams) {
  const status = params.get("status");
  const after = params.get("after");
  const size = 30;
  let query = db.collection("rental_inquiries").orderBy("created_at", "desc");
  if (status !== null) {
    if (!isStatus(status)) throw new LeadError(400, "Invalid status.");
    query = query.where("status", "==", status);
  }
  if (after) {
    const cursor = await reference(db, after).get();
    if (!cursor.exists) throw new LeadError(400, "Refresh the list.");
    query = query.startAfter(cursor);
  }
  const { docs } = await query.select("status", "business_or_venue", "city", "concept", "created_at")
    .limit(size + 1).get();
  return { leads: docs.slice(0, size).map(summary), next: docs.length > size ? docs[size - 1].id : null };
}

export async function getLead(db: Firestore, id: string): Promise<Lead> {
  const doc = await reference(db, id).get();
  return {
    ...summary(doc),
    contact_name: doc.get("contact_name"), email: doc.get("email"), source: doc.get("source"),
    intended_products: doc.get("intended_products"), timeline: doc.get("timeline") ?? "",
    notes: doc.get("notes") ?? "", linked_machine_id: doc.get("linked_machine_id") ?? null,
    updated_at: doc.get("updated_at")?.toDate().toISOString() ?? null,
  };
}

export async function updateLead(db: Firestore, id: string, input: unknown) {
  const ref = reference(db, id);
  const update = parseUpdate(input);
  if (!update) throw new LeadError(400, "Check the status and machine ID.");
  await db.runTransaction(async (tx) => {
    if (!(await tx.get(ref)).exists) throw new LeadError(404, "This lead could not be found.");
    if (update.linked_machine_id) {
      const machine = db.collection("machines").doc(update.linked_machine_id);
      if (!(await tx.get(machine)).exists) {
        throw new LeadError(400, "Machine not found. Check the ID or leave it blank.");
      }
    }
    tx.update(ref, { ...update, updated_at: FieldValue.serverTimestamp() });
  });
  return getLead(db, id);
}
