import type { Stop } from "./domain";
export type AIDraft = {
  title: string;
  country: string;
  zone: string;
  stops: Stop[];
  activities: { day: number; title: string; place: string }[];
};
export async function requestDraft(
  prompt: string,
  token: string,
): Promise<AIDraft> {
  const response = await fetch(
    "https://zgafubhzhxikuknihmnu.supabase.co/functions/v1/atlas-ai",
    {
      method: "POST",
      cache: "no-store",
      credentials: "omit",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        prompt,
        requestId: crypto.randomUUID(),
        consent: true,
      }),
      signal: AbortSignal.timeout(45000),
    },
  );
  if (!response.ok) {
    throw Error(
      response.status === 403
        ? "AI is available to approved Atlas accounts."
        : response.status === 429
          ? "AI request limit reached. You can still find a curated route."
          : response.status === 401
            ? "Sign in again to generate a draft."
            : "AI could not generate a draft. Try a curated route or try again later.",
    );
  }
  return response.json();
}
