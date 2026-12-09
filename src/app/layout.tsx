import type { Metadata, Viewport } from "next";
import { Fredoka, Nunito } from "next/font/google";
import { OceanBackground } from "@/components/ocean";
import { ToastProvider } from "@/components/ui";
import "./globals.css";

const fredoka = Fredoka({
  variable: "--font-fredoka",
  subsets: ["latin", "latin-ext"],
  weight: ["500", "600"],
  display: "swap",
});

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Reseptit",
  description: "Omat reseptit, ostoslistat ja kokkausmuistiinpanot.",
  // Home-screen app on iPhone: full screen, short name under the icon. "default" keeps
  // dark status-bar text on the pink theme colour (the light sea is too pale for white text).
  appleWebApp: { capable: true, title: "Reseptit", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  // Next writes only the newer `mobile-web-app-capable`; iOS before 16.4 needs this one.
  other: { "apple-mobile-web-app-capable": "yes" },
  // Anyone with the link can edit, so the app must never show up in search results.
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false },
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffdcec",
  colorScheme: "only light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fi"
      className={`${fredoka.variable} ${nunito.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <OceanBackground />
        <ToastProvider>
          <div className="relative z-10 flex flex-1 flex-col">{children}</div>
        </ToastProvider>
      </body>
    </html>
  );
}
