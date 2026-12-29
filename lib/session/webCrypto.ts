import { CryptoDigestAlgorithm, digest, getRandomValues, randomUUID } from "expo-crypto";

/**
 * Supabase makes the secret for a Google sign-in with the `crypto` of a browser. A phone does not have it,
 * and Supabase would then fall back to numbers that can be guessed. This gives it the phone's own.
 */
if (typeof globalThis.crypto?.subtle === "undefined") {
    const subtle = { digest: (_name: string, data: BufferSource) => digest(CryptoDigestAlgorithm.SHA256, data) };
    Object.defineProperty(globalThis, "crypto", { configurable: true, value: { getRandomValues, randomUUID, subtle } });
}
