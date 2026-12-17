import Link from "next/link";

export function DashboardHeader({ active }: { active: "Fleet" | "Leads" }) {
  return (
    <header className="mb-7 flex flex-wrap items-center justify-between gap-5">
      <div>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">SellMate Dashboard</h1>
        <p className="mt-2 text-gray-600">
          {active === "Fleet" ? "Fleet-wide machine operations and performance." : "Rental inquiries and placement follow-up."}
        </p>
      </div>
      <nav aria-label="Dashboard" className="flex rounded-lg border border-gray-200 bg-white p-1 shadow-sm">
        {(["Fleet", "Leads"] as const).map((name) => (
          <Link key={name} href={name === "Fleet" ? "/" : "/leads"} prefetch={false}
            aria-current={active === name ? "page" : undefined}
            className={`rounded-md px-5 py-2 text-sm font-semibold ${active === name
              ? "bg-gray-900 text-white" : "text-gray-600 hover:bg-gray-100"}`}>
            {name}
          </Link>
        ))}
      </nav>
    </header>
  );
}
