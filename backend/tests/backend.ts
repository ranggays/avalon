import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import {
  createMint,
  getOrCreateAssociatedTokenAccount,
  mintTo,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import { assert } from "chai";
import { Backend } from "../target/types/backend";

const SOL_DECIMALS = 9;
const USDC_DECIMALS = 6;
const SOL = new anchor.BN(1_000_000_000);
const USDC = new anchor.BN(1_000_000);

describe("avalon lending v1", () => {
  anchor.setProvider(anchor.AnchorProvider.env());

  const provider = anchor.getProvider() as anchor.AnchorProvider;
  const program = anchor.workspace.backend as Program<Backend>;
  const payer = (provider.wallet as anchor.Wallet & { payer: anchor.web3.Keypair }).payer;

  let protocol: anchor.web3.PublicKey;
  let solMint: anchor.web3.PublicKey;
  let usdcMint: anchor.web3.PublicKey;
  let solReserve: anchor.web3.PublicKey;
  let usdcReserve: anchor.web3.PublicKey;
  let solVault: anchor.web3.Keypair;
  let usdcVault: anchor.web3.Keypair;
  let solVaultAuthority: anchor.web3.PublicKey;
  let usdcVaultAuthority: anchor.web3.PublicKey;
  let payerSolToken: anchor.web3.PublicKey;
  let payerUsdcToken: anchor.web3.PublicKey;
  let obligation: anchor.web3.PublicKey;

  before(async () => {
    [protocol] = anchor.web3.PublicKey.findProgramAddressSync(
      [Buffer.from("protocol")],
      program.programId,
    );

    solMint = await createMint(provider.connection, payer, payer.publicKey, null, SOL_DECIMALS);
    usdcMint = await createMint(provider.connection, payer, payer.publicKey, null, USDC_DECIMALS);

    [solReserve] = anchor.web3.PublicKey.findProgramAddressSync(
      [Buffer.from("reserve"), solMint.toBuffer()],
      program.programId,
    );
    [usdcReserve] = anchor.web3.PublicKey.findProgramAddressSync(
      [Buffer.from("reserve"), usdcMint.toBuffer()],
      program.programId,
    );
    [solVaultAuthority] = anchor.web3.PublicKey.findProgramAddressSync(
      [Buffer.from("vault_authority"), solMint.toBuffer()],
      program.programId,
    );
    [usdcVaultAuthority] = anchor.web3.PublicKey.findProgramAddressSync(
      [Buffer.from("vault_authority"), usdcMint.toBuffer()],
      program.programId,
    );
    [obligation] = anchor.web3.PublicKey.findProgramAddressSync(
      [Buffer.from("obligation"), payer.publicKey.toBuffer()],
      program.programId,
    );

    solVault = anchor.web3.Keypair.generate();
    usdcVault = anchor.web3.Keypair.generate();

    payerSolToken = (
      await getOrCreateAssociatedTokenAccount(provider.connection, payer, solMint, payer.publicKey)
    ).address;
    payerUsdcToken = (
      await getOrCreateAssociatedTokenAccount(provider.connection, payer, usdcMint, payer.publicKey)
    ).address;

    await mintTo(provider.connection, payer, solMint, payerSolToken, payer, Number(SOL.muln(10)));
    await mintTo(provider.connection, payer, usdcMint, payerUsdcToken, payer, Number(USDC.muln(1_000)));
  });

  it("initializes protocol and reserves", async () => {
    await program.methods
      .initializeProtocol()
      .accountsStrict({
        protocol,
        admin: payer.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();

    await program.methods
      .initializeReserve(0, SOL_DECIMALS, 7500, 8500, SOL.muln(1_000), SOL.muln(500), new anchor.BN(100))
      .accountsStrict({
        protocol,
        admin: payer.publicKey,
        reserve: solReserve,
        vault: solVault.publicKey,
        vaultAuthority: solVaultAuthority,
        mint: solMint,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: anchor.web3.SystemProgram.programId,
        rent: anchor.web3.SYSVAR_RENT_PUBKEY,
      })
      .signers([solVault])
      .rpc();

    await program.methods
      .initializeReserve(1, USDC_DECIMALS, 8000, 9000, USDC.muln(1_000_000), USDC.muln(800_000), new anchor.BN(1))
      .accountsStrict({
        protocol,
        admin: payer.publicKey,
        reserve: usdcReserve,
        vault: usdcVault.publicKey,
        vaultAuthority: usdcVaultAuthority,
        mint: usdcMint,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: anchor.web3.SystemProgram.programId,
        rent: anchor.web3.SYSVAR_RENT_PUBKEY,
      })
      .signers([usdcVault])
      .rpc();

    const reserve = await program.account.reserve.fetch(usdcReserve);
    assert.equal(reserve.priceUsd.toString(), "1");
    assert.equal(reserve.ltvBps, 8000);
  });

  it("supplies collateral and liquidity", async () => {
    await program.methods
      .supply(USDC.muln(100))
      .accountsStrict({
        owner: payer.publicKey,
        obligation,
        reserve: usdcReserve,
        vault: usdcVault.publicKey,
        userToken: payerUsdcToken,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();

    await program.methods
      .supply(SOL.muln(5))
      .accountsStrict({
        owner: payer.publicKey,
        obligation,
        reserve: solReserve,
        vault: solVault.publicKey,
        userToken: payerSolToken,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();

    const account = await program.account.obligation.fetch(obligation);
    assert.equal(account.collateralValueUsd.toString(), "455");
  });

  it("borrows, repays, and withdraws inside risk limits", async () => {
    await program.methods
      .borrow(SOL)
      .accountsStrict({
        owner: payer.publicKey,
        obligation,
        reserve: solReserve,
        vault: solVault.publicKey,
        vaultAuthority: solVaultAuthority,
        userToken: payerSolToken,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .rpc();

    let account = await program.account.obligation.fetch(obligation);
    assert.equal(account.debtValueUsd.toString(), "100");

    await program.methods
      .repay(SOL.divn(2))
      .accountsStrict({
        owner: payer.publicKey,
        obligation,
        reserve: solReserve,
        vault: solVault.publicKey,
        userToken: payerSolToken,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .rpc();

    account = await program.account.obligation.fetch(obligation);
    assert.equal(account.debtValueUsd.toString(), "50");

    await program.methods
      .withdraw(USDC.muln(10))
      .accountsStrict({
        owner: payer.publicKey,
        obligation,
        reserve: usdcReserve,
        vault: usdcVault.publicKey,
        vaultAuthority: usdcVaultAuthority,
        userToken: payerUsdcToken,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .rpc();

    account = await program.account.obligation.fetch(obligation);
    assert.equal(account.collateralValueUsd.toString(), "447");
  });

  it("rejects borrowing above collateral limits", async () => {
    try {
      await program.methods
        .borrow(SOL.muln(10))
        .accountsStrict({
          owner: payer.publicKey,
          obligation,
          reserve: solReserve,
          vault: solVault.publicKey,
          vaultAuthority: solVaultAuthority,
          userToken: payerSolToken,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc();
      assert.fail("borrow above limit should fail");
    } catch (error) {
      assert.include(String(error), "BorrowLimitExceeded");
    }
  });

  it("rejects repaying more than outstanding debt", async () => {
    try {
      await program.methods
        .repay(SOL.muln(10))
        .accountsStrict({
          owner: payer.publicKey,
          obligation,
          reserve: solReserve,
          vault: solVault.publicKey,
          userToken: payerSolToken,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc();
      assert.fail("over-repay should fail");
    } catch (error) {
      assert.include(String(error), "RepayAmountTooHigh");
    }
  });
});
