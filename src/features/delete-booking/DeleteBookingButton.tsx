"use client";

import { App, Button } from "antd";
import { useRouter } from "next/navigation";
import { deleteBookingAction } from "./actions";

/**
 * Delete, confirmed in a modal. Nothing is kept: the booking disappears for
 * everyone, including the booker's My bookings. The modal shows a spinner on
 * its OK button while the delete runs and closes when it's done.
 */
export function DeleteBookingButton({
  bookingId,
  who,
  subtle = false,
}: {
  bookingId: string;
  /** What's being deleted, e.g. "orkboy, 12:00–14:00". */
  who: string;
  /** Text-style button (in a row of admin actions). */
  subtle?: boolean;
}) {
  const { message, modal } = App.useApp();
  const router = useRouter();

  const confirm = () =>
    modal.confirm({
      title: "Видалити бронювання?",
      content: (
        <>
          <p style={{ margin: "0 0 8px" }}>{who}</p>
          <p style={{ margin: 0 }}>
            Бронювання зникне повністю, а стіл стане вільним для інших. Цю дію не можна скасувати.
          </p>
        </>
      ),
      okText: "Видалити",
      okButtonProps: { danger: true },
      cancelText: "Ні",
      focusable: { autoFocusButton: "cancel" },
      mask: { closable: true }, // a backdrop click is the same as Ні: nothing happens
      onOk: async () => {
        const result = await deleteBookingAction({ id: bookingId });
        if (!result.ok) {
          message.error(result.error);
          return;
        }
        message.success("Бронювання видалено.");
        router.refresh();
      },
    });

  return (
    <Button size="small" danger type={subtle ? "text" : "default"} aria-label={`Видалити: ${who}`} onClick={confirm}>
      Видалити
    </Button>
  );
}
