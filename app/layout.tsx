import type { Metadata } from "next";
import { Mukta, Shrikhand } from "next/font/google";
import Link from "next/link";
import { NAME } from "@/lib/brand";
import { currentUser } from "@/lib/session";
import "./globals.css";

const body = Mukta({ subsets: ["latin", "latin-ext"], weight: ["400", "600", "800"], variable: "--body" });
const display = Shrikhand({ subsets: ["latin"], weight: "400", variable: "--display" });

export const metadata: Metadata = { title: `${NAME}: find a home and a flatmate`, description: "PGs, flats and flatmates near tech hubs in five Indian cities." };

export default async function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable}`}>
      <body>
        <header className="band top">
          <Link href="/" className="logo">
            <svg viewBox="0 0 48 24" aria-hidden="true"><path fillRule="evenodd" d="M12 0a12 12 0 1 0 11.300 16H30v6h6v-6h4v4h6V9H23.600A12 12 0 0 0 12 0zm0 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10z" /></svg>{NAME}</Link>
          <nav><Link href="/">Homes</Link><Link href="/flatmates">Flatmates</Link><Link href="/owners">For owners</Link>{await currentUser() ? <Link href="/account">Account</Link> : <Link href="/signin">Sign in</Link>}</nav>
        </header>
        <main>{children}</main>
        <footer className="band foot"><p>Homes and people marked &ldquo;Sample&rdquo; are made up while {NAME} is being built.</p>
          <p>Areas and metro stations: © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a></p></footer>
      </body>
    </html>
  );
}
