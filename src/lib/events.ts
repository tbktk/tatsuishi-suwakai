import eventData from "../../public/data/events.json";

export type CommunityEvent = {
  id: string;
  name: string;
  startAt: string;
  endAt: string;
  location: string | null;
  organizer: string;
  notes: string | null;
};

export const events: CommunityEvent[] = [...eventData].sort(
  (a, b) => Date.parse(a.startAt) - Date.parse(b.startAt),
);

export const dateLabel = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "long",
  day: "numeric",
  weekday: "short",
});

export const timeLabel = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  hour: "numeric",
  minute: "2-digit",
  hourCycle: "h23",
});

export function jstDateKey(timestamp: number) {
  return new Date(timestamp + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function eventDateKey(event: CommunityEvent) {
  return jstDateKey(Date.parse(event.startAt));
}

export function eventStatus(event: CommunityEvent, now: number) {
  if (now >= Date.parse(event.endAt)) return "終了";
  if (now >= Date.parse(event.startAt)) return "開催中";
  return "開催予定";
}

export function upcomingEvents(now: number) {
  return events.filter((event) => Date.parse(event.endAt) > now);
}
