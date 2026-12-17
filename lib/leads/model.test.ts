import assert from "node:assert/strict";
import test from "node:test";
import { isLeadId, parseUpdate, statuses } from "./model";

test("only intake UUIDv4 document IDs are accepted", () => {
  assert.ok(isLeadId("56c70cf3-840d-43cd-9cae-414b1289ea1a"));
  for (const id of ["", "machines/demo", "../lead", "56c70cf3-840d-13cd-9cae-414b1289ea1a"]) {
    assert.equal(isLeadId(id), false);
  }
});

test("all five manual statuses work without a machine", () => {
  assert.deepEqual(statuses, ["New", "Replied", "Site Visit", "Pilot", "Archived"]);
  for (const status of statuses) {
    assert.deepEqual(parseUpdate({ status }), { status, linked_machine_id: null });
  }
});

test("a Pilot link must be an optional single-segment machine ID", () => {
  const pilot = { status: "Pilot", linked_machine_id: "demo_017" };
  assert.deepEqual(parseUpdate(pilot), pilot);
  for (const value of [true, 1, "", "  ", ".","..", "machines/demo", "x/y/z", "a".repeat(129)]) {
    assert.equal(parseUpdate({ ...pilot, linked_machine_id: value }), null);
  }
  assert.equal(parseUpdate({ ...pilot, status: "Archived" }), null);
});

test("updates cannot change customer data or supply server fields", () => {
  for (const value of [null, [], {}, { status: "new" }, { status: ["New"] }, { status: "Won" }]) {
    assert.equal(parseUpdate(value), null);
  }
  for (const field of ["email", "notes", "created_at", "updated_at", "payload_sha256", "role"]) {
    assert.equal(parseUpdate({ status: "Pilot", [field]: "extra" }), null);
  }
});
