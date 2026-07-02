import {
  createAssociatedTokenAccountInstruction,
  createMintToInstruction,
  getAssociatedTokenAddress,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import { Connection, Keypair, PublicKey, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import fs from "fs";
import os from "os";
import path from "path";
import localnetConfig from "@/lib/avalon-localnet.json";

export const runtime = "nodejs";

const NATIVE_SOL_AIRDROP = 2_000_000_000;
const TOKEN_AMOUNTS = {
  SOL: 100_000_000_000,
  USDC: 100_000_000_000,
};
type FaucetSymbol = keyof typeof TOKEN_AMOUNTS;

export async function POST(request: Request) {
  if (!isLocalRpc(localnetConfig.rpcUrl)) {
    return Response.json({ error: "Avalon faucet only supports localnet RPC URLs." }, { status: 400 });
  }

  const body = (await request.json().catch(() => null)) as { wallet?: string; symbol?: string } | null;
  if (!body?.wallet) {
    return Response.json({ error: "Missing wallet public key." }, { status: 400 });
  }
  if (!isFaucetSymbol(body.symbol)) {
    return Response.json({ error: "Invalid faucet asset." }, { status: 400 });
  }

  let wallet: PublicKey;
  try {
    wallet = new PublicKey(body.wallet);
  } catch {
    return Response.json({ error: "Invalid wallet public key." }, { status: 400 });
  }

  const authority = readKeypair(process.env.ANCHOR_WALLET ?? "~/.config/solana/id.json");
  const connection = new Connection(localnetConfig.rpcUrl, "confirmed");

  const airdropSignature = await connection.requestAirdrop(wallet, NATIVE_SOL_AIRDROP);
  const latestBlockhash = await connection.getLatestBlockhash();
  await connection.confirmTransaction({ signature: airdropSignature, ...latestBlockhash }, "confirmed");

  const symbol = body.symbol;
  const reserve = localnetConfig.reserves[symbol];
  const mint = new PublicKey(reserve.mint);
  const destination = await getAssociatedTokenAddress(mint, wallet);
  const transaction = new Transaction();
  const existingAccount = await connection.getAccountInfo(destination);

  if (!existingAccount) {
    transaction.add(
      createAssociatedTokenAccountInstruction(
        authority.publicKey,
        destination,
        wallet,
        mint,
        TOKEN_PROGRAM_ID,
      ),
    );
  }

  transaction.add(
    createMintToInstruction(
      mint,
      destination,
      authority.publicKey,
      TOKEN_AMOUNTS[symbol],
      [],
      TOKEN_PROGRAM_ID,
    ),
  );

  const tokenSignature = await sendAndConfirmTransaction(connection, transaction, [authority], {
    commitment: "confirmed",
  });

  return Response.json({
    ok: true,
    wallet: wallet.toBase58(),
    symbol,
    nativeSolAirdrop: airdropSignature,
    tokenMint: reserve.mint,
    tokenSignature,
  });
}

function isLocalRpc(rpcUrl: string) {
  return rpcUrl.startsWith("http://127.0.0.1") || rpcUrl.startsWith("http://localhost");
}

function isFaucetSymbol(symbol: string | undefined): symbol is FaucetSymbol {
  return symbol === "SOL" || symbol === "USDC";
}

function readKeypair(walletPath: string) {
  const normalizedPath = walletPath.startsWith("~/")
    ? path.join(os.homedir(), walletPath.slice(2))
    : walletPath;
  const secret = JSON.parse(fs.readFileSync(normalizedPath, "utf8")) as number[];
  return Keypair.fromSecretKey(Uint8Array.from(secret));
}
