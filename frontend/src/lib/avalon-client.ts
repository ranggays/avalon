import * as anchor from "@coral-xyz/anchor";
import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountInstruction,
  getAssociatedTokenAddress,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import { Connection, PublicKey, SystemProgram, Transaction, TransactionInstruction } from "@solana/web3.js";
import type { WalletContextState } from "@solana/wallet-adapter-react";
import { Buffer } from "buffer";
import idl from "@/lib/idl/backend.json";
import localnetConfig from "@/lib/avalon-localnet.json";

export type AvalonAction = "supply" | "withdraw" | "borrow" | "repay";
export type AvalonSymbol = "SOL" | "USDC";
export type AvalonStatusCallback = (status: string) => void;

export type AvalonPosition = {
  supplied?: string;
  suppliedValue?: string;
  borrowed?: string;
  borrowedValue?: string;
  wallet?: string;
  walletValue?: string;
  collateralValue?: string;
  collateralContributionValue?: string;
  debtValue?: string;
  availableBorrowValue?: string;
  health?: string;
  netApy?: string;
  venue?: string;
  reserveSupplied?: string;
  reserveSuppliedValue?: string;
  reserveBorrowed?: string;
  reserveBorrowedValue?: string;
  supplyApy?: string;
  borrowApy?: string;
  ltv?: string;
  liquidationThreshold?: string;
  utilization?: string;
  depositCap?: string;
  borrowCap?: string;
  price?: string;
  oracle?: string;
  fundingHint?: string;
  decimals?: number;
  priceUsd?: number;
  ltvBps?: number;
  liquidationThresholdBps?: number;
  suppliedAmount?: number;
  borrowedAmount?: number;
  walletAmount?: number;
  reserveSuppliedAmount?: number;
  reserveBorrowedAmount?: number;
  collateralContributionUsd?: number;
  totalCollateralUsd?: number;
  totalDebtUsd?: number;
  availableBorrowUsd?: number;
};

type AssetBalanceAccount = {
  assetId: number;
  initialized: boolean;
  amount: anchor.BN;
};

type ObligationAccount = {
  collateralValueUsd: anchor.BN;
  debtValueUsd: anchor.BN;
  deposits: AssetBalanceAccount[];
  borrows: AssetBalanceAccount[];
};

type ReserveAccount = {
  decimals: number;
  ltvBps: number;
  liquidationThresholdBps: number;
  depositCap: anchor.BN;
  borrowCap: anchor.BN;
  suppliedAmount: anchor.BN;
  borrowedAmount: anchor.BN;
  priceUsd: anchor.BN;
};

type RpcBuilder = {
  accountsStrict(accounts: Record<string, unknown>): RpcBuilder;
  preInstructions(instructions: TransactionInstruction[]): RpcBuilder;
  transaction(): Promise<Transaction>;
  rpc(): Promise<string>;
};

type AvalonProgram = {
  account: {
    obligation: {
      fetchNullable(address: PublicKey): Promise<ObligationAccount | null>;
    };
    reserve: {
      fetchNullable(address: PublicKey): Promise<ReserveAccount | null>;
    };
  };
  methods: {
    supply(amount: anchor.BN): RpcBuilder;
    withdraw(amount: anchor.BN): RpcBuilder;
    borrow(amount: anchor.BN): RpcBuilder;
    repay(amount: anchor.BN): RpcBuilder;
  };
};

const PROGRAM_ID = new PublicKey(localnetConfig.programId);

export function getAvalonSymbols(): AvalonSymbol[] {
  return ["SOL", "USDC"];
}

export async function fetchAvalonPositions(connection: Connection, wallet: WalletContextState) {
  if (!wallet.publicKey) return {};

  const program = getProgram(connection, wallet);
  const [obligation] = getObligationPda(wallet.publicKey);
  const obligationAccount = await program.account.obligation.fetchNullable(obligation);
  const totalCollateralUsd = bnToNumber(obligationAccount?.collateralValueUsd);
  const totalDebtUsd = bnToNumber(obligationAccount?.debtValueUsd);
  const availableBorrowUsd = Math.max(totalCollateralUsd - totalDebtUsd, 0);
  const positions: Record<string, AvalonPosition> = {};

  await Promise.all(
    getAvalonSymbols().map(async (symbol) => {
      const reserveConfig = getReserveConfig(symbol);
      const mint = new PublicKey(reserveConfig.mint);
      const reserveAccount = await program.account.reserve.fetchNullable(new PublicKey(reserveConfig.reserve));
      const userToken = await getAssociatedTokenAddress(mint, wallet.publicKey!);
      const tokenBalance = await connection.getTokenAccountBalance(userToken).catch(() => null);
      const walletAmount = tokenBalance?.value.uiAmountString;
      const priceUsd = Number(reserveAccount?.priceUsd?.toString() ?? reserveConfig.priceUsd);
      const ltvBps = reserveAccount?.ltvBps ?? reserveConfig.ltvBps;
      const walletValue = walletAmount ? formatUsd(Number(walletAmount) * priceUsd) : undefined;
      const depositAmount = findAssetAmount(obligationAccount?.deposits, reserveConfig.assetId);
      const borrowAmount = findAssetAmount(obligationAccount?.borrows, reserveConfig.assetId);
      const supplied = depositAmount ? formatUnits(depositAmount, reserveConfig.decimals) : undefined;
      const borrowed = borrowAmount ? formatUnits(borrowAmount, reserveConfig.decimals) : undefined;
      const suppliedNumber = Number(supplied ?? 0);
      const borrowedNumber = Number(borrowed ?? 0);
      const reserveSupplied = reserveAccount ? formatUnits(reserveAccount.suppliedAmount, reserveConfig.decimals) : undefined;
      const reserveBorrowed = reserveAccount ? formatUnits(reserveAccount.borrowedAmount, reserveConfig.decimals) : undefined;
      const reserveSuppliedNumber = Number(reserveSupplied ?? 0);
      const reserveBorrowedNumber = Number(reserveBorrowed ?? 0);
      const walletNumber = Number(walletAmount ?? 0);
      const liquidationThresholdBps = reserveAccount?.liquidationThresholdBps ?? reserveConfig.liquidationThresholdBps;
      const collateralContributionUsd = suppliedNumber * priceUsd * ltvBps / 10_000;
      const utilization = reserveSuppliedNumber > 0 ? `${((reserveBorrowedNumber / reserveSuppliedNumber) * 100).toFixed(2)}%` : "0.00%";

      positions[symbol] = {
        supplied,
        suppliedValue: supplied ? formatUsd(Number(supplied) * priceUsd) : undefined,
        borrowed,
        borrowedValue: borrowed ? formatUsd(Number(borrowed) * priceUsd) : undefined,
        wallet: walletAmount,
        walletValue,
        collateralValue: formatUsd(totalCollateralUsd),
        collateralContributionValue: supplied ? formatUsd(collateralContributionUsd) : undefined,
        debtValue: formatUsd(totalDebtUsd),
        availableBorrowValue: formatUsd(availableBorrowUsd),
        health: formatHealth(obligationAccount?.collateralValueUsd, obligationAccount?.debtValueUsd),
        venue: "AVALON",
        reserveSupplied,
        reserveSuppliedValue: reserveSupplied ? formatUsd(Number(reserveSupplied) * priceUsd) : undefined,
        reserveBorrowed,
        reserveBorrowedValue: reserveBorrowed ? formatUsd(Number(reserveBorrowed) * priceUsd) : undefined,
        supplyApy: "0.00%",
        borrowApy: "0.00%",
        ltv: `${(ltvBps / 100).toFixed(2)}%`,
        liquidationThreshold: `${(liquidationThresholdBps / 100).toFixed(2)}%`,
        utilization,
        depositCap: reserveAccount ? formatUnits(reserveAccount.depositCap, reserveConfig.decimals) : reserveConfig.depositCap,
        borrowCap: reserveAccount ? formatUnits(reserveAccount.borrowCap, reserveConfig.decimals) : reserveConfig.borrowCap,
        price: formatUsd(priceUsd),
        oracle: "LOCAL ADMIN PRICE",
        fundingHint:
          walletNumber <= 0
            ? `No local ${symbol} test tokens found. Run AVALON_TEST_WALLET=${wallet.publicKey!.toBase58()} yarn bootstrap:localnet from backend.`
            : undefined,
        decimals: reserveConfig.decimals,
        priceUsd,
        ltvBps,
        liquidationThresholdBps,
        suppliedAmount: suppliedNumber,
        borrowedAmount: borrowedNumber,
        walletAmount: walletNumber,
        reserveSuppliedAmount: reserveSuppliedNumber,
        reserveBorrowedAmount: reserveBorrowedNumber,
        collateralContributionUsd,
        totalCollateralUsd,
        totalDebtUsd,
        availableBorrowUsd,
      };
    }),
  );

  return positions;
}

export async function executeAvalonAction(
  connection: Connection,
  wallet: WalletContextState,
  action: AvalonAction,
  symbol: AvalonSymbol,
  amountText: string,
  onStatus?: AvalonStatusCallback,
) {
  if (!wallet.publicKey) throw new Error("Connect a wallet first.");
  if (!wallet.signTransaction) {
    throw new Error("Connected wallet cannot sign transactions.");
  }

  onStatus?.("Checking localnet fee balance...");
  const nativeSolBalance = await withTimeout(
    connection.getBalance(wallet.publicKey),
    12_000,
    `Could not reach Avalon localnet RPC at ${localnetConfig.rpcUrl}. Make sure solana-test-validator is running and the frontend config uses the same RPC.`,
  ).catch(() => 0);
  if (nativeSolBalance === 0) {
    throw new Error(
      "Connected wallet has no native localnet SOL for transaction fees. Rerun bootstrap with AVALON_TEST_WALLET set to this wallet public key.",
    );
  }

  const reserveConfig = getReserveConfig(symbol);
  const amount = parseUnits(amountText, reserveConfig.decimals);
  if (amount.isZero()) throw new Error("Amount must be greater than zero.");

  const program = getProgram(connection, wallet);
  const mint = new PublicKey(reserveConfig.mint);
  const reserve = new PublicKey(reserveConfig.reserve);
  const vault = new PublicKey(reserveConfig.vault);
  const vaultAuthority = new PublicKey(reserveConfig.vaultAuthority);
  const userToken = await getAssociatedTokenAddress(mint, wallet.publicKey);
  const [obligation] = getObligationPda(wallet.publicKey);
  onStatus?.("Checking token account...");
  const preInstructions = await getCreateTokenAccountInstructions(connection, wallet.publicKey, userToken, mint);

  if (action === "supply") {
    return sendAndConfirmAvalonTransaction(
      connection,
      wallet,
      program.methods
        .supply(amount)
        .accountsStrict({
          owner: wallet.publicKey,
          obligation,
          reserve,
          vault,
          userToken,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .preInstructions(preInstructions),
      onStatus,
    );
  }

  if (action === "withdraw") {
    return sendAndConfirmAvalonTransaction(
      connection,
      wallet,
      program.methods
        .withdraw(amount)
        .accountsStrict({
          owner: wallet.publicKey,
          obligation,
          reserve,
          vault,
          vaultAuthority,
          userToken,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .preInstructions(preInstructions),
      onStatus,
    );
  }

  if (action === "borrow") {
    return sendAndConfirmAvalonTransaction(
      connection,
      wallet,
      program.methods
        .borrow(amount)
        .accountsStrict({
          owner: wallet.publicKey,
          obligation,
          reserve,
          vault,
          vaultAuthority,
          userToken,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .preInstructions(preInstructions),
      onStatus,
    );
  }

  return sendAndConfirmAvalonTransaction(
    connection,
    wallet,
    program.methods
      .repay(amount)
      .accountsStrict({
        owner: wallet.publicKey,
        obligation,
        reserve,
        vault,
        userToken,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .preInstructions(preInstructions),
    onStatus,
  );
}

async function sendAndConfirmAvalonTransaction(
  connection: Connection,
  wallet: WalletContextState,
  builder: RpcBuilder,
  onStatus?: AvalonStatusCallback,
) {
  if (!wallet.publicKey || !wallet.signTransaction) {
    throw new Error("Connect a wallet that can send transactions.");
  }

  onStatus?.("Preparing transaction...");
  const latestBlockhash = await requestAvalonBlockhash();
  const transaction = await builder.transaction();
  transaction.feePayer = wallet.publicKey;
  transaction.recentBlockhash = latestBlockhash.blockhash;

  let signature: string;
  try {
    onStatus?.("Waiting for wallet approval...");
    const signedTransaction = await withTimeout(
      wallet.signTransaction(transaction),
      60_000,
      "Wallet approval timed out. Open your wallet extension and approve or reject the transaction.",
    );
    onStatus?.("Submitting transaction to localnet...");
    signature = await submitAvalonTransaction(Buffer.from(signedTransaction.serialize()).toString("base64"));
  } catch (error) {
    throw new Error(await formatAvalonTransactionError(error, connection));
  }

  onStatus?.(`Confirmed transaction ${signature.slice(0, 8)}...`);
  return signature;
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, message: string) {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timeoutId = setTimeout(() => reject(new Error(message)), timeoutMs);
      }),
    ]);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

async function requestAvalonBlockhash() {
  const response = await fetch("/api/avalon/blockhash");
  const payload = (await response.json().catch(() => null)) as
    | { blockhash?: string; lastValidBlockHeight?: number; error?: string }
    | null;

  if (!response.ok || !payload?.blockhash || typeof payload.lastValidBlockHeight !== "number") {
    throw new Error(payload?.error ?? "Could not get Avalon localnet blockhash.");
  }

  return {
    blockhash: payload.blockhash,
    lastValidBlockHeight: payload.lastValidBlockHeight,
  };
}

async function submitAvalonTransaction(transaction: string) {
  const response = await fetch("/api/avalon/transactions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ transaction }),
  });
  const payload = (await response.json().catch(() => null)) as { signature?: string; error?: string } | null;

  if (!response.ok || !payload?.signature) {
    throw new Error(payload?.error ?? "Could not submit Avalon transaction.");
  }

  return payload.signature;
}

async function formatAvalonTransactionError(error: unknown, connection: Connection) {
  const errorWithLogs = error as {
    message?: string;
    logs?: string[];
    getLogs?: (connection: Connection) => Promise<string[] | null>;
  };
  const logs = errorWithLogs.logs ?? (errorWithLogs.getLogs ? await errorWithLogs.getLogs(connection).catch(() => null) : null);
  const logMessage = logs?.length ? ` Logs: ${logs.join(" | ")}` : "";
  const message = errorWithLogs.message || (typeof error === "string" ? error : "Transaction could not be sent.");

  return `${message}${logMessage}`;
}

export async function requestAvalonFaucet(wallet: PublicKey, symbol: AvalonSymbol) {
  const response = await fetch("/api/avalon/faucet", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ wallet: wallet.toBase58(), symbol }),
  });
  const payload = (await response.json().catch(() => null)) as { error?: string } | null;

  if (!response.ok) {
    throw new Error(payload?.error ?? "Could not mint local Avalon test tokens.");
  }

  return payload;
}

export function isAvalonSymbol(symbol: string): symbol is AvalonSymbol {
  return symbol === "SOL" || symbol === "USDC";
}

function getProgram(connection: Connection, wallet: WalletContextState): AvalonProgram {
  const provider = new anchor.AnchorProvider(connection, wallet as unknown as anchor.Wallet, {
    commitment: "confirmed",
  });
  return new anchor.Program(idl as anchor.Idl, provider) as unknown as AvalonProgram;
}

function getReserveConfig(symbol: AvalonSymbol) {
  return localnetConfig.reserves[symbol];
}

function getObligationPda(owner: PublicKey) {
  return PublicKey.findProgramAddressSync([Buffer.from("obligation"), owner.toBuffer()], PROGRAM_ID);
}

async function getCreateTokenAccountInstructions(
  connection: Connection,
  owner: PublicKey,
  tokenAccount: PublicKey,
  mint: PublicKey,
): Promise<TransactionInstruction[]> {
  const account = await connection.getAccountInfo(tokenAccount).catch((error) => {
    throw new Error(
      `Could not reach Avalon localnet RPC at ${localnetConfig.rpcUrl}. Start solana-test-validator, deploy the program, then run yarn bootstrap:localnet. ${error instanceof Error ? error.message : ""}`.trim(),
    );
  });
  if (account) return [];

  return [
    createAssociatedTokenAccountInstruction(
      owner,
      tokenAccount,
      owner,
      mint,
      TOKEN_PROGRAM_ID,
      ASSOCIATED_TOKEN_PROGRAM_ID,
    ),
  ];
}

function parseUnits(value: string, decimals: number) {
  const normalized = value.trim();
  if (!/^\d+(\.\d+)?$/.test(normalized)) return new anchor.BN(0);
  const [whole, fraction = ""] = normalized.split(".");
  const paddedFraction = fraction.slice(0, decimals).padEnd(decimals, "0");
  return new anchor.BN(`${whole}${paddedFraction}`.replace(/^0+(?=\d)/, "") || "0");
}

function formatUnits(value: anchor.BN, decimals: number) {
  const raw = BigInt(value.toString());
  const scale = BigInt(10) ** BigInt(decimals);
  const whole = raw / scale;
  const fraction = raw % scale;
  const fractionText = fraction.toString().padStart(decimals, "0").replace(/0+$/, "").slice(0, 4);
  return fractionText ? `${whole}.${fractionText}` : whole.toString();
}

function findAssetAmount(balances: AssetBalanceAccount[] | undefined, assetId: number) {
  const balance = balances?.find((item) => item.initialized && item.assetId === assetId);
  return balance?.amount && !balance.amount.isZero() ? balance.amount : undefined;
}

function formatHealth(collateralValue: anchor.BN | undefined, debtValue: anchor.BN | undefined) {
  if (!collateralValue || !debtValue || debtValue.isZero()) return "100.00%";
  const collateral = Number(collateralValue.toString());
  const debt = Number(debtValue.toString());
  if (!Number.isFinite(collateral) || !Number.isFinite(debt) || debt <= 0) return "100.00%";
  return `${((collateral / debt) * 100).toFixed(2)}%`;
}

function bnToNumber(value: anchor.BN | undefined) {
  if (!value) return 0;
  const parsed = Number(value.toString());
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatUsd(value: number) {
  if (!Number.isFinite(value)) return undefined;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}
