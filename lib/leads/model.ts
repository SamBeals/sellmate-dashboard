export const statuses = ["New", "Replied", "Site Visit", "Pilot", "Archived"] as const;
export type Status = (typeof statuses)[number];

export const concepts = {
  "pick-pocket": "Pick Pocket",
  "boba-nail-co": "Boba Nail Co.",
  "little-tokyo": "Little Tokyo",
  unselected: "Unselected",
} as const;

export type LeadRow = {
  id: string;
  business_or_venue: string;
  city: string;
  concept: keyof typeof concepts;
  created_at: string;
  status: Status;
};

export type Lead = LeadRow & {
  contact_name: string;
  email: string;
  intended_products: string;
  timeline: string;
  notes: string;
  source: string;
  updated_at: string | null;
  linked_machine_id: string | null;
};

export type LeadPage = { leads: LeadRow[]; next: string | null };

export function isStatus(value: unknown): value is Status {
  return statuses.some((status) => status === value);
}

export function isLeadId(id: string) {
  return /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id);
}

// A status change never writes the machine or accepts any fields from intake.
export function parseUpdate(input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  if (Object.keys(input).some((k) => k !== "status" && k !== "linked_machine_id")) return null;
  const { status, linked_machine_id: machine } = input as Record<string, unknown>;
  if (!isStatus(status)) return null;
  if (machine != null && (
    status !== "Pilot" || typeof machine !== "string" ||
    !/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,127}$/.test(machine)
  )) return null;
  return { status, linked_machine_id: machine ?? null };
}
