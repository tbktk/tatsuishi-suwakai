import eventData from "../../public/data/events.json";

export type CommunityEvent = {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  startTime: string | null;
  endTime: string | null;
  location: string | null;
  notes: string | null;
  attendanceEnabled?: boolean;
};

export const events: CommunityEvent[] = [...eventData].sort(
  (a, b) =>
    a.startDate.localeCompare(b.startDate) ||
    (a.startTime ?? "99:99").localeCompare(b.startTime ?? "99:99"),
);

const dateLabel = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "long",
  day: "numeric",
  weekday: "short",
});

const shortDateLabel = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  month: "long",
  day: "numeric",
  weekday: "short",
});

function dateAtJst(date: string) {
  return new Date(`${date}T00:00:00+09:00`);
}

export function eventDateLabel(event: CommunityEvent) {
  const start = dateLabel.format(dateAtJst(event.startDate));
  if (event.startDate === event.endDate) return start;
  const endFormatter =
    event.startDate.slice(0, 4) === event.endDate.slice(0, 4)
      ? shortDateLabel
      : dateLabel;
  return `${start}〜${endFormatter.format(dateAtJst(event.endDate))}`;
}

export function eventTimeLabel(event: CommunityEvent) {
  const start = event.startTime?.replace(/^0/, "");
  const end = event.endTime?.replace(/^0/, "");
  if (start && end) return `${start}〜${end}`;
  if (start) return `${start}〜`;
  if (end) return `〜${end}`;
  return null;
}

export function jstDateKey(timestamp: number) {
  return new Date(timestamp + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function eventIncludesDate(event: CommunityEvent, date: string) {
  return event.startDate <= date && date <= event.endDate;
}

export function eventStatus(event: CommunityEvent, now: number) {
  const today = jstDateKey(now);
  if (
    today > event.endDate ||
    (event.endTime &&
      now >= Date.parse(`${event.endDate}T${event.endTime}:00+09:00`))
  ) {
    return "終了";
  }
  if (
    today < event.startDate ||
    (event.startTime &&
      now < Date.parse(`${event.startDate}T${event.startTime}:00+09:00`))
  ) {
    return "開催予定";
  }
  if (event.startTime && event.endTime) return "開催中";
  return event.startDate === event.endDate ? "本日" : "開催期間";
}

export function upcomingEvents(now: number) {
  return events.filter((event) => eventStatus(event, now) !== "終了");
}
