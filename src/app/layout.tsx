import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Barlow } from "next/font/google";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Asterion Nexus", template: "%s | Asterion Nexus" },
  description: "Trusted procedures and specialist allocation, Release 1.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ff7a1a",
};

const barlow = Barlow({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-barlow", display: "swap" });

const themeScript = `try{var t=localStorage.getItem("nexus.theme");if(t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches)document.documentElement.classList.add("dark")}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-GB" className={barlow.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
