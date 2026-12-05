import Link from "next/link";
import { requireAdminPage } from "@/shared/lib/auth/session";

export const metadata = { title: "Адміністрування · Warband" };

const sections = [
  { href: "/admin/members", title: "Учасники", text: "Профілі, нотатки адміністратора та ролі" },
  { href: "/admin/tables", title: "Столи", text: "Додавання, редагування та деактивація столів" },
  { href: "/admin/settings", title: "Налаштування", text: "Дані клубу та типові робочі години" },
];

// Admin home: a card per admin area. Plain elements, styled in globals.css (.wb-admin-*).
export default async function AdminPage() {
  await requireAdminPage("/admin");

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <h2 style={{ margin: 0 }}>Адміністрування</h2>
      <ul className="wb-admin-grid">
        {sections.map((s) => (
          <li key={s.href}>
            <Link href={s.href} className="wb-admin-card">
              <span className="wb-admin-card-title">
                {s.title}
                <span aria-hidden className="wb-admin-card-arrow">
                  →
                </span>
              </span>
              <span className="wb-admin-card-text">{s.text}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
