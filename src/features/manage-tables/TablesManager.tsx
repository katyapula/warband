"use client";

import { App, Button, Form, Input, Modal, Popconfirm, Space, Table, Tag, Typography } from "antd";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { TABLE_DESCRIPTION_MAX, TABLE_NAME_MAX, type TableInput } from "@/entities/table/model";
import type { TableRow } from "@/entities/table/repository";
import { applyFieldErrors, clearErrorsOnChange } from "@/shared/ui/fieldErrors";
import { BrandTag } from "@/shared/ui/BrandTag";
import {
  createTableAction,
  setTableActiveAction,
  updateTableAction,
  type TableActionResult,
} from "./actions";

type Editing = { mode: "create" } | { mode: "edit"; table: TableRow } | null;

export function TablesManager({ tables }: { tables: TableRow[] }) {
  const { message } = App.useApp();
  const router = useRouter();
  const [form] = Form.useForm<TableInput>();
  const [editing, setEditing] = useState<Editing>(null);
  const [saving, startSaving] = useTransition();
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const openCreate = () => setEditing({ mode: "create" });
  const openEdit = (table: TableRow) => setEditing({ mode: "edit", table });

  function showErrors(result: Extract<TableActionResult, { ok: false }>) {
    if (!applyFieldErrors(form, result.fieldErrors)) message.error(result.error);
  }

  async function submit() {
    const values = await form.validateFields();
    startSaving(async () => {
      const result =
        editing?.mode === "edit"
          ? await updateTableAction(editing.table.id, values)
          : await createTableAction(values);
      if (!result.ok) return showErrors(result);
      message.success(editing?.mode === "edit" ? "Стіл оновлено." : "Стіл додано.");
      setEditing(null);
      router.refresh();
    });
  }

  async function toggle(table: TableRow) {
    setTogglingId(table.id);
    const result = await setTableActiveAction(table.id, !table.isActive);
    setTogglingId(null);
    if (!result.ok) return message.error(result.error);
    message.success(table.isActive ? `${table.name}: деактивовано.` : `${table.name}: знову активний.`);
    router.refresh();
  }

  return (
    <>
      <Space style={{ width: "100%", justifyContent: "space-between", marginBottom: 16 }} wrap>
        <Typography.Title level={2} style={{ margin: 0 }}>
          Столи
        </Typography.Title>
        <Button type="primary" onClick={openCreate}>
          Додати стіл
        </Button>
      </Space>

      <Table<TableRow>
        rowKey="id"
        dataSource={tables}
        pagination={false}
        scroll={{ x: true }}
        locale={{ emptyText: "Столів ще немає. Додайте перший." }}
        columns={[
          {
            title: "Назва",
            dataIndex: "name",
            render: (name: string, t) => (
              <Typography.Text type={t.isActive ? undefined : "secondary"}>{name}</Typography.Text>
            ),
          },
          {
            title: "Опис",
            dataIndex: "description",
            render: (d: string | null) =>
              d ?? <Typography.Text type="secondary">—</Typography.Text>,
          },
          {
            title: "Стан",
            dataIndex: "isActive",
            render: (active: boolean) =>
              active ? <BrandTag tone="moss">Активний</BrandTag> : <Tag>Неактивний</Tag>,
          },
          {
            title: "",
            key: "actions",
            align: "right",
            render: (_, t) => (
              <Space>
                <Button size="small" onClick={() => openEdit(t)}>
                  Редагувати
                </Button>
                {t.isActive ? (
                  <Popconfirm
                    title={`Деактивувати ${t.name}?`}
                    description="Його не можна буде забронювати. Наявні бронювання залишаться як є."
                    okText="Деактивувати"
                    onConfirm={() => toggle(t)}
                  >
                    <Button size="small" danger loading={togglingId === t.id}>
                      Деактивувати
                    </Button>
                  </Popconfirm>
                ) : (
                  <Button size="small" loading={togglingId === t.id} onClick={() => toggle(t)}>
                    Активувати
                  </Button>
                )}
              </Space>
            ),
          },
        ]}
      />

      <Modal
        title={editing?.mode === "edit" ? `Редагувати: ${editing.table.name}` : "Додати стіл"}
        open={editing !== null}
        okText={editing?.mode === "edit" ? "Зберегти" : "Додати"}
        confirmLoading={saving}
        onOk={submit}
        onCancel={() => setEditing(null)}
        destroyOnHidden
      >
        <Form
          form={form}
          onValuesChange={clearErrorsOnChange(form)}
          layout="vertical"
          preserve={false}
          initialValues={
            editing?.mode === "edit"
              ? { name: editing.table.name, description: editing.table.description ?? "" }
              : { name: "", description: "" }
          }
          onFinish={submit}
        >
          <Form.Item
            name="name"
            label="Назва"
            rules={[{ required: true, whitespace: true, message: "Вкажіть назву." }]}
          >
            <Input maxLength={TABLE_NAME_MAX} autoFocus />
          </Form.Item>
          <Form.Item name="description" label="Опис" extra="Необов’язково, напр. розмір чи террейн.">
            <Input.TextArea maxLength={TABLE_DESCRIPTION_MAX} showCount autoSize={{ minRows: 2 }} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
