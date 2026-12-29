import { describe, expect, it } from "vitest";
import { concatHex, keccak256, padHex, stringToHex, toBytes, type Address, type Hex } from "viem";
import { parseLookup, runCheck } from "./check";
import { parseConfig } from "./config";
import { digest, sealHash, type Source } from "./hash";
import { labelError } from "./label";
import { HashMethodMismatch, SealNotFound, type RegistryReader, type SealRecord } from "./registry";

const creator = "0x00000000000000000000000000000000000A11cE" as Address;
const text = (value: string): Source => ({ kind: "text", text: value });
const file = (bytes: Uint8Array<ArrayBuffer>): Source => ({ kind: "file", file: new File([bytes], "result.bin") });

const record: SealRecord = {
  id: 7n,
  creator,
  sealedAt: 1_800_000_000,
  label: "Research report",
  hash: sealHash(keccak256(toBytes("in")), keccak256(toBytes("out")), creator),
};
const registry = (over: Partial<RegistryReader> = {}): RegistryReader => ({
  find: async () => record,
  confirmMethod: async () => {},
  ...over,
});
const byId = { by: "id", id: 7n } as const;

describe("hash", () => {
  it("matches keccak256(abi.encode(...)) assembled by hand", () => {
    const input = keccak256("0x01");
    const output = keccak256("0x02");
    const encoded = concatHex([padHex(stringToHex("SEAL_V1"), { dir: "right", size: 32 }), input, output, padHex(creator, { size: 32 })]);
    expect(sealHash(input, output, creator)).toBe(keccak256(encoded));
  });

  it("hashes text and a file with the same bytes identically, across slice boundaries", async () => {
    const long = "é漢".repeat(1_200_000); // 6 MB of UTF-8, more than one 4 MB slice
    const fromText = await digest(text(long));
    expect(await digest(file(new TextEncoder().encode(long)))).toEqual(fromText);
    expect(fromText.size).toBe(6_000_000);
  });

  it("does not trim or normalise", async () => {
    const [a, b] = await Promise.all([digest(text("out")), digest(text("out\n"))]);
    expect(a.hash).not.toBe(b.hash);
    expect((await digest(file(new Uint8Array()))).hash).toBe(keccak256("0x"));
  });
});

describe("runCheck", () => {
  it("is intact only when the recomputed hash equals the stored one", async () => {
    expect(await runCheck(registry(), byId, text("in"), text("out"))).toMatchObject({ verdict: "intact", recomputed: record.hash });
  });

  it("is changed when either part, or the order, differs", async () => {
    for (const [i, o] of [["in", "out "], ["In", "out"], ["out", "in"]] as const)
      expect(await runCheck(registry(), byId, text(i), text(o))).toMatchObject({ verdict: "changed" });
  });

  it("never gives a verdict without a completed comparison", async () => {
    const fail = async () => { throw new Error("rpc down"); };
    const cases: (RegistryReader | null)[] = [
      null,
      registry({ find: fail }),
      registry({ find: async () => { throw new SealNotFound(); } }),
      registry({ confirmMethod: fail }),
      registry({ confirmMethod: async () => { throw new HashMethodMismatch(); } }),
    ];
    for (const reader of cases) expect((await runCheck(reader, byId, text("in"), text("out"))).verdict).toBe("none");
    const broken: Source = { kind: "file", file: { size: 1, slice: () => ({ arrayBuffer: fail }) } as unknown as File };
    expect((await runCheck(registry(), byId, text("in"), broken)).verdict).toBe("none");
  });

  it("compares against the registry's hash, not the typed one", async () => {
    const typed = sealHash(keccak256(toBytes("fake")), keccak256(toBytes("fake")), creator);
    expect(await runCheck(registry(), { by: "hash", hash: typed }, text("fake"), text("fake"))).toMatchObject({ verdict: "changed" });
  });
});

describe("parseLookup", () => {
  it("accepts a seal number or a full hash", () => {
    expect(parseLookup(" #12 ")).toEqual({ by: "id", id: 12n });
    expect(parseLookup(record.hash)).toEqual({ by: "hash", hash: record.hash as Hex });
    for (const bad of ["", "0", "-1", "1.5", "0x12", "abc"]) expect(parseLookup(bad)).toBeNull();
  });
});

describe("labelError", () => {
  it("allows 80 code points, whatever they take in UTF-16 or UTF-8", () => {
    for (const unit of ["a", "é", "漢", "😀"]) {
      expect(labelError(unit.repeat(80))).toBeUndefined();
      expect(labelError(unit.repeat(81))).toMatch(/80 characters or fewer. It has 81/);
    }
  });
  it("counts the trimmed label", () => {
    expect(labelError(`  ${"a".repeat(80)} \n`)).toBeUndefined();
    expect(labelError("   ")).toBeUndefined();
  });
  it("counts each code point of a joined emoji or a combining mark, as the contract does", () => {
    expect(labelError("👩‍👩‍👧‍👦".repeat(11))).toBeUndefined();
    expect(labelError("👩‍👩‍👧‍👦".repeat(12))).toMatch(/It has 84/);
    expect(labelError("e\u0301".repeat(41))).toMatch(/It has 82/);
  });
});

describe("parseConfig", () => {
  const chain = { id: 1, name: "Test", rpcUrl: "https://rpc.invalid" };
  it("keeps everything unset until it is supplied", () => {
    expect(parseConfig({ token: { address: null }, registry: { address: null }, chain: null })).toMatchObject({
      tokenAddress: null, registry: null, problem: null,
    });
  });
  it("keeps the token address and its page link as supplied", () => {
    const token = { address: "0x1415bc9f7a8b051405f8214651bb9e6b749c9b6a", pageUrl: "https://explorer.imd.fun/token/0x1415bc9f7a8b051405f8214651bb9e6b749c9b6a" };
    const config = parseConfig({ token, registry: { address: creator }, chain });
    expect(config).toMatchObject({ tokenPageUrl: token.pageUrl, problem: null });
    expect(config.tokenAddress?.toLowerCase()).toBe(token.address);
  });
  it("refuses bad, zero and chainless addresses", () => {
    expect(parseConfig({ token: { address: "0x123" } }).problem).toMatch(/token.address/);
    expect(parseConfig({ token: { address: `0x${"0".repeat(40)}` } }).problem).toMatch(/token.address/);
    expect(parseConfig({ registry: { address: creator } })).toMatchObject({ registry: null, problem: expect.stringMatching(/chain/) });
    expect(parseConfig({ registry: { address: creator }, chain }).registry?.address).toBe(creator);
  });
});
