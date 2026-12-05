import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Inter, Oswald } from "next/font/google";
import { AntdRegistry } from "@ant-design/nextjs-registry";
import { AppShell } from "@/shared/ui/AppShell";
import { Header } from "@/widgets/header/Header";
import "./globals.css";

const body = Inter({ subsets: ["latin", "cyrillic"], variable: "--font-body" });
const display = Oswald({ subsets: ["latin", "cyrillic"], weight: ["500", "600"], variable: "--font-display" });

export const metadata: Metadata = {
  title: "Warband",
  description: "Бронювання ігрових столів у клубі",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="uk" className={`${body.variable} ${display.variable}`}>
      {/* Browser extensions (e.g. ColorZilla's cz-shortcut-listen) add attributes
          to <body> before React loads. This only silences attribute mismatches on
          <body> itself; children are still checked. */}
      <body suppressHydrationWarning>
        <AntdRegistry>
          <AppShell header={<Header />}>{children}</AppShell>
        </AntdRegistry>
      </body>
    </html>
  );
}
