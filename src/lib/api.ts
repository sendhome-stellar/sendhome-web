const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export interface FeeComparisonResponse {
  corridor: string;
  label: string;
  sendAmount: number;
  sourceCurrency: string;
  targetCurrency: string;
  fxRate: number;
  providers: {
    sendHome: {
      name: string;
      stellarNetworkFee: number;
      anchorFee: number;
      totalFee: number;
      effectiveFeePercent: number;
      recipientReceives: number;
      settlementTime: string;
    };
    typicalMto: {
      name: string;
      totalFee: number;
      effectiveFeePercent: number;
      recipientReceives: number;
      settlementTime: string;
    };
    typicalBank: {
      name: string;
      totalFee: number;
      effectiveFeePercent: number;
      recipientReceives: number;
      settlementTime: string;
    };
  };
  savingsVsBank: number;
  savingsVsMto: number;
}

export interface AnchorInteractiveResponse {
  type: string;
  url: string;
  id: string;
}

export interface AnchorTransactionStatus {
  id: string;
  status: string;
  kind?: string;
  amountIn?: string;
  amountOut?: string;
  feeAmount?: string;
  stellarTxId?: string;
  stellar_transaction_id?: string;
  withdraw_anchor_account?: string;
  withdraw_memo?: string;
  withdraw_memo_type?: string;
  amount_in?: string;
  amount_out?: string;
  message?: string;
  more_info_url?: string;
  rawPayload?: Record<string, unknown>;
}

export interface NotificationItem {
  id: string;
  recipientAddress: string;
  channel: string;
  eventType: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(text || `API error ${res.status}`);
  }
  return (await res.json()) as T;
}

export const api = {
  compareFees(corridor: string, amount: number) {
    return requestJson<FeeComparisonResponse>(
      `/fees/compare?corridor=${encodeURIComponent(corridor)}&amount=${amount}`,
    );
  },

  getAnchorInfo() {
    return requestJson<{ toml: { domain: string; transferServerSep24: string } }>(
      '/anchor/info',
    );
  },

  getAnchorSep10Challenge(account: string) {
    return requestJson<{ transaction: string; network_passphrase?: string }>(
      '/anchor/auth/challenge',
      {
        method: 'POST',
        body: JSON.stringify({ account }),
      },
    );
  },

  submitAnchorSep10Challenge(transaction: string, account: string) {
    return requestJson<{ token: string }>('/anchor/auth/token', {
      method: 'POST',
      body: JSON.stringify({ transaction, account }),
    });
  },

  startAnchorDeposit(payload: {
    anchorJwt: string;
    assetCode: string;
    account: string;
    amount?: string;
  }) {
    return requestJson<AnchorInteractiveResponse>(
      '/anchor/deposit/interactive',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },

  startAnchorWithdrawal(payload: {
    anchorJwt: string;
    assetCode: string;
    account: string;
    amount?: string;
  }) {
    return requestJson<AnchorInteractiveResponse>(
      '/anchor/withdraw/interactive',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },

  getAnchorTransaction(id: string, anchorJwt?: string) {
    return requestJson<AnchorTransactionStatus>(
      `/anchor/transactions/${encodeURIComponent(id)}`,
      {
        headers: anchorJwt ? { 'x-anchor-token': anchorJwt } : undefined,
      },
    );
  },

  listVaults(params: { sender?: string; beneficiary?: string }) {
    const q = new URLSearchParams();
    if (params.sender) q.set('sender', params.sender);
    if (params.beneficiary) q.set('beneficiary', params.beneficiary);
    return requestJson<Array<Record<string, unknown>>>(`/vaults?${q.toString()}`);
  },

  listEvents() {
    return requestJson<
      Array<{
        id: string;
        eventId: string;
        vaultOnChainId: string | null;
        ledger: number;
        txHash: string;
        eventType: string;
        payload: Record<string, unknown>;
        ledgerClosedAt: string;
      }>
    >('/events');
  },

  syncVault(onChainId: string) {
    return requestJson(`/vaults/${onChainId}/sync`, { method: 'POST' });
  },

  getAuthChallenge(stellarAddress: string) {
    return requestJson<{
      transaction: string;
      network_passphrase: string;
      expiresAt: string;
    }>('/auth/challenge', {
      method: 'POST',
      body: JSON.stringify({ stellarAddress }),
    });
  },

  verifyAuthChallenge(transaction: string) {
    return requestJson<{
      accessToken: string;
      stellarAddress: string;
      expiresIn: string;
    }>('/auth/verify', {
      method: 'POST',
      body: JSON.stringify({ transaction }),
    });
  },

  listNotifications(token: string) {
    return requestJson<NotificationItem[]>('/notifications', {
      headers: { Authorization: `Bearer ${token}` },
    });
  },

  markNotificationRead(id: string, token: string) {
    return requestJson<NotificationItem>(
      `/notifications/${encodeURIComponent(id)}/read`,
      {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      },
    );
  },
};
