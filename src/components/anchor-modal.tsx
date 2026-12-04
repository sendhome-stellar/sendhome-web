'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Loader2, Send, X } from 'lucide-react';
import { api, type AnchorTransactionStatus } from '@/lib/api';
import {
  buildPaymentXdr,
  submitSignedHorizonXdr,
  USDC_ASSET_ISSUER,
} from '@/lib/soroban';
import { useWallet } from '@/lib/wallet';

interface AnchorModalProps {
  mode: 'deposit' | 'withdraw';
  assetCode?: string;
  amount?: string;
  isOpen: boolean;
  onClose: () => void;
  onCompleted?: (txId: string) => void;
}

const TERMINAL_ERROR_STATUSES = new Set([
  'error',
  'expired',
  'refunded',
  'no_market',
  'too_small',
  'too_large',
]);

interface WithdrawPaymentDetails {
  account: string;
  amount: string;
  memo?: string;
  memoType?: string;
}

function extractWithdrawPayment(
  res: AnchorTransactionStatus,
  fallbackAmount: string,
): WithdrawPaymentDetails | null {
  const raw = res.rawPayload ?? {};
  const account =
    res.withdraw_anchor_account ??
    (typeof raw.withdraw_anchor_account === 'string'
      ? raw.withdraw_anchor_account
      : '');
  if (!account) return null;

  const amount =
    res.amount_in ??
    res.amountIn ??
    (typeof raw.amount_in === 'string' ? raw.amount_in : fallbackAmount);
  const memo =
    res.withdraw_memo ??
    (typeof raw.withdraw_memo === 'string' ? raw.withdraw_memo : undefined);
  const memoType =
    res.withdraw_memo_type ??
    (typeof raw.withdraw_memo_type === 'string'
      ? raw.withdraw_memo_type
      : undefined);

  return { account, amount, memo, memoType };
}

export function AnchorModal({
  mode,
  assetCode: initialAssetCode = 'USDC',
  amount: initialAmount = '100',
  isOpen,
  onClose,
  onCompleted,
}: AnchorModalProps) {
  const { address, signTransaction } = useWallet();
  const [step, setStep] = useState<
    'configure' | 'init' | 'interactive' | 'payment_required' | 'done' | 'error'
  >('configure');
  const [amountInput, setAmountInput] = useState(initialAmount);
  const [assetInput, setAssetInput] = useState(initialAssetCode);
  const [interactiveUrl, setInteractiveUrl] = useState<string | null>(null);
  const [txId, setTxId] = useState<string | null>(null);
  const [txStatus, setTxStatus] = useState<string>('ready');
  const [anchorJwt, setAnchorJwt] = useState<string | null>(null);
  const [withdrawPayment, setWithdrawPayment] =
    useState<WithdrawPaymentDetails | null>(null);
  const [sendingPayment, setSendingPayment] = useState(false);
  const [paymentSubmitted, setPaymentSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setStep('configure');
      setAmountInput(initialAmount);
      setAssetInput(initialAssetCode);
      setInteractiveUrl(null);
      setTxId(null);
      setTxStatus('ready');
      setAnchorJwt(null);
      setWithdrawPayment(null);
      setSendingPayment(false);
      setPaymentSubmitted(false);
      setErrorMsg(null);
    }
  }, [isOpen, initialAmount, initialAssetCode]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const startAnchorFlow = useCallback(async () => {
    if (!address) return;
    const num = Number(amountInput);
    if (!Number.isFinite(num) || num <= 0) {
      setErrorMsg('Enter a valid positive amount');
      setStep('error');
      return;
    }

    setStep('init');
    setErrorMsg(null);
    setTxStatus('authenticating');
    try {
      const challenge = await api.getAnchorSep10Challenge(address);
      const signedXdr = await signTransaction(challenge.transaction);
      const { token } = await api.submitAnchorSep10Challenge(
        signedXdr,
        address,
      );
      setAnchorJwt(token);

      const interactive =
        mode === 'deposit'
          ? await api.startAnchorDeposit({
              anchorJwt: token,
              assetCode: assetInput.trim() || 'USDC',
              account: address,
              amount: amountInput.trim(),
            })
          : await api.startAnchorWithdrawal({
              anchorJwt: token,
              assetCode: assetInput.trim() || 'USDC',
              account: address,
              amount: amountInput.trim(),
            });

      setTxId(interactive.id);
      setInteractiveUrl(interactive.url);
      setTxStatus('incomplete');
      setStep('interactive');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to reach Stellar anchor',
      );
      setStep('error');
    }
  }, [address, amountInput, assetInput, mode, signTransaction]);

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
          return;
        }

        if (TERMINAL_ERROR_STATUSES.has(statusRes.status)) {
          setErrorMsg(
            statusRes.message ??
              `Anchor transaction ended with status: ${statusRes.status}`,
          );
          setStep('error');
          clearInterval(timer);
          return;
        }

        if (
          mode === 'withdraw' &&
          statusRes.status === 'pending_user_transfer_start' &&
          !paymentSubmitted
        ) {
          const details = extractWithdrawPayment(statusRes, amountInput);
          if (details) {
            setWithdrawPayment(details);
            setStep('payment_required');
            clearInterval(timer);
          }
        }
      } catch {
        // Keep polling on transient errors
      }
    }, 4000);

    return () => clearInterval(timer);
  }, [
    isOpen,
    txId,
    anchorJwt,
    step,
    mode,
    amountInput,
    paymentSubmitted,
    onCompleted,
  ]);

  const handleSendWithdrawalPayment = async () => {
    if (!address || !withdrawPayment) return;
    setSendingPayment(true);
    setErrorMsg(null);
    try {
      const xdr = await buildPaymentXdr({
        source: address,
        destination: withdrawPayment.account,
        assetCode: assetInput.trim() || 'USDC',
        assetIssuer: USDC_ASSET_ISSUER,
        amount: withdrawPayment.amount,
        memo: withdrawPayment.memo,
        memoType: withdrawPayment.memoType,
      });
      const signedXdr = await signTransaction(xdr);
      await submitSignedHorizonXdr(signedXdr);
      setPaymentSubmitted(true);
      setTxStatus('pending_anchor');
      setStep('interactive');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Failed to submit withdrawal payment to Stellar',
      );
      setStep('error');
    } finally {
      setSendingPayment(false);
    }
  };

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
          {step === 'configure' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void startAnchorFlow();
              }}
              className="space-y-4"
            >
              <p className="text-sm text-slate-600">
                {mode === 'deposit'
                  ? 'Choose the asset and amount to deposit via testanchor.stellar.org.'
                  : 'Choose the asset and amount to cash out via testanchor.stellar.org.'}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-semibold text-slate-700">
                  Asset
                  <input
                    type="text"
                    value={assetInput}
                    onChange={(e) => setAssetInput(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    required
                  />
                </label>
                <label className="block text-xs font-semibold text-slate-700">
                  Amount
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    required
                  />
                </label>
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Continue to Anchor
              </button>
            </form>
          )}

          {step === 'init' && (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
              <p className="mt-3 text-sm text-slate-700">
                Completing SEP-10 authentication with testanchor.stellar.org...
              </p>
            </div>
          )}

          {step === 'error' && (
            <div className="space-y-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
              <p className="font-semibold">Anchor session error</p>
              <p className="text-xs">{errorMsg}</p>
              <button
                type="button"
                onClick={() => setStep('configure')}
                className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100"
              >
                Try Again
              </button>
            </div>
          )}

          {step === 'payment_required' && withdrawPayment && (
            <div className="space-y-4 rounded-xl border border-indigo-200 bg-indigo-50 p-5">
              <div>
                <h3 className="text-sm font-bold text-indigo-950">
                  Send Stellar Payment to Complete Cash-Out
                </h3>
                <p className="mt-1 text-xs text-indigo-800">
                  The anchor is ready for your on-chain {assetInput} transfer.
                  Sign and submit this payment so the anchor can disburse your
                  payout.
                </p>
              </div>
              <div className="space-y-1.5 rounded-lg bg-white p-3 text-xs">
                <p>
                  <span className="font-semibold text-slate-600">Amount:</span>{' '}
                  <span className="font-bold text-slate-900">
                    {withdrawPayment.amount} {assetInput}
                  </span>
                </p>
                <p className="break-all font-mono text-slate-700">
                  <span className="font-sans font-semibold text-slate-600">
                    Anchor Account:
                  </span>{' '}
                  {withdrawPayment.account}
                </p>
                {withdrawPayment.memo && (
                  <p className="font-mono text-slate-700">
                    <span className="font-sans font-semibold text-slate-600">
                      Memo ({withdrawPayment.memoType ?? 'text'}):
                    </span>{' '}
                    {withdrawPayment.memo}
                  </p>
                )}
              </div>
              <button
                type="button"
                disabled={sendingPayment}
                onClick={handleSendWithdrawalPayment}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                {sendingPayment
                  ? 'Signing & Submitting...'
                  : 'Sign & Send Payment to Anchor'}
              </button>
            </div>
          )}

          {step === 'interactive' && interactiveUrl && (
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                <span>
                  {paymentSubmitted
                    ? 'Payment submitted — waiting for anchor confirmation...'
                    : 'Interactive anchor KYC / transfer window'}
                </span>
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
                Transaction {txId} settled on Stellar.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
