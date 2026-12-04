import {
  Asset,
  BASE_FEE,
  Horizon,
  Memo,
  Operation,
  StrKey,
  TransactionBuilder,
  contract,
} from '@stellar/stellar-sdk';
import type {
  BeneficiaryInfo,
  EarmarkInfo,
  VaultInfo,
} from './contract-types';

export const STELLAR_NETWORK: 'mainnet' | 'testnet' =
  process.env.NEXT_PUBLIC_STELLAR_NETWORK === 'mainnet' ||
  process.env.NEXT_PUBLIC_STELLAR_NETWORK === 'public'
    ? 'mainnet'
    : 'testnet';

export const STELLAR_HORIZON_URL =
  process.env.NEXT_PUBLIC_STELLAR_HORIZON_URL ??
  (STELLAR_NETWORK === 'mainnet'
    ? 'https://horizon.stellar.org'
    : 'https://horizon-testnet.stellar.org');

export const USDC_ASSET_CODE = 'USDC';

export const USDC_ASSET_ISSUER =
  process.env.NEXT_PUBLIC_USDC_ISSUER ??
  'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';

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

export function isValidStellarAddress(addr: string): boolean {
  return StrKey.isValidEd25519PublicKey(addr.trim());
}

export interface AccountBalances {
  exists: boolean;
  xlm: string;
  usdc: string;
  hasUsdcTrustline: boolean;
}

export async function getAccountBalances(
  address: string,
): Promise<AccountBalances> {
  const server = new Horizon.Server(STELLAR_HORIZON_URL);
  try {
    const account = await server.loadAccount(address);
    let xlm = '0';
    let usdc = '0';
    let hasUsdcTrustline = false;

    for (const bal of account.balances) {
      if (bal.asset_type === 'native') {
        xlm = bal.balance;
      } else if (
        (bal.asset_type === 'credit_alphanum4' ||
          bal.asset_type === 'credit_alphanum12') &&
        bal.asset_code === USDC_ASSET_CODE
      ) {
        if (!USDC_ASSET_ISSUER || bal.asset_issuer === USDC_ASSET_ISSUER) {
          hasUsdcTrustline = true;
          usdc = bal.balance;
        }
      }
    }

    return { exists: true, xlm, usdc, hasUsdcTrustline };
  } catch (err: unknown) {
    const status =
      (err as { response?: { status?: number } })?.response?.status ?? 0;
    if (status === 404) {
      return { exists: false, xlm: '0', usdc: '0', hasUsdcTrustline: false };
    }
    throw err;
  }
}

export async function buildChangeTrustXdr(
  address: string,
  assetCode = USDC_ASSET_CODE,
  assetIssuer = USDC_ASSET_ISSUER,
): Promise<string> {
  const server = new Horizon.Server(STELLAR_HORIZON_URL);
  const account = await server.loadAccount(address);
  const asset = new Asset(assetCode, assetIssuer);

  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: STELLAR_NETWORK_PASSPHRASE,
  })
    .addOperation(Operation.changeTrust({ asset }))
    .setTimeout(180)
    .build();

  return tx.toXDR();
}

export async function buildPaymentXdr(params: {
  source: string;
  destination: string;
  assetCode: string;
  assetIssuer?: string;
  amount: string;
  memo?: string;
  memoType?: string;
}): Promise<string> {
  const server = new Horizon.Server(STELLAR_HORIZON_URL);
  const account = await server.loadAccount(params.source);

  const asset =
    params.assetCode === 'XLM' || params.assetCode === 'native'
      ? Asset.native()
      : new Asset(params.assetCode, params.assetIssuer ?? USDC_ASSET_ISSUER);

  const builder = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: STELLAR_NETWORK_PASSPHRASE,
  }).addOperation(
    Operation.payment({
      destination: params.destination,
      asset,
      amount: params.amount,
    }),
  );

  if (params.memo) {
    const type = (params.memoType ?? 'text').toLowerCase();
    if (type === 'id') {
      builder.addMemo(Memo.id(params.memo));
    } else if (type === 'hash') {
      builder.addMemo(Memo.hash(params.memo));
    } else {
      builder.addMemo(Memo.text(params.memo));
    }
  }

  return builder.setTimeout(180).build().toXDR();
}

export async function submitSignedHorizonXdr(
  signedXdr: string,
): Promise<{ hash: string }> {
  const server = new Horizon.Server(STELLAR_HORIZON_URL);
  const tx = TransactionBuilder.fromXDR(signedXdr, STELLAR_NETWORK_PASSPHRASE);
  const res = await server.submitTransaction(tx);
  return { hash: res.hash };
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
  const net = STELLAR_NETWORK === 'mainnet' ? 'public' : 'testnet';
  return `https://stellar.expert/explorer/${net}/tx/${hash}`;
}
