import type { Metadata } from "next";
import { DayView } from "@/widgets/day-view/DayView";

// Visitors see members' usernames here; keep them out of search results (docs/adr/0004).
export const metadata: Metadata = { robots: { index: false, follow: true } };

// Reads the session and "today" on every request.
export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { date } = await searchParams;
  return <DayView dateParam={date} />;
}
