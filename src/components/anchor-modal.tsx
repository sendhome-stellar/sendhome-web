'use client';

import React, { useEffect, useState } from 'react';
import { ExternalLink, Loader2, X } from 'lucide-react';
import { api } from '@/lib/api';
import { useWallet } from '@/lib/wallet';

interface AnchorModalProps {
  mode: 'deposit' | 'withdraw';
  assetCode?: string;
  amount?: string;
  isOpen: boolean;
  onClose: () => void;
  onCompleted?: (txId: string) => void;
}

export function AnchorModal({
  mode,
  assetCode = 'USDC',
  amount = '100',
  isOpen,
  onClose,
  onCompleted,
}: AnchorModalProps) {
  const { address, signTransaction } = useWallet();
  const [step, setStep] = useState<'init' | 'interactive' | 'done' | 'error'>(
    'init',
  );
  const [interactiveUrl, setInteractiveUrl] = useState<string | null>(null);
  const [txId, setTxId] = useState<string | null>(null);
  const [txStatus, setTxStatus] = useState<string>('starting');
  const [anchorJwt, setAnchorJwt] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !address) return;
    let cancelled = false;

    async function startFlow() {
      setStep('init');
      setErrorMsg(null);
      setTxStatus('authenticating');
      try {
        const challenge = await api.getAnchorSep10Challenge(address!);
        const signedXdr = await signTransaction(challenge.transaction);
        const { token } = await api.submitAnchorSep10Challenge(
          signedXdr,
          address!,
        );
        if (cancelled) return;
        setAnchorJwt(token);

        const interactive =
          mode === 'deposit'
            ? await api.startAnchorDeposit({
                anchorJwt: token,
                assetCode,
                account: address!,
                amount,
              })
            : await api.startAnchorWithdrawal({
                anchorJwt: token,
                assetCode,
                account: address!,
                amount,
              });

        if (cancelled) return;
        setTxId(interactive.id);
        setInteractiveUrl(interactive.url);
        setTxStatus('incomplete');
        setStep('interactive');
      } catch (err) {
        if (cancelled) return;
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Unable to reach Stellar anchor',
        );
        setStep('error');
      }
    }

    void startFlow();
    return () => {
      cancelled = true;
    };
  }, [isOpen, address, mode, assetCode, amount, signTransaction]);

  useEffect(() => {
    if (!isOpen || !txId || !anchorJwt || step !== 'interactive') return;
    const timer = setInterval(async () => {
      try {
        const statusRes = await api.getAnchorTransaction(txId, anchorJwt);
        setTxStatus(statusRes.status);
        if (statusRes.status === 'completed') {
          setStep('done');
          onCompleted?.(txId);
          clearInterval(timer);
        }
      } catch {
        // Keep polling on transient errors
      }
    }, 4000);

    return () => clearInterval(timer);
  }, [isOpen, txId, anchorJwt, step, onCompleted]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="anchor-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2
              id="anchor-modal-title"
              className="text-base font-semibold text-slate-900"
            >
              {mode === 'deposit'
                ? 'SEP-24 Cash-In via Test Anchor'
                : 'SEP-24 Cash-Out via Test Anchor'}
            </h2>
            <p className="text-xs text-slate-500">
              Status:{' '}
              <span className="font-mono font-semibold text-indigo-700">
                {txStatus}
              </span>
              {txId ? ` • ID: ${txId.slice(0, 10)}...` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close anchor modal"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {step === 'init' && (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
              <p className="mt-3 text-sm text-slate-700">
                Completing SEP-10 authentication with testanchor.stellar.org...
              </p>
            </div>
          )}

          {step === 'error' && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
              <p className="font-semibold">Anchor session could not start</p>
              <p className="mt-1 text-xs">{errorMsg}</p>
            </div>
          )}

          {step === 'interactive' && interactiveUrl && (
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                <span>Interactive anchor KYC / transfer window</span>
                <a
                  href={interactiveUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline"
                >
                  Open in popup
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
              <iframe
                src={interactiveUrl}
                title="Stellar Anchor SEP-24 Interactive Flow"
                className="h-[460px] w-full rounded-xl border border-slate-200"
              />
            </div>
          )}

          {step === 'done' && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center">
              <p className="text-base font-semibold text-emerald-900">
                Anchor {mode} completed!
              </p>
              <p className="mt-1 text-xs text-emerald-700">
                Transaction {txId} settled on Stellar Testnet.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
