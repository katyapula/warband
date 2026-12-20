"use client";

import { App, Button, Flex, Typography } from "antd";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { count } from "@/shared/lib/plural";
import { brand } from "@/shared/ui/theme";
import { approveOnTablesAction, deleteOnTablesAction, type PanelResult } from "./actions";

/**
 * The panel at the bottom of the day view while tables are selected
 * (docs/adr/0003). Every button of the role is always enabled: the server
 * decides and says what happened. Members: Забронювати, Видалити мої
 * бронювання. Admins: Забронювати, Підтвердити, Видалити.
 */
export function SelectionPanel({
  tables,
  date,
  isAdmin,
  onBook,
  onDone,
}: {
  tables: { id: string; name: string }[];
  date: string;
  isAdmin: boolean;
  /** Opens the booking modal (or says why the day can't be booked). */
  onBook: () => void;
  /** After a successful approve or delete: clears the selection. */
  onDone: () => void;
}) {
  const { message, modal } = App.useApp();
  const router = useRouter();
  const [approving, startApprove] = useTransition();
  const tableIds = tables.map((t) => t.id);
  const names = tables.map((t) => t.name).join(", ");

  function show(result: PanelResult) {
    if (!result.ok) {
      message.warning(result.error);
      return;
    }
    message.success(result.message);
    onDone();
    router.refresh();
  }

  const confirmDelete = () =>
    modal.confirm({
      title: isAdmin ? "Видалити всі бронювання на обраних столах?" : "Видалити ваші бронювання на обраних столах?",
      content: (
        <>
          <p style={{ margin: "0 0 8px" }}>{names}</p>
          <p style={{ margin: 0 }}>
            {isAdmin
              ? "Зникнуть усі бронювання цього дня на цих столах, у будь-якому стані. Цю дію не можна скасувати."
              : "Зникнуть ваші бронювання цього дня на цих столах, які ще не почалися. Цю дію не можна скасувати."}
          </p>
        </>
      ),
      okText: "Видалити",
      okButtonProps: { danger: true },
      cancelText: "Ні",
      focusable: { autoFocusButton: "cancel" },
      mask: { closable: true },
      onOk: async () => show(await deleteOnTablesAction({ tableIds, date })),
    });

  return (
    <div
      role="region"
      aria-label="Дії з обраними столами"
      style={{
        position: "fixed",
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 100,
        padding: "12px 16px calc(12px + env(safe-area-inset-bottom))",
        background: brand.surface,
        borderTop: `1px solid ${brand.line}`,
        boxShadow: "0 -4px 16px rgba(0, 0, 0, 0.4)",
      }}
    >
      <Flex gap={8} align="center" justify="space-between" wrap style={{ maxWidth: 1100, margin: "0 auto" }}>
        <Typography.Text aria-live="polite">Обрано {count(tables.length, ["стіл", "столи", "столів"])}</Typography.Text>
        <Flex gap={8} wrap>
          <Button type="primary" onClick={onBook}>
            Забронювати
          </Button>
          {isAdmin && (
            <Button
              loading={approving}
              onClick={() => startApprove(async () => show(await approveOnTablesAction({ tableIds, date })))}
            >
              Підтвердити
            </Button>
          )}
          <Button danger onClick={confirmDelete}>
            {isAdmin ? "Видалити" : "Видалити мої бронювання"}
          </Button>
        </Flex>
      </Flex>
    </div>
  );
}
