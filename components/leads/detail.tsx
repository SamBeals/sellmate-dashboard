import { useState, type FormEvent } from "react";
import { concepts, statuses, type Lead, type Status } from "@/lib/leads/model";
import { Badge, card, smallButton, submitted } from "./shared";

type Props = { lead: Lead; onSave: (updated: Lead) => void; onDenied: () => void };
const input = "mt-2 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-base font-normal text-gray-900";

export function Detail({ lead, onSave, onDenied }: Props) {
  const [status, setStatus] = useState(lead.status);
  const [machine, setMachine] = useState(lead.linked_machine_id ?? "");
  const [copy, setCopy] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const link = status === "Pilot" ? machine.trim() || null : null;
  const changed = status !== lead.status || link !== lead.linked_machine_id;

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(lead.email);
      setCopy("Email copied");
    } catch {
      setCopy("Select the address to copy it manually.");
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch("/api/leads/" + lead.id, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, linked_machine_id: link }),
        signal: AbortSignal.timeout(15000),
      });
      if (response.status === 401 || response.status === 403) return onDenied();
      const result = await response.json();
      if (response.status === 400) return setError(result.error);
      if (!response.ok) throw new Error();
      onSave(result);
      setMachine(result.linked_machine_id ?? "");
      setStatus(result.status);
      setMessage("Changes saved");
    } catch {
      setError("Could not confirm the update. Refresh to check the saved status.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <article className="space-y-5 [overflow-wrap:anywhere]">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 className="text-3xl font-bold tracking-tight">{lead.business_or_venue}</h2>
        <Badge status={lead.status} />
        <p className="w-full text-sm text-gray-600">{lead.city} · {concepts[lead.concept]} · Submitted {submitted(lead.created_at, true)}</p>
      </header>
      <div className="grid items-start gap-5 md:grid-cols-[minmax(0,1fr)_20rem]">
        <section className={card}>
          <div className="border-b border-gray-200 p-5 sm:p-6">
            <h3 className="text-xs font-semibold tracking-wide text-gray-500 uppercase">Contact</h3>
            <p className="mt-2 text-lg font-semibold">{lead.contact_name}</p>
            <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
              <span className="min-w-0 select-all">{lead.email}</span>
              <button className={smallButton} onClick={copyEmail}>Copy email</button>
            </div>
            {copy && <p role="status" className="mt-2 text-sm text-blue-700">{copy}</p>}
          </div>
          <dl className="space-y-5 p-5 sm:p-6">
            {[
              ["Intended products", lead.intended_products], ["Timeline", lead.timeline],
              ["Notes", lead.notes], ["Source", lead.source],
            ].map(([name, value]) => value && (
              <div key={name}>
                <dt className="text-xs font-semibold tracking-wide text-gray-500 uppercase">{name}</dt>
                <dd className="mt-1.5 whitespace-pre-wrap text-gray-800">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
        <form onSubmit={save} className={`${card} p-5 sm:p-6`}
          onChange={() => { setError(""); setMessage(""); }}>
          <h3 className="text-lg font-semibold">Follow-up</h3>
          <fieldset disabled={saving} className="mt-5 min-w-0 space-y-4">
            <label className="block text-sm font-semibold">Status
              <select value={status} className={input} onChange={(e) => setStatus(e.target.value as Status)}>
                {statuses.map((option) => <option key={option}>{option}</option>)}
              </select>
            </label>
            {status === "Pilot" && (
              <div>
                <label className="block text-sm font-semibold">Machine ID (optional)
                  <input className={input} maxLength={128} placeholder="Existing machine ID"
                    value={machine} onChange={(e) => setMachine(e.target.value)} />
                </label>
                {machine && <button className="mt-2 cursor-pointer text-sm font-semibold text-blue-700" type="button"
                  onClick={() => { setMachine(""); setError(""); setMessage(""); }}>Remove link</button>}
              </div>
            )}
            {lead.linked_machine_id && !link && <p className="text-sm text-gray-600">Saving will unlink {lead.linked_machine_id} from this lead.</p>}
            <button disabled={!changed || saving}
              className="w-full cursor-pointer rounded-lg bg-blue-700 px-3 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-default disabled:bg-gray-100 disabled:text-gray-500">
              {saving ? "Saving…" : "Save changes"}
            </button>
          </fieldset>
          {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
          {message && <p role="status" className="mt-3 text-sm font-medium text-emerald-700">{message}</p>}
          {lead.updated_at && <p className="mt-3 text-xs text-gray-500">Updated {submitted(lead.updated_at, true)}</p>}
        </form>
      </div>
    </article>
  );
}
