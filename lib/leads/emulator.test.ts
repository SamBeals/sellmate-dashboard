import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { deleteApp, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";

const origin = process.env.LEADS_ORIGIN;
const projectId = "demo-sellmate";

test("founder-only lead review against local Next, Auth and Firestore", {
  skip: !origin && "Set LEADS_ORIGIN to run the loopback integration test",
}, async (t) => {
  // Fail closed before initializing the Admin SDK or issuing any requests.
  assert.equal(origin, "http://127.0.0.1:18783");
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, "127.0.0.1:18784");
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, "127.0.0.1:18781");
  assert.equal(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID, projectId);
  assert.equal(process.env.LEADS_FOUNDER_UID, "founder-local");
  for (const name of ["GCLOUD_PROJECT", "GOOGLE_CLOUD_PROJECT", "FIREBASE_PROJECT_ID"]) {
    if (process.env[name]) assert.equal(process.env[name], projectId);
  }

  const app = initializeApp({ projectId }, "leads-integration");
  const db = getFirestore(app);
  const auth = getAuth(app);
  const newer = db.collection("rental_inquiries").doc(randomUUID());
  const older = db.collection("rental_inquiries").doc(randomUUID());
  const machine = db.collection("machines").doc("pilot_" + randomUUID());
  const lead = {
    contact_name: "Example Owner", email: "owner@example.test", city: "Mesa",
    business_or_venue: "Example Cafe", intended_products: "Pins and stickers",
    concept: "little-tokyo", source: "squarespace_rent", timeline: "June",
    notes: "<strong>Keep as text</strong>", status: "New", payload_sha256: "a".repeat(64),
  };
  const now = Date.now();
  await db.batch()
    .create(older, { ...lead, created_at: Timestamp.fromMillis(now - 1000) })
    .create(newer, { ...lead, created_at: Timestamp.fromMillis(now) })
    .create(machine, { display_name: "Synthetic pilot", status: "Offline" })
    .commit();
  t.after(async () => {
    await db.batch().delete(older).delete(newer).delete(machine).commit();
    await db.terminate();
    await deleteApp(app);
  });
  const machineBefore = await machine.get();

  async function signIn(name: "founder" | "visitor") {
    const uid = name + "-local";
    const email = name + "@example.test";
    const password = "example-only-local-2026";
    if (!(await auth.getUsers([{ uid }])).users.length) {
      await auth.createUser({ uid, email, password, emailVerified: true });
    }
    const login = await fetch(
      "http://127.0.0.1:18784/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo",
      {
        method: "POST", redirect: "error", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, returnSecureToken: true }),
      }
    );
    assert.equal(login.status, 200);
    const { idToken, localId } = await login.json();
    assert.equal(localId, uid);
    return idToken as string;
  }

  let cookie = "";
  function api(path: string, method = "GET", body?: unknown, from = origin) {
    return fetch(origin + "/api/leads" + path, {
      method, redirect: "error", body: JSON.stringify(body),
      headers: {
        "Content-Type": "application/json", Origin: from!, Cookie: cookie,
        "X-SellMate-Role": "admin", // A client-selected role grants nothing.
      },
    });
  }
  function denied(response: Response) {
    assert.ok([401, 403].includes(response.status), "Expected 401 or 403, got " + response.status);
  }
  const path = "/" + newer.id;
  const change = { status: "Replied", linked_machine_id: null };
  denied(await api(""));
  denied(await api(path));
  denied(await api(path, "PATCH", change));
  const visitor = await signIn("visitor");
  denied(await api("/session", "POST", { idToken: visitor }));
  // Even a valid Firebase session issued elsewhere cannot bypass the UID check.
  cookie = "sellmate-leads=" + await auth.createSessionCookie(visitor, { expiresIn: 600000 });
  denied(await api(""));
  denied(await api(path));
  denied(await api(path, "PATCH", change));
  cookie = "";
  const session = await api("/session", "POST", { idToken: await signIn("founder") });
  assert.equal(session.status, 200);
  const setCookie = session.headers.get("set-cookie");
  assert.ok(setCookie && /HttpOnly/i.test(setCookie));
  cookie = setCookie.split(";")[0];
  denied(await api(path, "PATCH", change, "http://127.0.0.1:1"));

  async function newLeads() {
    const response = await api("?status=New");
    assert.equal(response.status, 200);
    const { leads, next } = await response.json();
    assert.ok(next === null || typeof next === "string");
    for (const row of leads) {
      assert.equal(row.status, "New");
      for (const field of ["contact_name", "email", "notes", "payload_sha256"]) {
        assert.equal(field in row, false);
      }
    }
    return leads.map((row: { id: string }) => row.id) as string[];
  }
  const ids = await newLeads();
  assert.deepEqual(ids.filter(id => id === newer.id || id === older.id), [newer.id, older.id]);
  const detail = await (await api(path)).json();
  assert.equal(detail.email, lead.email);
  assert.equal(detail.notes, lead.notes);
  assert.equal("payload_sha256" in detail, false);
  for (const body of [
    { ...change, status: "Invalid" }, { ...change, email: "forged@example.test" },
    { ...change, linked_machine_id: machine.id }, { status: "Pilot", linked_machine_id: randomUUID() },
  ]) {
    assert.equal((await api(path, "PATCH", body)).status, 400);
  }
  assert.equal((await newer.get()).get("status"), "New");

  async function update(status: string, linked_machine_id: string | null = null) {
    const result = await api(path, "PATCH", { status, linked_machine_id });
    assert.equal(result.status, 200);
    const refreshed = await api(path);
    for (const value of [await result.json(), await refreshed.json()]) {
      assert.equal(value.status, status);
      assert.equal(value.linked_machine_id ?? null, linked_machine_id);
      assert.equal("payload_sha256" in value, false);
    }
    const stored = await newer.get();
    assert.ok(stored.get("updated_at") instanceof Timestamp);
    assert.equal(stored.get("payload_sha256"), lead.payload_sha256);
    assert.equal(stored.get("email"), lead.email);
  }
  await update("Replied");
  assert.equal((await newLeads()).includes(newer.id), false);
  await update("Site Visit");
  await update("Pilot", machine.id);
  await update("Pilot");
  await update("Pilot", machine.id);
  await update("Archived");
  assert.equal((await newer.get()).get("linked_machine_id"), null);
  assert.ok((await machine.get()).updateTime?.isEqual(machineBefore.updateTime!));
});
