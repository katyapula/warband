"use client";

import {
  App,
  Button,
  Form,
  Input,
  Modal,
  Popconfirm,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
} from "antd";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import {
  ADMIN_NOTES_MAX,
  FULL_NAME_MAX,
  PHONE_MAX,
  USERNAME_MAX,
} from "@/entities/user/model";
import type { MemberRow } from "@/entities/user/repository";
import { applyFieldErrors, clearErrorsOnChange } from "@/shared/ui/fieldErrors";
import { setMemberRoleAction, updateMemberAction } from "./actions";
import { BrandTag } from "@/shared/ui/BrandTag";

export type MemberListRow = Omit<MemberRow, "createdAt"> & {
  isYou: boolean;
  /** Why this member's role can't be changed by the viewer, or null. */
  roleLock: string | null;
};

type Values = {
  username: string;
  fullName: string;
  phone: string;
  telegram: string;
  adminNotes: string;
};

const dash = <Typography.Text type="secondary">—</Typography.Text>;

function matches(m: MemberListRow, query: string): boolean {
  const q = query.trim().toLocaleLowerCase();
  if (!q) return true;
  return [m.username, m.fullName, m.email, m.phone, m.telegram].some((v) =>
    v?.toLocaleLowerCase().includes(q),
  );
}

export function MembersManager({ members }: { members: MemberListRow[] }) {
  const { message } = App.useApp();
  const router = useRouter();
  const [form] = Form.useForm<Values>();
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<MemberListRow | null>(null);
  const [saving, startSaving] = useTransition();
  const [changingId, setChangingId] = useState<string | null>(null);

  const visible = useMemo(() => members.filter((m) => matches(m, query)), [members, query]);

  async function submit() {
    if (!editing) return;
    const values = await form.validateFields();
    startSaving(async () => {
      const result = await updateMemberAction(editing.id, values);
      if (!result.ok) {
        if (!applyFieldErrors(form, result.fieldErrors)) message.error(result.error);
        return;
      }
      message.success(`${values.username}: збережено.`);
      setEditing(null);
      router.refresh();
    });
  }

  async function changeRole(m: MemberListRow) {
    const to = m.role === "ADMIN" ? "MEMBER" : "ADMIN";
    setChangingId(m.id);
    const result = await setMemberRoleAction(m.id, to);
    setChangingId(null);
    if (!result.ok) return message.error(result.error);
    message.success(to === "ADMIN" ? `${m.username} тепер адміністратор.` : `${m.username} тепер учасник.`);
    router.refresh();
  }

  return (
    <>
      <Space style={{ width: "100%", justifyContent: "space-between", marginBottom: 16 }} wrap>
        <Typography.Title level={2} style={{ margin: 0 }}>
          Учасники
        </Typography.Title>
        <Input.Search
          placeholder="Пошук: ім’я, пошта, телефон, Telegram"
          aria-label="Пошук учасників"
          allowClear
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          style={{ width: 320, maxWidth: "100%" }}
        />
      </Space>

      <Table<MemberListRow>
        rowKey="id"
        dataSource={visible}
        pagination={false}
        scroll={{ x: true }}
        locale={{ emptyText: query ? "Немає учасників за цим запитом." : "Учасників ще немає." }}
        columns={[
          {
            title: "Ім’я користувача",
            dataIndex: "username",
            render: (username: string, m) => (
              <Space size={4}>
                {username}
                {m.isYou && <Tag>Ви</Tag>}
              </Space>
            ),
          },
          { title: "Повне ім’я", dataIndex: "fullName", render: (v: string | null) => v ?? dash },
          { title: "Ел. пошта", dataIndex: "email" },
          { title: "Телефон", dataIndex: "phone", render: (v: string | null) => v ?? dash },
          {
            title: "Telegram",
            dataIndex: "telegram",
            render: (v: string | null) => (v ? `@${v}` : dash),
          },
          {
            title: "Роль",
            dataIndex: "role",
            render: (role: MemberListRow["role"]) =>
              role === "ADMIN" ? <BrandTag tone="accent">Адміністратор</BrandTag> : <Tag>Учасник</Tag>,
          },
          {
            title: "",
            key: "actions",
            align: "right",
            render: (_, m) => {
              const roleLabel = m.role === "ADMIN" ? "Зняти адміністратора" : "Зробити адміністратором";
              const roleButton = (
                <Button
                  size="small"
                  danger={m.role === "ADMIN"}
                  disabled={m.roleLock !== null}
                  loading={changingId === m.id}
                >
                  {roleLabel}
                </Button>
              );
              return (
                <Space>
                  <Button size="small" onClick={() => setEditing(m)}>
                    Редагувати
                  </Button>
                  {m.roleLock ? (
                    <Tooltip title={m.roleLock}>
                      {/* A disabled button swallows hover; the span keeps the tooltip working. */}
                      <span tabIndex={0} aria-label={`${roleLabel}: ${m.roleLock}`}>
                        {roleButton}
                      </span>
                    </Tooltip>
                  ) : (
                    <Popconfirm
                      title={
                        m.role === "ADMIN"
                          ? `Зняти права адміністратора з ${m.username}?`
                          : `Зробити ${m.username} адміністратором?`
                      }
                      description={
                        m.role === "ADMIN"
                          ? "Втратить доступ до сторінок адміністрування."
                          : "Зможе керувати бронюваннями, учасниками, столами й налаштуваннями."
                      }
                      okText={roleLabel}
                      onConfirm={() => changeRole(m)}
                    >
                      {roleButton}
                    </Popconfirm>
                  )}
                </Space>
              );
            },
          },
        ]}
      />

      <Modal
        title={editing ? `Редагувати: ${editing.username}` : ""}
        open={editing !== null}
        okText="Зберегти"
        confirmLoading={saving}
        onOk={submit}
        onCancel={() => setEditing(null)}
        destroyOnHidden
      >
        {editing && (
          <Form
            form={form}
            onValuesChange={clearErrorsOnChange(form)}
            layout="vertical"
            preserve={false}
            onFinish={submit}
            initialValues={{
              username: editing.username,
              fullName: editing.fullName ?? "",
              phone: editing.phone ?? "",
              telegram: editing.telegram ?? "",
              adminNotes: editing.adminNotes ?? "",
            }}
          >
            <Form.Item
              name="username"
              label="Ім’я користувача"
              rules={[{ required: true, whitespace: true, message: "Вкажіть ім’я користувача." }]}
            >
              <Input maxLength={USERNAME_MAX} />
            </Form.Item>
            <Form.Item label="Ел. пошта" extra="Адреса для входу через Google; її не можна змінити.">
              <Input value={editing.email} disabled />
            </Form.Item>
            <Form.Item name="fullName" label="Повне ім’я">
              <Input maxLength={FULL_NAME_MAX} />
            </Form.Item>
            <Form.Item name="phone" label="Телефон">
              <Input maxLength={PHONE_MAX} inputMode="tel" />
            </Form.Item>
            <Form.Item name="telegram" label="Telegram">
              <Input prefix="@" maxLength={33} />
            </Form.Item>
            <Form.Item name="adminNotes" label="Нотатки адміністратора" extra="Бачать лише адміністратори.">
              <Input.TextArea maxLength={ADMIN_NOTES_MAX} showCount autoSize={{ minRows: 3 }} />
            </Form.Item>
          </Form>
        )}
      </Modal>
    </>
  );
}
