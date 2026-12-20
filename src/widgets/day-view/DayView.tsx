import Link from "next/link";
import { redirect } from "next/navigation";
import { freeGaps } from "@/entities/booking/gaps";
import { busyByDate } from "@/entities/booking/busy";
import { inactiveDatesWithBookings } from "@/entities/booking/conflicts";
import { overlapDates } from "@/entities/booking/overlap";
import {
  listBlockingInRange,
  listCountedBookings,
  listDayBookings,
  listOwnBookingDates,
  listPendingCounts,
} from "@/entities/booking/repository";
import {
  canChangeDay,
  landingDate,
  monthGrid,
  monthNav,
  monthOf,
  resolveDayParam,
  stripNav,
  viewableRange,
  weekOf,
} from "@/entities/club/calendar";
import { getClubSettings, listClubDays } from "@/entities/club/repository";
import { listActiveTables } from "@/entities/table/repository";
import { listBookerOptions, listMemberProfilesBookedOn } from "@/entities/user/repository";
import type { MemberCard } from "@/entities/user/ui/MemberCard";
import { ClubDayControls } from "@/features/manage-club-days/ClubDayControls";
import { getConfig } from "@/shared/config";
import { getMember } from "@/shared/lib/auth/session";
import { isAdmin as hasAdminRole } from "@/shared/lib/auth/roles";
import { dateInZone, formatDate, timeRangeInZone } from "@/shared/lib/time";
import { brand, tint } from "@/shared/ui/theme";
import { EmptyState } from "@/shared/ui/EmptyState";
import { DayPicker } from "@/widgets/day-picker/DayPicker";
import type { DayMarks } from "@/widgets/day-picker/dayMarks";
import { DayStrip } from "@/widgets/day-picker/DayStrip";
import { MonthCalendar } from "@/widgets/day-picker/MonthCalendar";
import { DayTables, type AdminContext, type BookContext, type DayTable } from "./DayTables";

const muted = { margin: 0, opacity: 0.65 } as const;
const warning = {
  margin: 0,
  padding: "8px 12px",
  borderRadius: 6,
  background: tint(brand.brass, 10),
  border: `1px solid ${brand.brass}`,
} as const;

/** "12:00–14:00" → its parts, plus the whole for display. */
const times = (time: string) => {
  const [startTime = "", endTime = ""] = time.split("–");
  return { time, startTime, endTime };
};

/**
 * Home: club header, month calendar (week strip on narrow screens), and the selected day (`?date=`) as the
 * viewer may see it. Plain elements here; antd lives in client children.
 */
export async function DayView({ dateParam }: { dateParam: string | string[] | undefined }) {
  const { clubTimeZone: timeZone, bookingWindowDays, slotStepMinutes, minBookingMinutes } = getConfig();
  const bookingConfig = { timeZone, bookingWindowDays, slotStepMinutes, minBookingMinutes };
  const now = new Date();
  const today = dateInZone(timeZone, now);
  // Round 1: the member, plus cached reads that don't depend on who's viewing.
  // The window's last day is the same for everyone; only its first day differs.
  const windowLast = viewableRange({ today, windowDays: bookingWindowDays, isAdmin: false }).last;
  const [member, upcoming, settings, tableRows] = await Promise.all([
    getMember(),
    listClubDays(today, windowLast),
    getClubSettings(),
    listActiveTables(),
  ]);
  const isAdmin = hasAdminRole(member?.role);
  const viewer = member ? { id: member.id, isAdmin } : null;
  const range = viewableRange({ today, windowDays: bookingWindowDays, isAdmin });
  const upcomingActive = upcoming.filter((d) => d.isActive).map((d) => d.date);
  const resolved = resolveDayParam(
    dateParam,
    range,
    landingDate({ today, isAdmin, activeDates: upcomingActive }),
  );
  if (!resolved.ok) redirect("/");
  const date = resolved.date;

  // Marks cover the strip's week and the calendar's month (the week may cross into the next).
  const week = weekOf(date);
  const month = monthOf(date);
  const first = week[0]! < month.first ? week[0]! : month.first;
  const last = week[6]! > month.last ? week[6]! : month.last;
  // Cached, so this wait is short; the day's state decides what round 2 loads.
  const shownDays = await listClubDays(first, last);
  const day = shownDays.find((d) => d.date === date) ?? null;
  const isActive = day?.isActive ?? false;
  const isPast = date < today;
  // Забронювати works on active days from today to the end of the window (docs/adr/0003).
  const canBook = isActive && canChangeDay(date, today, bookingWindowDays);
  // Members select tables only where they can book; admins on any day.
  const selectable = member !== null && (isAdmin || canBook);
  // Active day: everyone sees the tables. Inactive day: admins see tables
  // that still have bookings, members their own bookings (⚠), visitors nothing.
  const showDay = isActive || viewer !== null;
  const tableIds = tableRows.map((t) => t.id);

  // Round 2: every remaining query at once.
  const [ownDates, pendingCounts, blockingShown, counted, allBookings, profiles, bookers] = await Promise.all([
    member // admins too: an admin can book for themselves
      ? listOwnBookingDates({ userId: member.id, first, last, now, timeZone })
      : new Set<string>(),
    isAdmin ? listPendingCounts({ first, last, now, timeZone }) : new Map<string, number>(),
    isAdmin ? listBlockingInRange({ first, last, now, timeZone }) : [],
    listCountedBookings({ first, last, timeZone }),
    showDay
      ? listDayBookings({ date, tableIds, viewer, now, timeZone, day: day ? { isActive: day.isActive } : null })
      : [],
    isAdmin && showDay ? listMemberProfilesBookedOn({ date, tableIds, timeZone }) : [],
    isAdmin && canBook ? listBookerOptions() : [],
  ]);
  const activeDates = new Set(shownDays.filter((d) => d.isActive).map((d) => d.date));
  const marks: DayMarks = {
    activeDates,
    busy: busyByDate({ bookings: counted, activeTableIds: tableIds, activeDates, today, now, timeZone }),
    ownDates,
    pendingCounts,
    warnDates: inactiveDatesWithBookings(
      blockingShown,
      new Map(shownDays.map((d) => [d.date, { isActive: d.isActive }])),
      now,
      timeZone,
    ),
    overlapDates: overlapDates(blockingShown, now, timeZone),
  };
  let tables: DayTable[] = [];
  let members: Record<string, MemberCard> = {};
  if (showDay) {
    const rows = tableRows;
    const bookings = isActive || isAdmin ? allBookings : allBookings.filter((b) => b.isOwn);
    const shown = isActive
      ? rows
      : isAdmin && !bookings.some((b) => b.onInactiveDay)
        ? []
        : rows.filter((t) => bookings.some((b) => b.tableId === t.id));
    members = Object.fromEntries(
      profiles.map((p) => [p.id, { ...p, createdAt: p.createdAt.toISOString() }]),
    );
    tables = shown.map((t) => ({
      ...t,
      bookings: bookings
        .filter((b) => b.tableId === t.id)
        .map((b) => ({
          id: b.id,
          ...times(timeRangeInZone(b.startsAt, b.endsAt, timeZone)),
          label: b.label,
          isOwn: b.isOwn,
          isWalkIn: b.isWalkIn,
          memberId: b.memberId,
          status: b.status,
          note: b.note,
          walkInContact: b.walkInContact,
          adminComment: b.adminComment,
          canEdit: b.canEdit,
          onInactiveDay: b.onInactiveDay,
          overlap: b.overlap,
        })),
    }));
  }
  const admin: AdminContext = isAdmin
    ? {
        tables: tableRows.map((t) => ({ id: t.id, name: t.name })),
        dates: upcomingActive,
        hoursByDate: Object.fromEntries(
          upcoming.filter((d) => d.isActive).map((d) => [d.date, { openTime: d.openTime, closeTime: d.closeTime }]),
        ),
        bookers,
        selfId: member!.id, // isAdmin implies a member
        rules: { slotStepMinutes, minBookingMinutes },
      }
    : null;
  const dateLabel = formatDate(date, { weekday: "long", day: "numeric", month: "long" });
  const book: BookContext =
    canBook && day
      ? {
          dateLabel,
          hours: { openTime: day.openTime, closeTime: day.closeTime },
          // Other bookings aren't taken out: the server checks every selected table.
          gaps: freeGaps({ date, hours: day, bookings: [], now, config: bookingConfig }),
          rules: { slotStepMinutes, minBookingMinutes },
        }
      : null;

  const { info } = settings;
  const inRange = (d: string) => (range.first === null || d >= range.first) && d <= range.last;
  const weekNav = stripNav(date, range);
  const monthTargets = monthNav(date, range);
  const nextOpen = upcomingActive.find((d) => d > date) ?? null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <header>
        <h1 style={{ margin: 0, fontSize: 24 }}>{info.name}</h1>
        {info.location && <p style={muted}>{info.location}</p>}
      </header>

      <div className="wb-home">
        <aside className="wb-home-picker">
          <DayPicker
            key={date}
            strip={
              <DayStrip
                week={week}
                selected={date}
                today={today}
                isViewable={inRange}
                marks={marks}
                prev={weekNav.prev}
                next={weekNav.next}
              />
            }
            calendar={
              <MonthCalendar
                weeks={monthGrid(date)}
                selected={date}
                today={today}
                isViewable={inRange}
                marks={marks}
                prev={monthTargets.prev}
                next={monthTargets.next}
              />
            }
          />
        </aside>

        <section aria-labelledby="day-title" className="wb-home-day">
          <div>
            <h2 id="day-title" style={{ margin: 0, fontSize: 20 }}>
              {dateLabel}
              {date === today && " · Сьогодні"}
            </h2>
            {isActive && day && (
              <p style={muted}>
                Відкрито {day.openTime}–{day.closeTime}
              </p>
            )}
            {isAdmin && !isActive && <p style={muted}>Неактивний день: бронювання закрите.</p>}
            {isAdmin && isPast && <p style={muted}>Минулий день: лише перегляд.</p>}
          </div>

          {isAdmin && canChangeDay(date, today, bookingWindowDays) && (
            <ClubDayControls
              // Remount when the stored day changes so the hours draft starts fresh.
              key={`${date}|${isActive}|${day?.openTime}|${day?.closeTime}`}
              date={date}
              isActive={isActive}
              hours={day ? { openTime: day.openTime, closeTime: day.closeTime } : settings.defaultHours}
              slotStepMinutes={slotStepMinutes}
            />
          )}

          {!isActive && !isAdmin &&
            (upcomingActive.length === 0 ? (
              <EmptyState title="Поки немає днів, відкритих для бронювання">Зазирніть трохи згодом.</EmptyState>
            ) : (
              <EmptyState
                title={`На жаль, сьогодні ${info.name} відпочиває`}
                action={
                  nextOpen
                    ? { href: `/?date=${nextOpen}`, label: `Найближчий робочий день: ${formatDate(nextOpen, { weekday: "short", day: "numeric", month: "short" })}` }
                    : undefined
                }
              >
                До зустрічі!
              </EmptyState>
            ))}
          {!isActive && tables.length > 0 && (
            <p role="note" style={warning}>
              {isAdmin
                ? "⚠ Цей день неактивний, але має бронювання. Перенесіть їх або залиште коментар (олівець біля столу), чи видаліть (оберіть столи й натисніть Видалити)."
                : "⚠ Клуб закрив цей день уже після того, як ви забронювали. Адміністратор із цим розбереться; ви також можете видалити бронювання в «Мої бронювання»."}
            </p>
          )}
          {!member && canBook && tables.length > 0 && (
            <p style={muted}>
              <Link href={`/signin?callbackUrl=${encodeURIComponent(`/?date=${date}`)}`}>Увійдіть</Link>, щоб забронювати стіл.
            </p>
          )}
          {(isActive || tables.length > 0) && (
            <DayTables
              // A new day starts with nothing selected.
              key={date}
              tables={tables}
              date={date}
              isAdmin={isAdmin}
              selectable={selectable}
              book={book}
              admin={admin}
              members={members}
            />
          )}
        </section>
      </div>
    </div>
  );
}
