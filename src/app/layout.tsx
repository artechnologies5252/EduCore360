import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "EduCore360 | School Management System",
  description: "A unified school management platform."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
