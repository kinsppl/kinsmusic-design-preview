"use client";

import { UserRound } from "lucide-react"; // no design-system icon for a person yet
import { BottomSheetTile } from "@/components/music/bottom-sheet";
import { liveConfigured, useGuestAccount } from "@/components/music/live-api";
import { RingButton } from "@/components/music/ring-button";
import { cn } from "@/lib/format";
import type { ReactNode } from "react";

/*
 * The top bar from kinsppl.com, copied as it is: the round K button (the wordmark pill on
 * phones), the section tabs in the middle, and the round Store button with Get started on
 * the right. Kinsmusic is a Kinsppl product, so it wears the same bar.
 */

const SITE = "https://kinsppl.com/";

/** The raised round button in the page colour (the K and Store buttons on kinsppl.com). */
const LOGO = "bg-[var(--color-app)] border border-black/[0.04] shadow-[4px_4px_8px_rgb(0_0_0/0.10),-4px_-4px_8px_rgb(255_255_255/0.90)]";
const GLASS =
  "liquid-glass shadow-[0_4px_14px_-4px_rgb(0_0_0/0.2),0_1px_4px_rgb(0_0_0/0.06),inset_0_1px_1px_rgb(255_255_255/0.95),inset_0_-1px_1px_rgb(255_255_255/0.45),inset_0_0_0_0.5px_rgb(0_0_0/0.05)]";

function StoreIcon({ className }: { className?: string }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M3 9l1.5-5h15L21 9" />
      <path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" />
      <path d="M5 11.5V20h14v-8.5" />
      <path d="M10 20v-5h4v5" />
    </svg>
  );
}

/** Get started for guests (opens Google sign-up), or their profile circle once signed in. */
function Account() {
  const { token, signIn, signOut } = useGuestAccount();
  if (!liveConfigured) return <RingButton>Get started</RingButton>;
  if (!token) return <RingButton onClick={signIn}>Get started</RingButton>;
  return (
    <BottomSheetTile
      label="Your account"
      className={cn(LOGO, "grid size-12 shrink-0 cursor-pointer place-items-center rounded-full text-black/80 hover:text-black md:size-[60px]")}
      sheet={
        <div className="flex flex-col items-center gap-4 pt-2 text-center">
          <span className={cn(LOGO, "grid size-16 place-items-center rounded-full text-black/80")}>
            <UserRound className="size-8" aria-hidden />
          </span>
          <div>
            <h2 className="text-[22px] leading-7 font-semibold tracking-[-0.02em] text-ink">You&rsquo;re signed in</h2>
            <p className="mt-1 text-[15px] leading-[22px] text-body">No ads, and 1 free voice message and 1 free move up every day.</p>
          </div>
          <button type="button" onClick={signOut} className="b secondary big w-full">
            Sign out
          </button>
        </div>
      }
    >
      <UserRound className="size-[22px] md:size-[26px]" aria-hidden />
    </BottomSheetTile>
  );
}

export function TopBar({ tabs }: { tabs: ReactNode }) {
  return (
    <header className="sticky top-0 z-30 mx-auto flex w-full max-w-[1080px] items-center gap-2 pt-4 pb-1 max-sm:flex-wrap max-sm:justify-between max-sm:pb-0 sm:grid sm:grid-cols-[1fr_auto_1fr] sm:gap-3 md:pt-7 md:pb-0.5">
      <a href={SITE} aria-label="Kinsppl home" className={cn(LOGO, "grid size-12 shrink-0 place-items-center rounded-full text-black/80 hover:text-black max-sm:hidden sm:justify-self-start md:size-[60px]")}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a tiny static logo */}
        <img src="/music/preview/brand/kinsppl-k-navy.png" alt="" aria-hidden className="size-[22px] translate-x-px object-contain md:size-[26px]" />
      </a>
      <a href={SITE} aria-label="Kinsppl home" className={cn(GLASS, "flex h-12 shrink-0 items-center rounded-full px-5 sm:hidden")}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a tiny static logo */}
        <img src="/music/preview/brand/kinsppl-wordmark-navy.png" alt="Kinsppl" width={77} height={24} className="h-6 w-auto" />
      </a>
      {/* Padding gives the tab bar's shadow room inside the scrolling row; the negative margins keep the layout in place. */}
      <nav aria-label="Sections" className="no-scrollbar pointer-events-none -mx-3 -my-4 flex min-w-0 flex-1 overflow-x-auto px-3 py-4 max-sm:order-1 max-sm:flex-none max-sm:basis-[calc(100%+1.5rem)]">
        {tabs}
      </nav>
      <div className="flex items-center justify-end gap-2">
        <a href={`${SITE}store.html`} aria-label="Store" className={cn(LOGO, "grid size-12 shrink-0 place-items-center rounded-full text-black/80 hover:text-black md:size-[60px]")}>
          <StoreIcon className="size-[22px] md:size-[26px]" />
        </a>
        <Account />
      </div>
    </header>
  );
}
