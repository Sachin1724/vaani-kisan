import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Oriya } from "next/font/google";
import "./globals.css";

// Inter for interface text; Noto Sans Oriya renders the Odia script every message is written in.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const oriya = Noto_Sans_Oriya({ variable: "--font-oriya", subsets: ["oriya"], weight: ["400", "500", "600"] });

export const metadata: Metadata = {
  title: "Vaani Kisan · voice payment check (demo)",
  description: "Prototype: a farmer asks in Odia whether a Kisan payment arrived, and hears why if it didn't. Synthetic data only.",
};

export const viewport: Viewport = { themeColor: "#F5EFE6" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${inter.variable} ${oriya.variable} antialiased`}>{children}</body>
    </html>
  );
}
