export const SPEECH_MODEL = "@cf/deepgram/aura-1" as const;

export const SPEECH_DEV_NOTE =
  "DJ speech uses Workers AI model @cf/deepgram/aura-1 and caches mp3 clips in the R2 binding CLIPS. If synthesis fails, the break stays on screen as text.";

const AURA_SPEAKERS = [
  "angus",
  "asteria",
  "arcas",
  "orion",
  "orpheus",
  "athena",
  "luna",
  "zeus",
  "perseus",
  "helios",
  "hera",
  "stella",
] as const;

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function workersAi(env: Env): Ai | null {
  return env.AI ?? null;
}

export async function spokenClip(
  env: Env,
  djId: string,
  speaker: string,
  text: string,
): Promise<{ clipKey: string | null; note: string | null }> {
  const ai = workersAi(env);
  if (!ai) {
    return { clipKey: null, note: "DJ speech failed: the Workers AI binding is missing. The break text is still on screen." };
  }
  const clips = (env as Env & { CLIPS?: R2Bucket }).CLIPS;
  if (!clips) {
    return {
      clipKey: null,
      note: "DJ speech failed: R2 binding CLIPS is not configured yet. The break text is still on screen.",
    };
  }
  const key = `clips/${djId}/${await sha256Hex(`${SPEECH_MODEL}\n${speaker}\n${text}`)}`;
  try {
    const cached = await clips.get(key);
    if (cached) return { clipKey: key, note: null };
  } catch (error) {
    const message = error instanceof Error ? error.message : "R2 read failed";
    return { clipKey: null, note: `DJ speech failed: could not read R2 CLIPS (${message}). The break text is still on screen.` };
  }

  try {
    const speakerId = AURA_SPEAKERS.find((item) => item === speaker);
    if (!speakerId) {
      return {
        clipKey: null,
        note: `DJ speech failed: speaker "${speaker}" is not an Aura voice. The break text is still on screen.`,
      };
    }
    const result = await ai.run(
      SPEECH_MODEL,
      { text, speaker: speakerId, encoding: "mp3" },
      { returnRawResponse: true },
    );
    if (!result.ok) {
      const detail = (await result.text()).replace(/\s+/g, " ").slice(0, 180);
      return {
        clipKey: null,
        note: `DJ speech failed: ${SPEECH_MODEL} returned ${result.status}${detail ? `: ${detail}` : ""}. The break text is still on screen.`,
      };
    }
    const contentType = result.headers.get("content-type") ?? "audio/mpeg";
    const bytes = new Uint8Array(await result.arrayBuffer());
    if (bytes.byteLength < 100) {
      return { clipKey: null, note: `DJ speech failed: ${SPEECH_MODEL} returned no audio. The break text is still on screen.` };
    }
    await clips.put(key, bytes, { httpMetadata: { contentType } });
    return { clipKey: key, note: null };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Workers AI call failed";
    console.error(JSON.stringify({ message: "tts failed", model: SPEECH_MODEL, error: message }));
    return { clipKey: null, note: `DJ speech failed: ${message}. The break text is still on screen.` };
  }
}
