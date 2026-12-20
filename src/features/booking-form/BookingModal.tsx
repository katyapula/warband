"use client";

import { Alert, App, Button, Flex, Form, Input, Modal, Select, Typography } from "antd";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { endChoices, startChoices, widestRange, type Gap, type SlotRules } from "@/entities/booking/gaps";
import { BOOKING_NOTE_MAX } from "@/entities/booking/rules";
import { count } from "@/shared/lib/plural";
import { toMinutes } from "@/shared/lib/time";
import { createBookingAction } from "./actions";

const label = (t: string) => (t === "24:00" ? "24:00 (опівночі)" : t);
const options = (times: string[]) => times.map((t) => ({ value: t, label: label(t) }));

/**
 * The member's Забронювати for the selected tables on one day (docs/adr/0003):
 * start and end within the day's hours, Whole day, and a note. The server
 * checks every table and books all or none; each booking starts pending.
 */
export function BookingModal({
  open,
  onClose,
  onBooked,
  tables,
  date,
  dateLabel,
  hours,
  gaps,
  rules,
}: {
  open: boolean;
  onClose: () => void;
  /** After a successful booking (clears the selection). */
  onBooked: () => void;
  tables: { id: string; name: string }[];
  date: string;
  dateLabel: string;
  hours: { openTime: string; closeTime: string };
  /** The day's bookable time (hours, from now on); other bookings aren't known here. */
  gaps: Gap[];
  rules: SlotRules;
}) {
  const { message } = App.useApp();
  const router = useRouter();
  const starts = startChoices(gaps, rules);
  // Starts with the widest range: the whole day, or what's left of it today.
  const [startTime, setStartTime] = useState<string | null>(() => widestRange(gaps, rules)?.startTime ?? null);
  const [endTime, setEndTime] = useState<string | null>(() => widestRange(gaps, rules)?.endTime ?? null);
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();

  const ends = startTime ? endChoices(gaps, startTime, rules) : [];
  const open_ = toMinutes(hours.openTime)!;
  const close = toMinutes(hours.closeTime)!;
  const wholeDayFree = gaps.some((g) => g.start === open_ && g.end === close);

  function pickStart(next: string) {
    setStartTime(next);
    setErrors([]);
    const nextEnds = endChoices(gaps, next, rules);
    if (!endTime || !nextEnds.includes(endTime)) setEndTime(nextEnds[0] ?? null);
  }

  function submit() {
    if (!startTime || !endTime) return;
    setErrors([]);
    startTransition(async () => {
      const result = await createBookingAction({ tableIds: tables.map((t) => t.id), date, startTime, endTime, note });
      if (!result.ok) {
        setErrors(result.errors);
        return;
      }
      message.success(
        result.count > 1
          ? `Заброньовано ${count(result.count, ["стіл", "столи", "столів"])}. Адміністратор розгляне бронювання.`
          : "Заброньовано. Адміністратор розгляне бронювання.",
      );
      onBooked();
      onClose();
      router.refresh();
    });
  }

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title={`Забронювати: ${tables.map((t) => t.name).join(", ")}`}
      okText="Забронювати"
      onOk={submit}
      okButtonProps={{ loading: pending, disabled: !startTime || !endTime }}
      cancelButtonProps={{ disabled: pending }}
      destroyOnHidden
    >
      <Flex vertical gap={12}>
        <Typography.Text type="secondary">
          {dateLabel} · відкрито {hours.openTime}–{hours.closeTime}
        </Typography.Text>
        <Form layout="vertical" component="div">
          <Form.Item label="Час" style={{ marginBottom: 12 }}>
            <Flex gap={12} align="center" wrap>
              <Select
                aria-label="Час початку"
                style={{ width: 110 }}
                value={startTime}
                options={options(starts)}
                onChange={pickStart}
              />
              <span aria-hidden>–</span>
              <Select
                aria-label="Час завершення"
                style={{ width: 160 }}
                value={endTime}
                options={options(ends)}
                onChange={(t) => {
                  setEndTime(t);
                  setErrors([]);
                }}
              />
              <Button
                disabled={!wholeDayFree}
                title={wholeDayFree ? undefined : "Частина дня вже минула."}
                onClick={() => {
                  setStartTime(hours.openTime);
                  setEndTime(hours.closeTime);
                  setErrors([]);
                }}
              >
                Увесь день
              </Button>
            </Flex>
          </Form.Item>
          <Form.Item label="Нотатка" htmlFor="booking-note" extra="Необов’язково: гра, кількість гравців…" style={{ marginBottom: 0 }}>
            <Input.TextArea
              id="booking-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={BOOKING_NOTE_MAX}
              autoSize={{ minRows: 2, maxRows: 5 }}
            />
          </Form.Item>
        </Form>
        <Typography.Text type="secondary">
          {tables.length > 1
            ? "Бронюємо всі обрані столи або жоден. Бронювання очікуватимуть, доки адміністратор їх не підтвердить."
            : "Бронювання очікуватиме, доки адміністратор його не підтвердить."}
        </Typography.Text>
        {errors.length > 0 && (
          <Alert type="error" role="alert" title={errors.length === 1 ? errors[0] : <ul style={{ margin: 0, paddingLeft: 16 }}>{errors.map((e) => <li key={e}>{e}</li>)}</ul>} />
        )}
      </Flex>
    </Modal>
  );
}
