'use client';

import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
} from 'lucide-react';
import { stellarExpertTxUrl } from '@/lib/soroban';

export interface TxStatus {
  state: 'idle' | 'pending' | 'success' | 'error';
  message?: string;
  txHash?: string;
}

export function TxStatusBanner({ status }: { status: TxStatus }) {
  if (status.state === 'idle') return null;

  if (status.state === 'pending') {
    return (
      <div
        role="status"
        className="flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-900"
      >
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        <span>{status.message ?? 'Submitting transaction to Stellar Testnet...'}</span>
      </div>
    );
  }

  if (status.state === 'success') {
    return (
      <div
        role="status"
        data-testid="tx-success-banner"
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
      >
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          <span>{status.message ?? 'Transaction confirmed on Stellar Testnet.'}</span>
        </div>
        {status.txHash && (
          <a
            href={stellarExpertTxUrl(status.txHash)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-medium text-emerald-700 underline hover:text-emerald-900"
          >
            View on stellar.expert
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        )}
      </div>
    );
  }

  return (
    <div
      role="alert"
      data-testid="tx-error-banner"
      className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900"
    >
      <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
      <span>{status.message ?? 'Transaction failed. Please try again.'}</span>
    </div>
  );
}
