import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const SITE_URL = "https://viral-gajera.github.io/gsoc-explorer";
const OG_IMAGE_URL = `${SITE_URL}/assets/image-1.png`;

export const metadata: Metadata = {
  metadataBase: new URL(`${SITE_URL}/`),
  title: "GSoC Explorer | Search 510+ Orgs & 12,000+ Projects",
  description:
    "Explore Google Summer of Code organizations and projects (2016–present) with boolean logic, regex, field-scoped queries, nested visual filters, year heatmaps, and CSV/JSON export.",
  keywords: [
    "Google Summer of Code",
    "GSoC",
    "GSoC organizations",
    "GSoC projects",
    "GSoC explorer",
    "open source",
    "GSoC 2026",
    "GSoC archive",
    "GSoC search",
  ],
  authors: [{ name: "Viral Gajera", url: "https://github.com/Viral-Gajera" }],
  creator: "Viral Gajera",
  alternates: {
    canonical: `${SITE_URL}/`,
  },
  openGraph: {
    type: "website",
    url: `${SITE_URL}/`,
    siteName: "GSoC Explorer",
    title: "GSoC Explorer | Search 510+ Orgs & 12,000+ Projects",
    description:
      "Search and filter Google Summer of Code organizations and projects (2016–present) with boolean logic, regex, visual rule builder, year heatmaps, and CSV/JSON export.",
    images: [
      {
        url: OG_IMAGE_URL,
        width: 1200,
        height: 630,
        alt: "GSoC Explorer interface screenshot",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "GSoC Explorer | Search 510+ Orgs & 12,000+ Projects",
    description:
      "Search and filter Google Summer of Code organizations and projects (2016–present) with boolean logic, regex, visual rule builder, year heatmaps, and CSV/JSON export.",
    images: [OG_IMAGE_URL],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
    },
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "GSoC Explorer",
  url: `${SITE_URL}/`,
  description:
    "Explore Google Summer of Code organizations and projects (2016–present) with boolean logic, regex, field-scoped queries, nested visual filters, year heatmaps, and CSV/JSON export.",
  applicationCategory: "DeveloperApplication",
  operatingSystem: "Any",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "INR",
  },
  author: {
    "@type": "Person",
    name: "Viral Gajera",
    url: "https://github.com/Viral-Gajera",
  },
};

// Runs synchronously before hydration to prevent theme flash
const themeInitScript = `
(function() {
  try {
    var stored = localStorage.getItem('color-scheme');
    var meta = document.querySelector('meta[name="color-scheme"]');
    var content = (stored === 'light' || stored === 'dark') ? stored : 'light dark';
    if (meta) meta.setAttribute('content', content);
    var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    var isDark = stored === 'dark' || (!stored && prefersDark);
    document.documentElement.classList.toggle('dark', isDark);
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="min-h-full flex flex-col bg-background text-foreground selection:bg-primary/20">
        <a
          href="#main-content"
          className="visually-hidden fixed top-3 left-3 z-50 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground shadow-md"
        >
          Skip to main content
        </a>
        <TooltipProvider delay={150}>{children}</TooltipProvider>
      </body>
    </html>
  );
}
