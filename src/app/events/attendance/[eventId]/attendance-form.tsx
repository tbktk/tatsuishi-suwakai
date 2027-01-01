"use client";

import Link from "next/link";
import { type FormEvent, useRef, useState } from "react";
import {
  type CommunityEvent,
  eventDateLabel,
  eventTimeLabel,
} from "@/lib/events";

const groups = [1, 2, 3, 5, 6];
const inputClass =
  "mt-2 w-full rounded-xl border border-[#9eb0b7] bg-white px-4 py-3 text-base text-[#142127] focus:ring-2 focus:ring-[#497282]";
const apiBase =
  process.env.NEXT_PUBLIC_WINDSHIFT_API_BASE_URL ?? "https://windshift.jp";

export default function AttendanceForm({ event }: { event: CommunityEvent }) {
  const [status, setStatus] = useState<
    "idle" | "sending" | "success" | "error"
  >("idle");
  const [message, setMessage] = useState("");
  const token = useRef<string | null>(null);
  const startedAt = useRef(Date.now());
  const pending = useRef(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending.current) return;
    const form = new FormData(e.currentTarget);
    const familyName = String(form.get("familyName") ?? "").trim();
    const givenName = String(form.get("givenName") ?? "").trim();
    if (!familyName || !givenName) {
      setMessage("姓と名を入力してください。");
      setStatus("error");
      return;
    }
    pending.current = true;
    setStatus("sending");
    try {
      token.current ??= crypto.randomUUID();
      const response = await fetch(`${apiBase}/api/suwakai/attendance`, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=UTF-8" },
        body: JSON.stringify({
          eventId: event.id,
          groupNumber: Number(form.get("groupNumber")),
          familyName,
          givenName,
          attendance: form.get("attendance"),
          submissionToken: token.current,
          website: form.get("website"),
          startedAt: startedAt.current,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.ok)
        throw new Error(result.message ?? "送信できませんでした。");
      setStatus("success");
    } catch (error) {
      setMessage(
        error instanceof Error && !(error instanceof TypeError)
          ? error.message
          : "送信できませんでした。時間をおいて再度お試しください。",
      );
      setStatus("error");
    } finally {
      pending.current = false;
    }
  }
  return (
    <main className="min-h-screen bg-[#f6f7f7] px-4 py-8 text-[#142127] sm:py-14">
      <div className="mx-auto max-w-lg">
        <Link
          href="/events/"
          className="text-sm font-bold text-[#244f60] underline underline-offset-4"
        >
          ← 行事カレンダーへ
        </Link>
        <section className="mt-5 rounded-2xl border border-[#dce4e7] bg-white p-6 sm:p-9">
          <p className="text-xs font-bold tracking-widest text-[#497282]">
            立石諏訪会
          </p>
          <h1 className="mt-2 text-3xl font-black">出欠回答</h1>
          <h2 className="mt-5 text-xl font-black">{event.name}</h2>
          <p className="mt-1 text-[#51616a]">
            {eventDateLabel(event)} {eventTimeLabel(event)}
          </p>
          {status === "success" ? (
            <div role="status" className="mt-6 rounded-xl bg-[#dce7e9] p-5">
              <p className="text-lg font-bold">出欠回答を受け付けました。</p>
              <p className="mt-2">
                ご協力ありがとうございます。回答の変更は役員へご連絡ください。
              </p>
              <Link
                href="/events/"
                className="mt-4 inline-block font-bold text-[#244f60] underline"
              >
                行事一覧へ戻る
              </Link>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-7 space-y-5">
              <p className="text-sm text-[#51616a]">
                すべての項目を入力してください。
              </p>
              <div>
                <label htmlFor="groupNumber" className="font-bold">
                  班番号
                </label>
                <select
                  id="groupNumber"
                  name="groupNumber"
                  required
                  defaultValue=""
                  className={inputClass}
                >
                  <option value="" disabled>
                    班を選択してください
                  </option>
                  {groups.map((group) => (
                    <option key={group} value={group}>
                      {group}班
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="familyName" className="font-bold">
                  姓
                </label>
                <input
                  id="familyName"
                  name="familyName"
                  autoComplete="family-name"
                  required
                  maxLength={60}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="givenName" className="font-bold">
                  名
                </label>
                <input
                  id="givenName"
                  name="givenName"
                  autoComplete="given-name"
                  required
                  maxLength={60}
                  className={inputClass}
                />
              </div>
              <fieldset>
                <legend className="font-bold">出欠</legend>
                <div className="mt-2 grid grid-cols-2 gap-3">
                  {[
                    { value: "attend", label: "参加" },
                    { value: "absent", label: "欠席" },
                  ].map((option) => (
                    <label
                      key={option.value}
                      className="flex min-h-14 items-center justify-center gap-2 rounded-xl border border-[#9eb0b7] has-[:checked]:border-[#244f60] has-[:checked]:bg-[#dce7e9]"
                    >
                      <input
                        type="radio"
                        name="attendance"
                        value={option.value}
                        required
                      />
                      {option.label}
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="hidden" aria-hidden="true">
                <label htmlFor="website">Website</label>
                <input
                  id="website"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                />
              </div>
              <p className="rounded-xl bg-[#f6f7f7] p-3 text-sm text-[#51616a]">
                入力された情報は行事の出欠確認に使用し、役員のみが確認します。回答の変更は役員へご連絡ください。
              </p>
              {status === "error" && (
                <p
                  role="alert"
                  className="rounded-xl bg-red-50 p-3 text-red-800"
                >
                  {message}
                </p>
              )}
              <button
                type="submit"
                disabled={status === "sending"}
                className="min-h-14 w-full rounded-xl bg-[#244f60] px-5 py-3 text-lg font-bold text-white disabled:opacity-60"
              >
                {status === "sending" ? "送信中…" : "回答を送信する"}
              </button>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}
