import { Connection } from "@solana/web3.js";
import localnetConfig from "@/lib/avalon-localnet.json";

export const runtime = "nodejs";

type TransactionPayload = {
  transaction?: string;
};

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as TransactionPayload;
    if (!payload.transaction) {
      return Response.json({ error: "Missing signed transaction." }, { status: 400 });
    }

    const connection = new Connection(localnetConfig.rpcUrl, "confirmed");
    const rawTransaction = Buffer.from(payload.transaction, "base64");
    const signature = await connection.sendRawTransaction(rawTransaction, {
      skipPreflight: false,
      preflightCommitment: "confirmed",
      maxRetries: 20,
    });

    await waitForSignature(connection, signature);

    return Response.json({ signature });
  } catch (error) {
    return Response.json(
      {
        error: error instanceof Error ? error.message : "Could not submit Avalon transaction.",
      },
      { status: 500 },
    );
  }
}

async function waitForSignature(connection: Connection, signature: string) {
  const startedAt = Date.now();

  while (Date.now() - startedAt < 45_000) {
    const status = await connection.getSignatureStatuses([signature], { searchTransactionHistory: true });
    const signatureStatus = status.value[0];

    if (signatureStatus?.err) {
      throw new Error(`Avalon transaction failed: ${JSON.stringify(signatureStatus.err)}`);
    }

    if (
      signatureStatus?.confirmationStatus === "processed" ||
      signatureStatus?.confirmationStatus === "confirmed" ||
      signatureStatus?.confirmationStatus === "finalized"
    ) {
      return;
    }

    await sleep(1_000);
  }

  throw new Error(`Transaction was submitted but localnet did not confirm within 45s. Signature: ${signature}`);
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
