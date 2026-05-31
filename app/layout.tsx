import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Theory Arena",
  description: "Program, duel, and rank game theory bots."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
