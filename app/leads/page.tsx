import { LeadScreen } from "@/components/leads/screen";
import { isStatus } from "@/lib/leads/model";

export default async function LeadsPage({ searchParams }: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;
  const filter = isStatus(status) ? status : undefined;
  return <LeadScreen key={filter ?? "all"} filter={filter} />;
}
