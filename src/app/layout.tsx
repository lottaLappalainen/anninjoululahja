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
