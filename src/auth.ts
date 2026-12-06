import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import { z } from "zod";

const httpsUrl = z.string().url().refine((value) => {
  const url = new URL(value);
  return url.protocol === "https:" && !url.username && !url.password && !url.search && !url.hash;
}, "Provide an HTTPS URL without user information, query or fragment.");

const oauthSchema = z.object({
  issuer: httpsUrl,
  jwksUri: httpsUrl,
  resource: httpsUrl.refine((value) => new URL(value).pathname === "/mcp", "Use the HTTPS /mcp endpoint."),
});
type OAuthSettings = z.infer<typeof oauthSchema>;
export const scope = "atlas:access";
export const discoveryPath = "/.well-known/oauth-protected-resource/mcp";

export async function verifyAccessToken(token: string, key: JWTVerifyGetKey, settings: OAuthSettings) {
  const { payload } = await jwtVerify(token, key, {
    issuer: settings.issuer,
    audience: settings.resource,
    algorithms: ["RS256", "PS256", "ES256", "EdDSA"],
    requiredClaims: ["sub", "exp"],
  });
  if (!payload.sub || typeof payload.scope !== "string" || !payload.scope.split(/\s+/u).includes(scope)) {
    throw new Error("Missing subject or atlas access scope.");
  }
  return JSON.stringify([settings.issuer, payload.sub]);
}

export function configureOAuth(environment: NodeJS.ProcessEnv) {
  const values = { issuer: environment.ATLAS_OAUTH_ISSUER, jwksUri: environment.ATLAS_OAUTH_JWKS_URI, resource: environment.ATLAS_OAUTH_RESOURCE };
  if (Object.values(values).every((value) => value === undefined)) return undefined;
  const settings = oauthSchema.parse(values);
  const keys = createRemoteJWKSet(new URL(settings.jwksUri));
  const origin = new URL(settings.resource).origin;
  return {
    origin,
    metadata: { resource: settings.resource, authorization_servers: [settings.issuer], scopes_supported: [scope], bearer_methods_supported: ["header"] },
    challenge: `Bearer resource_metadata="${origin}${discoveryPath}", scope="${scope}"`,
    async owner(header: string | undefined) {
      const token = /^Bearer ([^\s]+)$/iu.exec(header ?? "")?.[1];
      return token ? verifyAccessToken(token, keys, settings).catch(() => undefined) : undefined;
    },
  };
}
