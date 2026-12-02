import Link from 'next/link';
import React from 'react';
import { CalendarClock, Lock, ShieldCheck, Smartphone } from 'lucide-react';
import { FeeComparisonWidget } from '@/components/fee-comparison-widget';

export default function HomePage() {
  return (
    <div className="space-y-10">
      <section className="rounded-3xl bg-gradient-to-br from-indigo-950 via-indigo-900 to-slate-900 px-6 py-12 text-white shadow-lg sm:px-10">
        <div className="max-w-3xl space-y-4">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-800/80 px-3 py-1 text-xs font-semibold text-indigo-100">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Powered by Stellar Anchors &amp; Soroban Smart Contracts
          </span>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            Send money home in seconds — with scheduled allowances and protected earmarks.
          </h1>
          <p className="text-base text-indigo-100 sm:text-lg">
            Stop losing 5–10% to bank wires and waiting days. Cash in through Stellar SEP-24 anchors, fund a programmable Soroban family vault in USDC, schedule recurring allowances, and lock funds for school fees, rent, or medical bills.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/sender"
              className="rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-indigo-950 shadow hover:bg-indigo-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              Launch Sender Dashboard
            </Link>
            <Link
              href="/beneficiary"
              className="rounded-xl border border-indigo-400/50 bg-indigo-800/40 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-800/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              Open Beneficiary View
            </Link>
          </div>
        </div>
      </section>

      <FeeComparisonWidget />

      <section className="grid gap-6 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <CalendarClock className="h-6 w-6 text-indigo-600" aria-hidden="true" />
          <h3 className="mt-3 text-base font-bold text-slate-900">
            Scheduled Allowances
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            Set weekly or monthly per-beneficiary allowances with configurable carry-over caps enforced on-chain.
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <Lock className="h-6 w-6 text-indigo-600" aria-hidden="true" />
          <h3 className="mt-3 text-base font-bold text-slate-900">
            Payee-Locked Earmarks
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            Reserve funds for a school, clinic, or landlord wallet. Released funds can only go to the approved payee.
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <Smartphone className="h-6 w-6 text-indigo-600" aria-hidden="true" />
          <h3 className="mt-3 text-base font-bold text-slate-900">
            Local Anchor Cash-Out
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            Beneficiaries claim allowances and cash out to local currency via SEP-24 interactive anchor rails.
          </p>
        </div>
      </section>
    </div>
  );
}
