export interface FriendbotResult {
  successful: boolean;
  hash?: string;
  detail?: string;
}

export async function fundWithFriendbot(
  address: string,
): Promise<FriendbotResult> {
  const url = `https://friendbot.stellar.org?addr=${encodeURIComponent(address)}`;
  const res = await fetch(url);
  const data = (await res.json().catch(() => ({}))) as {
    hash?: string;
    detail?: string;
  };
  if (!res.ok) {
    return {
      successful: false,
      detail: data.detail ?? `Friendbot returned HTTP ${res.status}`,
    };
  }
  return {
    successful: true,
    hash: data.hash,
  };
}
