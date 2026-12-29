import type { Hex } from "viem";
import { digest, sealHash, type Source } from "./hash";
import { HashMethodMismatch, SealNotFound, type Lookup, type RegistryReader, type SealRecord } from "./registry";

/** INTACT and Changed exist only as the result of comparing two hashes. Everything else is "none". */
export type CheckResult =
  | { verdict: "intact" | "changed"; record: SealRecord; recomputed: Hex }
  | { verdict: "none"; title: string; reason: string; record?: SealRecord };

const none = (title: string, reason: string, record?: SealRecord): CheckResult => ({ verdict: "none", title, reason, record });

export function parseLookup(value: string): Lookup | null {
  const text = value.trim();
  if (/^0x[0-9a-fA-F]{64}$/.test(text)) return { by: "hash", hash: text.toLowerCase() as Hex };
  const number = /^#?(\d{1,30})$/.exec(text);
  return number && BigInt(number[1]!) > 0n ? { by: "id", id: BigInt(number[1]!) } : null;
}

export async function runCheck(
  registry: RegistryReader | null,
  lookup: Lookup,
  input: Source,
  output: Source,
): Promise<CheckResult> {
  if (!registry) return none("Not checked", "The seal registry is not live yet, so no check was made.");

  let record: SealRecord;
  try {
    record = await registry.find(lookup);
  } catch (error) {
    if (error instanceof SealNotFound)
      return none(
        "No seal found",
        lookup.by === "id"
          ? `The registry has no seal number ${lookup.id}. Check the number and try again.`
          : "The registry has no seal with this hash. Check the hash, or use the seal number.",
      );
    return none("Check not completed", "The registry could not be read. Try again in a moment.");
  }

  try {
    await registry.confirmMethod();
  } catch (error) {
    return none(
      "Check not completed",
      error instanceof HashMethodMismatch
        ? "The registry uses a different hash method from this site, so the hashes cannot be compared."
        : "The registry’s hash method could not be confirmed. Try again in a moment.",
      record,
    );
  }

  try {
    const [inputDigest, outputDigest] = await Promise.all([digest(input), digest(output)]);
    const recomputed = sealHash(inputDigest.hash, outputDigest.hash, record.creator);
    return { verdict: recomputed === record.hash.toLowerCase() ? "intact" : "changed", record, recomputed };
  } catch {
    return none("Check not completed", "A file could not be read. Choose the file again, then check again.", record);
  }
}
