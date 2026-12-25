const encoder = new TextEncoder();

export function randomHex(bytes = 32) {
  const value = new Uint8Array(bytes);
  crypto.getRandomValues(value);
  return [...value].map((part) => part.toString(16).padStart(2, "0")).join("");
}

export async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return [...new Uint8Array(digest)].map((part) => part.toString(16).padStart(2, "0")).join("");
}

// Cloudflare's hosted WebCrypto has a practical PBKDF2 iteration ceiling.
// Chain six independently salted 100k-round PBKDF2 stages so each individual
// deriveBits call stays within that ceiling while preserving ~600k sequential
// HMAC-SHA-256 rounds of password-stretching work overall.
export async function derivePasswordHash(password, saltHex) {
  const baseSalt = Uint8Array.from(saltHex.match(/.{2}/g) || [], (part) => parseInt(part, 16));
  let material = encoder.encode(password);
  for (let stage = 1; stage <= 6; stage += 1) {
    const key = await crypto.subtle.importKey("raw", material, "PBKDF2", false, ["deriveBits"]);
    const stageLabel = encoder.encode(`printportalindia-password-stage-${stage}`);
    const salt = new Uint8Array(baseSalt.length + stageLabel.length);
    salt.set(baseSalt);
    salt.set(stageLabel, baseSalt.length);
    const bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", hash: "SHA-256", salt, iterations: 100000 },
      key,
      256
    );
    material = new Uint8Array(bits);
  }
  return [...material].map((part) => part.toString(16).padStart(2, "0")).join("");
}

export function safeEqualHex(left, right) {
  if (typeof left !== "string" || typeof right !== "string") return false;
  const a = Uint8Array.from(left.match(/.{2}/g) || [], (part) => parseInt(part, 16));
  const b = Uint8Array.from(right.match(/.{2}/g) || [], (part) => parseInt(part, 16));
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
}

export function getCookie(request, name) {
  const cookie = request.headers.get("Cookie") || "";
  for (const item of cookie.split(";")) {
    const index = item.indexOf("=");
    if (index < 0) continue;
    if (item.slice(0, index).trim() === name) return item.slice(index + 1).trim();
  }
  return "";
}

export function validMobile(value) {
  return typeof value === "string" && /^[6-9][0-9]{9}$/.test(value);
}
