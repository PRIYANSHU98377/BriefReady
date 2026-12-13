import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BriefReady - turn a vague client message into a clear brief",
  description:
    "Paste a vague project request. Get a verified, editable brief with the client's own words as proof and the exact questions to ask. Nothing is invented.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
