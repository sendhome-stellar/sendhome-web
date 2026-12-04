'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React, { useState } from 'react';
import { Bell, Coins, LogOut, ShieldCheck, Wallet } from 'lucide-react';
import { api } from '@/lib/api';
import { fundWithFriendbot } from '@/lib/friendbot';
import { STELLAR_NETWORK } from '@/lib/soroban';
import { useWallet } from '@/lib/wallet';

export function Navbar() {
  const pathname = usePathname();
  const {
    address,
    connecting,
    apiToken,
    authenticating,
    connect,
    disconnect,
    authenticateApi,
  } = useWallet();
  const [funding, setFunding] = useState(false);
  const [fundNotice, setFundNotice] = useState<string | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [authErr, setAuthErr] = useState<string | null>(null);

  const notificationsQuery = useQuery({
    queryKey: ['notifications', address, apiToken],
    enabled: Boolean(address && apiToken),
    queryFn: () => api.listNotifications(apiToken!),
    refetchInterval: 30_000,
  });

  const unreadCount = (notificationsQuery.data ?? []).filter(
    (n) => !n.readAt,
  ).length;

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

  const handleSignIn = async () => {
    setAuthErr(null);
    try {
      await authenticateApi();
    } catch (err) {
      setAuthErr(
        err instanceof Error ? err.message : 'API authentication failed',
      );
    }
  };

  const handleMarkRead = async (id: string) => {
    if (!apiToken) return;
    await api.markNotificationRead(id, apiToken).catch(() => undefined);
    void notificationsQuery.refetch();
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
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
              STELLAR_NETWORK === 'mainnet'
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                : 'border-amber-300 bg-amber-50 text-amber-800'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                STELLAR_NETWORK === 'mainnet' ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
              aria-hidden="true"
            />
            {STELLAR_NETWORK === 'mainnet'
              ? 'Stellar Mainnet'
              : 'Stellar Testnet'}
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

        <div className="relative flex items-center gap-2">
          {address ? (
            <>
              {STELLAR_NETWORK === 'testnet' && (
                <button
                  type="button"
                  onClick={handleFriendbot}
                  disabled={funding}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50"
                >
                  <Coins className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                  {funding ? 'Funding...' : 'Fund with Friendbot'}
                </button>
              )}

              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="Notifications"
                className="relative rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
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

              {notifOpen && (
                <div className="absolute right-0 top-11 z-40 w-80 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-xs font-bold text-slate-900">
                      Notifications
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-slate-500 hover:text-slate-800"
                    >
                      Close
                    </button>
                  </div>

                  {!apiToken ? (
                    <div className="mt-3 space-y-2 text-xs">
                      <p className="text-slate-600">
                        Sign a SEP-10 challenge with your wallet to view your
                        private allowance &amp; earmark alerts.
                      </p>
                      {authErr && (
                        <p className="text-rose-600">{authErr}</p>
                      )}
                      <button
                        type="button"
                        disabled={authenticating}
                        onClick={handleSignIn}
                        className="w-full rounded-lg bg-indigo-600 px-3 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                      >
                        {authenticating
                          ? 'Signing challenge...'
                          : 'Sign in to view notifications'}
                      </button>
                    </div>
                  ) : notificationsQuery.isLoading ? (
                    <p className="mt-3 text-xs text-slate-500">
                      Loading notifications...
                    </p>
                  ) : (notificationsQuery.data ?? []).length === 0 ? (
                    <p className="mt-3 text-xs text-slate-500">
                      No notifications yet.
                    </p>
                  ) : (
                    <ul className="mt-2 max-h-64 divide-y divide-slate-100 overflow-y-auto text-xs">
                      {(notificationsQuery.data ?? []).map((n) => (
                        <li
                          key={n.id}
                          onClick={() => {
                            if (!n.readAt) void handleMarkRead(n.id);
                          }}
                          className={`cursor-pointer py-2.5 ${
                            n.readAt ? 'opacity-60' : 'font-medium'
                          }`}
                        >
                          <p className="text-slate-900">{n.title}</p>
                          <p className="mt-0.5 text-slate-600">{n.body}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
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
