"use client";

import { App, Button, Card, Flex, Typography } from "antd";
import { useState, type KeyboardEvent } from "react";
import type { BookerOption } from "@/entities/booking/booker";
import type { Gap, SlotRules } from "@/entities/booking/gaps";
import type { ShownStatus } from "@/entities/booking/status";
import { StatusTag } from "@/entities/booking/ui/StatusTag";
import type { MemberCard } from "@/entities/user/ui/MemberCard";
import { AdminBookingModal } from "@/features/booking-form/AdminBookingModal";
import { BookingModal } from "@/features/booking-form/BookingModal";
import { TableBookingsModal } from "@/features/booking-form/TableBookingsModal";
import { SelectionPanel } from "@/features/table-selection/SelectionPanel";
import { BrandTag } from "@/shared/ui/BrandTag";
import { EmptyState } from "@/shared/ui/EmptyState";
import { brand, tint } from "@/shared/ui/theme";

/** A booking row, already shaped for the viewer (entities/booking/dayView). */
export type DayTableBooking = {
  id: string;
  time: string; // "12:00–14:00", club-local
  startTime: string;
  endTime: string;
  label: string;
  isOwn: boolean;
  isWalkIn: boolean;
  /** Admins only: the member who booked (null for walk-ins). */
  memberId: string | null;
  status: ShownStatus | null;
  note: string | null;
  walkInContact: string | null;
  adminComment: string | null;
  /** Admins: open and not started, so the edit modal can move it. */
  canEdit: boolean;
  /** Blocking on a day that isn't active (admins and the booker see ⚠). */
  onInactiveDay: boolean;
  /** Overlaps another booking on the table (admins and the booker). */
  overlap: boolean;
};

export type DayTable = {
  id: string;
  name: string;
  description: string | null;
  bookings: DayTableBooking[];
};

/** What Забронювати needs about the day. Null when the day can't be booked (past, inactive). */
export type BookContext = {
  dateLabel: string;
  hours: { openTime: string; closeTime: string };
  /** The day's bookable time: its hours, from now on. */
  gaps: Gap[];
  rules: SlotRules;
} | null;

/** What the admin modals need. Null for non-admins. */
export type AdminContext = {
  /** Active tables, to move a booking to. */
  tables: { id: string; name: string }[];
  /** Active dates from today to the end of the window, to move a booking to. */
  dates: string[];
  hoursByDate: Record<string, { openTime: string; closeTime: string }>;
  bookers: BookerOption[];
  /** The signed-in admin, for "Для себе" in the Add modal. */
  selfId: string;
  rules: SlotRules;
} | null;

/** A pencil, for the button that opens a table's bookings. */
function PencilIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

/**
 * The selected day's tables, each with its bookings in time order
 * (docs/adr/0003). Cards carry no buttons: signed-in viewers select cards by
 * tapping them and act from the panel at the bottom; admins edit a table's
 * bookings from the pencil next to its card.
 */
export function DayTables({
  tables,
  date,
  isAdmin,
  selectable,
  book,
  admin = null,
  members = {},
}: {
  tables: DayTable[];
  date: string;
  isAdmin: boolean;
  /** Whether cards can be selected (signed in; members only on bookable days). */
  selectable: boolean;
  book: BookContext;
  admin?: AdminContext;
  /** Admins only: profiles of the members booked on this day, by id. */
  members?: Record<string, MemberCard>;
}) {
  const { message } = App.useApp();
  const [selected, setSelected] = useState<string[]>([]);
  const [booking, setBooking] = useState(false);
  const [editing, setEditing] = useState<DayTable | null>(null);

  if (tables.length === 0) {
    return (
      <EmptyState
        title="Столів ще немає"
        action={isAdmin ? { href: "/admin/tables", label: "Додати столи" } : undefined}
      >
        {isAdmin ? "Додайте столи клубу, щоб учасники могли їх бронювати." : undefined}
      </EmptyState>
    );
  }

  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const onKey = (e: KeyboardEvent, id: string) => {
    if (e.key !== " " && e.key !== "Enter") return;
    e.preventDefault();
    toggle(id);
  };
  // Keep the table order, not the tapping order.
  const selectedTables = tables.filter((t) => selected.includes(t.id));
  const clear = () => setSelected([]);

  return (
    <Flex vertical gap={12} style={selected.length ? { paddingBottom: 96 } : undefined}>
      {selectable && (
        <Typography.Text type="secondary" style={{ fontSize: 13 }}>
          Торкніться столів, щоб обрати їх; дії з’являться внизу.
        </Typography.Text>
      )}
      {tables.map((t) => {
        const isSelected = selected.includes(t.id);
        return (
          <Flex key={t.id} gap={8} align="stretch">
            <div
              {...(selectable
                ? {
                    role: "checkbox",
                    "aria-checked": isSelected,
                    "aria-label": `Обрати стіл: ${t.name}`,
                    tabIndex: 0,
                    onClick: () => toggle(t.id),
                    onKeyDown: (e: KeyboardEvent) => onKey(e, t.id),
                  }
                : {})}
              className={selectable ? "wb-table-card" : undefined}
              style={{ flex: 1, minWidth: 0, cursor: selectable ? "pointer" : undefined, borderRadius: 8 }}
            >
              <Card
                size="small"
                title={
                  <Flex gap={8} align="center">
                    {selectable && (
                      <span
                        aria-hidden
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: 18,
                          height: 18,
                          borderRadius: 4,
                          fontSize: 12,
                          border: `1px solid ${isSelected ? brand.accent : brand.muted}`,
                          background: isSelected ? brand.accent : "transparent",
                          color: brand.bg,
                        }}
                      >
                        {isSelected ? "✓" : ""}
                      </span>
                    )}
                    {t.name}
                  </Flex>
                }
                extra={t.description && <Typography.Text type="secondary">{t.description}</Typography.Text>}
                style={
                  isSelected
                    ? { height: "100%", borderColor: brand.accent, background: tint(brand.accent, 8) }
                    : { height: "100%" }
                }
              >
                {t.bookings.length === 0 ? (
                  <Typography.Text type="secondary">Бронювань ще немає.</Typography.Text>
                ) : (
                  <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
                    {t.bookings.map((b, i) => (
                      <li key={b.id} style={{ padding: "6px 0", borderTop: i ? `1px solid ${brand.line}` : undefined }}>
                        <Flex gap={8} align="center" wrap>
                          <Typography.Text strong style={{ fontVariantNumeric: "tabular-nums" }}>
                            {b.time}
                          </Typography.Text>
                          <span>{b.label}</span>
                          {isAdmin && b.isWalkIn && <BrandTag tone="muted">Гість</BrandTag>}
                          {b.isOwn && !isAdmin && <BrandTag tone="text">Ви</BrandTag>}
                          {b.status && <StatusTag status={b.status} />}
                          {b.overlap && (
                            <BrandTag tone="brass" title="Час цього бронювання перетинається з іншим на цьому столі.">
                              Перетин часу
                            </BrandTag>
                          )}
                          {b.onInactiveDay && (
                            <BrandTag tone="brass" title="День деактивували вже після створення цього бронювання.">
                              ⚠ У неактивний день
                            </BrandTag>
                          )}
                        </Flex>
                        {(b.note || b.walkInContact) && (
                          <Typography.Text type="secondary" style={{ fontSize: 13 }}>
                            {[b.walkInContact, b.note].filter(Boolean).join(" · ")}
                          </Typography.Text>
                        )}
                        {b.adminComment && (
                          <Typography.Text style={{ display: "block", fontSize: 13 }}>
                            <Typography.Text type="secondary">Адміністратор:</Typography.Text> {b.adminComment}
                          </Typography.Text>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
            {admin && (
              <Button
                icon={<PencilIcon />}
                aria-label={`Бронювання: ${t.name}`}
                title="Бронювання столу"
                onClick={() => setEditing(t)}
                style={{ alignSelf: "flex-start" }}
              />
            )}
          </Flex>
        );
      })}

      {selectable && selectedTables.length > 0 && (
        <SelectionPanel
          tables={selectedTables}
          date={date}
          isAdmin={isAdmin}
          onBook={() => (book ? setBooking(true) : message.warning("Цього дня бронювати не можна."))}
          onDone={clear}
        />
      )}
      {booking && book && admin && (
        <AdminBookingModal
          tables={selectedTables}
          date={date}
          dateLabel={book.dateLabel}
          hours={book.hours}
          gaps={book.gaps}
          members={admin.bookers}
          selfId={admin.selfId}
          rules={book.rules}
          onClose={() => setBooking(false)}
          onBooked={clear}
        />
      )}
      {booking && book && !admin && (
        <BookingModal
          open
          onClose={() => setBooking(false)}
          onBooked={clear}
          tables={selectedTables}
          date={date}
          dateLabel={book.dateLabel}
          hours={book.hours}
          gaps={book.gaps}
          rules={book.rules}
        />
      )}
      {admin && editing && (
        <TableBookingsModal
          table={editing}
          date={date}
          bookings={editing.bookings}
          tables={admin.tables}
          dates={admin.dates}
          hoursByDate={admin.hoursByDate}
          members={members}
          rules={admin.rules}
          onClose={() => setEditing(null)}
        />
      )}
    </Flex>
  );
}
