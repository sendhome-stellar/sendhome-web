'use client';

import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  Coins,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { AnchorModal } from '@/components/anchor-modal';
import { EmptyCard, ErrorCard, LoadingCard } from '@/components/state-views';
import { TxStatusBanner, type TxStatus } from '@/components/tx-status-banner';
import { api } from '@/lib/api';
import {
  buildChangeTrustXdr,
  createVaultClient,
  DEFAULT_USDC_SAC,
  formatStroops,
  getAccountBalances,
  isValidStellarAddress,
  submitSignedHorizonXdr,
  toStroops,
  type BeneficiaryInfo,
  type EarmarkInfo,
  type VaultInfo,
} from '@/lib/soroban';
import { useWallet } from '@/lib/wallet';

const PERIOD_PRESETS = [
  { label: 'Daily (24h)', value: '86400' },
  { label: 'Weekly (7d)', value: '604800' },
  { label: 'Biweekly (14d)', value: '1209600' },
  { label: 'Monthly (30d)', value: '2592000' },
  { label: 'Custom', value: 'custom' },
];

export default function SenderDashboardPage() {
  const { address, signTransaction } = useWallet();
  const [txStatus, setTxStatus] = useState<TxStatus>({ state: 'idle' });
  const [anchorOpen, setAnchorOpen] = useState(false);
  const [addingTrustline, setAddingTrustline] = useState(false);

  // Create vault form
  const [tokenAddr, setTokenAddr] = useState(DEFAULT_USDC_SAC);
  const [periodPreset, setPeriodPreset] = useState('604800');
  const [periodSecs, setPeriodSecs] = useState('604800');
  const [carryOverCap, setCarryOverCap] = useState('2');
  const [beneficiaryRows, setBeneficiaryRows] = useState<
    Array<{ address: string; amount: string }>
  >([{ address: '', amount: '25' }]);

  // Selected vault operations
  const [selectedVaultId, setSelectedVaultId] = useState<string>('');
  const [depositAmt, setDepositAmt] = useState('100');
  const [newBenAddr, setNewBenAddr] = useState('');
  const [newBenAmt, setNewBenAmt] = useState('20');
  const [earmarkPayee, setEarmarkPayee] = useState('');
  const [earmarkAmt, setEarmarkAmt] = useState('50');
  const [earmarkLabel, setEarmarkLabel] = useState('School Fees');
  const [earmarkDays, setEarmarkDays] = useState('14');
  const [withdrawAmt, setWithdrawAmt] = useState('10');

  const balancesQuery = useQuery({
    queryKey: ['account-balances', address],
    enabled: Boolean(address),
    queryFn: () => getAccountBalances(address!),
  });

  const vaultIdsQuery = useQuery({
    queryKey: ['sender-vault-ids', address],
    enabled: Boolean(address),
    queryFn: async () => {
      const client = await createVaultClient(address!);
      const tx = await client.get_sender_vaults({ sender: address! });
      return (tx.result as bigint[]).map((id) => id.toString());
    },
  });

  const vaultIds = vaultIdsQuery.data ?? [];
  const activeVaultId =
    vaultIds.length > 0
      ? vaultIds.includes(selectedVaultId)
        ? selectedVaultId
        : vaultIds[0]
      : '';

  const vaultDetailsQuery = useQuery({
    queryKey: ['vault-details', activeVaultId],
    enabled: Boolean(address && activeVaultId),
    queryFn: async () => {
      const client = await createVaultClient(address!);
      const id = BigInt(activeVaultId);
      const [vaultTx, bensTx, earmarksTx] = await Promise.all([
        client.get_vault({ vault_id: id }),
        client.get_beneficiaries({ vault_id: id }),
        client.get_earmarks({ vault_id: id }),
      ]);
      const unwrap = <T,>(val: unknown): T =>
        val && typeof val === 'object' && 'unwrap' in val
          ? (val as { unwrap: () => T }).unwrap()
          : (val as T);

      return {
        vault: unwrap<VaultInfo>(vaultTx.result),
        beneficiaries: unwrap<BeneficiaryInfo[]>(bensTx.result),
        earmarks: unwrap<EarmarkInfo[]>(earmarksTx.result),
      };
    },
  });

  const eventsQuery = useQuery({
    queryKey: ['global-events'],
    queryFn: () => api.listEvents(),
  });

  async function runContractTx(
    label: string,
    fn: (client: Awaited<ReturnType<typeof createVaultClient>>) => Promise<{
      signAndSend: () => Promise<{ getTransactionResponse?: { txHash?: string } }>;
    }>,
  ) {
    if (!address) return;
    setTxStatus({
      state: 'pending',
      message: `${label} — waiting for wallet signature...`,
    });
    try {
      const client = await createVaultClient(address, signTransaction);
      const assembled = await fn(client);
      const sent = await assembled.signAndSend();
      const txHash = sent.getTransactionResponse?.txHash;
      setTxStatus({
        state: 'success',
        message: `${label} confirmed on Stellar.`,
        txHash,
      });
      await Promise.all([
        balancesQuery.refetch(),
        vaultIdsQuery.refetch(),
        vaultDetailsQuery.refetch(),
        eventsQuery.refetch(),
      ]);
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

  const handleCreateVault = async (e: React.FormEvent) => {
    e.preventDefault();
    const beneficiaries: Array<[string, bigint]> = [];
    for (let i = 0; i < beneficiaryRows.length; i += 1) {
      const row = beneficiaryRows[i];
      const addr = row.address.trim();
      if (!addr) continue;
      if (!isValidStellarAddress(addr)) {
        setTxStatus({
          state: 'error',
          message: `Beneficiary ${i + 1} is not a valid Stellar public key (G...).`,
        });
        return;
      }
      const stroops = toStroops(row.amount);
      if (stroops <= BigInt(0)) {
        setTxStatus({
          state: 'error',
          message: `Beneficiary ${i + 1} allowance must be greater than 0.`,
        });
        return;
      }
      beneficiaries.push([addr, stroops]);
    }

    if (Number(periodSecs) <= 0) {
      setTxStatus({
        state: 'error',
        message: 'Period seconds must be greater than 0.',
      });
      return;
    }

    await runContractTx('Create Vault', (c) =>
      c.create_vault({
        sender: address!,
        token: tokenAddr.trim(),
        beneficiaries,
        period_secs: BigInt(periodSecs),
        carry_over_cap_periods: Number(carryOverCap),
      }),
    );
  };

  if (!address) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-slate-900">Sender Dashboard</h1>
        <EmptyCard
          title="Connect your Stellar wallet"
          description="Connect Freighter, xBull, Albedo, or Lobstr from the header to fund via testanchor, create a family vault, and manage earmarks."
        />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Sender Dashboard</h1>
          <p className="text-sm text-slate-600">
            Fund via Stellar Test Anchor (SEP-24), schedule allowances, and protect earmarked bills.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {balancesQuery.data && (
            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs">
              <Coins className="h-4 w-4 text-indigo-600" aria-hidden="true" />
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
          )}
          <button
            type="button"
            onClick={() => setAnchorOpen(true)}
            data-testid="fund-anchor-btn"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <ArrowDownToLine className="h-4 w-4" aria-hidden="true" />
            Fund via Test Anchor (SEP-24)
          </button>
        </div>
      </div>

      {balancesQuery.data && !balancesQuery.data.exists && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Your Stellar account is not yet funded on this network. Click{' '}
              <strong>Fund with Friendbot</strong> in the header to activate it.
            </span>
          </div>
        </div>
      )}

      {balancesQuery.data?.exists && !balancesQuery.data.hasUsdcTrustline && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Your wallet does not have a <strong>USDC trustline</strong> yet.
              Add one before depositing or receiving USDC.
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

      <div className="grid gap-8 lg:grid-cols-2">
        {/* Create Vault Card */}
        <form
          onSubmit={handleCreateVault}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <h2 className="text-lg font-bold text-slate-900">Create Family Vault</h2>
          <label className="block text-xs font-semibold text-slate-700">
            SAC Token Contract Address
            <input
              type="text"
              value={tokenAddr}
              onChange={(e) => setTokenAddr(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs"
              required
            />
          </label>
          <div className="grid grid-cols-3 gap-3">
            <label className="block text-xs font-semibold text-slate-700">
              Schedule Preset
              <select
                value={periodPreset}
                onChange={(e) => {
                  const v = e.target.value;
                  setPeriodPreset(v);
                  if (v !== 'custom') setPeriodSecs(v);
                }}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs"
              >
                {PERIOD_PRESETS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Period (seconds)
              <input
                type="number"
                min={1}
                value={periodSecs}
                onChange={(e) => {
                  setPeriodPreset('custom');
                  setPeriodSecs(e.target.value);
                }}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Carry-over Cap
              <input
                type="number"
                min={0}
                value={carryOverCap}
                onChange={(e) => setCarryOverCap(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </label>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">
                Initial Beneficiaries
              </span>
              <button
                type="button"
                onClick={() =>
                  setBeneficiaryRows((prev) => [
                    ...prev,
                    { address: '', amount: '15' },
                  ])
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
              >
                <Plus className="h-3.5 w-3.5" /> Add Beneficiary
              </button>
            </div>
            {beneficiaryRows.map((row, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2">
                <input
                  type="text"
                  placeholder={`Beneficiary ${idx + 1} (G...)`}
                  value={row.address}
                  onChange={(e) =>
                    setBeneficiaryRows((prev) =>
                      prev.map((r, i) =>
                        i === idx ? { ...r, address: e.target.value } : r,
                      ),
                    )
                  }
                  aria-label={`Beneficiary ${idx + 1} address`}
                  className="col-span-7 rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs"
                />
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder="USDC"
                  value={row.amount}
                  onChange={(e) =>
                    setBeneficiaryRows((prev) =>
                      prev.map((r, i) =>
                        i === idx ? { ...r, amount: e.target.value } : r,
                      ),
                    )
                  }
                  aria-label={`Beneficiary ${idx + 1} allowance`}
                  className="col-span-4 rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
                {beneficiaryRows.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setBeneficiaryRows((prev) =>
                        prev.filter((_, i) => i !== idx),
                      )
                    }
                    aria-label={`Remove beneficiary row ${idx + 1}`}
                    className="col-span-1 flex items-center justify-center rounded-xl text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create Vault on Soroban
          </button>
        </form>

        {/* Active Vault Summary & Deposit */}
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-slate-900">Active Vault</h2>
            <div className="flex items-center gap-2">
              {vaultIds.length > 0 && (
                <select
                  aria-label="Select vault"
                  value={activeVaultId}
                  onChange={(e) => setSelectedVaultId(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium"
                >
                  {vaultIds.map((id) => (
                    <option key={id} value={id}>
                      Vault #{id}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={() => {
                  void vaultIdsQuery.refetch();
                  void vaultDetailsQuery.refetch();
                }}
                aria-label="Refresh vault"
                className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {vaultIdsQuery.isLoading ? (
            <LoadingCard label="Loading your Soroban vaults..." />
          ) : !activeVaultId ? (
            <EmptyCard
              title="No vaults created yet"
              description="Use the Create Family Vault form on the left to deploy your first remittance vault."
            />
          ) : vaultDetailsQuery.isLoading ? (
            <LoadingCard label="Reading Soroban vault state..." />
          ) : vaultDetailsQuery.isError ? (
            <ErrorCard
              message={
                vaultDetailsQuery.error instanceof Error
                  ? vaultDetailsQuery.error.message
                  : 'Unable to read vault state from Soroban.'
              }
              onRetry={() => vaultDetailsQuery.refetch()}
            />
          ) : vaultDetailsQuery.data ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-sm">
                <div>
                  <span className="text-xs text-slate-500">Total Balance</span>
                  <p className="text-lg font-bold text-slate-900">
                    {formatStroops(vaultDetailsQuery.data.vault.balance)} USDC
                  </p>
                </div>
                <div>
                  <span className="text-xs text-slate-500">Earmarked</span>
                  <p className="text-lg font-bold text-indigo-700">
                    {formatStroops(vaultDetailsQuery.data.vault.earmarked_balance)} USDC
                  </p>
                </div>
              </div>

              <div className="flex gap-2">
                <input
                  type="number"
                  min="1"
                  value={depositAmt}
                  onChange={(e) => setDepositAmt(e.target.value)}
                  aria-label="Deposit amount"
                  className="w-32 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={() =>
                    runContractTx('Deposit to Vault', (c) =>
                      c.deposit({
                        vault_id: BigInt(activeVaultId),
                        sender: address,
                        amount: toStroops(depositAmt),
                      }),
                    )
                  }
                  className="flex-1 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Deposit to Vault
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() =>
                    runContractTx(
                      vaultDetailsQuery.data.vault.paused
                        ? 'Unpause Vault'
                        : 'Pause Vault',
                      (c) =>
                        vaultDetailsQuery.data!.vault.paused
                          ? c.unpause({
                              vault_id: BigInt(activeVaultId),
                              sender: address,
                            })
                          : c.pause({
                              vault_id: BigInt(activeVaultId),
                              sender: address,
                            }),
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {vaultDetailsQuery.data.vault.paused ? (
                    <>
                      <PlayCircle className="h-4 w-4 text-emerald-600" /> Unpause
                    </>
                  ) : (
                    <>
                      <PauseCircle className="h-4 w-4 text-amber-600" /> Pause
                    </>
                  )}
                </button>
                <div className="ml-auto flex gap-2">
                  <input
                    type="number"
                    min="1"
                    value={withdrawAmt}
                    onChange={(e) => setWithdrawAmt(e.target.value)}
                    aria-label="Withdraw remaining amount"
                    className="w-24 rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      runContractTx('Withdraw Remaining', (c) =>
                        c.withdraw_remaining({
                          vault_id: BigInt(activeVaultId),
                          sender: address,
                          amount: toStroops(withdrawAmt),
                        }),
                      )
                    }
                    className="rounded-xl border border-rose-300 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                  >
                    Withdraw Remaining
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Beneficiaries & Earmarks */}
      <div className="grid gap-8 lg:grid-cols-2">
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Beneficiaries</h2>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Beneficiary Stellar address (G...)"
              value={newBenAddr}
              onChange={(e) => setNewBenAddr(e.target.value)}
              className="flex-1 rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs"
            />
            <input
              type="number"
              value={newBenAmt}
              onChange={(e) => setNewBenAmt(e.target.value)}
              className="w-20 rounded-xl border border-slate-300 px-2.5 py-2 text-xs"
            />
            <button
              type="button"
              disabled={!activeVaultId}
              onClick={() => {
                if (!isValidStellarAddress(newBenAddr)) {
                  setTxStatus({
                    state: 'error',
                    message: 'Enter a valid beneficiary Stellar address (G...).',
                  });
                  return;
                }
                void runContractTx('Update Beneficiary', (c) =>
                  c.update_beneficiary({
                    vault_id: BigInt(activeVaultId),
                    sender: address,
                    beneficiary: newBenAddr.trim(),
                    allowance_per_period: toStroops(newBenAmt),
                  }),
                );
              }}
              className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <UserPlus className="h-3.5 w-3.5" /> Save
            </button>
          </div>

          {vaultDetailsQuery.data?.beneficiaries.length ? (
            <ul className="divide-y divide-slate-100">
              {vaultDetailsQuery.data.beneficiaries.map((b) => (
                <li
                  key={b.address}
                  className="flex items-center justify-between py-2.5 text-xs"
                >
                  <div>
                    <p className="font-mono font-semibold text-slate-800">
                      {b.address.slice(0, 8)}...{b.address.slice(-6)}
                    </p>
                    <p className="text-slate-500">
                      Allowance: {formatStroops(b.allowance_per_period)} USDC / period
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      runContractTx('Remove Beneficiary', (c) =>
                        c.remove_beneficiary({
                          vault_id: BigInt(activeVaultId),
                          sender: address,
                          beneficiary: b.address,
                        }),
                      )
                    }
                    aria-label={`Remove beneficiary ${b.address}`}
                    className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyCard
              title="No beneficiaries loaded"
              description="Add a household beneficiary above or create a vault first."
            />
          )}
        </section>

        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Payee Earmarks</h2>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              placeholder="Payee address (G...)"
              value={earmarkPayee}
              onChange={(e) => setEarmarkPayee(e.target.value)}
              className="col-span-2 rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs"
            />
            <input
              type="text"
              placeholder="Label (e.g. School Fees)"
              value={earmarkLabel}
              onChange={(e) => setEarmarkLabel(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <div className="flex gap-2">
              <input
                type="number"
                value={earmarkAmt}
                onChange={(e) => setEarmarkAmt(e.target.value)}
                placeholder="Amount"
                className="w-24 rounded-xl border border-slate-300 px-2.5 py-2 text-xs"
              />
              <input
                type="number"
                value={earmarkDays}
                onChange={(e) => setEarmarkDays(e.target.value)}
                placeholder="Days"
                className="w-16 rounded-xl border border-slate-300 px-2 py-2 text-xs"
              />
            </div>
          </div>
          <button
            type="button"
            disabled={!activeVaultId}
            onClick={() => {
              if (!isValidStellarAddress(earmarkPayee)) {
                setTxStatus({
                  state: 'error',
                  message: 'Enter a valid payee Stellar address (G...).',
                });
                return;
              }
              const expiresAt = BigInt(
                Math.floor(Date.now() / 1000) + Number(earmarkDays || 14) * 86400,
              );
              void runContractTx('Create Earmark', (c) =>
                c.create_earmark({
                  vault_id: BigInt(activeVaultId),
                  sender: address,
                  payee: earmarkPayee.trim(),
                  amount: toStroops(earmarkAmt),
                  label: earmarkLabel.trim(),
                  expires_at: expiresAt,
                }),
              );
            }}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <ShieldAlert className="h-4 w-4" /> Create Payee Earmark
          </button>

          {vaultDetailsQuery.data?.earmarks.length ? (
            <ul className="divide-y divide-slate-100">
              {vaultDetailsQuery.data.earmarks.map((em) => (
                <li
                  key={em.id.toString()}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-900">
                      {em.label} — {formatStroops(em.amount)} USDC
                    </p>
                    <p className="font-mono text-slate-500">
                      Payee: {em.payee.slice(0, 8)}...{em.payee.slice(-6)} • Status:{' '}
                      {String((em.status as unknown as { tag?: string })?.tag ?? em.status)}
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        runContractTx('Release Earmark', (c) =>
                          c.release_earmark({
                            vault_id: BigInt(activeVaultId),
                            earmark_id: em.id,
                            caller: address,
                          }),
                        )
                      }
                      className="rounded-lg bg-emerald-600 px-2.5 py-1 font-semibold text-white hover:bg-emerald-700"
                    >
                      Release
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        runContractTx('Reclaim Earmark', (c) =>
                          c.reclaim_earmark({
                            vault_id: BigInt(activeVaultId),
                            earmark_id: em.id,
                            sender: address,
                          }),
                        )
                      }
                      className="rounded-lg border border-slate-300 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Reclaim
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyCard
              title="No earmarks yet"
              description="Earmark funds for school fees, clinic bills, or rent above."
            />
          )}
        </section>
      </div>

      {/* Indexed Event History */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">Indexed Vault Event History</h2>
        <div className="mt-4">
          {eventsQuery.isLoading ? (
            <LoadingCard label="Loading indexed Soroban events..." />
          ) : eventsQuery.isError ? (
            <ErrorCard
              message="Backend event indexer is offline. Start sendhome-api to view indexed events."
              onRetry={() => eventsQuery.refetch()}
            />
          ) : eventsQuery.data && eventsQuery.data.length > 0 ? (
            <ul className="divide-y divide-slate-100 text-xs">
              {eventsQuery.data.map((ev) => (
                <li key={ev.id} className="flex items-center justify-between py-2">
                  <span className="font-semibold text-slate-800">{ev.eventType}</span>
                  <span className="font-mono text-slate-500">
                    Ledger {ev.ledger} • {ev.txHash.slice(0, 10)}...
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyCard
              title="No indexed events yet"
              description="Events appear here automatically after vault transactions settle."
            />
          )}
        </div>
      </section>

      <AnchorModal
        mode="deposit"
        amount="100"
        isOpen={anchorOpen}
        onClose={() => setAnchorOpen(false)}
        onCompleted={() => {
          void balancesQuery.refetch();
          void vaultDetailsQuery.refetch();
        }}
      />
    </div>
  );
}
