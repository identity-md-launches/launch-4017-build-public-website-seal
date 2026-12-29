import { keccak_256 } from "@noble/hashes/sha3.js";
import { bytesToHex, encodeAbiParameters, keccak256, stringToHex, type Address, type Hex } from "viem";

/** The exact bytes a visitor supplied: pasted text as UTF-8, or a file untouched. */
export type Source = { kind: "text"; text: string } | { kind: "file"; file: File };

export type Digest = { hash: Hex; size: number };

/** The deployed registry's method. The site still asks the registry to confirm it before relying on it. */
export const HASH_VERSION = "SEAL_V1";
export const HASH_METHOD = `keccak256(abi.encode(
  bytes32("${HASH_VERSION}"),
  keccak256(inputBytes),
  keccak256(outputBytes),
  creator
))`;

const CHUNK = 4 * 1024 * 1024;

export async function digest(source: Source, signal?: AbortSignal): Promise<Digest> {
  if (source.kind === "text") {
    const bytes = new TextEncoder().encode(source.text);
    return { hash: keccak256(bytes), size: bytes.length };
  }
  // In slices, so a large file neither fills memory nor freezes the page.
  const hasher = keccak_256.create();
  for (let at = 0; at < source.file.size; at += CHUNK) {
    signal?.throwIfAborted();
    hasher.update(new Uint8Array(await source.file.slice(at, at + CHUNK).arrayBuffer()));
  }
  return { hash: bytesToHex(hasher.digest()), size: source.file.size };
}

export function sealHash(inputHash: Hex, outputHash: Hex, creator: Address): Hex {
  return keccak256(
    encodeAbiParameters(
      [{ type: "bytes32" }, { type: "bytes32" }, { type: "bytes32" }, { type: "address" }],
      [stringToHex(HASH_VERSION, { size: 32 }), inputHash, outputHash, creator],
    ),
  );
}
