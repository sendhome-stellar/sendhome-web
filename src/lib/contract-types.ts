export type EarmarkStatus =
  | { tag: 'Active'; values: void }
  | { tag: 'Released'; values: void }
  | { tag: 'Reclaimed'; values: void }
  | 'Active'
  | 'Released'
  | 'Reclaimed'
  | number;

export interface VaultInfo {
  id: bigint;
  sender: string;
  token: string;
  period_secs: bigint;
  carry_over_cap_periods: number;
  balance: bigint;
  earmarked_balance: bigint;
  paused: boolean;
  created_at: bigint;
  next_earmark_id: bigint;
  beneficiary_list: string[];
}

export interface BeneficiaryInfo {
  address: string;
  allowance_per_period: bigint;
  last_settled_at: bigint;
  accrued_unclaimed: bigint;
  total_claimed: bigint;
}

export interface EarmarkInfo {
  id: bigint;
  vault_id: bigint;
  payee: string;
  amount: bigint;
  label: string;
  expires_at: bigint;
  status: EarmarkStatus;
}
