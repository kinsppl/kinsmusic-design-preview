"use client";

import Image from "next/image";
import { useEffect, useState, type ReactNode } from "react";
import { useLiveQueue } from "@/components/music/live-api";
import {
  LiveStatus,
  RadioButton,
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
  const { available } = useRadio();
  const { queue } = useLiveQueue();
  const place = queue?.session.venue || venue;
  const [variant, setVariant] = useState(1);
  useEffect(() => { const v = Number(new URLSearchParams(location.search).get("hv")); if (v) setTimeout(() => setVariant(v), 0); }, []);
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
  const mapHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
  const name = (tone: string) => (
    <a href={mapHref} target="_blank" rel="noopener noreferrer" aria-label={`${place}, ${address}. Opens in maps`} className={cn("text-[17px] leading-[22px] font-semibold underline underline-offset-[3px] [overflow-wrap:anywhere]", tone)}>
      {place}
    </a>
  );
  const pill = <LiveStatus live={Boolean(queue)} />;
  const circle = (c = "") => <RadioButton className={cn("size-12", c)} />;
  const bunny = <Bunny className={cn("w-[44%] max-w-[200px] shrink-0 self-end", BUNNY_FADE)} />;
  const hint = <p className="self-center text-[14px] leading-5 font-semibold text-white/55">Tap play to listen on this phone</p>;

  // Design 2: light Kinsppl card. The bunny keeps its navy, in a navy window.
  if (variant === 2)
    return (
      <div className={cn(className, "flex flex-col bg-white")}>
        <div className="flex items-stretch gap-3 p-3 pb-0">
          <div className="flex min-w-0 flex-1 flex-col justify-center gap-2.5 py-2 pl-1">
            <span className="w-fit rounded-full bg-[#000d33] px-3 py-1 text-[13px] leading-[18px] font-semibold text-white">
              <span aria-hidden className="mr-1.5 inline-block size-2 rounded-full bg-[#5b8cff] align-middle shadow-[0_0_8px_rgb(127_168_255/0.9)]" />Live
            </span>
            {name("text-ink decoration-black/20")}
            {circle("bg-[#000d33]! text-white! shadow-none!")}
          </div>
          <div className={cn("flex w-[44%] max-w-[200px] shrink-0 items-end overflow-hidden rounded-[18px]", NAVY)}>
            <Bunny className="w-full" />
          </div>
        </div>
        <RadioScreen className="pt-3" frameClassName="bg-[#f2f2f7] ring-black/5" hintClassName="text-ink" placeholder={<p className="self-center text-[14px] leading-5 font-semibold text-muted">Tap play to listen on this phone</p>} />
      </div>
    );

  // Design 3: spotlight. Everything centred under a blue glow, like a stage.
  if (variant === 3)
    return (
      <div className={cn(className, "flex flex-col items-center bg-[radial-gradient(120%_70%_at_50%_0%,#1d3fa8_0%,#000d33_45%,#06081a_100%)]")}>
        <Bunny className="mt-2 w-[44%] max-w-[200px] [mask-image:radial-gradient(closest-side,black_70%,transparent)]" />
        <div className="flex flex-col items-center gap-2 px-4 pt-1 pb-4 text-center text-white">
          {pill}
          {name("decoration-white/30")}
          {circle("mt-1 size-14")}
        </div>
        <RadioScreen className="w-full" placeholder={hint} />
      </div>
    );

  // Design 4: video first. The player on top, then a bar with the bunny standing on the left.
  if (variant === 4)
    return (
      <div className={cn(className, "flex flex-col", NAVY)}>
        <RadioScreen className="pt-3" placeholder={hint} />
        <div className="flex items-stretch">
          {bunny}
          <div className="flex min-w-0 flex-1 items-center justify-end gap-3 py-4 pr-4 text-right text-white">
            <div className="flex min-w-0 flex-col items-end gap-2">
              {pill}
              {name("decoration-white/30")}
            </div>
            {circle()}
          </div>
        </div>
      </div>
    );

  // Design 1: classic navy banner, as it was. Bunny top right, circle and text on the left, player below.
  return (
    <div className={cn(className, "flex flex-col", NAVY)}>
      <div className="flex items-stretch">
        <div className="flex min-w-0 flex-1 items-center gap-3 py-4 pl-4 text-white">
          {circle()}
          <div className="flex min-w-0 flex-col items-start gap-2">
            {pill}
            {name("decoration-white/30")}
          </div>
        </div>
        {bunny}
      </div>
      <RadioScreen placeholder={hint} />
    </div>
  );
}
