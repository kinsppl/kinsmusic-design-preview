"use client";

import { CircleCheck } from "lucide-react"; // no design-system icon for this yet
import { useEffect, useRef, useState } from "react";
import { BottomSheetTile } from "@/components/music/bottom-sheet";
import { guestId, liveConfigured, musicApi, useGuestAccount } from "./live-api";

/** An extra that did not go ahead, so its $1 hold was dropped (or the free one was given back). */
export type Notice = { id: string; kind: "voice" | "move_up"; method: "paid" | "free"; reason: string; seen: boolean; title: string | null };

/** What happened, in plain words. */
export function noticeText(n: Notice) {
  const song = n.title ? `“${n.title}”` : "Your song";
  if (n.reason === "not_approved") return { title: "Your message wasn’t approved", body: `${song} still plays, without the message.` };
  if (n.reason === "removed") return { title: "Your song was removed", body: `${song} was taken out of the queue before it played.` };
  if (n.reason === "expired") return { title: "Your song didn’t play in time", body: `${song} didn’t play within the time we can hold a payment.` };
  return { title: "Your song didn’t play", body: `${song} didn’t get to play.` };
}
export function noticeMoney(n: Notice) {
  if (n.method === "free") return `You get today’s free ${n.kind === "voice" ? "voice message" : "move up"} back.`;
  return "You weren’t charged. The $1 hold on your card is gone.";
}

/** Notices for this phone (and account), checked on load and every 20 seconds while the page is open. */
export function useNotices(onNew?: (fresh: Notice[]) => void) {
  const account = useGuestAccount();
  const [notices, setNotices] = useState<Notice[]>([]);
  // The latest callback, read when new notices arrive (so the loader does not restart).
  const newRef = useRef(onNew);
  useEffect(() => {
    newRef.current = onNew;
  });
  useEffect(() => {
    if (!liveConfigured) return;
    let stop = false;
    const load = () => {
      if (document.hidden) return;
      musicApi("/api/extras/notices", { guest_id: guestId() }, account.token || undefined)
        .then((d) => {
          if (stop) return;
          const list: Notice[] = Array.isArray(d.notices) ? d.notices : [];
          setNotices(list);
          const fresh = list.filter((n) => !n.seen);
          if (fresh.length && newRef.current) {
            newRef.current(fresh);
            // Shown once: tell the server so it is not shown again.
            musicApi("/api/extras/notices/seen", { guest_id: guestId(), ids: fresh.map((n) => n.id) }, account.token || undefined).catch(() => {});
          }
        })
        .catch(() => {});
    };
    load();
    const timer = setInterval(load, 20000);
    window.addEventListener("focus", load);
    return () => {
      stop = true;
      clearInterval(timer);
      window.removeEventListener("focus", load);
    };
  }, [account.token]);
  async function markSeen(ids: string[]) {
    setNotices((list) => list.map((n) => (ids.includes(n.id) ? { ...n, seen: true } : n)));
    try {
      await musicApi("/api/extras/notices/seen", { guest_id: guestId(), ids }, account.token || undefined);
    } catch {}
  }
  return { notices, markSeen };
}

/**
 * Slides up a sheet the moment a paid extra doesn't go ahead (or the next time the page opens):
 * what happened, and that the guest wasn't charged. Shown once per notice.
 */
export function ExtrasNoticeSheet() {
  const opener = useRef<HTMLButtonElement>(null);
  const [shown, setShown] = useState<Notice[]>([]);
  const showing = useRef(false);
  useNotices((fresh) => {
    if (showing.current) return;
    showing.current = true;
    setShown(fresh);
    requestAnimationFrame(() => opener.current?.click());
  });
  if (!liveConfigured) return null;
  return (
    <BottomSheetTile
      triggerRef={opener}
      label="What happened to your song"
      className="hidden"
      sheet={
        <div className="flex flex-col gap-4">
          {shown.map((n) => {
            const t = noticeText(n);
            return (
              <div key={n.id} className="flex flex-col gap-3">
                <div className="flex items-start gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-ok-soft text-ok">
                    <CircleCheck className="size-6" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[20px] leading-[26px] font-semibold text-ink">{t.title}</p>
                    <p className="mt-1 text-[14px] leading-5 text-muted">{t.body}</p>
                  </div>
                </div>
                <div className="kp-card">
                  <p className="text-[15px] leading-5 font-semibold text-ink">{noticeMoney(n)}</p>
                </div>
              </div>
            );
          })}
          <button
            type="button"
            onClick={(e) => {
              showing.current = false;
              e.currentTarget.closest("dialog")?.close();
            }}
            className="b primary big w-full"
          >
            Got it
          </button>
        </div>
      }
    >
      What happened to your song
    </BottomSheetTile>
  );
}
