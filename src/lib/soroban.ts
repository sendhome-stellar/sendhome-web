import { contract } from '@stellar/stellar-sdk';
import type {
  BeneficiaryInfo,
  EarmarkInfo,
  VaultInfo,
} from '../generated/contracts/vault/src';

export const VAULT_CONTRACT_ID =
  process.env.NEXT_PUBLIC_VAULT_CONTRACT_ID ??
  'CCOXYGS7J4EGZOOFHLXLPSA55BIJPO2QXDR7RUOZ4WCPED73DB3RLJPV';

export const DEFAULT_USDC_SAC =
  process.env.NEXT_PUBLIC_USDC_SAC_ADDRESS ??
  'CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA';

export const STELLAR_RPC_URL =
  process.env.NEXT_PUBLIC_STELLAR_RPC_URL ??
  'https://soroban-testnet.stellar.org';

export const STELLAR_NETWORK_PASSPHRASE =
  process.env.NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE ??
  'Test SDF Network ; September 2015';

export type { BeneficiaryInfo, EarmarkInfo, VaultInfo };

export interface AssembledTx<T = unknown> {
  result: T;
  signAndSend: () => Promise<{ getTransactionResponse?: { txHash?: string } }>;
}

export interface SendHomeVaultClient {
  create_vault(args: {
    sender: string;
    token: string;
    beneficiaries: Array<[string, bigint]>;
    period_secs: bigint;
    carry_over_cap_periods: number;
  }): Promise<AssembledTx<bigint>>;
  deposit(args: {
    vault_id: bigint;
    sender: string;
    amount: bigint;
  }): Promise<AssembledTx<bigint>>;
  claim_allowance(args: {
    vault_id: bigint;
    beneficiary: string;
  }): Promise<AssembledTx<bigint>>;
  create_earmark(args: {
    vault_id: bigint;
    sender: string;
    payee: string;
    amount: bigint;
    label: string;
    expires_at: bigint;
  }): Promise<AssembledTx<bigint>>;
  release_earmark(args: {
    vault_id: bigint;
    earmark_id: bigint;
    caller: string;
  }): Promise<AssembledTx<bigint>>;
  reclaim_earmark(args: {
    vault_id: bigint;
    earmark_id: bigint;
    sender: string;
  }): Promise<AssembledTx<bigint>>;
  update_beneficiary(args: {
    vault_id: bigint;
    sender: string;
    beneficiary: string;
    allowance_per_period: bigint;
  }): Promise<AssembledTx<void>>;
  remove_beneficiary(args: {
    vault_id: bigint;
    sender: string;
    beneficiary: string;
  }): Promise<AssembledTx<void>>;
  pause(args: { vault_id: bigint; sender: string }): Promise<AssembledTx<void>>;
  unpause(args: { vault_id: bigint; sender: string }): Promise<AssembledTx<void>>;
  withdraw_remaining(args: {
    vault_id: bigint;
    sender: string;
    amount: bigint;
  }): Promise<AssembledTx<bigint>>;
  get_vault(args: { vault_id: bigint }): Promise<AssembledTx<VaultInfo>>;
  get_beneficiary(args: {
    vault_id: bigint;
    beneficiary: string;
  }): Promise<AssembledTx<BeneficiaryInfo>>;
  get_beneficiaries(args: {
    vault_id: bigint;
  }): Promise<AssembledTx<BeneficiaryInfo[]>>;
  get_claimable_allowance(args: {
    vault_id: bigint;
    beneficiary: string;
  }): Promise<AssembledTx<bigint>>;
  get_earmarks(args: { vault_id: bigint }): Promise<AssembledTx<EarmarkInfo[]>>;
  get_sender_vaults(args: { sender: string }): Promise<AssembledTx<bigint[]>>;
  get_beneficiary_vaults(args: {
    beneficiary: string;
  }): Promise<AssembledTx<bigint[]>>;
}

export async function createVaultClient(
  publicKey?: string,
  signTransaction?: (xdr: string) => Promise<string>,
): Promise<SendHomeVaultClient> {
  const client = await contract.Client.from({
    contractId: VAULT_CONTRACT_ID,
    networkPassphrase: STELLAR_NETWORK_PASSPHRASE,
    rpcUrl: STELLAR_RPC_URL,
    publicKey,
    signTransaction: signTransaction
      ? async (xdr: string) => ({
          signedTxXdr: await signTransaction(xdr),
          signerAddress: publicKey,
        })
      : undefined,
  });
  return client as unknown as SendHomeVaultClient;
}

export function formatStroops(stroops: bigint | string | number): string {
  const num = Number(stroops) / 10_000_000;
  return num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function toStroops(amount: string | number): bigint {
  const n = Number(amount);
  if (!Number.isFinite(n) || n <= 0) return BigInt(0);
  return BigInt(Math.round(n * 10_000_000));
}

export function stellarExpertTxUrl(hash: string): string {
  return `https://stellar.expert/explorer/testnet/tx/${hash}`;
}
