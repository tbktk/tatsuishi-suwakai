"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  type CommunityEvent,
  eventDateLabel,
  eventIncludesDate,
  eventStatus,
  events,
  eventTimeLabel,
  jstDateKey,
  upcomingEvents,
} from "@/lib/events";

function useCurrentTime() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    const timer = window.setInterval(update, 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

function EventCard({ event, now }: { event: CommunityEvent; now: number }) {
  const status = eventStatus(event, now);
  const time = eventTimeLabel(event);
  return (
    <article
      id={event.id}
      className="rounded-2xl border border-[#dce4e7] bg-white p-5 sm:p-7"
    >
      <div className="flex flex-wrap items-center gap-3">
        <time
          dateTime={event.startDate}
          className="text-sm font-bold text-[#244f60]"
        >
          {eventDateLabel(event)}
        </time>
        <span
          className={`rounded-full px-3 py-1 text-xs font-bold ${
            status === "終了"
              ? "bg-[#e8ebec] text-[#51616a]"
              : "bg-[#dce7e9] text-[#244f60]"
          }`}
        >
          {status}
        </span>
      </div>
      <h3 className="mt-3 text-xl font-black">{event.name}</h3>
      {(time || event.location || event.notes) && (
        <dl className="mt-4 space-y-2 text-sm leading-6 text-[#44535b]">
          {time && (
            <div className="flex gap-4">
              <dt className="shrink-0 font-bold">時間</dt>
              <dd>{time}</dd>
            </div>
          )}
          {event.location && (
            <div className="flex gap-4">
              <dt className="shrink-0 font-bold">場所</dt>
              <dd>{event.location}</dd>
            </div>
          )}
          {event.notes && (
            <div className="flex gap-4">
              <dt className="shrink-0 font-bold">案内</dt>
              <dd className="whitespace-pre-line">{event.notes}</dd>
            </div>
          )}
        </dl>
      )}
      {event.attendanceEnabled && status !== "終了" && (
        <Link
          href={`/events/attendance/${event.id}/`}
          className="mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-[#244f60] px-4 py-3 font-bold text-white sm:w-auto"
        >
          出欠を回答する
        </Link>
      )}
    </article>
  );
}

export function UpcomingEvents() {
  const now = useCurrentTime();
  const upcoming = now === null ? [] : upcomingEvents(now).slice(0, 3);
  return (
    <section className="mx-auto max-w-6xl px-5 pt-14 sm:px-10 sm:pt-20">
      <p className="text-xs font-black tracking-[0.2em] text-[#497282]">
        UPCOMING EVENTS
      </p>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <h2 className="font-[family-name:var(--font-zen-antique)] text-3xl font-normal sm:text-4xl">
          直近の行事予定
        </h2>
        <Link
          href="/events"
          className="text-sm font-bold text-[#244f60] underline underline-offset-4"
        >
          行事カレンダーを見る ↗
        </Link>
      </div>
      <div className="mt-7 grid gap-4 md:grid-cols-2">
        {now === null ? (
          <p className="text-sm text-[#51616a]">行事予定を確認しています。</p>
        ) : upcoming.length ? (
          upcoming.map((event) => (
            <EventCard key={event.id} event={event} now={now} />
          ))
        ) : (
          <p className="text-sm text-[#51616a]">
            現在、掲載されている開催予定の行事はありません。
          </p>
        )}
      </div>
    </section>
  );
}

const weekdays = ["日", "月", "火", "水", "木", "金", "土"];

export function EventCalendar() {
  const now = useCurrentTime();
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);

  if (now === null) {
    return <p className="mt-8 text-[#51616a]">行事を確認しています。</p>;
  }

  const today = jstDateKey(now);
  const currentMonth = today.slice(0, 7);
  const month = selectedMonth ?? currentMonth;
  const [year, monthNumber] = month.split("-").map(Number);
  const firstWeekday = new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const monthEvents = events.filter(
    (event) =>
      event.startDate <= `${month}-${days}` && event.endDate >= `${month}-01`,
  );
  const dayCount = Math.ceil((firstWeekday + days) / 7) * 7;

  function moveMonth(offset: number) {
    const next = new Date(Date.UTC(year, monthNumber - 1 + offset, 1));
    setSelectedMonth(next.toISOString().slice(0, 7));
  }

  return (
    <section className="mt-10" aria-labelledby="calendar-heading">
      <h2 id="calendar-heading" className="text-2xl font-black">
        行事カレンダー
      </h2>
      <div className="mt-5 rounded-2xl border border-[#dce4e7] bg-white p-3 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => moveMonth(-1)}
            className="min-h-11 rounded-full border border-[#dce4e7] px-4 text-sm font-bold text-[#244f60] hover:bg-[#dce7e9]"
            aria-label="前の月"
          >
            ← 前月
          </button>
          <h3 className="text-xl font-black sm:text-2xl" aria-live="polite">
            {year}年{monthNumber}月
          </h3>
          <button
            type="button"
            onClick={() => moveMonth(1)}
            className="min-h-11 rounded-full border border-[#dce4e7] px-4 text-sm font-bold text-[#244f60] hover:bg-[#dce7e9]"
            aria-label="次の月"
          >
            次月 →
          </button>
        </div>
        <div className="mt-2 flex justify-center">
          <button
            type="button"
            onClick={() => setSelectedMonth(null)}
            className="min-h-11 px-4 text-sm font-bold text-[#244f60] underline underline-offset-4"
          >
            今月に戻る
          </button>
        </div>
        <div className="mt-2 grid grid-cols-7 text-center text-xs font-bold text-[#51616a]">
          {weekdays.map((weekday) => (
            <div key={weekday} className="py-2">
              {weekday}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-px overflow-hidden rounded-lg border border-[#dce4e7] bg-[#dce4e7]">
          {Array.from({ length: dayCount }, (_, index) => {
            const day = index - firstWeekday + 1;
            const date = `${month}-${String(day).padStart(2, "0")}`;
            if (day < 1 || day > days) {
              return (
                <div
                  key={date}
                  aria-hidden="true"
                  className="min-h-16 bg-[#f6f7f7] sm:min-h-24"
                />
              );
            }
            const dayEvents = monthEvents.filter((event) =>
              eventIncludesDate(event, date),
            );
            const isToday = date === today;
            const dayContent = (
              <>
                <span
                  className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-sm font-bold ${
                    isToday ? "bg-[#244f60] text-white" : "text-[#142127]"
                  }`}
                >
                  {day}
                </span>
                {dayEvents.length > 0 && (
                  <>
                    <span className="mt-1 block rounded bg-[#dce7e9] px-0.5 py-0.5 text-[10px] font-bold text-[#244f60] sm:hidden">
                      {dayEvents.length}件
                    </span>
                    <span className="mt-1 hidden space-y-1 sm:block">
                      {dayEvents.map((event) => (
                        <span
                          key={event.id}
                          className="block break-words rounded bg-[#dce7e9] px-1 py-1 text-left text-xs font-bold leading-5 text-[#244f60]"
                        >
                          {event.name}
                        </span>
                      ))}
                    </span>
                  </>
                )}
              </>
            );
            return (
              <div
                key={date}
                className="min-h-16 min-w-0 bg-white text-center sm:min-h-24"
              >
                {dayEvents.length ? (
                  <a
                    href={`#${dayEvents[0].id}`}
                    aria-label={`${monthNumber}月${day}日 ${dayEvents.map((event) => event.name).join("、")}`}
                    aria-current={isToday ? "date" : undefined}
                    className="block h-full min-h-16 p-1 hover:bg-[#f0f5f6] sm:min-h-24 sm:p-2"
                  >
                    {dayContent}
                  </a>
                ) : (
                  <div
                    className="p-1 sm:p-2"
                    aria-current={isToday ? "date" : undefined}
                  >
                    {dayContent}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-xs leading-6 text-[#51616a]">
          行事のある日を選ぶと、下の行事一覧に移動します。
        </p>
      </div>

      <h2 className="mt-10 text-2xl font-black">
        {year}年{monthNumber}月の行事一覧
      </h2>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {monthEvents.length ? (
          monthEvents.map((event) => (
            <EventCard key={event.id} event={event} now={now} />
          ))
        ) : (
          <p className="text-[#51616a]">この月の掲載行事はありません。</p>
        )}
      </div>
    </section>
  );
}
