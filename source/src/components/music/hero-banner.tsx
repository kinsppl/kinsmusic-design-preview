"use client";

import Image from "next/image";
import { PlayFilled } from "@/components/icons";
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
}: {
  className?: string;
  venue: string;
  address: string;
}) {
  return (
    <RadioProvider>
      <Card className={className} venue={venue} address={address} />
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
}: {
  className?: string;
  venue: string;
  address: string;
}) {
  const { available } = useRadio();
  const { queue } = useLiveQueue();
  const place = queue?.session.venue || venue;
  const mapHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
  const name = (tone: string) => (
    <a
      href={mapHref}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${place}, ${address}. Opens in maps`}
      className={cn(
        "text-[17px] leading-[22px] font-semibold underline underline-offset-[3px] [overflow-wrap:anywhere]",
        tone,
      )}
    >
      {place}
    </a>
  );
  const pill = <LiveStatus live={Boolean(queue)} />;
  const circle = (c = "") => <RadioButton className={cn("size-12", c)} />;
  const bunny = <Bunny className={cn("w-[44%] max-w-[200px] shrink-0 self-end", BUNNY_FADE)} />;
  const hint = <p className="self-center text-[14px] leading-5 font-semibold text-white/55">Tap play to listen on this phone</p>;

  // With live services intentionally disabled, show the production-sized tile as a static design preview.
  if (!available)
    return (
      <div className={cn(className, "flex flex-col", NAVY)}>
        <div className="flex items-stretch">
          <div className="flex min-w-0 flex-1 items-center gap-3 py-4 pl-4 text-white">
            <span
              aria-hidden
              className="grid size-12 shrink-0 place-items-center rounded-full bg-white text-[#000d33] shadow-[0_2px_8px_rgb(0_0_0/0.35)]"
            >
              <PlayFilled className="size-[45%] translate-x-[6%]" />
            </span>
            <div className="flex min-w-0 flex-col items-start gap-2">
              <LiveStatus live />
              {name("decoration-white/30")}
            </div>
          </div>
          {bunny}
        </div>
        <div className="flex flex-col gap-2 px-3 pb-3">
          <div className="relative aspect-video min-h-[200px] w-full overflow-hidden rounded-[18px] ring-1 ring-white/10">
            <div className="absolute inset-0 flex items-center justify-center px-6 text-center">
              {hint}
            </div>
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
