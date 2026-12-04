'use client';

import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowUpFromLine,
  CheckCircle,
  Clock,
  Coins,
  Send,
  Wallet,
} from 'lucide-react';
import { AnchorModal } from '@/components/anchor-modal';
import { EmptyCard, ErrorCard, LoadingCard } from '@/components/state-views';
import { TxStatusBanner, type TxStatus } from '@/components/tx-status-banner';
import {
  buildChangeTrustXdr,
  createVaultClient,
  formatStroops,
  getAccountBalances,
  submitSignedHorizonXdr,
  type BeneficiaryInfo,
  type EarmarkInfo,
} from '@/lib/soroban';
import { useWallet } from '@/lib/wallet';

export default function BeneficiaryPage() {
  const { address, signTransaction } = useWallet();
  const [selectedVaultId, setSelectedVaultId] = useState('');
  const [txStatus, setTxStatus] = useState<TxStatus>({ state: 'idle' });
  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false);
  const [addingTrustline, setAddingTrustline] = useState(false);

  const balancesQuery = useQuery({
    queryKey: ['account-balances', address],
    enabled: Boolean(address),
    queryFn: () => getAccountBalances(address!),
  });

  const benVaultIdsQuery = useQuery({
    queryKey: ['beneficiary-vault-ids', address],
    enabled: Boolean(address),
    queryFn: async () => {
      const client = await createVaultClient(address!);
      const tx = await client.get_beneficiary_vaults({ beneficiary: address! });
      return (tx.result as bigint[]).map((id) => id.toString());
    },
  });

  const vaultIds = benVaultIdsQuery.data ?? [];
  const activeVaultId =
    vaultIds.length > 0
      ? vaultIds.includes(selectedVaultId)
        ? selectedVaultId
        : vaultIds[0]
      : '';

  const benStateQuery = useQuery({
    queryKey: ['beneficiary-state', address, activeVaultId],
    enabled: Boolean(address && activeVaultId),
    queryFn: async () => {
      const client = await createVaultClient(address!);
      const id = BigInt(activeVaultId);
      const [claimableTx, infoTx, earmarksTx] = await Promise.all([
        client.get_claimable_allowance({
          vault_id: id,
          beneficiary: address!,
        }),
        client.get_beneficiary({
          vault_id: id,
          beneficiary: address!,
        }),
        client.get_earmarks({ vault_id: id }),
      ]);

      const unwrap = <T,>(val: unknown): T =>
        val && typeof val === 'object' && 'unwrap' in val
          ? (val as { unwrap: () => T }).unwrap()
          : (val as T);

      return {
        claimable: unwrap<bigint>(claimableTx.result),
        info: unwrap<BeneficiaryInfo>(infoTx.result),
        earmarks: unwrap<EarmarkInfo[]>(earmarksTx.result),
      };
    },
  });

  async function runBeneficiaryTx(
    label: string,
    fn: (client: Awaited<ReturnType<typeof createVaultClient>>) => Promise<{
      signAndSend: () => Promise<{ getTransactionResponse?: { txHash?: string } }>;
    }>,
  ) {
    if (!address) return;
    setTxStatus({
      state: 'pending',
      message: `${label} — waiting for signature...`,
    });
    try {
      const client = await createVaultClient(address, signTransaction);
      const assembled = await fn(client);
      const sent = await assembled.signAndSend();
      setTxStatus({
        state: 'success',
        message: `${label} confirmed on Stellar.`,
        txHash: sent.getTransactionResponse?.txHash,
      });
      await Promise.all([balancesQuery.refetch(), benStateQuery.refetch()]);
    } catch (err) {
      setTxStatus({
        state: 'error',
        message: err instanceof Error ? err.message : `${label} failed`,
      });
    }
  }

  const handleAddUsdcTrustline = async () => {
    if (!address) return;
    setAddingTrustline(true);
    setTxStatus({
      state: 'pending',
      message: 'Adding USDC trustline — waiting for wallet signature...',
    });
    try {
      const xdr = await buildChangeTrustXdr(address);
      const signed = await signTransaction(xdr);
      const res = await submitSignedHorizonXdr(signed);
      setTxStatus({
        state: 'success',
        message: 'USDC trustline added to your Stellar account.',
        txHash: res.hash,
      });
      await balancesQuery.refetch();
    } catch (err) {
      setTxStatus({
        state: 'error',
        message:
          err instanceof Error ? err.message : 'Failed to add USDC trustline',
      });
    } finally {
      setAddingTrustline(false);
    }
  };

  if (!address) {
    return (
      <div className="mx-auto max-w-md space-y-6">
        <h1 className="text-2xl font-bold text-slate-900">Beneficiary Home</h1>
        <EmptyCard
          title="Connect your wallet"
          description="Connect your Stellar wallet to see your claimable allowance, cash out via testanchor, and release household earmarks."
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Beneficiary Home</h1>
          <p className="text-xs text-slate-600">
            Mobile-first household allowance &amp; bill release
          </p>
        </div>
        {vaultIds.length > 0 && (
          <select
            aria-label="Select beneficiary vault"
            value={activeVaultId}
            onChange={(e) => setSelectedVaultId(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium"
          >
            {vaultIds.map((id) => (
              <option key={id} value={id}>
                Vault #{id}
              </option>
            ))}
          </select>
        )}
      </div>

      {balancesQuery.data && (
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-600">
            <Coins className="h-4 w-4 text-indigo-600" aria-hidden="true" />
            Wallet Balance
          </span>
          <div className="flex items-center gap-3">
            <span>
              <strong className="text-slate-900">
                {Number(balancesQuery.data.xlm).toFixed(2)}
              </strong>{' '}
              XLM
            </span>
            <span className="text-slate-300">|</span>
            <span>
              <strong className="text-slate-900">
                {Number(balancesQuery.data.usdc).toFixed(2)}
              </strong>{' '}
              USDC
            </span>
          </div>
        </div>
      )}

      {balancesQuery.data?.exists && !balancesQuery.data.hasUsdcTrustline && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Add a <strong>USDC trustline</strong> before claiming allowances.
            </span>
          </div>
          <button
            type="button"
            disabled={addingTrustline}
            onClick={handleAddUsdcTrustline}
            className="rounded-lg bg-amber-700 px-3 py-1.5 font-semibold text-white hover:bg-amber-800 disabled:opacity-50"
          >
            {addingTrustline ? 'Signing...' : 'Add USDC Trustline'}
          </button>
        </div>
      )}

      <TxStatusBanner status={txStatus} />

      {benVaultIdsQuery.isLoading ? (
        <LoadingCard label="Finding vaults for your address..." />
      ) : !activeVaultId ? (
        <EmptyCard
          title="No vaults assigned yet"
          description="Once a sender adds your Stellar address as a beneficiary to a family vault, it will appear here."
        />
      ) : benStateQuery.isLoading ? (
        <LoadingCard label="Checking your claimable allowance..." />
      ) : benStateQuery.isError ? (
        <ErrorCard
          message={
            benStateQuery.error instanceof Error
              ? benStateQuery.error.message
              : 'No beneficiary record found for this vault.'
          }
          onRetry={() => benStateQuery.refetch()}
        />
      ) : benStateQuery.data ? (
        <>
          <section className="rounded-3xl bg-gradient-to-br from-indigo-700 to-indigo-950 p-6 text-white shadow-lg">
            <div className="flex items-center justify-between text-xs text-indigo-200">
              <span>Claimable Allowance</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {formatStroops(benStateQuery.data.info.allowance_per_period)} / period
              </span>
            </div>
            <p
              data-testid="claimable-balance"
              className="mt-2 text-4xl font-extrabold tracking-tight"
            >
              {formatStroops(benStateQuery.data.claimable)} USDC
            </p>
            <p className="mt-1 text-xs text-indigo-200">
              Total claimed so far: {formatStroops(benStateQuery.data.info.total_claimed)} USDC
            </p>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                type="button"
                data-testid="claim-allowance-btn"
                onClick={() =>
                  runBeneficiaryTx('Claim Allowance', (c) =>
                    c.claim_allowance({
                      vault_id: BigInt(activeVaultId),
                      beneficiary: address,
                    }),
                  )
                }
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-3 text-sm font-bold text-indigo-950 shadow hover:bg-indigo-50"
              >
                <Wallet className="h-4 w-4" aria-hidden="true" />
                Claim
              </button>
              <button
                type="button"
                data-testid="cashout-anchor-btn"
                onClick={() => setWithdrawModalOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-bold text-white shadow hover:bg-emerald-600"
              >
                <ArrowUpFromLine className="h-4 w-4" aria-hidden="true" />
                Cash Out
              </button>
            </div>
          </section>

          <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">
              Household Earmarks
            </h2>
            {benStateQuery.data.earmarks.length > 0 ? (
              <ul className="space-y-3">
                {benStateQuery.data.earmarks.map((em) => {
                  const statusLabel = String(
                    (em.status as unknown as { tag?: string })?.tag ?? em.status,
                  );
                  const isActive = statusLabel === 'Active' || statusLabel === '0';
                  return (
                    <li
                      key={em.id.toString()}
                      className="rounded-xl border border-slate-200 p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            {em.label}
                          </p>
                          <p className="mt-0.5 font-mono text-xs text-slate-500">
                            Payee: {em.payee.slice(0, 8)}...{em.payee.slice(-6)}
                          </p>
                        </div>
                        <span className="text-sm font-extrabold text-indigo-700">
                          {formatStroops(em.amount)} USDC
                        </span>
                      </div>
                      <div className="mt-3 flex items-center justify-between">
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600">
                          <CheckCircle className="h-3.5 w-3.5 text-emerald-600" />
                          {statusLabel}
                        </span>
                        {isActive && (
                          <button
                            type="button"
                            onClick={() =>
                              runBeneficiaryTx('Release Earmark', (c) =>
                                c.release_earmark({
                                  vault_id: BigInt(activeVaultId),
                                  earmark_id: em.id,
                                  caller: address,
                                }),
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                          >
                            <Send className="h-3 w-3" aria-hidden="true" />
                            Release to Payee
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <EmptyCard
                title="No household earmarks"
                description="When the sender reserves funds for school fees or clinic bills, they will appear here."
              />
            )}
          </section>
        </>
      ) : null}

      <AnchorModal
        mode="withdraw"
        amount="25"
        isOpen={withdrawModalOpen}
        onClose={() => setWithdrawModalOpen(false)}
        onCompleted={() => {
          void balancesQuery.refetch();
          void benStateQuery.refetch();
        }}
      />
    </div>
  );
}
