import { notFound } from "next/navigation";
import { LeadScreen } from "@/components/leads/screen";
import { isLeadId, isStatus } from "@/lib/leads/model";

export default async function LeadPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ status?: string }>;
}) {
  const { id } = await params;
  const { status } = await searchParams;
  if (!isLeadId(id)) notFound();
  return <LeadScreen key={id} id={id} filter={isStatus(status) ? status : undefined} />;
}
