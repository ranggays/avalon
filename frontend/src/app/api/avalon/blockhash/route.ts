import { Connection } from "@solana/web3.js";
import localnetConfig from "@/lib/avalon-localnet.json";

export const runtime = "nodejs";

export async function GET() {
  try {
    const connection = new Connection(localnetConfig.rpcUrl, "confirmed");
    const latestBlockhash = await connection.getLatestBlockhash("confirmed");

    return Response.json(latestBlockhash);
  } catch (error) {
    return Response.json(
      {
        error: `Could not get latest localnet blockhash from ${localnetConfig.rpcUrl}. ${
          error instanceof Error ? error.message : ""
        }`.trim(),
      },
      { status: 500 },
    );
  }
}
