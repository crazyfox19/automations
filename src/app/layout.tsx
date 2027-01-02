import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const title = "Job Search: tech jobs anywhere, matched to your CV";
const description =
  "Pick your tech roles and add your CV if you like. Every morning at 7:00 you get matching jobs from anywhere in the world, scored out of 100. With a CV, we write your application when you ask.";

// The share image is opengraph-image.jpg, next to this file.
export const metadata: Metadata = {
  metadataBase: new URL("https://jobs.annastack.com"),
  title,
  description,
  openGraph: { title, description, siteName: "Job Search", type: "website" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#0b1f3a",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* Marks that scripts run, so entrance animations may hold content back until it is in view. */}
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
      </head>
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
