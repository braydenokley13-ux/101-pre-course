import type { Metadata } from "next";
import Link from "next/link";

import "./globals.css";

export const metadata: Metadata = {
  title: "BOW Sports Capital Zoom Game",
  description: "Team-based self-discovery game for sports business concepts."
};

export default function RootLayout({ children }: { children: React.ReactNode }): JSX.Element {
  return (
    <html lang="en">
      <body>
        <header className="site-header">
          <div className="header-inner">
            <h1>BOW Sports Capital</h1>
            <nav>
              <Link href="/">Home</Link>
              <Link href="/join">Join</Link>
              <Link href="/teacher">Teacher</Link>
            </nav>
          </div>
        </header>
        <main className="main-shell">{children}</main>
      </body>
    </html>
  );
}
