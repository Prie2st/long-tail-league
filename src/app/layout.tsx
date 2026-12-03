import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Long Tail League: free daily fantasy for stocks, memes, gold and AI tokens",
  description:
    "Draft 5 assets from tokenized stocks, Solana meme coins, gold and AI tokens. Pick a captain. Beat everyone over 24 hours. Free to play, entries signed on Solana.",
};

export const viewport: Viewport = { themeColor: "#10172a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}
