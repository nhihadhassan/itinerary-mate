import postgres from "npm:postgres@3.4.7";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@6.1.3";
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, {
  prepare: false,
  max: 1,
  idle_timeout: 5,
  connect_timeout: 6,
});
const issuer = "https://clerk.atlas.nhihadhassan.ca";
const keys = createRemoteJWKSet(new URL(issuer + "/.well-known/jwks.json"));
Deno.serve(async (req) => {
  const origin = req.headers.get("origin") || "";
  if (origin !== "https://atlas.nhihadhassan.ca")
    return new Response(null, { status: 403 });
  const headers = {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type, authorization",
    "Cache-Control": "no-store",
    Vary: "Origin",
    "X-Content-Type-Options": "nosniff",
  };
  const answer = (status: number, data: unknown = null) =>
    Response.json(data, { status, headers });
  if (req.method === "OPTIONS")
    return new Response(null, { status: 204, headers });
  if (
    req.method !== "POST" ||
    !req.headers.get("content-type")?.startsWith("application/json")
  )
    return answer(400);
  let actor: string | null = null;
  const authorization = req.headers.get("authorization");
  if (authorization) {
    try {
      const token = authorization.match(/^Bearer (.+)$/i)?.[1];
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
  }
  try {
    const reader = req.body!.getReader();
    let size = 0;
    const parts: Uint8Array[] = [];
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 32000) {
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
    if (cmd === "public_list" || cmd === "trip") {
      const [row] =
        await sql`select atlas.publication_read(${actor},${cmd},${sql.json(args)}::jsonb) as result`;
      return answer(200, row.result);
    }
    if (!actor) return answer(401);
    if (["join", "member", "edit", "joined"].includes(cmd)) {
      const [row] =
        await sql`select atlas.publication_collaborate(${actor},${cmd},${sql.json(args)}::jsonb) as result`;
      return answer(200, row.result);
    }
    const [row] =
      await sql`select atlas.publication_manage(${actor},${cmd},${sql.json(args)}::jsonb) as result`;
    return answer(200, row.result);
  } catch (error) {
    const code = (error as { code?: string }).code;
    return answer(
      code === "42501"
        ? 403
        : code === "P0001" || error instanceof SyntaxError
          ? 400
          : 503,
    );
  }
});
