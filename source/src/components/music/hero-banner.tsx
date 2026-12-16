"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import { useLiveQueue } from "@/components/music/live-api";
import {
  LiveButton,
  RadioProvider,
  RadioScreen,
  useRadio,
} from "@/components/music/radio";
import { cn } from "@/lib/format";

/*
 * The navy hero banner, one tile. The place name with the Live button under it (tap Live to listen).
 * Before Play, the bunny stands at the bottom of the player space. While playing, the banner is as it
 * was, with the bunny at its original size on the right, and the video fills the player space. The
 * bunny and the video are always fully visible: nothing sits on top of either (YouTube's rule).
 */
export function HeroBanner({
  className,
  venue,
  address,
  children,
}: {
  className?: string;
  venue: string;
  address: string;
  /** Shown only on the preview build (no server). */
  children: ReactNode;
}) {
  return (
    <RadioProvider>
      <Card className={className} venue={venue} address={address}>
        {children}
      </Card>
    </RadioProvider>
  );
}

const NAVY = "bg-[linear-gradient(180deg,#000d33_0%,#000d33_30%,#06081a_100%)]";
const BUNNY_FADE =
  "[mask-image:linear-gradient(to_right,transparent,black_18%),linear-gradient(to_bottom,transparent,black_14%)] [mask-composite:intersect] [-webkit-mask-composite:source-in]";

/** Fades the bunny's own navy into the card on its left, right and top, so no box shows. */
const BUNNY_SOFT =
  "[mask-image:linear-gradient(to_right,transparent,black_20%,black_80%,transparent),linear-gradient(to_bottom,transparent,black_18%)] [mask-composite:intersect] [-webkit-mask-composite:source-in]";

function Bunny({ className }: { className?: string }) {
  return (
    <Image
      src="/music/preview/dj-bunny.webp"
      alt="A white bunny with Kinspeople headphones, DJing"
      width={313}
      height={294}
      unoptimized
      priority
      className={cn("pointer-events-none", className)}
    />
  );
}

function Card({
  className,
  venue,
  address,
  children,
}: {
  className?: string;
  venue: string;
  address: string;
  children: ReactNode;
}) {
  const { available, showVideo } = useRadio();
  const { queue } = useLiveQueue();
  const place = queue?.session.venue || venue;
  // Preview build (no server): the banner as it was, with the song and the sound wave.
  if (!available)
    return (
      <div className={cn(className, "flex items-stretch", NAVY)}>
        <div className="flex min-w-0 flex-1 flex-col justify-between gap-3 py-4 pl-4 text-white">
          {children}
        </div>
        <Bunny
          className={cn(
            "ml-2 w-[44%] max-w-[200px] shrink-0 self-end",
            BUNNY_FADE,
          )}
        />
      </div>
    );
  // The place name (opens in maps), with the Live button stacked under it.
  const details = (
    <div className="flex min-w-0 flex-col gap-2.5 text-white">
      <a
        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${place}, ${address}. Opens in maps`}
        className="text-[17px] leading-[22px] font-semibold underline decoration-white/30 underline-offset-[3px] [overflow-wrap:anywhere]"
      >
        {place}
      </a>
      <LiveButton live={Boolean(queue)} />
    </div>
  );
  return (
    <div className={cn(className, "flex flex-col", NAVY)}>
      {showVideo ? (
        // Playing: the banner as it was, the bunny at its original size on the right, the video below.
        <div className="flex items-stretch">
          <div className="flex min-w-0 flex-1 items-center py-4 pl-4">
            {details}
          </div>
          <Bunny
            className={cn(
              "ml-2 w-[44%] max-w-[200px] shrink-0 self-end",
              BUNNY_FADE,
            )}
          />
        </div>
      ) : (
        <div className="p-4 pb-3">{details}</div>
      )}
      {/* The player space. Before Play, the bunny stands at its bottom; while playing, the video fills it. */}
      <RadioScreen placeholder={<Bunny className={cn("w-[44%] max-w-[200px]", BUNNY_SOFT)} />} />
    </div>
  );
}
