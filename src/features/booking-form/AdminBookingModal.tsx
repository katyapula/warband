"use client";

import { Alert, App, AutoComplete, Form, Input, Modal, Segmented } from "antd";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ADMIN_COMMENT_MAX } from "@/entities/booking/adminInput";
import {
  matchMembers,
  resolveBooker,
  WALK_IN_CONTACT_MAX,
  WALK_IN_NAME_MAX,
  type Booker,
  type BookerOption,
} from "@/entities/booking/booker";
import { widestRange, type Gap, type SlotRules } from "@/entities/booking/gaps";
import { BOOKING_NOTE_MAX } from "@/entities/booking/rules";
import { count } from "@/shared/lib/plural";
import { adminCreateBookingAction } from "./actions";
import { ErrorList } from "./ErrorList";
import { TimeRangeField } from "./TimeRangeField";

/** Add: book for someone else (the booker field) or for the admin themselves. */
type BookFor = "other" | "self";

/**
 * Admin Забронювати for the selected tables on the day shown (docs/adr/0003):
 * for someone else (a member from the autocomplete, or a typed name that makes
 * a walk-in booking) or for the admin themselves. Approved from the start;
 * overlaps are saved and flagged. All tables or none.
 */
export function AdminBookingModal({
  tables,
  date,
  dateLabel,
  hours,
  gaps,
  members,
  selfId,
  rules,
  onClose,
  onBooked,
}: {
  tables: { id: string; name: string }[];
  date: string;
  dateLabel: string;
  hours: { openTime: string; closeTime: string };
  /** The day's bookable time (hours, from now on). */
  gaps: Gap[];
  members: BookerOption[];
  /** The signed-in admin's member id. */
  selfId: string;
  rules: SlotRules;
  onClose: () => void;
  /** After a successful booking (clears the selection). */
  onBooked: () => void;
}) {
  const { message } = App.useApp();
  const router = useRouter();
  // Starts with the widest range: the whole day, or what's left of it today.
  const widest = widestRange(gaps, rules);

  const [bookFor, setBookFor] = useState<BookFor>("other");
  const [bookerText, setBookerText] = useState("");
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [contact, setContact] = useState("");
  const [startTime, setStartTime] = useState<string | null>(widest?.startTime ?? null);
  const [endTime, setEndTime] = useState<string | null>(widest?.endTime ?? null);
  const [note, setNote] = useState("");
  const [adminComment, setAdminComment] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, startSaving] = useTransition();

  const booker: Booker | null =
    bookFor === "self" ? { kind: "member", id: selfId } : resolveBooker({ text: bookerText, pickedId, contact }, members);
  const bookerMember = booker?.kind === "member" ? members.find((m) => m.id === booker.id) : undefined;

  function submit() {
    setErrors([]);
    if (!startTime || !endTime) return setErrors(["Оберіть час початку й завершення."]);
    if (!booker) return setErrors(["Вкажіть, для кого бронювання."]);
    startSaving(async () => {
      const result = await adminCreateBookingAction({
        tableIds: tables.map((t) => t.id),
        date,
        startTime,
        endTime,
        note,
        adminComment,
        booker,
      });
      if (!result.ok) return setErrors(result.errors);
      message.success(
        result.count > 1
          ? `Заброньовано й підтверджено ${count(result.count, ["стіл", "столи", "столів"])}.`
          : "Заброньовано й підтверджено.",
      );
      onBooked();
      onClose();
      router.refresh();
    });
  }

  return (
    <Modal
      open
      onCancel={onClose}
      title={`Нове бронювання · ${tables.map((t) => t.name).join(", ")}`}
      okText="Забронювати"
      onOk={submit}
      okButtonProps={{ loading: saving }}
      cancelButtonProps={{ disabled: saving }}
    >
      <Form layout="vertical" component="div">
        <Form.Item
          label="Бронювання"
          extra={bookFor === "self" ? "На ваше ім’я; одразу підтверджене." : undefined}
          style={{ marginBottom: 12 }}
        >
          <Segmented<BookFor>
            aria-label="Для кого бронювання"
            value={bookFor}
            onChange={setBookFor}
            options={[
              { value: "other", label: "Для іншого" },
              { value: "self", label: "Для себе" },
            ]}
          />
        </Form.Item>
        {bookFor === "other" && (
          <>
            <Form.Item
              label="Для кого"
              htmlFor="booker"
              extra={
                bookerMember
                  ? `Учасник: ${bookerMember.username}${bookerMember.fullName ? ` (${bookerMember.fullName})` : ""}`
                  : booker
                    ? "Не учасник: це буде бронювання для гостя."
                    : "Введіть ім’я учасника або гостя."
              }
              style={{ marginBottom: 12 }}
            >
              <AutoComplete
                id="booker"
                value={bookerText}
                options={matchMembers(bookerText, members).map((m) => ({
                  value: m.id,
                  label: m.fullName ? `${m.username} · ${m.fullName}` : m.username,
                }))}
                onSelect={(id: string) => {
                  setPickedId(id);
                  setBookerText(members.find((m) => m.id === id)?.username ?? "");
                }}
                onChange={(text: string) => {
                  // Selecting fires onChange with the id first; onSelect then sets the username.
                  if (members.some((m) => m.id === text)) return;
                  setBookerText(text);
                  setPickedId(null);
                }}
                maxLength={WALK_IN_NAME_MAX}
                autoFocus
              />
            </Form.Item>
            {booker?.kind === "walkIn" && (
              <Form.Item label="Контакт гостя" htmlFor="walkin-contact" extra="Необов’язково. Бачать лише адміністратори." style={{ marginBottom: 12 }}>
                <Input
                  id="walkin-contact"
                  value={contact}
                  maxLength={WALK_IN_CONTACT_MAX}
                  placeholder="Телефон, Telegram…"
                  onChange={(e) => setContact(e.target.value)}
                />
              </Form.Item>
            )}
          </>
        )}

        <Form.Item label="Час" style={{ marginBottom: 12 }} extra={`${dateLabel} · відкрито ${hours.openTime}–${hours.closeTime}`}>
          <TimeRangeField
            gaps={gaps}
            hours={hours}
            rules={rules}
            startTime={startTime}
            endTime={endTime}
            onChange={(s, e) => {
              setStartTime(s);
              setEndTime(e);
              setErrors([]);
            }}
          />
        </Form.Item>

        <Form.Item label="Нотатка" htmlFor="admin-booking-note" style={{ marginBottom: 12 }}>
          <Input.TextArea
            id="admin-booking-note"
            value={note}
            maxLength={BOOKING_NOTE_MAX}
            autoSize={{ minRows: 1, maxRows: 4 }}
            onChange={(e) => setNote(e.target.value)}
          />
        </Form.Item>
        <Form.Item label="Коментар адміністратора" htmlFor="admin-booking-comment" extra="Бачать автор бронювання та адміністратори." style={{ marginBottom: 0 }}>
          <Input.TextArea
            id="admin-booking-comment"
            value={adminComment}
            maxLength={ADMIN_COMMENT_MAX}
            autoSize={{ minRows: 1, maxRows: 4 }}
            onChange={(e) => setAdminComment(e.target.value)}
          />
        </Form.Item>
      </Form>
      {tables.length > 1 && (
        <Alert style={{ marginTop: 12 }} type="info" showIcon title="Бронюємо всі обрані столи або жоден." />
      )}
      <ErrorList errors={errors} />
    </Modal>
  );
}
