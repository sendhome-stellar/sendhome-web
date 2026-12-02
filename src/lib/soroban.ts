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

export async function createVaultClient(
  publicKey?: string,
  signTransaction?: (xdr: string) => Promise<string>,
) {
  return contract.Client.from({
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
