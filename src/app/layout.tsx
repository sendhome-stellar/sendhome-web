import type { Metadata } from 'next';
import React from 'react';
import { Navbar } from '@/components/navbar';
import './globals.css';
import { Providers } from './providers';

export const metadata: Metadata = {
  title: 'SendHome — Cross-Border Family Remittance Vaults on Stellar',
  description:
    'Low-cost cross-border remittances with scheduled allowances and approved payee earmarks on Stellar Soroban.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <Providers>
          <Navbar />
          <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
        </Providers>
      </body>
    </html>
  );
}
