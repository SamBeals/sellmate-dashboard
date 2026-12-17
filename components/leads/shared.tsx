import type { Status } from "@/lib/leads/model";

const colors: Record<Status, string> = {
  New: "bg-blue-50 text-blue-700 ring-blue-200",
  Replied: "bg-violet-50 text-violet-700 ring-violet-200",
  "Site Visit": "bg-amber-50 text-amber-800 ring-amber-200",
  Pilot: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  Archived: "bg-gray-100 text-gray-600 ring-gray-200",
};

export function Badge({ status }: { status: Status }) {
  return (
    <span className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ring-1 ring-inset ${colors[status]}`}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />{status}
    </span>
  );
}

export function submitted(iso: string, withTime = false) {
  return new Date(iso).toLocaleString("en-US", {
    dateStyle: "medium", timeStyle: withTime ? "short" : undefined,
  });
}

export function filterQuery(status?: Status) {
  return status ? "?status=" + encodeURIComponent(status) : "";
}

export const card = "rounded-xl border border-gray-200 bg-white shadow-sm";
export const smallButton = "cursor-pointer rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-700 shadow-xs hover:bg-gray-50 disabled:opacity-50";
