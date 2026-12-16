"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import {
  RadioButton,
  RadioProvider,
  RadioScreen,
  useRadio,
} from "@/components/music/radio";
import { cn } from "@/lib/format";

/*
 * The navy hero banner, one tile. At the top: where it's live and the Play button. Under them, a
 * player-sized space across the full width. Before Play, the bunny stands in that space; once this
 * phone plays, the video fills it and the bunny moves up beside the button. The bunny is always
 * on screen, and nothing covers the video (YouTube's rule).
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
      {/* Same height before and after Play, so the page never jumps. */}
      <div className="flex h-[92px] items-stretch">
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-2.5 pl-4 text-white">
          {live}
          <RadioButton className="size-11" />
        </div>
        {/* While playing, the bunny moves up here, beside the button. */}
        <Bunny
          className={cn(
            "w-[88px] shrink-0 self-end max-[349px]:w-[72px]",
            BUNNY_FADE,
            showVideo ? "block" : "invisible",
          )}
        />
      </div>
      <RadioScreen placeholder={<Bunny className="h-[92%] w-auto" />} />
    </div>
  );
}
