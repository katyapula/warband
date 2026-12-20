"use client";

import { Card, Flex, Tabs, Typography } from "antd";
import type { ComponentProps } from "react";
import Link from "next/link";
import type { MyBooking } from "@/entities/booking/myBookings";
import { StatusTag } from "@/entities/booking/ui/StatusTag";
import { DeleteBookingButton } from "@/features/delete-booking/DeleteBookingButton";
import { formatDate } from "@/shared/lib/time";
import { BrandTag } from "@/shared/ui/BrandTag";
import { EmptyState } from "@/shared/ui/EmptyState";
import { brand } from "@/shared/ui/theme";

function BookingRow({ b }: { b: MyBooking }) {
  const day = formatDate(b.date, { weekday: "short", day: "numeric", month: "short" });
  return (
    <li style={{ padding: "10px 0", borderTop: `1px solid ${brand.line}` }}>
      <Flex gap={8} align="center" wrap>
        <Link href={`/?date=${b.date}`}>
          <Typography.Text strong style={{ fontVariantNumeric: "tabular-nums" }}>
            {day} · {b.time}
          </Typography.Text>
        </Link>
        <span>{b.tableName}</span>
        <StatusTag status={b.status} />
        {b.onInactiveDay && (
          <BrandTag tone="brass" title="Клуб деактивував цей день уже після вашого бронювання. Адміністратор із цим розбереться.">
            ⚠ У неактивний день
          </BrandTag>
        )}
        {b.overlap && (
          <BrandTag tone="brass" title="Час цього бронювання перетинається з іншим на цьому столі. Адміністратор із цим розбереться.">
            Перетин часу
          </BrandTag>
        )}
        {b.canDelete && (
          <span style={{ marginLeft: "auto" }}>
            <DeleteBookingButton bookingId={b.id} who={`${day}, ${b.time}, ${b.tableName}`} />
          </span>
        )}
      </Flex>
      {b.note && (
        <Typography.Text type="secondary" style={{ display: "block", fontSize: 13 }}>
          {b.note}
        </Typography.Text>
      )}
      {b.adminComment && (
        <Typography.Text style={{ display: "block", fontSize: 13 }}>
          <Typography.Text type="secondary">Адміністратор:</Typography.Text> {b.adminComment}
        </Typography.Text>
      )}
    </li>
  );
}

function List({ bookings, empty }: { bookings: MyBooking[]; empty: ComponentProps<typeof EmptyState> }) {
  if (bookings.length === 0) return <EmptyState {...empty} />;
  return (
    <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
      {bookings.map((b) => (
        <BookingRow key={b.id} b={b} />
      ))}
    </ul>
  );
}

/** Own bookings: Upcoming (not yet ended) and Past, with status and admin comment. */
export function MyBookingsList({ upcoming, past }: { upcoming: MyBooking[]; past: MyBooking[] }) {
  return (
    <Card title={<h1 style={{ margin: 0, fontSize: 20 }}>Мої бронювання</h1>}>
      <Tabs
        items={[
          {
            key: "upcoming",
            label: `Майбутні (${upcoming.length})`,
            children: (
              <List
                bookings={upcoming}
                empty={{ title: "Майбутніх бронювань немає", action: { href: "/", label: "Забронювати стіл" } }}
              />
            ),
          },
          {
            key: "past",
            label: `Минулі (${past.length})`,
            children: <List bookings={past} empty={{ title: "Минулих бронювань ще немає" }} />,
          },
        ]}
      />
    </Card>
  );
}
