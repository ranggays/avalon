import type { Metadata } from "next";
import { SolanaProviders } from "@/components/solana-providers";
import "./globals.css";
import "@solana/wallet-adapter-react-ui/styles.css";

export const metadata: Metadata = {
  title: "Avalon - DeFi-Native Prime Brokerage",
  description:
    "Avalon unifies collateral, borrowing, and risk management across DeFi markets in one self-custodial prime brokerage experience.",
  icons: {
    icon: [
      { url: "/seo/favicon.ico" },
      { url: "/seo/favicon-32x32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: "/seo/apple-touch-icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="lenis" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <SolanaProviders>{children}</SolanaProviders>
      </body>
    </html>
  );
}
