"use client";

import { App, Button, Divider, Flex, Form, Input, Modal, Select, Typography } from "antd";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ADMIN_COMMENT_MAX } from "@/entities/booking/adminInput";
import { WALK_IN_CONTACT_MAX, WALK_IN_NAME_MAX } from "@/entities/booking/booker";
import type { Gap, SlotRules } from "@/entities/booking/gaps";
import { BOOKING_NOTE_MAX } from "@/entities/booking/rules";
import type { ShownStatus } from "@/entities/booking/status";
import { StatusTag } from "@/entities/booking/ui/StatusTag";
import { MemberDetails, MemberTitle, type MemberCard } from "@/entities/user/ui/MemberCard";
import { BrandTag } from "@/shared/ui/BrandTag";
import { formatDate, toMinutes } from "@/shared/lib/time";
import { saveTableBookingsAction } from "./actions";
import { ErrorList } from "./ErrorList";
import { TimeRangeField } from "./TimeRangeField";

/** A booking as the admin day view has it. */
export type TableBooking = {
  id: string;
  time: string;
  startTime: string;
  endTime: string;
  label: string;
  isWalkIn: boolean;
  memberId: string | null;
  status: ShownStatus | null;
  note: string | null;
  walkInContact: string | null;
  adminComment: string | null;
  /** Open and not started: everything can change. Otherwise only the admin comment. */
  canEdit: boolean;
  onInactiveDay: boolean;
  overlap: boolean;
};

type Entry = {
  id: string;
  tableId: string;
  date: string;
  startTime: string | null;
  endTime: string | null;
  note: string;
  adminComment: string;
  walkInName: string;
  walkInContact: string;
  deleted: boolean;
};

type Hours = { openTime: string; closeTime: string };

/** The whole working day as one gap: other bookings are left to the server. */
const dayGaps = (hours: Hours | undefined): Gap[] =>
  hours ? [{ start: toMinutes(hours.openTime)!, end: toMinutes(hours.closeTime)! }] : [];

/**
 * The pencil next to a table card (docs/adr/0003): every booking of the table
 * on the day, one after another, each with the booker's card and its edit
 * form, plus Видалити to mark it for deletion. One Зберегти saves everything,
 * all or none; overlaps are saved and flagged. Bookings that can't be edited
 * any more (started, expired, completed, cancelled) only take the comment.
 */
export function TableBookingsModal({
  table,
  date,
  bookings,
  tables,
  dates,
  hoursByDate,
  members,
  rules,
  onClose,
}: {
  table: { id: string; name: string };
  date: string;
  bookings: TableBooking[];
  /** Active tables, to move a booking to. */
  tables: { id: string; name: string }[];
  /** Active dates from today to the end of the window, to move a booking to. */
  dates: string[];
  hoursByDate: Record<string, Hours>;
  /** Profiles of the members booked on this day, by id. */
  members: Record<string, MemberCard>;
  rules: SlotRules;
  onClose: () => void;
}) {
  const { message } = App.useApp();
  const router = useRouter();
  const [entries, setEntries] = useState<Entry[]>(() =>
    bookings.map((b) => ({
      id: b.id,
      tableId: table.id,
      date,
      startTime: b.startTime,
      endTime: b.endTime,
      note: b.note ?? "",
      adminComment: b.adminComment ?? "",
      walkInName: b.isWalkIn ? b.label : "",
      walkInContact: b.walkInContact ?? "",
      deleted: false,
    })),
  );
  const [errors, setErrors] = useState<string[]>([]);
  const [byBooking, setByBooking] = useState<Record<string, string[]>>({});
  const [saving, startSaving] = useTransition();

  const update = (id: string, patch: Partial<Entry>) => {
    setEntries((all) => all.map((e) => (e.id === id ? { ...e, ...patch } : e)));
    setByBooking((all) => Object.fromEntries(Object.entries(all).filter(([key]) => key !== id)));
  };

  function save() {
    setErrors([]);
    setByBooking({});
    const missing = entries.filter((e) => !e.deleted && (!e.startTime || !e.endTime));
    if (missing.length)
      return setByBooking(Object.fromEntries(missing.map((e) => [e.id, ["Оберіть час початку й завершення."]])));
    startSaving(async () => {
      const result = await saveTableBookingsAction({
        edits: entries
          .filter((e) => !e.deleted)
          .map((e) => {
            const b = bookings.find((x) => x.id === e.id)!;
            return {
              id: e.id,
              tableId: e.tableId,
              date: e.date,
              startTime: e.startTime,
              endTime: e.endTime,
              note: e.note,
              adminComment: e.adminComment,
              walkIn: b.isWalkIn && b.canEdit ? { name: e.walkInName, contact: e.walkInContact } : undefined,
            };
          }),
        deletes: entries.filter((e) => e.deleted).map((e) => e.id),
      });
      if (!result.ok) {
        setErrors(result.errors);
        setByBooking(result.byBooking);
        return;
      }
      message.success("Зміни збережено.");
      onClose();
      router.refresh();
    });
  }

  const tableOptions = tables.map((t) => ({ value: t.id, label: t.name }));
  const dateOptions = (current: string) =>
    (dates.includes(current) ? dates : [current, ...dates]).map((d) => ({
      value: d,
      label: `${formatDate(d, { weekday: "short", day: "numeric", month: "short" })}${dates.includes(d) ? "" : " (неактивний)"}`,
    }));

  return (
    <Modal
      open
      onCancel={onClose}
      width={640}
      title={`Бронювання · ${table.name} · ${formatDate(date, { weekday: "short", day: "numeric", month: "short" })}`}
      okText="Зберегти"
      onOk={save}
      okButtonProps={{ loading: saving, disabled: entries.length === 0 }}
      cancelText="Скасувати"
      cancelButtonProps={{ disabled: saving }}
    >
      {entries.length === 0 && <Typography.Text type="secondary">Бронювань немає.</Typography.Text>}
      {entries.map((e, i) => {
        const b = bookings.find((x) => x.id === e.id)!;
        const member = b.memberId ? members[b.memberId] : undefined;
        const who = `${b.label}, ${b.time}`;
        const locked = !b.canEdit || e.deleted;
        return (
          <section key={e.id} aria-label={who}>
            {i > 0 && <Divider style={{ margin: "16px 0" }} />}
            <Flex justify="space-between" align="start" gap={8} wrap>
              <Flex gap={8} align="center" wrap>
                <Typography.Text strong style={{ fontVariantNumeric: "tabular-nums" }}>
                  {b.time}
                </Typography.Text>
                {member ? <MemberTitle member={member} /> : <span>{b.label}</span>}
                {b.isWalkIn && <BrandTag tone="muted">Гість</BrandTag>}
                {b.status && <StatusTag status={b.status} />}
                {b.overlap && <BrandTag tone="brass">Перетин часу</BrandTag>}
                {b.onInactiveDay && <BrandTag tone="brass">⚠ У неактивний день</BrandTag>}
              </Flex>
              <Button
                size="small"
                danger={!e.deleted}
                aria-label={e.deleted ? `Повернути: ${who}` : `Видалити: ${who}`}
                onClick={() => update(e.id, { deleted: !e.deleted })}
              >
                {e.deleted ? "Повернути" : "Видалити"}
              </Button>
            </Flex>

            {e.deleted ? (
              <Typography.Paragraph type="danger" style={{ margin: "8px 0 0" }}>
                Буде видалено після збереження. Цю дію не можна скасувати.
              </Typography.Paragraph>
            ) : (
              <>
                {member && (
                  <div style={{ marginTop: 8 }}>
                    <MemberDetails member={member} />
                  </div>
                )}
                <Form layout="vertical" component="div" style={{ marginTop: 12 }}>
                  {b.isWalkIn && (
                    <Flex gap={12} wrap>
                      <Form.Item label="Ім’я гостя" htmlFor={`name-${e.id}`} style={{ marginBottom: 12, flex: 1, minWidth: 160 }}>
                        <Input
                          id={`name-${e.id}`}
                          value={e.walkInName}
                          maxLength={WALK_IN_NAME_MAX}
                          disabled={locked}
                          onChange={(ev) => update(e.id, { walkInName: ev.target.value })}
                        />
                      </Form.Item>
                      <Form.Item label="Контакт гостя" htmlFor={`contact-${e.id}`} style={{ marginBottom: 12, flex: 1, minWidth: 160 }}>
                        <Input
                          id={`contact-${e.id}`}
                          value={e.walkInContact}
                          maxLength={WALK_IN_CONTACT_MAX}
                          placeholder="Телефон, Telegram…"
                          disabled={locked}
                          onChange={(ev) => update(e.id, { walkInContact: ev.target.value })}
                        />
                      </Form.Item>
                    </Flex>
                  )}
                  {b.canEdit && (
                    <>
                      <Flex gap={12} wrap>
                        <Form.Item label="Стіл" style={{ marginBottom: 12, minWidth: 160, flex: 1 }}>
                          <Select
                            aria-label={`Стіл · ${who}`}
                            value={e.tableId}
                            options={tableOptions}
                            onChange={(tableId: string) => update(e.id, { tableId })}
                          />
                        </Form.Item>
                        <Form.Item label="Дата" style={{ marginBottom: 12, minWidth: 160, flex: 1 }}>
                          <Select
                            aria-label={`Дата · ${who}`}
                            value={e.date}
                            options={dateOptions(date)}
                            onChange={(d: string) => update(e.id, { date: d })}
                          />
                        </Form.Item>
                      </Flex>
                      <Form.Item
                        label="Час"
                        style={{ marginBottom: 12 }}
                        extra={
                          hoursByDate[e.date]
                            ? `Відкрито ${hoursByDate[e.date]!.openTime}–${hoursByDate[e.date]!.closeTime}`
                            : "Цей день неактивний: оберіть іншу дату, щоб перенести бронювання."
                        }
                      >
                        <TimeRangeField
                          gaps={dayGaps(hoursByDate[e.date])}
                          hours={hoursByDate[e.date] ?? null}
                          rules={rules}
                          startTime={e.startTime}
                          endTime={e.endTime}
                          idPrefix={who}
                          onChange={(startTime, endTime) => update(e.id, { startTime, endTime })}
                        />
                      </Form.Item>
                      <Form.Item label="Нотатка" htmlFor={`note-${e.id}`} style={{ marginBottom: 12 }}>
                        <Input.TextArea
                          id={`note-${e.id}`}
                          value={e.note}
                          maxLength={BOOKING_NOTE_MAX}
                          autoSize={{ minRows: 1, maxRows: 4 }}
                          onChange={(ev) => update(e.id, { note: ev.target.value })}
                        />
                      </Form.Item>
                    </>
                  )}
                  {!b.canEdit && b.note && (
                    <Typography.Paragraph type="secondary" style={{ margin: "0 0 12px" }}>
                      Нотатка: {b.note}
                    </Typography.Paragraph>
                  )}
                  <Form.Item
                    label="Коментар адміністратора"
                    htmlFor={`comment-${e.id}`}
                    extra={b.canEdit ? "Бачать автор бронювання та адміністратори." : "Це бронювання вже не змінити; коментар — можна."}
                    style={{ marginBottom: 0 }}
                  >
                    <Input.TextArea
                      id={`comment-${e.id}`}
                      value={e.adminComment}
                      maxLength={ADMIN_COMMENT_MAX}
                      autoSize={{ minRows: 1, maxRows: 4 }}
                      onChange={(ev) => update(e.id, { adminComment: ev.target.value })}
                    />
                  </Form.Item>
                </Form>
              </>
            )}
            <ErrorList errors={byBooking[e.id] ?? []} />
          </section>
        );
      })}
      <ErrorList errors={errors} />
    </Modal>
  );
}
