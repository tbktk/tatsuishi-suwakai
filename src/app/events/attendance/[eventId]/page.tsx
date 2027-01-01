import { notFound } from "next/navigation";
import { events } from "@/lib/events";
import AttendanceForm from "./attendance-form";

export function generateStaticParams() {
  return events
    .filter((event) => event.attendanceEnabled)
    .map((event) => ({ eventId: event.id }));
}

export default async function AttendancePage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  const event = events.find(
    (item) => item.id === eventId && item.attendanceEnabled,
  );
  if (!event) notFound();
  return <AttendanceForm event={event} />;
}
