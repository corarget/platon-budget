const encoder = new TextEncoder();

async function encryptionKey(secret) {
  const material = await crypto.subtle.digest("SHA-256", encoder.encode("platon:google-token:" + secret));
  return crypto.subtle.importKey("raw", material, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function sealToken(token, secret) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await encryptionKey(secret);
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoder.encode(token)));
  return btoa(String.fromCharCode(...iv, ...ciphertext));
}

export async function unsealToken(value, secret) {
  const bytes = Uint8Array.from(atob(value), character => character.charCodeAt(0));
  const key = await encryptionKey(secret);
  const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.slice(0, 12) }, key, bytes.slice(12));
  return new TextDecoder().decode(plaintext);
}
