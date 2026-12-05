"use client";

import { Skeleton } from "antd";

/**
 * Placeholder shown while a page's server data loads (app/loading.tsx), so a
 * click gets an answer at once. Generic on purpose: it stands in for every page.
 */
export function PageSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Завантаження…" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <Skeleton.Input active size="large" style={{ width: 240 }} />
      <Skeleton active paragraph={{ rows: 6 }} title={false} />
    </div>
  );
}
