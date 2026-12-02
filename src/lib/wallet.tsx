'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  AlbedoModule,
  FreighterModule,
  LobstrModule,
  StellarWalletsKit,
  WalletNetwork,
  xBullModule,
} from '@creit.tech/stellar-wallets-kit';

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

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [address, setAddress] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [kit, setKit] = useState<StellarWalletsKit | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) setAddress(saved);

    if (typeof window !== 'undefined' && !window.__SENDHOME_MOCK_WALLET__) {
      try {
        const instance = new StellarWalletsKit({
          network: WalletNetwork.TESTNET,
          selectedWalletId: 'freighter',
          modules: [
            new FreighterModule(),
            new xBullModule(),
            new AlbedoModule(),
            new LobstrModule(),
          ],
        });
        setKit(instance);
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

      if (!kit) {
        throw new Error('Stellar Wallets Kit is not initialized');
      }

      await kit.openModal({
        onWalletSelected: async (option) => {
          kit.setWallet(option.id);
          const res = await kit.getAddress();
          setAddress(res.address);
          window.localStorage.setItem(STORAGE_KEY, res.address);
        },
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to connect wallet',
      );
    } finally {
      setConnecting(false);
    }
  }, [kit]);

  const disconnect = useCallback(() => {
    setAddress(null);
    setError(null);
    window.localStorage.removeItem(STORAGE_KEY);
  }, []);

  const signTransaction = useCallback(
    async (xdr: string): Promise<string> => {
      if (window.__SENDHOME_MOCK_WALLET__) {
        const { signedTxXdr } =
          await window.__SENDHOME_MOCK_WALLET__.signTransaction(xdr);
        return signedTxXdr;
      }
      if (!kit || !address) {
        throw new Error('Connect a Stellar wallet before signing');
      }
      const { signedTxXdr } = await kit.signTransaction(xdr, {
        address,
        networkPassphrase:
          process.env.NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE ??
          'Test SDF Network ; September 2015',
      });
      return signedTxXdr;
    },
    [kit, address],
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
