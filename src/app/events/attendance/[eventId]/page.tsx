import { notFound } from "next/navigation";
import { events } from "@/lib/events";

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
  if (!events.some((event) => event.id === eventId && event.attendanceEnabled))
    notFound();
  return (
    <main className="mx-auto max-w-xl px-5 py-12">
      <h1 className="text-2xl font-bold">行事の出欠回答</h1>
      <p className="mt-4">
        出欠回答には会員専用ポータル、またはLINEで案内された回答リンクをご利用ください。
      </p>
      <a
        className="mt-6 inline-block font-bold underline"
        href="https://windshift.jp/suwakai/login"
      >
        会員専用ポータルへ
      </a>
    </main>
  );
}
