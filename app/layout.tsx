import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Кадр — студия рисования манги",
  description: "Расписание уроков, запись и подбор занятий по рисованию манги",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
