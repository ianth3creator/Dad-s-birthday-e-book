import type { Metadata, Viewport } from "next";
import { Hanken_Grotesk, Instrument_Serif } from "next/font/google";
import { SmoothScroll } from "@/components/providers/smooth-scroll";
import { SUBLINE, TITLE } from "@/lib/content";
import "./globals.css";

// next/font self-hosts both families: files are served from our own domain, no requests to Google.
const serif = Instrument_Serif({
  variable: "--font-instrument",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
});

const sans = Hanken_Grotesk({
  variable: "--font-hanken",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const host = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL;

export const metadata: Metadata = {
  metadataBase: new URL(host ? `https://${host}` : "http://localhost:3000"),
  title: TITLE,
  description: SUBLINE,
  // a private family page: keep it out of search results
  robots: { index: false, follow: false },
  openGraph: { title: TITLE, description: SUBLINE, images: ["/gate/day-1080.webp"] },
};

export const viewport: Viewport = {
  themeColor: "#0e0a07",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable} antialiased`} data-scroll-locked="">
      <body>
        {/* without JavaScript the gate can't be opened: let the page scroll and play the gate's entrance */}
        <noscript>
          <style>{"html[data-scroll-locked]{overflow:auto}*{animation-play-state:running!important}"}</style>
        </noscript>
        <SmoothScroll>{children}</SmoothScroll>
      </body>
    </html>
  );
}
