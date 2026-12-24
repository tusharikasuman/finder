import type { Metadata } from "next";
import Link from "next/link";
import { currentUser } from "@/lib/session";
import "./globals.css";

export const metadata: Metadata = { title: "Basera: find a home and a flatmate", description: "PGs, flats and flatmates near tech hubs, plus a rent agreement check." };

export default async function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="band top">
          <Link href="/" className="logo">Basera</Link>
          <nav><Link href="/">Homes</Link><Link href="/flatmates">Flatmates</Link><Link href="/agreement">Agreement check</Link><Link href="/post">Post a home</Link>{await currentUser() ? <Link href="/account">Account</Link> : <Link href="/signin">Sign in</Link>}</nav>
        </header>
        <main>{children}</main>
        <footer className="band foot">Homes and people marked &ldquo;Sample&rdquo; are made up while Basera is being built.</footer>
      </body>
    </html>
  );
}
