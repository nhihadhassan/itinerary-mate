import postgres from "npm:postgres@3.4.7";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@6.1.3";
import {
  validateDraft,
  draftSchema,
  instruction,
  requestedDays,
} from "./draft.ts";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, {
  prepare: false,
  max: 1,
  idle_timeout: 5,
  connect_timeout: 6,
});
const origin = "https://atlas.nhihadhassan.ca";
const issuer = "https://clerk.atlas.nhihadhassan.ca";
const keys = createRemoteJWKSet(new URL(issuer + "/.well-known/jwks.json"));
const model = "gemini-3.1-flash-lite";

Deno.serve(async (req) => {
  if (req.headers.get("origin") !== origin)
    return new Response(null, { status: 403 });
  const headers = {
    "Access-Control-Allow-Origin": origin,
    Vary: "Origin",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type, authorization",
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
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 4096) {
        await reader.cancel();
        return answer(413);
      }
      chunks.push(value);
    }
    const { prompt, requestId, consent } = JSON.parse(
      await new Blob(chunks).text(),
    );
    if (
      consent !== true ||
      typeof prompt !== "string" ||
      !prompt.trim() ||
      prompt.length > 800 ||
      typeof requestId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        requestId,
      )
    )
      return answer(400);
    const apiKey = Deno.env.get("ATLAS_GEMINI_API_KEY");
    if (!apiKey) return answer(503, { reason: "disabled" });
    const [reservation] =
      await sql`select atlas.reserve_ai(${actor},${requestId}::uuid) as result`;
    if (reservation.result !== "reserved")
      return answer(
        reservation.result === "forbidden"
          ? 403
          : reservation.result === "disabled"
            ? 503
            : 429,
        { reason: reservation.result },
      );
    const duration = requestedDays(prompt);
    const exactLength = duration
      ? ` The requested duration is exactly ${duration} days, with ${duration - 1} total nights.`
      : "";
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: {
          "x-goog-api-key": apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: instruction + exactLength }] },
          contents: [{ parts: [{ text: prompt.trim() }] }],
          generationConfig: {
            responseMimeType: "application/json",
            responseJsonSchema: draftSchema,
            maxOutputTokens: 2500,
            thinkingConfig: { thinkingLevel: "MINIMAL" },
          },
        }),
        signal: AbortSignal.timeout(35000),
      },
    );
    if (!response.ok)
      return answer(response.status === 429 ? 429 : 503, {
        reason: "provider",
      });
    const result = await response.json();
    const candidate = result.candidates?.[0];
    if (candidate?.finishReason !== "STOP")
      return answer(422, { reason: "draft" });
    const draft = validateDraft(
      JSON.parse(
        candidate.content.parts
          .filter((part: { thought?: boolean }) => !part.thought)
          .map((part: { text?: string }) => part.text ?? "")
          .join(""),
      ),
      duration,
    );
    return draft ? answer(200, draft) : answer(422, { reason: "draft" });
  } catch (error) {
    return answer(error instanceof SyntaxError ? 400 : 503);
  }
});
