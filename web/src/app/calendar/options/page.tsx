import { V2Hairline, V2NavRow } from "@/components/v2/primitives";
import { CalendarOptionsHeader } from "./_components/calendar-options-header";
import { APP_ROUTES } from "@/lib/app-routes";
import { getAppCopy, resolveRequestLocale } from "@/lib/i18n/messages";

type SearchParams = Record<string, string | string[] | undefined>;

function readString(params: SearchParams, key: string, fallback: string) {
  const raw = params[key];
  if (Array.isArray(raw)) return raw[0] ?? fallback;
  return raw ?? fallback;
}

function toSelectionHref(pathname: string, returnTo: string) {
  const sp = new URLSearchParams();
  sp.set("returnTo", returnTo);
  return `${pathname}?${sp.toString()}`;
}

// 저장값(month/week)을 화면에 그대로 내보내지 않는다.
function viewModeLabel(value: string, locale: "ko" | "en") {
  if (value === "week") return locale === "ko" ? "주간" : "Week";
  if (value === "month") return locale === "ko" ? "월간" : "Month";
  return value;
}

type SettingItem = {
  href: string;
  label: string;
  description: string;
  currentValue: string;
  iconSymbol: string;
};

export default async function CalendarOptionsPage({
  searchParams,
}: {
  searchParams?: Promise<SearchParams>;
}) {
  const locale = await resolveRequestLocale();
  const copy = getAppCopy(locale);
  const params = searchParams ? await searchParams : {};
  const viewMode = readString(params, "viewMode", "month");
  const timezone = readString(params, "timezone", "UTC");
  const autoOpenMode = readString(params, "autoOpen", "OPEN_ONLY");
  const openTime = readString(params, "openTime", "08:00");

  const returnQuery = new URLSearchParams();
  returnQuery.set("viewMode", viewMode);
  returnQuery.set("timezone", timezone);
  returnQuery.set("autoOpen", autoOpenMode);
  returnQuery.set("openTime", openTime);
  const returnTo = `${APP_ROUTES.calendarOptions}?${returnQuery.toString()}`;

  const optionItems: SettingItem[] = [
    {
      href: toSelectionHref("/calendar/options/select/view-mode", returnTo),
      label: copy.calendarOptions.fields.viewMode.label,
      description: copy.calendarOptions.fields.viewMode.description,
      currentValue: viewModeLabel(viewMode, locale),
      iconSymbol: "grid_view",
    },
    {
      href: toSelectionHref("/calendar/options/select/timezone", returnTo),
      label: copy.calendarOptions.fields.timezone.label,
      description: copy.calendarOptions.fields.timezone.description,
      currentValue: timezone,
      iconSymbol: "schedule",
    },
    {
      href: toSelectionHref("/calendar/options/select/auto-open", returnTo),
      label: copy.calendarOptions.fields.autoOpen.label,
      description: copy.calendarOptions.fields.autoOpen.description,
      currentValue:
        autoOpenMode === "AUTO_GENERATE"
          ? copy.calendarOptions.fields.autoOpen.autoGenerate
          : copy.calendarOptions.fields.autoOpen.openOnly,
      iconSymbol: "touch_app",
    },
    {
      href: toSelectionHref("/calendar/options/picker/open-time", returnTo),
      label: copy.calendarOptions.fields.openTime.label,
      description: copy.calendarOptions.fields.openTime.description,
      currentValue: openTime,
      iconSymbol: "access_time",
    },
  ];

  return (
    <div>
      <CalendarOptionsHeader
        eyebrow={copy.calendarOptions.eyebrow}
        title={copy.calendarOptions.title}
        description={copy.calendarOptions.description}
        backLabel={copy.calendarOptions.backToCalendar}
      />
      <div style={{ marginBottom: "var(--v2-s-5)" }}>
        <V2Hairline />
      </div>

      <h2 className="v2-label" style={{ margin: "0 0 var(--v2-s-2)" }}>
        {copy.calendarOptions.sectionTitle}
      </h2>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "var(--v2-s-1)",
        }}
      >
        {optionItems.map((item) => (
          <V2NavRow
            key={item.href}
            as="a"
            href={item.href}
            icon={item.iconSymbol}
            label={item.label}
            description={item.description}
            value={item.currentValue}
          />
        ))}
      </div>
    </div>
  );
}
