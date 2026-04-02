import OpenAI from "openai";

let _openai: OpenAI | null = null;
function getOpenAI() {
  if (!_openai) _openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return _openai;
}

export interface AiAnalysisResult {
  features: string[];
  category: "WEB_APP" | "MOBILE" | "AI_ML" | "AUTOMATION" | "INTEGRATION";
  effortMin: number;
  effortMax: number;
  suggestedStack: string[];
  complexityScore: number; // 1-5
}

export async function analyzeProjectBrief(
  title: string,
  description: string,
  budgetRange: string,
  timelineUrgency: string,
  retries = 3
): Promise<{ result: AiAnalysisResult; rawResponse: unknown }> {
  const prompt = `You are a senior software architect evaluating a client project brief.

Project: ${title}
Description: ${description}
Budget: ${budgetRange}
Timeline urgency: ${timelineUrgency}

Analyze this brief and respond with ONLY valid JSON matching this exact structure:
{
  "features": ["list of specific features/requirements extracted from description"],
  "category": "one of: WEB_APP, MOBILE, AI_ML, AUTOMATION, INTEGRATION",
  "effortMin": <minimum hours as integer>,
  "effortMax": <maximum hours as integer>,
  "suggestedStack": ["technology", "list"],
  "complexityScore": <integer 1-5, where 1=simple, 5=very complex>
}

Be specific about features. Effort should be realistic for a small team.`;

  let lastError: Error | null = null;

  // Hard cap: max 100 AI analyses (~$0.30 at gpt-4o-mini rates)
  // Protects the demo from runaway costs if shared publicly
  const { getRedis } = await import("./redis");
  const countKey = "veloce:ai:total_analyses";
  const count = (await getRedis().incr(countKey)) as number;
  if (count > 100) {
    return {
      result: { features: ["Demo limit reached (100 analyses)"], category: "WEB_APP" as const, effortMin: 40, effortMax: 160, suggestedStack: ["TBD"], complexityScore: 3 },
      rawResponse: { note: "Demo cap reached at 100 analyses (~$0.30)", count },
    };
  }

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const response = await getOpenAI().chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" },
        temperature: 0.3,
      });

      const raw = response.choices[0].message.content;
      const parsed = JSON.parse(raw ?? "{}") as AiAnalysisResult;

      // Validate required fields
      if (
        !parsed.features ||
        !parsed.category ||
        !parsed.effortMin ||
        !parsed.complexityScore
      ) {
        throw new Error("AI response missing required fields");
      }

      return { result: parsed, rawResponse: response };
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 1000 * attempt));
      }
    }
  }

  // Graceful fallback
  const fallback: AiAnalysisResult = {
    features: ["Unable to analyze — AI service temporarily unavailable"],
    category: "WEB_APP",
    effortMin: 40,
    effortMax: 160,
    suggestedStack: ["TBD"],
    complexityScore: 3,
  };

  return { result: fallback, rawResponse: { error: lastError?.message } };
}
