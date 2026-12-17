import { DashboardHeader } from "@/components/dashboard-header";

export const metadata = { title: "Leads | SellMate Dashboard", robots: { index: false } };

export default function LeadsLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-gray-100 px-4 py-8 text-gray-900 sm:px-8">
      <div className="mx-auto max-w-5xl">
        <DashboardHeader active="Leads" />
        {children}
      </div>
    </main>
  );
}
