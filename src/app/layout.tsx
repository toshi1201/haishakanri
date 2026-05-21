import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "配車管理君",
  description: "運送会社向け配車管理アプリ",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja" className="h-full">
      <body className="min-h-full flex flex-col bg-gray-50">{children}</body>
    </html>
  );
}
