"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import { RadioProvider, RadioScreen, useRadio } from "@/components/music/radio";
import { cn } from "@/lib/format";

/*
 * The navy hero banner. The DJ bunny is its face on the right; on the left, what's playing and
 * where. When this phone is playing, the song's video takes the bunny's place at the top
 * (YouTube's rules say the video must be visible while it plays).
 */
export function HeroBanner({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <RadioProvider>
      <Card className={className}>{children}</Card>
    </RadioProvider>
  );
}

function Card({ className, children }: { className?: string; children: ReactNode }) {
  const { showVideo } = useRadio();
  return (
    <div className={cn(className, "flex flex-col bg-[linear-gradient(180deg,#000d33_0%,#000d33_30%,#06081a_100%)]")}>
      <RadioScreen />
      <div className="flex items-stretch">
        <div className={cn("flex min-w-0 flex-1 flex-col justify-between gap-3 py-4 pl-4 text-white", showVideo && "pr-4")}>{children}</div>
        <Image
          src="/music/preview/dj-bunny.webp"
          alt="A white bunny with Kinspeople headphones, DJing"
          width={313}
          height={294}
          unoptimized
          priority
          className={cn(
            "pointer-events-none ml-2 w-[44%] max-w-[200px] shrink-0 self-end [mask-image:linear-gradient(to_right,transparent,black_18%),linear-gradient(to_bottom,transparent,black_14%)] [mask-composite:intersect] [-webkit-mask-composite:source-in]",
            showVideo && "hidden",
          )}
        />
      </div>
    </div>
  );
}
