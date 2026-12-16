"use client";

import { flushSync } from "react-dom";
import { useTabs } from "@/components/music/tabs-context";

/**
 * The banner at the very top of the page. Its pill button opens the tab named
 * by `opens`, then glides down to the element with the id `scrollTo`.
 */
export function NoiseBanner({ text, button, opens, scrollTo }: { text: string; button: string; opens: string; scrollTo?: string }) {
  const { setActive } = useTabs();
  return (
    <div className="bg-accent-soft px-4 py-1.5 md:px-6">
    <div className="mx-auto flex w-full max-w-[430px] items-center justify-between gap-3 md:max-w-[1080px]">
      <p className="min-w-0 text-[14px] leading-5 font-semibold text-ink">{text}</p>
      <button
        type="button"
        onClick={() => {
          // Show the tab first (so the element is on the page), then glide to the card.
          flushSync(() => setActive(opens));
          if (!scrollTo) return;
          const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          document.getElementById(scrollTo)?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
        }}
        className="b secondary compact shrink-0 cursor-pointer whitespace-nowrap h-8! min-h-8! px-3! text-[13px]!"
      >
        {button}
      </button>
    </div>
    </div>
  );
}
