"use client";

import { Alert } from "antd";

/** Refused-write messages under a form: one line, or a list. Nothing when empty. */
export function ErrorList({ errors }: { errors: string[] }) {
  if (errors.length === 0) return null;
  return (
    <Alert
      style={{ marginTop: 12 }}
      type="error"
      role="alert"
      title={
        errors.length === 1 ? (
          errors[0]
        ) : (
          <ul style={{ margin: 0, paddingLeft: 16 }}>
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )
      }
    />
  );
}
