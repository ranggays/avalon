import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import {
  createMint,
  getOrCreateAssociatedTokenAccount,
  mintTo,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import fs from "fs";
import os from "os";
import path from "path";
import { Backend } from "../target/types/backend";

const SOL_DECIMALS = 9;
const USDC_DECIMALS = 6;
const SOL_UNIT = new anchor.BN(1_000_000_000);
const USDC_UNIT = new anchor.BN(1_000_000);
const AIRDROP_LAMPORTS = 5 * anchor.web3.LAMPORTS_PER_SOL;

type ReserveBootstrap = {
  symbol: "SOL" | "USDC";
  assetId: number;
  decimals: number;
  mint: anchor.web3.PublicKey;
  reserve: anchor.web3.PublicKey;
  vault: anchor.web3.PublicKey;
  vaultAuthority: anchor.web3.PublicKey;
  userTokenAccount: anchor.web3.PublicKey;
  ltvBps: number;
  liquidationThresholdBps: number;
  depositCap: string;
  borrowCap: string;
  priceUsd: string;
};

async function main() {
  const clusterUrl = process.env.ANCHOR_PROVIDER_URL ?? "http://127.0.0.1:8899";
  const walletPath = process.env.ANCHOR_WALLET ?? "~/.config/solana/id.json";
  const admin = readKeypair(walletPath);
  const testTokenOwner = process.env.AVALON_TEST_WALLET
    ? new anchor.web3.PublicKey(process.env.AVALON_TEST_WALLET)
    : admin.publicKey;
  const provider = new anchor.AnchorProvider(
    new anchor.web3.Connection(clusterUrl, "confirmed"),
    new anchor.Wallet(admin),
    anchor.AnchorProvider.defaultOptions(),
  );
  anchor.setProvider(provider);

  const program = anchor.workspace.backend as Program<Backend>;

  await fundAdmin(provider.connection, admin.publicKey);
  await fundTestWallet(provider.connection, testTokenOwner);

  const [protocol] = anchor.web3.PublicKey.findProgramAddressSync(
    [Buffer.from("protocol")],
    program.programId,
  );

  if (await accountExists(provider.connection, protocol)) {
    console.log(`Protocol already initialized: ${protocol.toBase58()}`);
  } else {
    await program.methods
      .initializeProtocol()
      .accountsStrict({
        protocol,
        admin: admin.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();
    console.log(`Initialized protocol: ${protocol.toBase58()}`);
  }

  const solMint = await createMint(provider.connection, admin, admin.publicKey, null, SOL_DECIMALS);
  const usdcMint = await createMint(provider.connection, admin, admin.publicKey, null, USDC_DECIMALS);

  const solReserve = await initializeReserve({
    provider,
    program,
    admin,
    protocol,
    symbol: "SOL",
    assetId: 0,
    decimals: SOL_DECIMALS,
    mint: solMint,
    ltvBps: 7500,
    liquidationThresholdBps: 8500,
    depositCap: SOL_UNIT.muln(1_000),
    borrowCap: SOL_UNIT.muln(500),
    priceUsd: new anchor.BN(100),
    userMintAmount: SOL_UNIT.muln(100),
    userTokenOwner: testTokenOwner,
  });

  const usdcReserve = await initializeReserve({
    provider,
    program,
    admin,
    protocol,
    symbol: "USDC",
    assetId: 1,
    decimals: USDC_DECIMALS,
    mint: usdcMint,
    ltvBps: 8000,
    liquidationThresholdBps: 9000,
    depositCap: USDC_UNIT.muln(1_000_000),
    borrowCap: USDC_UNIT.muln(800_000),
    priceUsd: new anchor.BN(1),
    userMintAmount: USDC_UNIT.muln(100_000),
    userTokenOwner: testTokenOwner,
  });

  const [obligation] = anchor.web3.PublicKey.findProgramAddressSync(
    [Buffer.from("obligation"), testTokenOwner.toBuffer()],
    program.programId,
  );

  const output = {
    generatedAt: new Date().toISOString(),
    cluster: "localnet",
    rpcUrl: clusterUrl,
    programId: program.programId.toBase58(),
    admin: admin.publicKey.toBase58(),
    testTokenOwner: testTokenOwner.toBase58(),
    protocol: protocol.toBase58(),
    defaultObligation: obligation.toBase58(),
    reserves: {
      SOL: serializeReserve(solReserve),
      USDC: serializeReserve(usdcReserve),
    },
  };

  const outputPath = path.resolve(__dirname, "../../frontend/src/lib/avalon-localnet.json");
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, `${JSON.stringify(output, null, 2)}\n`);

  console.log(`Wrote frontend localnet config: ${outputPath}`);
}

async function initializeReserve(args: {
  provider: anchor.AnchorProvider;
  program: Program<Backend>;
  admin: anchor.web3.Keypair;
  protocol: anchor.web3.PublicKey;
  symbol: "SOL" | "USDC";
  assetId: number;
  decimals: number;
  mint: anchor.web3.PublicKey;
  ltvBps: number;
  liquidationThresholdBps: number;
  depositCap: anchor.BN;
  borrowCap: anchor.BN;
  priceUsd: anchor.BN;
  userMintAmount: anchor.BN;
  userTokenOwner: anchor.web3.PublicKey;
}): Promise<ReserveBootstrap> {
  const [reserve] = anchor.web3.PublicKey.findProgramAddressSync(
    [Buffer.from("reserve"), args.mint.toBuffer()],
    args.program.programId,
  );
  const [vaultAuthority] = anchor.web3.PublicKey.findProgramAddressSync(
    [Buffer.from("vault_authority"), args.mint.toBuffer()],
    args.program.programId,
  );
  const vault = anchor.web3.Keypair.generate();
  const userTokenAccount = (
    await getOrCreateAssociatedTokenAccount(
      args.provider.connection,
      args.admin,
      args.mint,
      args.userTokenOwner,
    )
  ).address;

  await args.program.methods
    .initializeReserve(
      args.assetId,
      args.decimals,
      args.ltvBps,
      args.liquidationThresholdBps,
      args.depositCap,
      args.borrowCap,
      args.priceUsd,
    )
    .accountsStrict({
      protocol: args.protocol,
      admin: args.admin.publicKey,
      reserve,
      vault: vault.publicKey,
      vaultAuthority,
      mint: args.mint,
      tokenProgram: TOKEN_PROGRAM_ID,
      systemProgram: anchor.web3.SystemProgram.programId,
      rent: anchor.web3.SYSVAR_RENT_PUBKEY,
    })
    .signers([vault])
    .rpc();

  await mintTo(
    args.provider.connection,
    args.admin,
    args.mint,
    userTokenAccount,
    args.admin,
    Number(args.userMintAmount.toString()),
  );

  console.log(
    `Initialized ${args.symbol} reserve ${reserve.toBase58()} with mint ${args.mint.toBase58()} and funded ${args.userTokenOwner.toBase58()}`,
  );

  return {
    symbol: args.symbol,
    assetId: args.assetId,
    decimals: args.decimals,
    mint: args.mint,
    reserve,
    vault: vault.publicKey,
    vaultAuthority,
    userTokenAccount,
    ltvBps: args.ltvBps,
    liquidationThresholdBps: args.liquidationThresholdBps,
    depositCap: args.depositCap.toString(),
    borrowCap: args.borrowCap.toString(),
    priceUsd: args.priceUsd.toString(),
  };
}

async function fundAdmin(connection: anchor.web3.Connection, admin: anchor.web3.PublicKey) {
  const balance = await connection.getBalance(admin);
  if (balance >= anchor.web3.LAMPORTS_PER_SOL) return;

  const signature = await connection.requestAirdrop(admin, AIRDROP_LAMPORTS);
  const latestBlockhash = await connection.getLatestBlockhash();
  await connection.confirmTransaction({ signature, ...latestBlockhash }, "confirmed");
}

async function fundTestWallet(connection: anchor.web3.Connection, owner: anchor.web3.PublicKey) {
  const balance = await connection.getBalance(owner);
  if (balance >= anchor.web3.LAMPORTS_PER_SOL) return;

  const signature = await connection.requestAirdrop(owner, AIRDROP_LAMPORTS);
  const latestBlockhash = await connection.getLatestBlockhash();
  await connection.confirmTransaction({ signature, ...latestBlockhash }, "confirmed");
  console.log(`Airdropped localnet SOL to ${owner.toBase58()}`);
}

async function accountExists(connection: anchor.web3.Connection, address: anchor.web3.PublicKey) {
  return Boolean(await connection.getAccountInfo(address));
}

function serializeReserve(reserve: ReserveBootstrap) {
  return {
    symbol: reserve.symbol,
    assetId: reserve.assetId,
    decimals: reserve.decimals,
    mint: reserve.mint.toBase58(),
    reserve: reserve.reserve.toBase58(),
    vault: reserve.vault.toBase58(),
    vaultAuthority: reserve.vaultAuthority.toBase58(),
    userTokenAccount: reserve.userTokenAccount.toBase58(),
    ltvBps: reserve.ltvBps,
    liquidationThresholdBps: reserve.liquidationThresholdBps,
    depositCap: reserve.depositCap,
    borrowCap: reserve.borrowCap,
    priceUsd: reserve.priceUsd,
  };
}

function readKeypair(walletPath: string) {
  const normalizedPath = walletPath.startsWith("~/")
    ? path.join(os.homedir(), walletPath.slice(2))
    : walletPath;
  const secret = JSON.parse(fs.readFileSync(normalizedPath, "utf8")) as number[];
  return anchor.web3.Keypair.fromSecretKey(Uint8Array.from(secret));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
