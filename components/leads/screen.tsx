"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { concepts, statuses, type Lead, type LeadPage, type LeadRow, type Status } from "@/lib/leads/model";
import { Detail } from "./detail";
import { Badge, card, filterQuery, smallButton, submitted } from "./shared";
import { SignIn } from "./sign-in";

type Result = Lead | LeadPage | "login" | "missing" | "error" | null;

export function LeadScreen({ id, filter }: { id?: string; filter?: Status }) {
  const [data, setData] = useState<Result>(null);
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState("");
  const [loadingMore, setLoadingMore] = useState(false);
  const url = "/api/leads" + (id ? "/" + id : filterQuery(filter));

  function reload() {
    setData(null);
    setNotice("");
    setAttempt((value) => value + 1);
  }

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(15000) });
        const result = res.ok ? await res.json()
          : res.status === 401 || res.status === 403 ? "login"
          : res.status === 404 ? "missing" : "error";
        if (active) setData(result);
      } catch {
        if (active) setData("error");
      }
    }
    void load();
    return () => { active = false; };
  }, [url, attempt]);

  async function more(page: LeadPage) {
    setLoadingMore(true);
    setNotice("");
    try {
      const res = await fetch(url + (filter ? "&" : "?") + "after=" + page.next, {
        cache: "no-store", signal: AbortSignal.timeout(15000),
      });
      if (res.status === 401 || res.status === 403) return setData("login");
      if (!res.ok) throw new Error();
      const following: LeadPage = await res.json();
      setData((current) => current === page
        ? { leads: [...page.leads, ...following.leads], next: following.next } : current);
    } catch {
      setNotice("Could not load older leads. Try again.");
    } finally {
      setLoadingMore(false);
    }
  }

  async function logout() {
    try {
      const res = await fetch("/api/leads/session", { method: "DELETE" });
      if (!res.ok) throw new Error();
      window.location.replace("/leads");
    } catch {
      setNotice("Sign-out failed. Please try again.");
    }
  }

  if (data === "login") return <SignIn onSuccess={reload} />;
  if (!data) return <div role="status" className={`${card} p-10 text-center text-gray-600`}>{id ? "Loading lead…" : "Loading leads…"}</div>;
  if (data === "error" || data === "missing") return (
    <div role="alert" className={`${card} space-y-4 p-10 text-center`}>
      <h2 className="text-lg font-semibold text-red-700">{data === "missing" ? "Lead not found" : "Unable to load leads"}</h2>
      {data === "missing" ? <Link className="text-blue-700" href="/leads">Back to leads</Link>
        : <button className={smallButton} onClick={reload}>Try again</button>}
    </div>
  );

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3">
        {id ? (
          <Link href={"/leads" + filterQuery(filter)} className="text-sm font-semibold text-blue-700 hover:underline">
            ← Back to leads
          </Link>
        ) : <h2 className="text-2xl font-bold tracking-tight">Leads</h2>}
        <div className="flex items-center gap-4">
          {!id && <button className={smallButton} onClick={reload} disabled={loadingMore}>Refresh</button>}
          <button className="cursor-pointer py-2 text-sm font-semibold text-gray-600 hover:text-gray-950" onClick={logout}>Sign out</button>
        </div>
      </div>
      {notice && <p className="mb-3 text-sm text-red-700" role="alert">{notice}</p>}
      {"leads" in data ? (
        <section className={`${card} overflow-hidden`}>
          <nav aria-label="Filter by status" className="flex flex-wrap items-center gap-1 border-b border-gray-200 p-3 sm:px-5 sm:py-4">
            {([undefined, ...statuses] as const).map((status) => (
              <Link key={status ?? "all"} href={"/leads" + filterQuery(status)} prefetch={false}
                aria-current={filter === status ? "page" : undefined}
                className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${filter === status
                  ? "bg-blue-50 text-blue-700" : "text-gray-600 hover:bg-gray-100"}`}>
                {status ?? "All leads"}
              </Link>
            ))}
            <span className="ml-auto hidden text-xs font-medium text-gray-500 lg:inline">Newest first ↓</span>
          </nav>
          {data.leads.length === 0 ? (
            <div className="px-6 py-16 text-center" role="status">
              <p className="font-semibold">{filter ? "No matching leads" : "No rental inquiries yet"}</p>
              {filter ? <Link href="/leads" className="mt-2 inline-block text-sm text-blue-700 hover:underline">Show all leads</Link>
                : <p className="mt-2 text-sm text-gray-500">New website inquiries will appear here.</p>}
            </div>
          ) : <Rows rows={data.leads} filter={filter} />}
          {data.next && <div className="border-t border-gray-200 p-4 text-center">
            <button disabled={loadingMore} onClick={() => more(data)} className={smallButton}>
              {loadingMore ? "Loading…" : "Load older leads"}
            </button>
          </div>}
        </section>
      ) : <Detail lead={data} onSave={setData} onDenied={() => setData("login")} />}
    </>
  );
}

const grid = "md:grid-cols-[minmax(0,2fr)_1fr_1.1fr_1fr_6rem_1rem] md:items-center md:gap-4";
const avatar = ["bg-blue-50 text-blue-800", "bg-emerald-50 text-emerald-800", "bg-violet-50 text-violet-800", "bg-orange-50 text-orange-800"];

function Rows({ rows, filter }: { rows: LeadRow[]; filter?: Status }) {
  return (
    <>
      <div aria-hidden className={`hidden bg-gray-50 px-6 py-3 text-xs font-semibold tracking-wide text-gray-500 uppercase md:grid ${grid}`}>
        <span>Business or venue</span><span>City</span><span>Concept</span><span>Submitted</span><span>Status</span>
      </div>
      <ul className="divide-y divide-gray-100">
        {rows.map((lead) => (
          <li key={lead.id}>
            <Link href={"/leads/" + lead.id + filterQuery(filter)} prefetch={false}
              className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 px-4 py-4 text-sm transition hover:bg-blue-50/60 focus-visible:outline-offset-[-2px] md:px-6 md:py-5 ${grid}`}>
              <span className="flex min-w-0 items-center gap-3 font-semibold text-gray-900">
                <span aria-hidden className={`hidden size-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold md:flex ${avatar[lead.business_or_venue.charCodeAt(0) % 4]}`}>
                  {lead.business_or_venue.split(/\s+/).slice(0, 2).map(word => [...word][0]).join("").toUpperCase()}
                </span>
                <span className="[overflow-wrap:anywhere]">{lead.business_or_venue}</span>
              </span>
              <span className="text-gray-600 [overflow-wrap:anywhere]">{lead.city}</span>
              <span className="col-start-1 text-gray-600 md:col-auto">{concepts[lead.concept]}</span>
              <time dateTime={lead.created_at} className="col-start-2 row-start-3 text-right text-xs whitespace-nowrap text-gray-500 md:col-auto md:row-auto md:text-left md:text-sm">{submitted(lead.created_at)}</time>
              <span className="col-start-2 row-start-1 justify-self-end md:col-auto md:row-auto md:justify-self-start"><Badge status={lead.status} /></span>
              <svg aria-hidden viewBox="0 0 20 20" className="hidden size-4 text-gray-400 md:block" fill="none" stroke="currentColor" strokeWidth="2"><path d="m7 4 6 6-6 6" /></svg>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
