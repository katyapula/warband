"use client";

import { Descriptions, Tag, Typography } from "antd";
import { BrandTag } from "@/shared/ui/BrandTag";

/** What an admin sees of a member. Dates are ISO strings (serialisable). */
export type MemberCard = {
  id: string;
  username: string;
  fullName: string | null;
  email: string;
  phone: string | null;
  telegram: string | null;
  adminNotes: string | null;
  role: "MEMBER" | "ADMIN";
  createdAt: string;
};

const dash = <Typography.Text type="secondary">—</Typography.Text>;

/** Admin-only: a member's profile fields (the edit modal shows it above each booking). */
export function MemberDetails({ member }: { member: MemberCard }) {
  return (
    <Descriptions
      column={1}
      size="small"
      items={[
        { key: "fullName", label: "Повне ім’я", children: member.fullName ?? dash },
        {
          key: "email",
          label: "Ел. пошта",
          children: <a href={`mailto:${member.email}`}>{member.email}</a>,
        },
        {
          key: "phone",
          label: "Телефон",
          children: member.phone ? <a href={`tel:${member.phone.replace(/\s/g, "")}`}>{member.phone}</a> : dash,
        },
        {
          key: "telegram",
          label: "Telegram",
          children: member.telegram ? (
            <a href={`https://t.me/${member.telegram}`} target="_blank" rel="noreferrer">
              @{member.telegram}
            </a>
          ) : (
            dash
          ),
        },
        {
          key: "since",
          label: "Учасник з",
          children: new Intl.DateTimeFormat("uk-UA", { dateStyle: "medium" }).format(new Date(member.createdAt)),
        },
        {
          key: "notes",
          label: "Нотатки адміністратора",
          children: member.adminNotes ? <span style={{ whiteSpace: "pre-wrap" }}>{member.adminNotes}</span> : dash,
        },
      ]}
    />
  );
}

/** The member's username with their role. */
export function MemberTitle({ member }: { member: MemberCard }) {
  return (
    <span>
      {member.username}{" "}
      {member.role === "ADMIN" ? <BrandTag tone="accent">Адміністратор</BrandTag> : <Tag>Учасник</Tag>}
    </span>
  );
}
