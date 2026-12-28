import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'MediStock - Pharmacy Inventory & Billing',
  description: 'Inventory and GST billing system for medical stores',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
