import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kindred — a little closer, anytime",
  description: "Thoughtful conversations with characters made just for you.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
