"use client";

import { useState } from "react";
import { ArrowUpFilled } from "@/components/icons";

/** Price of one move up, in dollars (CAD). */
export const MOVE_UP_PRICE = 1;

/**
 * The inside of the sheet for moving your own song up the queue: what happens, then one action.
 * Signed in with today's free move up left: "Move up (free)". Otherwise: pay $1 through Stripe.
 * Not signed in: a card that offers 1 free move up a day with a free account.
 */
export function MoveUpSheet({ title, signedIn, freeLeft, onMove, onPay, onSignUp }: { title: string; signedIn: boolean; freeLeft: number | null; onMove: () => Promise<void>; onPay: () => Promise<void>; onSignUp: () => void }) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const free = signedIn && (freeLeft ?? 0) > 0;
  async function go(event: React.MouseEvent<HTMLButtonElement>) {
    if (busy) return;
    const dialog = event.currentTarget.closest("dialog");
    setBusy(true);
    setStatus("");
    try {
      if (free) {
        await onMove();
        dialog?.close();
      } else await onPay();
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "That didn't work. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-[20px] leading-[26px] font-semibold text-ink">Move your song up</p>
        <p className="mt-1 truncate text-[14px] leading-5 text-muted">{title}</p>
      </div>
      <div className="kp-card flex flex-col gap-2">
        <p className="text-[14px] leading-5 text-ink">Your song moves ahead of every song that wasn&rsquo;t moved up, so it plays sooner.</p>
        <p className="text-[13px] leading-[18px] text-muted">One move up per song. You&rsquo;re only charged once your song plays. If it doesn&rsquo;t, the hold is dropped.</p>
        <div className="mt-1 flex items-center justify-between border-t border-line pt-3">
          <span className="text-[14px] leading-5 font-semibold text-ink">{free ? "Today" : "Total"}</span>
          <span className="text-[17px] leading-6 font-semibold text-ink tabular-nums">{free ? "Free" : `$${MOVE_UP_PRICE}.00 CAD`}</span>
        </div>
      </div>
      {signedIn && <p className="kp-help m-0!">{free ? "1 free move up left today." : "Today's free move up is used. This one is $1."}</p>}
      <button type="button" disabled={busy} onClick={(e) => void go(e)} className="b primary big w-full gap-2">
        <ArrowUpFilled className="size-5" />
        {free ? "Move up (free)" : `Pay $${MOVE_UP_PRICE} with Stripe`}
      </button>
      <p role="status" className="text-[13px] text-muted empty:hidden">{status}</p>
      {!signedIn && (
        <div className="kp-card flex flex-col gap-3">
          <div>
            <p className="text-[15px] leading-5 font-semibold text-ink">Get 1 free move up a day</p>
            <p className="mt-0.5 text-[14px] leading-5 text-muted">Sign up free: no ads, 1 free move up and 1 free voice message every day.</p>
          </div>
          <button type="button" onClick={onSignUp} className="b secondary w-full cursor-pointer">
            Sign up with Google
          </button>
        </div>
      )}
    </div>
  );
}
