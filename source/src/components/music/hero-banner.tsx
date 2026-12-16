"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import { useLiveQueue } from "@/components/music/live-api";
import {
  RadioButton,
  RadioProvider,
  RadioScreen,
  useRadio,
} from "@/components/music/radio";
import { cn } from "@/lib/format";

/*
 * The navy hero banner, one tile: the Play button and live line along the top, the DJ bunny at full
 * size under them on the right, and the video player across the full width at the bottom. The
 * bunny and the video are always fully visible: nothing sits on top of either (YouTube's rule).
 */
export function HeroBanner({
  className,
  live,
  children,
}: {
  className?: string;
  live: ReactNode;
  children: ReactNode;
}) {
  return (
    <RadioProvider>
      <Card className={className} live={live}>
        {children}
      </Card>
    </RadioProvider>
  );
}

const NAVY = "bg-[linear-gradient(180deg,#000d33_0%,#000d33_30%,#06081a_100%)]";
const BUNNY_FADE =
  "[mask-image:linear-gradient(to_right,transparent,black_18%),linear-gradient(to_bottom,transparent,black_14%)] [mask-composite:intersect] [-webkit-mask-composite:source-in]";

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
  live,
  children,
}: {
  className?: string;
  live: ReactNode;
  children: ReactNode;
}) {
  const { available, showVideo } = useRadio();
  const { queue } = useLiveQueue();
  const current = queue?.songs.find((x) => x.status === "playing");
  // Preview build (no server): the banner as it was, with the song and the sound wave.
  if (!available)
    return (
      <div className={cn(className, "flex items-stretch", NAVY)}>
        <div className="flex min-w-0 flex-1 flex-col justify-between gap-3 py-4 pl-4 text-white">
          {live}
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
  return (
    <div className={cn(className, "flex flex-col", NAVY)}>
      {/* Top: the Play button with the live line beside it, on one line. The bunny keeps its full size
          and starts just below that line, so nothing ever touches it. */}
      <div className="relative">
        <div className="absolute inset-x-0 top-0 flex h-[60px] items-center gap-2.5 pl-4 text-white">
          <RadioButton className="size-11" />
          {live}
        </div>
        <div className="flex justify-end pt-[60px]">
          <Bunny className={cn("w-[44%] max-w-[200px]", BUNNY_FADE)} />
        </div>
      </div>
      {/* Bottom: the player, full width. Before Play it shows the song's picture; then the video plays here. */}
      <RadioScreen
        placeholder={
          current?.thumbnail_url ? (
            // eslint-disable-next-line @next/next/no-img-element -- a YouTube thumbnail
            <img
              src={current.thumbnail_url}
              alt=""
              className="size-full object-cover opacity-70"
            />
          ) : (
            <p className="self-center text-[14px] leading-5 font-semibold text-white/60">
              {showVideo ? "" : "Tap Play to listen on this phone"}
            </p>
          )
        }
      />
    </div>
  );
}
