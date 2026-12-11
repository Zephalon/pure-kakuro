import type { Metadata, Viewport } from "next";
import { Schibsted_Grotesk, Shippori_Mincho } from "next/font/google";
import { Splash } from "@/components/Splash";
import { I18nProvider } from "@/i18n/I18nProvider";
import { APP_NAME, DEFAULT_LOCALE } from "@/i18n/locale";
import { SETTINGS_KEY } from "@/settings/settings";
import "./globals.css";

// Fonts are downloaded at build time and served with the app, so they work offline.
const bodyFont = Schibsted_Grotesk({ variable: "--font-body", subsets: ["latin"] });
const displayFont = Shippori_Mincho({ variable: "--font-display", subsets: ["latin"], weight: "700" });

export const metadata: Metadata = {
  title: APP_NAME,
  description: "Kakuro without distractions. Any grid size, notes, offline, printable.",
  // The .ico is for browsers that do not take an SVG, and for everything that asks for /favicon.ico unprompted.
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: "/apple-icon.png",
  },
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f5f0" },
    { media: "(prefers-color-scheme: dark)", color: "#0c0e14" },
  ],
};

// Runs before the first paint, so a theme chosen in the settings does not flash in late.
const applyStoredTheme = `try{var t=JSON.parse(localStorage.getItem(${JSON.stringify(SETTINGS_KEY)})||"{}").theme;if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The provider corrects `lang` once the browser language is known.
    <html lang={DEFAULT_LOCALE} className={`${bodyFont.variable} ${displayFont.variable}`} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: applyStoredTheme }} />
        <I18nProvider fallback={<Splash />}>{children}</I18nProvider>
      </body>
    </html>
  );
}
