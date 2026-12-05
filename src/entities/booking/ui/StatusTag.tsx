import { BrandTag, type TagTone } from "@/shared/ui/BrandTag";
import type { ShownStatus } from "../status";

const look: Record<ShownStatus, { label: string; tone: TagTone }> = {
  PENDING: { label: "Очікує", tone: "brass" },
  APPROVED: { label: "Підтверджено", tone: "moss" },
  CANCELLED: { label: "Скасовано", tone: "muted" },
  EXPIRED: { label: "Протерміновано", tone: "muted" },
  COMPLETED: { label: "Завершено", tone: "text" },
};

export function StatusTag({ status }: { status: ShownStatus }) {
  const { label, tone } = look[status];
  return <BrandTag tone={tone}>{label}</BrandTag>;
}
