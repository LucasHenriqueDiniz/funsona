import type { Env } from "../index.js";
import { secret } from "./env.js";

const encoder = new TextEncoder();

/** A key that only this Worker has. Start what is signed with what it is for, so that
 *  one signature is not good for another. */
const key = (env: Env["Bindings"]) =>
  crypto.subtle.importKey("raw", encoder.encode(secret(env, "CLERK_SECRET_KEY")), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);

const toHex = (bytes: ArrayBuffer) => Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
const fromHex = (hex: string) => new Uint8Array((hex.match(/../g) ?? []).map((pair) => parseInt(pair, 16)));

export const sign = async (env: Env["Bindings"], text: string): Promise<string> => toHex(await crypto.subtle.sign("HMAC", await key(env), encoder.encode(text)));

export const signed = async (env: Env["Bindings"], text: string, signature: string): Promise<boolean> =>
  /^[0-9a-f]{64}$/.test(signature) && crypto.subtle.verify("HMAC", await key(env), fromHex(signature), encoder.encode(text));
