import type { Metadata } from "next";
import "./globals.css";
import { Header } from "@/components/layout/header";

export const metadata: Metadata = {
  title: "NutriGrowth AI | 斯伯特集团 AI 内容增长中枢",
  description: "营养健康品牌 AI 内容增长多 Agent 工作流 Demo",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body className="grid h-dvh grid-rows-[auto_minmax(0,1fr)] overflow-hidden antialiased">
        <Header />
        <main className="relative min-h-0 overflow-x-hidden overflow-y-auto">{children}</main>
      </body>
    </html>
  );
}
