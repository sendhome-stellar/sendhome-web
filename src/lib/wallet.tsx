'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { StellarWalletsKit } from '@creit.tech/stellar-wallets-kit/sdk';
import { Networks } from '@creit.tech/stellar-wallets-kit/types';
import { AlbedoModule } from '@creit.tech/stellar-wallets-kit/modules/albedo';
import { FreighterModule } from '@creit.tech/stellar-wallets-kit/modules/freighter';
import { LobstrModule } from '@creit.tech/stellar-wallets-kit/modules/lobstr';
import { xBullModule } from '@creit.tech/stellar-wallets-kit/modules/xbull';

export interface MockWalletAdapter {
  address: string;
  signTransaction: (xdr: string) => Promise<{ signedTxXdr: string }>;
}

declare global {
  interface Window {
    __SENDHOME_MOCK_WALLET__?: MockWalletAdapter;
  }
}

interface WalletContextValue {
  address: string | null;
  connecting: boolean;
  error: string | null;
  network: 'testnet';
  connect: () => Promise<void>;
  disconnect: () => void;
  signTransaction: (xdr: string) => Promise<string>;
}

const WalletContext = createContext<WalletContextValue | null>(null);

const STORAGE_KEY = 'sendhome_wallet_address';
let kitInitialized = false;

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [address, setAddress] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) setAddress(saved);

    if (
      typeof window !== 'undefined' &&
      !window.__SENDHOME_MOCK_WALLET__ &&
      !kitInitialized
    ) {
      try {
        StellarWalletsKit.init({
          network: Networks.TESTNET,
          modules: [
            new FreighterModule(),
            new xBullModule(),
            new AlbedoModule(),
            new LobstrModule(),
          ],
        });
        kitInitialized = true;
      } catch {
        // Fallback if browser environment lacks extension globals
      }
    }
  }, []);

  const connect = useCallback(async () => {
    setConnecting(true);
    setError(null);
    try {
      if (window.__SENDHOME_MOCK_WALLET__) {
        const addr = window.__SENDHOME_MOCK_WALLET__.address;
        setAddress(addr);
        window.localStorage.setItem(STORAGE_KEY, addr);
        return;
      }

      const res = await StellarWalletsKit.authModal();
      setAddress(res.address);
      window.localStorage.setItem(STORAGE_KEY, res.address);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to connect wallet',
      );
    } finally {
      setConnecting(false);
    }
  }, []);

  const disconnect = useCallback(() => {
    setAddress(null);
    setError(null);
    window.localStorage.removeItem(STORAGE_KEY);
    if (kitInitialized) {
      void StellarWalletsKit.disconnect().catch(() => undefined);
    }
  }, []);

  const signTransaction = useCallback(
    async (xdr: string): Promise<string> => {
      if (window.__SENDHOME_MOCK_WALLET__) {
        const { signedTxXdr } =
          await window.__SENDHOME_MOCK_WALLET__.signTransaction(xdr);
        return signedTxXdr;
      }
      if (!address) {
        throw new Error('Connect a Stellar wallet before signing');
      }
      const { signedTxXdr } = await StellarWalletsKit.signTransaction(xdr, {
        address,
        networkPassphrase:
          process.env.NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE ??
          'Test SDF Network ; September 2015',
      });
      return signedTxXdr;
    },
    [address],
  );

  return (
    <WalletContext.Provider
      value={{
        address,
        connecting,
        error,
        network: 'testnet',
        connect,
        disconnect,
        signTransaction,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet(): WalletContextValue {
  const ctx = useContext(WalletContext);
  if (!ctx) {
    throw new Error('useWallet must be used inside WalletProvider');
  }
  return ctx;
}
