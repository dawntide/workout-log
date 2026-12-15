"use client";

import { useMemo } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useLocale } from "@/components/locale-provider";
import { APP_ROUTES } from "@/lib/app-routes";
import { useV2BottomDockRegistration } from "./v2-bottom-dock-context";
import { useNavScrollCompact } from "./use-nav-scroll-compact";
import { V2ActionDock, type V2ActionDockItem } from "./primitives";

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

const HOME_DECKS = [
  { key: "today", icon: "home", labelKo: "오늘", labelEn: "Today" },
  { key: "stats", icon: "bar_chart", labelKo: "통계", labelEn: "Stats" },
];

export function V2BottomNav() {
  const pathname = usePathname() ?? "";
  const searchParams = useSearchParams();
  const { locale } = useLocale();
  const bottomDockRegistration = useV2BottomDockRegistration();
  const compact = useNavScrollCompact();

  const homeDeckParam = searchParams.get("deck") ?? "today";
  const items = useMemo<V2ActionDockItem[]>(() => {
    const fallbackHomeDeckItems: V2ActionDockItem[] = HOME_DECKS.map((d) => ({
      key: `home-${d.key}`,
      icon: d.icon,
      label: locale === "ko" ? d.labelKo : d.labelEn,
      href: d.key === "today" ? "/" : `/?deck=${d.key}`,
      active:
        (pathname === "/" && homeDeckParam === d.key) ||
        (d.key === "stats" && isActive(pathname, "/stats")),
    }));

    const homeDeckItems =
      pathname === "/" && bottomDockRegistration
        ? bottomDockRegistration.items
        : fallbackHomeDeckItems;

    return [
      ...homeDeckItems,
      {
        key: "start",
        icon: "play_circle",
        label: locale === "ko" ? "기록" : "Log",
        href: "/workout/log",
        primary: true,
        active: isActive(pathname, "/workout/log"),
      },
      {
        key: "plan",
        icon: "calendar_month",
        label: locale === "ko" ? "계획" : "Plan",
        href: APP_ROUTES.calendarHome,
        active: isActive(pathname, APP_ROUTES.calendarHome),
      },
      {
        key: "more",
        icon: "menu",
        label: locale === "ko" ? "더보기" : "More",
        href: "/settings",
        active:
          isActive(pathname, "/settings") ||
          isActive(pathname, APP_ROUTES.programStore),
      },
    ];
  }, [bottomDockRegistration, homeDeckParam, locale, pathname]);

  return <V2ActionDock items={items} compact={compact} />;
}
