import crypto from "node:crypto";

let jwksCache: { jwks: JsonWebKeySet; fetchedAt: number } | null = null;
const JWKS_TTL_MS = 5 * 60 * 1000;

interface JsonWebKeySet {
  keys: Array<{
    kty: string;
    kid: string;
    use: string;
    alg: string;
    n?: string;
    e?: string;
    crv?: string;
    x?: string;
    y?: string;
  }>;
}

interface NeonAuthClaims {
  sub: string;
  email?: string;
  iss?: string;
  aud?: string;
}

function base64urlDecode(input: string): Buffer {
  let base64 = input.replace(/-/g, "+").replace(/_/g, "/");
  while (base64.length % 4 !== 0) base64 += "=";
  return Buffer.from(base64, "base64");
}

async function fetchJwks(): Promise<JsonWebKeySet | null> {
  const jwksUrl = process.env.NEON_AUTH_JWKS_URL;
  if (!jwksUrl) return null;
  const now = Date.now();
  if (jwksCache && now - jwksCache.fetchedAt < JWKS_TTL_MS) return jwksCache.jwks;
  try {
    const res = await fetch(jwksUrl, { cache: "no-store" });
    if (!res.ok) return null;
    const jwks = (await res.json()) as JsonWebKeySet;
    jwksCache = { jwks, fetchedAt: now };
    return jwks;
  } catch {
    return null;
  }
}

/** Verify a Neon Auth JWT and return its claims, or null if invalid. */
export async function verifyNeonAuthToken(token: string): Promise<NeonAuthClaims | null> {
  if (!process.env.NEON_AUTH_JWKS_URL) return null;

  const parts = token.split(".");
  if (parts.length !== 3) return null;

  let header: { alg?: string; kid?: string; typ?: string };
  let payload: NeonAuthClaims;
  try {
    header = JSON.parse(base64urlDecode(parts[0]).toString("utf8"));
    payload = JSON.parse(base64urlDecode(parts[1]).toString("utf8"));
  } catch {
    return null;
  }

  const signature = base64urlDecode(parts[2]);
  const signingInput = Buffer.from(`${parts[0]}.${parts[1]}`, "utf8");

  const jwks = await fetchJwks();
  if (!jwks) return null;

  const key = jwks.keys.find((k) => k.kid === header.kid);
  if (!key) return null;

  let publicKey: crypto.KeyObject;
  try {
    publicKey = crypto.createPublicKey({ key, format: "jwk" });
  } catch {
    return null;
  }

  let valid = false;
  try {
    if (header.alg === "RS256") {
      valid = crypto.verify("RSA-SHA256", signingInput, publicKey, signature);
    } else if (header.alg === "ES256") {
      valid = crypto.verify(
        { hash: "sha256", dsaEncoding: "ieee-p1362" },
        signingInput,
        publicKey,
        signature,
      );
    } else {
      return null;
    }
  } catch {
    return false as boolean;
  }
  if (!valid) return null;

  // Validate issuer against NEON_AUTH_BASE_URL when configured.
  const issuer = process.env.NEON_AUTH_BASE_URL;
  if (issuer && payload.iss && payload.iss !== issuer) return null;

  return { sub: String(payload.sub), email: payload.email ?? undefined };
}
