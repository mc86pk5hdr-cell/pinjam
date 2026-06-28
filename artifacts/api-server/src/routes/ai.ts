import { Router, type IRouter } from "express";
import { getAuthedUser } from "../lib/auth";

const router: IRouter = Router();

const VALID_SLUGS = new Set([
  "audio-equipment", "baby-kids", "bags-accessories", "bicycles",
  "books-education", "business-equipment", "cameras-drones", "car-accessories",
  "clothing", "collectibles", "computers-laptops", "construction-equipment",
  "electronics", "event-wedding", "fashion", "furniture", "gaming", "gardening",
  "health-beauty", "home-appliances", "home-living", "industrial-equipment",
  "kitchen-equipment", "luxury-items", "medical-equipment", "motorcycle-accessories",
  "musical-instruments", "office-equipment", "others", "outdoor-camping",
  "party-supplies", "pet-supplies", "phones-tablets", "photography-equipment",
  "services", "shoes", "sports-fitness", "storage-moving", "tools-equipment",
  "toys-games", "travel-luggage", "vehicles",
]);

const PROMPT =
  `You are an assistant for a peer-to-peer rental marketplace. ` +
  `Analyze this photo of an item and respond with ONLY a JSON object ` +
  `(no markdown, no code fences, no preamble) with these exact fields:\n` +
  `- "title": short item name for a rental listing, max 8 words\n` +
  `- "category": one of these exact slugs: ` +
  [...VALID_SLUGS].join(", ") + `\n` +
  `- "description": 2-3 friendly sentences for a rental listing, mentioning ` +
  `visible condition cues and what makes the item useful to borrow\n` +
  `Respond with valid JSON only. No other text.`;

async function callGemini(
  apiKey: string,
  base64: string,
  mimeType: string,
  model: string
): Promise<Response> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({
      contents: [{
        parts: [
          { inline_data: { mime_type: mimeType, data: base64 } },
          { text: PROMPT },
        ],
      }],
      generationConfig: { temperature: 0.3, maxOutputTokens: 512 },
    }),
  });
}

router.post("/ai/suggest-listing", async (req, res) => {
  const user = await getAuthedUser(req.headers.authorization);
  if (!user) {
    return res.status(401).json({ error: "You must be signed in to use AI suggestions." });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return res.json({ error: "AI suggestions are not configured on this server." });
  }

  const { imageBase64, mimeType = "image/jpeg" } = req.body as {
    imageBase64?: string;
    mimeType?: string;
  };
  if (!imageBase64) {
    return res.status(400).json({ error: "No image provided." });
  }

  const base64Data = imageBase64.includes(",")
    ? imageBase64.split(",")[1]
    : imageBase64;

  const MODELS = ["gemini-2.5-flash-lite", "gemini-2.5-flash", "gemini-2.0-flash"];
  const RETRYABLE = new Set([404, 429, 500, 502, 503]);

  let geminiRes: Response;
  try {
    geminiRes = await callGemini(apiKey, base64Data, mimeType, MODELS[0]);
    for (let i = 1; i < MODELS.length && RETRYABLE.has(geminiRes.status); i++) {
      console.warn(`[AI] ${MODELS[i - 1]} returned ${geminiRes.status}, trying ${MODELS[i]}`);
      geminiRes = await callGemini(apiKey, base64Data, mimeType, MODELS[i]);
    }
  } catch (err) {
    console.error("[AI] Network error calling Gemini:", err);
    return res.json({ error: "Could not reach the AI service. Please try again." });
  }

  if (geminiRes.status === 429 || geminiRes.status === 503) {
    return res.json({ error: "AI is busy right now — please try again in a moment." });
  }
  if (!geminiRes.ok) {
    const body = await geminiRes.text().catch(() => "");
    console.error("[AI] Gemini error", geminiRes.status, body.slice(0, 300));
    return res.json({ error: "AI suggestion failed. Please fill in the details manually." });
  }

  let rawText = "";
  try {
    const data = (await geminiRes.json()) as Record<string, unknown>;
    const candidates = data?.candidates as Array<Record<string, unknown>> | undefined;
    const parts = (candidates?.[0]?.content as Record<string, unknown> | undefined)
      ?.parts as Array<Record<string, unknown>> | undefined;
    rawText = (parts?.[0]?.text as string) ?? "";
  } catch {
    return res.json({ error: "Could not read AI response. Please fill in the details manually." });
  }

  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();

  let parsed: { title?: string; category?: string; description?: string };
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    console.error("[AI] JSON parse failed. Raw:", rawText.slice(0, 300));
    return res.json({ error: "Could not parse AI response. Please fill in the details manually." });
  }

  const category = VALID_SLUGS.has(parsed.category ?? "") ? parsed.category! : "others";

  return res.json({
    title: (parsed.title ?? "").trim().slice(0, 80),
    category,
    description: (parsed.description ?? "").trim().slice(0, 1000),
  });
});

export default router;
