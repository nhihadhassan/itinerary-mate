import postgres from "npm:postgres@3.4.7";
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, {
  prepare: false,
  max: 1,
  idle_timeout: 5,
  connect_timeout: 6,
});
import { createRemoteJWKSet, jwtVerify } from "npm:jose@6.1.3";
const issuer = "https://noted-ibex-6679.clerk.accounts.dev";
const keys = createRemoteJWKSet(new URL(issuer + "/.well-known/jwks.json"));
Deno.serve(async (req) => {
  const origin = req.headers.get("origin") || "";
  if (
    !/^(https:\/\/atlas-o526p1kok-nhihadhassan-2432s-projects\.vercel\.app|http:\/\/(localhost|127\.0\.0\.1):531[78])$/.test(
      origin,
    )
  )
    return new Response(null, { status: 403 });
  const headers = {
    "Access-Control-Allow-Origin": origin,
    Vary: "Origin",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type, authorization",
    "Access-Control-Max-Age": "600",
    "Cache-Control": "no-store",
  };
  const answer = (status: number, data: unknown = null) =>
    Response.json(data, { status, headers });
  if (req.method === "OPTIONS")
    return new Response(null, { headers, status: 204 });
  if (
    req.method !== "POST" ||
    !req.headers.get("content-type")?.startsWith("application/json")
  )
    return answer(400);
  let actor: string;
  try {
    const token = req.headers
      .get("authorization")
      ?.match(/^Bearer (.+)$/i)?.[1];
    if (!token || token.length > 8192) return answer(401);
    const { payload } = await jwtVerify(token, keys, {
      issuer,
      algorithms: ["RS256"],
      requiredClaims: ["exp", "iat", "sub", "sid", "azp", "nbf"],
      clockTolerance: 5,
    });
    if (
      payload.azp !== origin ||
      !payload.sub ||
      payload.sts === "pending" ||
      payload.act
    )
      return answer(401);
    actor = payload.sub;
  } catch {
    return answer(401);
  }
  try {
    const reader = req.body!.getReader();
    let size = 0;
    const parts: Uint8Array[] = [];
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 550000) {
        await reader.cancel();
        return answer(413);
      }
      parts.push(value);
    }
    const { cmd, args = {} } = JSON.parse(await new Blob(parts).text());
    if (
      typeof cmd !== "string" ||
      !args ||
      typeof args !== "object" ||
      Array.isArray(args)
    )
      return answer(400);
    const [row] =
      await sql`select atlas.sync(${actor},${cmd},${sql.json(args)}::jsonb) as result`;
    return answer(200, row.result);
  } catch (e) {
    const code = (e as { code?: string }).code;
    return answer(
      code === "42501"
        ? 403
        : code === "P0003"
          ? 429
          : code === "P0001" || e instanceof SyntaxError
            ? 400
            : 503,
    );
  }
});
