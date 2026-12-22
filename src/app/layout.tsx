import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Blood Donation Management System",
  description: "Nidaamka Maareynta Dhiig-bixinta — donors, appointments, blood stock, hospital requests",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="so">
      <body>{children}</body>
    </html>
  );
}
