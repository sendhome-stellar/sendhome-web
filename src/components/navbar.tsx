'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React, { useState } from 'react';
import { Coins, LogOut, ShieldCheck, Wallet } from 'lucide-react';
import { fundWithFriendbot } from '@/lib/friendbot';
import { useWallet } from '@/lib/wallet';

export function Navbar() {
  const pathname = usePathname();
  const { address, connecting, connect, disconnect } = useWallet();
  const [funding, setFunding] = useState(false);
  const [fundNotice, setFundNotice] = useState<string | null>(null);

  const handleFriendbot = async () => {
    if (!address) return;
    setFunding(true);
    setFundNotice(null);
    const res = await fundWithFriendbot(address);
    setFunding(false);
    setFundNotice(
      res.successful
        ? 'Funded with 10,000 testnet XLM'
        : res.detail ?? 'Friendbot funding failed',
    );
  };

  const navLinkClass = (href: string) =>
    `rounded-lg px-3 py-1.5 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
      pathname === href
        ? 'bg-indigo-600 text-white'
        : 'text-slate-700 hover:bg-slate-100'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900"
          >
            <ShieldCheck className="h-6 w-6 text-indigo-600" aria-hidden="true" />
            <span>SendHome</span>
          </Link>
          <span
            data-testid="network-badge"
            className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800"
          >
            <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />
            Stellar Testnet
          </span>
        </div>

        <nav aria-label="Primary" className="flex items-center gap-1">
          <Link href="/" className={navLinkClass('/')}>
            Fees
          </Link>
          <Link href="/sender" className={navLinkClass('/sender')}>
            Sender
          </Link>
          <Link href="/beneficiary" className={navLinkClass('/beneficiary')}>
            Beneficiary
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          {address ? (
            <>
              <button
                type="button"
                onClick={handleFriendbot}
                disabled={funding}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50"
              >
                <Coins className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                {funding ? 'Funding...' : 'Fund with Friendbot'}
              </button>
              <span
                data-testid="connected-address"
                className="rounded-lg bg-slate-100 px-2.5 py-1.5 font-mono text-xs text-slate-800"
              >
                {address.slice(0, 5)}...{address.slice(-4)}
              </span>
              <button
                type="button"
                onClick={disconnect}
                aria-label="Disconnect wallet"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={connect}
              disabled={connecting}
              data-testid="connect-wallet-btn"
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50"
            >
              <Wallet className="h-4 w-4" aria-hidden="true" />
              {connecting ? 'Connecting...' : 'Connect Wallet'}
            </button>
          )}
        </div>
      </div>
      {fundNotice && (
        <div
          role="status"
          className="border-t border-amber-200 bg-amber-50 px-4 py-1.5 text-center text-xs text-amber-900"
        >
          {fundNotice}
        </div>
      )}
    </header>
  );
}
