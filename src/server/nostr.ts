import {
  SimplePool,
  finalizeEvent,
  generateSecretKey,
  getPublicKey,
  nip19,
  type EventTemplate,
  type VerifiedEvent,
} from "nostr-tools";
import { BunkerSigner, parseBunkerInput } from "nostr-tools/nip46";
import type { RelayPublishResult } from "../shared/types.js";

type SupportedSigner = {
  type: "nsec" | "bunker";
  getPublicKey: () => Promise<string>;
  signEvent: (event: EventTemplate) => Promise<VerifiedEvent>;
  close?: () => Promise<void>;
};

const formatError = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

export const resolveRelayList = (rawInput?: string | string[]) => {
  const source =
    Array.isArray(rawInput) && rawInput.length > 0
      ? rawInput.join(",")
      : typeof rawInput === "string" && rawInput.trim()
        ? rawInput
        : process.env.NOSTR_RELAYS || process.env.RELAYS || "";

  return Array.from(
    new Set(
      source
        .split(/[,\n]/)
        .map((value) => value.trim())
        .filter(Boolean)
        .filter((relay) => {
          try {
            const parsed = new URL(relay);
            return parsed.protocol === "wss:" || parsed.protocol === "ws:";
          } catch {
            return false;
          }
        }),
    ),
  );
};

export async function createSigner(input: string): Promise<SupportedSigner> {
  const signerInput = input.trim();

  if (signerInput.startsWith("nsec")) {
    const decoded = nip19.decode(signerInput);
    if (decoded.type !== "nsec") {
      throw new Error("The provided signer is not a valid nsec key.");
    }

    const secretKey = decoded.data;
    return {
      type: "nsec",
      getPublicKey: async () => getPublicKey(secretKey),
      signEvent: async (event) => finalizeEvent(event, secretKey),
    };
  }

  if (signerInput.startsWith("bunker://")) {
    const bunkerPointer = await parseBunkerInput(signerInput);
    if (!bunkerPointer) {
      throw new Error("The bunker URI could not be parsed.");
    }

    if (bunkerPointer.relays.length === 0) {
      throw new Error("The bunker URI must include at least one relay.");
    }

    const bunkerPool = new SimplePool({ enableReconnect: true });
    const bunkerSigner = BunkerSigner.fromBunker(
      generateSecretKey(),
      bunkerPointer,
      { pool: bunkerPool },
    );

    await bunkerSigner.connect();
    await bunkerSigner.getPublicKey();

    return {
      type: "bunker",
      getPublicKey: () => bunkerSigner.getPublicKey(),
      signEvent: (event) => bunkerSigner.signEvent(event),
      close: async () => {
        await bunkerSigner.close();
        bunkerPool.destroy();
      },
    };
  }

  throw new Error("Signer must start with nsec or bunker://");
}

export async function publishToRelays(
  relays: string[],
  event: VerifiedEvent,
): Promise<RelayPublishResult[]> {
  const pool = new SimplePool({ enableReconnect: true });

  try {
    const publishAttempts = pool.publish(relays, event);

    return await Promise.all(
      publishAttempts.map(async (attempt, index) => {
        try {
          const message = await attempt;
          return {
            relay: relays[index] ?? `relay-${index + 1}`,
            status: "ok" as const,
            message,
          };
        } catch (error) {
          return {
            relay: relays[index] ?? `relay-${index + 1}`,
            status: "error" as const,
            message: formatError(error),
          };
        }
      }),
    );
  } finally {
    pool.destroy();
  }
}

export const createNpub = (pubkey: string) => nip19.npubEncode(pubkey);
