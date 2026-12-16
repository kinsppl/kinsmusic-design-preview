"use client";

import type { ReactNode } from "react";
import { SectionTabs } from "@/components/dashboard/section-tabs";
import { useTabs } from "@/components/music/tabs-context";
import { cn } from "@/lib/format";

/**
 * The music page's tab panels: one shows at a time (the tab bar is MusicTabBar, in the top bar). The other panels stay on the
 * page but hidden, so nothing is lost when switching (a playing sound tracker,
 * for example).
 */
export function MusicTabs({
  tabs,
  panels,
  footer,
  hideFooterOn,
}: {
  tabs: readonly { key: string; label: string }[];
  panels: Record<string, ReactNode>;
  /** Shown under the panels, except on the tab named by `hideFooterOn`. */
  footer?: ReactNode;
  hideFooterOn?: string;
}) {
  const { active } = useTabs();
  return (
    <div className="relative min-h-0 flex-1">
      {tabs.map((tab) => (
        <div
          key={tab.key}
          role="region"
          aria-label={tab.label}
          hidden={tab.key !== active}
          className={cn(
            "absolute inset-0 flex min-w-0 flex-col gap-4 overflow-y-auto overscroll-contain pb-24",
            tab.key !== tabs[0].key && "pt-1",
          )}
        >
          {panels[tab.key]}
          {active === tab.key && active !== hideFooterOn ? footer : null}
        </div>
      ))}
    </div>
  );
}

/** The tab bar itself, the same as the one on kinsppl.com. It sits in the top bar. */
export function MusicTabBar({ tabs }: { tabs: readonly { key: string; label: string }[] }) {
  const { active, setActive } = useTabs();
  return (
    <SectionTabs
      sections={tabs.map((tab) => ({ ...tab, Icon: null, soon: false }))}
      active={active}
      onSelect={setActive}
      className="pointer-events-auto mx-auto max-sm:mx-0 max-sm:w-full max-sm:no-scrollbar max-sm:overflow-x-auto max-sm:overscroll-x-contain max-sm:[&>*]:flex-1 max-sm:[&>*]:justify-center max-sm:[&>*]:h-[38px] max-sm:[&>*]:px-2.5 max-sm:[&>*]:gap-1 max-sm:[&>*]:text-[12.5px]"
    />
  );
}
