import type { Metadata } from "next";
import { Geist_Mono, Instrument_Sans } from "next/font/google";
import { Providers } from "@/lib/providers";
import "./globals.css";

// Instrument Sans: warm but exact, for the interface. Geist Mono: figures read as codes (roll, receipt, money).
const ui = Instrument_Sans({ variable: "--font-ui", subsets: ["latin"] });
const figures = Geist_Mono({ variable: "--font-figures", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "itscool · School management", template: "%s · itscool" },
  description: "Multi-tenant school operations: academics, attendance, exams, homework, finance, and family portals.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${ui.variable} ${figures.variable} h-full antialiased`}>
      <body className="min-h-full bg-canvas text-foreground">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
