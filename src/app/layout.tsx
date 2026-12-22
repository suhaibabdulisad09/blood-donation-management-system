import "./globals.css";
import type { Metadata, Viewport } from "next";
import PwaRegister from "@/components/PwaRegister";

export const metadata: Metadata = {
  title: "Blood Donation Management System",
  description: "Nidaamka Maareynta Dhiig-bixinta — donors, appointments, blood stock, hospital requests",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icons/icon-192.png", apple: "/icons/icon-192.png" },
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Blood Donation" },
};

export const viewport: Viewport = { themeColor: "#b91c1c" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body><PwaRegister />{children}</body>
    </html>
  );
}
