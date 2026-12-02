'use client';

import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { ArrowRight, Clock, DollarSign, Sparkles } from 'lucide-react';
import { api, type FeeComparisonResponse } from '@/lib/api';

const CORRIDORS = [
  { id: 'US_NG', label: 'United States -> Nigeria (NGN)', fx: 1580, src: 'USD', dst: 'NGN' },
  { id: 'UK_NG', label: 'United Kingdom -> Nigeria (NGN)', fx: 2010, src: 'GBP', dst: 'NGN' },
  { id: 'US_GH', label: 'United States -> Ghana (GHS)', fx: 15.6, src: 'USD', dst: 'GHS' },
  { id: 'US_KE', label: 'United States -> Kenya (KES)', fx: 129.5, src: 'USD', dst: 'KES' },
  { id: 'UK_KE', label: 'United Kingdom -> Kenya (KES)', fx: 164.5, src: 'GBP', dst: 'KES' },
];

function localFallbackCompare(corridorId: string, amount: number): FeeComparisonResponse {
  const c = CORRIDORS.find((item) => item.id === corridorId) ?? CORRIDORS[0];
  const safeAmount = Math.max(1, amount || 200);
  const sendHomeFee = Number((safeAmount * 0.008 + 0.0001).toFixed(4));
  const mtoFee = Number((4.99 + safeAmount * 0.06).toFixed(2));
  const bankFee = Number((15 + safeAmount * 0.08).toFixed(2));

  return {
    corridor: c.id,
    label: c.label,
    sendAmount: safeAmount,
    sourceCurrency: c.src,
    targetCurrency: c.dst,
    fxRate: c.fx,
    providers: {
      sendHome: {
        name: 'SendHome (Stellar + Anchor)',
        stellarNetworkFee: 0.0001,
        anchorFee: Number((safeAmount * 0.008).toFixed(4)),
        totalFee: sendHomeFee,
        effectiveFeePercent: Number(((sendHomeFee / safeAmount) * 100).toFixed(2)),
        recipientReceives: Number(((safeAmount - sendHomeFee) * c.fx).toFixed(2)),
        settlementTime: '~5 seconds on Stellar',
      },
      typicalMto: {
        name: 'Typical MTO',
        totalFee: mtoFee,
        effectiveFeePercent: Number(((mtoFee / safeAmount) * 100).toFixed(2)),
        recipientReceives: Number((Math.max(0, safeAmount - mtoFee) * c.fx).toFixed(2)),
        settlementTime: '1-2 business days',
      },
      typicalBank: {
        name: 'Typical Bank Wire',
        totalFee: bankFee,
        effectiveFeePercent: Number(((bankFee / safeAmount) * 100).toFixed(2)),
        recipientReceives: Number((Math.max(0, safeAmount - bankFee) * c.fx).toFixed(2)),
        settlementTime: '2-5 business days',
      },
    },
    savingsVsBank: Number((bankFee - sendHomeFee).toFixed(2)),
    savingsVsMto: Number((mtoFee - sendHomeFee).toFixed(2)),
  };
}

export function FeeComparisonWidget() {
  const [corridor, setCorridor] = useState('US_NG');
  const [amountInput, setAmountInput] = useState('200');
  const numericAmount = Math.max(1, Number(amountInput) || 200);

  const { data, isFetching } = useQuery({
    queryKey: ['fee-compare', corridor, numericAmount],
    queryFn: async () => {
      try {
        return await api.compareFees(corridor, numericAmount);
      } catch {
        return localFallbackCompare(corridor, numericAmount);
      }
    },
  });

  const comparison = data ?? localFallbackCompare(corridor, numericAmount);

  return (
    <section
      aria-labelledby="fee-widget-heading"
      className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2
            id="fee-widget-heading"
            className="text-xl font-bold text-slate-900"
          >
            Remittance Fee &amp; Speed Comparison
          </h2>
          <p className="text-sm text-slate-600">
            See how much more reaches your family on Stellar vs traditional banks and MTOs.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Save {comparison.sourceCurrency} {comparison.savingsVsBank.toFixed(2)} vs Bank
        </span>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Corridor
          </span>
          <select
            value={corridor}
            onChange={(e) => setCorridor(e.target.value)}
            aria-label="Remittance corridor"
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          >
            {CORRIDORS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Send Amount ({comparison.sourceCurrency})
          </span>
          <div className="relative mt-1.5">
            <DollarSign
              className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="number"
              min={1}
              step="10"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              aria-label="Send amount"
              className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            />
          </div>
        </label>
      </div>

      <div
        aria-busy={isFetching}
        className="mt-6 grid gap-4 md:grid-cols-3"
      >
        <div className="rounded-2xl border-2 border-indigo-600 bg-indigo-50/60 p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-indigo-950">
              {comparison.providers.sendHome.name}
            </span>
            <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[11px] font-semibold text-white">
              Best Value
            </span>
          </div>
          <p className="mt-3 text-2xl font-extrabold text-slate-900">
            {comparison.targetCurrency}{' '}
            {comparison.providers.sendHome.recipientReceives.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Total fee: {comparison.sourceCurrency}{' '}
            {comparison.providers.sendHome.totalFee.toFixed(2)} (
            {comparison.providers.sendHome.effectiveFeePercent}%)
          </p>
          <p className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-indigo-800">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {comparison.providers.sendHome.settlementTime}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
          <span className="text-sm font-semibold text-slate-800">
            {comparison.providers.typicalMto.name}
          </span>
          <p className="mt-3 text-2xl font-bold text-slate-800">
            {comparison.targetCurrency}{' '}
            {comparison.providers.typicalMto.recipientReceives.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Total fee: {comparison.sourceCurrency}{' '}
            {comparison.providers.typicalMto.totalFee.toFixed(2)} (
            {comparison.providers.typicalMto.effectiveFeePercent}%)
          </p>
          <p className="mt-2 inline-flex items-center gap-1 text-xs text-slate-500">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {comparison.providers.typicalMto.settlementTime}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
          <span className="text-sm font-semibold text-slate-800">
            {comparison.providers.typicalBank.name}
          </span>
          <p className="mt-3 text-2xl font-bold text-slate-800">
            {comparison.targetCurrency}{' '}
            {comparison.providers.typicalBank.recipientReceives.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Total fee: {comparison.sourceCurrency}{' '}
            {comparison.providers.typicalBank.totalFee.toFixed(2)} (
            {comparison.providers.typicalBank.effectiveFeePercent}%)
          </p>
          <p className="mt-2 inline-flex items-center gap-1 text-xs text-slate-500">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {comparison.providers.typicalBank.settlementTime}
          </p>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-end gap-3 text-xs text-slate-500">
        <span>Indicative FX: 1 {comparison.sourceCurrency} = {comparison.fxRate} {comparison.targetCurrency}</span>
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        <a href="/sender" className="font-semibold text-indigo-600 hover:underline">
          Open Sender Vault
        </a>
      </div>
    </section>
  );
}
