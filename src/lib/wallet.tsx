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
import { api } from './api';
import { STELLAR_NETWORK, STELLAR_NETWORK_PASSPHRASE } from './soroban';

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
  network: 'mainnet' | 'testnet';
  apiToken: string | null;
  authenticating: boolean;
  connect: () => Promise<void>;
  disconnect: () => void;
  signTransaction: (xdr: string) => Promise<string>;
  authenticateApi: () => Promise<string>;
}

const WalletContext = createContext<WalletContextValue | null>(null);

const STORAGE_KEY = 'sendhome_wallet_address';
const JWT_STORAGE_KEY = 'sendhome_api_jwt';
let kitInitialized = false;

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [address, setAddress] = useState<string | null>(null);
  const [apiToken, setApiToken] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [authenticating, setAuthenticating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) setAddress(saved);

    const savedJwt = window.localStorage.getItem(JWT_STORAGE_KEY);
    if (savedJwt) setApiToken(savedJwt);

    if (
      typeof window !== 'undefined' &&
      !window.__SENDHOME_MOCK_WALLET__ &&
      !kitInitialized
    ) {
      try {
        StellarWalletsKit.init({
          network:
            STELLAR_NETWORK === 'mainnet' ? Networks.PUBLIC : Networks.TESTNET,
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
    setApiToken(null);
    setError(null);
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(JWT_STORAGE_KEY);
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
        networkPassphrase: STELLAR_NETWORK_PASSPHRASE,
      });
      return signedTxXdr;
    },
    [address],
  );

  const authenticateApi = useCallback(async (): Promise<string> => {
    if (!address) {
      throw new Error('Connect a Stellar wallet before signing in');
    }
    setAuthenticating(true);
    try {
      const challenge = await api.getAuthChallenge(address);
      const signedXdr = await signTransaction(challenge.transaction);
      const { accessToken } = await api.verifyAuthChallenge(signedXdr);
      setApiToken(accessToken);
      window.localStorage.setItem(JWT_STORAGE_KEY, accessToken);
      return accessToken;
    } finally {
      setAuthenticating(false);
    }
  }, [address, signTransaction]);

  return (
    <WalletContext.Provider
      value={{
        address,
        connecting,
        error,
        network: STELLAR_NETWORK,
        apiToken,
        authenticating,
        connect,
        disconnect,
        signTransaction,
        authenticateApi,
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
