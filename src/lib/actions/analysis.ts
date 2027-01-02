"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PLAN_LIMITS } from "@/lib/billing/config";
import { resolvePaddleEntitledPlan } from "@/lib/billing/paddle-entitlements";
import { getGeminiModelCandidates } from "@/lib/ai/model-config";
import {
  filterCreativeContent,
  hasPlanFeature,
  type FeatureKey,
  type PlanKey,
} from "@/lib/billing/plan-access";
import { readPublicHtmlPage } from "@/lib/security/public-url";

type AnalysisResult = {
  summary: string;
  audience: string;
  painPoints: string[];
  promise: string;
  positioning: string;
  differentiators: string[];
  competitorInsights?: string[];
};

type StrategyResult = {
  objective: string;
  firstTestRecommendation: string;
  channels: string[];
  messagingPillars: string[];
  creativeDirections: string[];
  adAngles: string[];
  psychologicalAngles: Array<{
    name: string;
    painPoint: string;
    hooks: { fear: string; curiosity: string; roi: string };
    cta: string;
  }>;
  visualBrief: string;
  ugcScript: string;
};

type GeneratedInsights = {
  analysis: AnalysisResult;
  strategy: StrategyResult;
  variants: Array<{ kind: "hook" | "copy"; content: Record<string, string>; position: number }>;
};

function clean(value: string | null | undefined) {
  return value?.trim() || "";
}

function variationFeature(style: string): FeatureKey | null {
  if (style === "balanced") return "variationBalanced";
  if (style === "direct-response") return "variationDirectResponse";
  if (style === "educational") return "variationEducational";
  if (style === "contrarian") return "variationContrarian";
  return null;
}

function restrictGeneratedInsights(
  generated: GeneratedInsights,
  plan: PlanKey,
): GeneratedInsights {
  const canUseFullStrategy = hasPlanFeature(plan, "fullStrategy");
  const canUseAdvancedPsychology = hasPlanFeature(plan, "advancedPsychologicalAngles");
  const canUseProOutputs = hasPlanFeature(plan, "visualBriefs");
  const canUseCompetitorAnalysis = hasPlanFeature(plan, "competitorAnalysis");
  return {
    analysis: {
      ...generated.analysis,
      competitorInsights: canUseCompetitorAnalysis
        ? generated.analysis.competitorInsights ?? []
        : [],
    },
    strategy: {
      ...generated.strategy,
      channels: canUseFullStrategy
        ? generated.strategy.channels
        : generated.strategy.channels.slice(0, 1),
      messagingPillars: canUseFullStrategy
        ? generated.strategy.messagingPillars
        : generated.strategy.messagingPillars.slice(0, 1),
      creativeDirections: canUseFullStrategy
        ? generated.strategy.creativeDirections
        : generated.strategy.creativeDirections.slice(0, 1),
      adAngles: canUseFullStrategy
        ? generated.strategy.adAngles
        : generated.strategy.adAngles.slice(0, 1),
      psychologicalAngles: canUseAdvancedPsychology
        ? generated.strategy.psychologicalAngles
        : generated.strategy.psychologicalAngles.slice(0, 1),
      visualBrief: canUseProOutputs ? generated.strategy.visualBrief : "",
      ugcScript: canUseProOutputs ? generated.strategy.ugcScript : "",
    },
    variants: generated.variants.map((variant) => ({
      ...variant,
      content: filterCreativeContent(variant.content, plan),
    })),
  };
}

function parseGeneratedContent(content: string): GeneratedInsights {
  try {
    const parsed = JSON.parse(content) as GeneratedInsights;
    const angles = parsed.strategy?.psychologicalAngles;
    const hasRequiredAngles = Array.isArray(angles)
      && ["Time and fatigue", "Money and cost", "Curiosity and pattern break"].every((name) => {
        const angle = angles.find((item) => item.name?.toLowerCase() === name.toLowerCase());
        return Boolean(angle?.painPoint && angle.hooks?.fear && angle.hooks?.curiosity && angle.hooks?.roi && angle.cta);
      });
    if (!parsed.analysis?.summary || !parsed.analysis?.audience || !parsed.strategy?.objective
      || !parsed.strategy.firstTestRecommendation
      || !hasRequiredAngles || !parsed.strategy.visualBrief || !parsed.strategy.ugcScript
      || !Array.isArray(parsed.variants)) {
      throw new Error("The AI response did not match Pitlo's output format.");
    }
    return parsed;
  } catch {
    throw new Error("The AI returned an invalid response. Please try again.");
  }
}

async function generateWithAi(apiKey: string, product: { name: string; url: string; description: string; adRequest: string; pageText: string; competitorText: string; variationStyle: string; brandContext: Record<string, string> }) {
  const models = getGeminiModelCandidates(process.env.AI_MODEL);
  const systemPrompt = `You are Pitlo's direct-response advertising strategist. Analyze the product and return only valid JSON.
Use this exact structure:
{"analysis":{"summary":"string","audience":"string","painPoints":["string"],"promise":"string","positioning":"string","differentiators":["string"],"competitorInsights":["string"]},"strategy":{"objective":"string","firstTestRecommendation":"string","channels":["string"],"messagingPillars":["string"],"creativeDirections":["string"],"adAngles":["string"],"psychologicalAngles":[{"name":"Time and fatigue","painPoint":"string","hooks":{"fear":"string","curiosity":"string","roi":"string"},"cta":"string"},{"name":"Money and cost","painPoint":"string","hooks":{"fear":"string","curiosity":"string","roi":"string"},"cta":"string"},{"name":"Curiosity and pattern break","painPoint":"string","hooks":{"fear":"string","curiosity":"string","roi":"string"},"cta":"string"}],"visualBrief":"string","ugcScript":"string"},"variants":[{"kind":"hook","content":{"title":"string","body":"string","cta":"string","angle":"string","visualBrief":"string","ugcScript":"string"},"position":0},{"kind":"copy","content":{"title":"string","body":"string","cta":"string","angle":"string","visualBrief":"string","ugcScript":"string"},"position":0}]}
Never produce generic academic slogans such as "Market with confidence" or "Clarity over noise". Do not claim that any hook, ad, angle, or strategy is "validated", "proven", "high-converting", "guaranteed", or already successful; there is no performance data yet. Use measured language such as "hypothesis", "test candidate", or "worth testing". Do not write a strategy report; write copy a media buyer can paste directly into Facebook Ads Manager or TikTok Ads. Make every output direct-response focused, concrete, and conversion-oriented. For each of these three required angles—Time and fatigue, Money and cost, Curiosity and pattern break—write a real pain point, three psychological hooks (Fear, Curiosity, and Logic/ROI), and a clear CTA. Also provide a practical Canva/Figma visual brief and a short video/UGC script with 0-3 second hook and 3-10 second body. Generate at least 3 painPoints, 3 differentiators, 3 channels, 3 messagingPillars, 3 creativeDirections, 3 adAngles, 2 hooks, and 2 ad copies. Set firstTestRecommendation to one specific generated angle or variant and explain briefly why it should be tested first based on product relevance, audience pain, clarity, and testability—not predicted conversion performance. Use the requested variation style for the variants. If competitor text is empty, return an empty competitorInsights array. Write every user-facing value in clear, natural English for a global audience. Be specific, credible, and avoid exaggerated or unsupported claims.`;
  const userPrompt = `Product information:\n${JSON.stringify(product)}`;
  const requestSignal = AbortSignal.timeout(45_000);
  const request = (requestModel: string) => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(requestModel)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: "user", parts: [{ text: userPrompt }] }],
      generationConfig: { temperature: 0.7, responseMimeType: "application/json" },
    }),
    cache: "no-store",
    signal: requestSignal,
  });

  let response: Response;
  let model = models[0];
  try {
    response = await request(model);
    for (let attempt = 0; attempt < 3 && [429, 500, 502, 503, 504].includes(response.status); attempt += 1) {
      const retryAfter = Number(response.headers.get("retry-after"));
      const delay = Number.isFinite(retryAfter) && retryAfter > 0
        ? Math.min(retryAfter * 1000, 10_000)
        : 2000 * (attempt + 1);
      await new Promise((resolve) => setTimeout(resolve, delay));
      response = await request(model);
    }
    if (!response.ok && [404, 500, 502, 503, 504].includes(response.status)) {
      for (const fallbackModel of models.slice(1)) {
        console.warn(`Gemini model ${model} returned HTTP ${response.status}; trying ${fallbackModel}.`);
        response = await request(fallbackModel);
        model = fallbackModel;
        if (response.ok) break;
      }
    }
  } catch (error) {
    console.error(
      "AI provider request failed:",
      error instanceof Error ? error.name : "unknown_error",
    );
    throw new Error("The AI service could not be reached. Please try again.");
  }

  if (!response.ok) {
    console.error("AI provider request failed:", response.status);
    if (response.status === 401 || response.status === 403) {
      throw new Error("The Gemini API key is invalid or is not authorized for this model.");
    }
    if (response.status === 404) {
      throw new Error(`The Gemini model was not found. Check AI_MODEL (last attempted model: ${model}).`);
    }
    if (response.status === 429) {
      throw new Error("The Gemini usage quota has been exceeded. Please wait and try again.");
    }
    throw new Error(`The Gemini request failed (HTTP ${response.status}). Check the provider details in the server logs.`);
  }

  const payload = await response.json() as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const content = payload.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("");
  if (!content) throw new Error("The AI provider returned an empty response. Please try again.");
  return parseGeneratedContent(content);
}

export async function generateProjectInsights(formData: FormData) {
  const projectId = clean(String(formData.get("project_id") ?? ""));
  if (!projectId) throw new Error("Project ID is required.");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const apiKey = clean(process.env.AI_PROVIDER_API_KEY || process.env.GEMINI_API_KEY);
  if (!apiKey) {
    throw new Error("Gemini API key is not configured. Add AI_PROVIDER_API_KEY to the server environment variables.");
  }
  const { data: subscription } = await supabase
    .from("subscriptions")
    .select("plan_id, status, cancelled, provider_subscription_id")
    .eq("user_id", user.id)
    .maybeSingle();
  const { data: brand } = await supabase
    .from("profiles")
    .select("brand_name, brand_description, brand_voice, brand_values, preferred_words, avoid_words")
    .eq("id", user.id)
    .maybeSingle();
  const activePlan = await resolvePaddleEntitledPlan(subscription);
  const variationStyle = clean(String(formData.get("variation_style") ?? "")) || "balanced";
  const requestedStyleFeature = variationFeature(variationStyle);
  if (!requestedStyleFeature || !hasPlanFeature(activePlan, requestedStyleFeature)) {
    throw new Error("This creative variation style requires a higher PITLO plan.");
  }
  const analysisMode = clean(String(formData.get("analysis_mode") ?? ""));
  if (analysisMode === "competitors" && !hasPlanFeature(activePlan, "competitorAnalysis")) {
    throw new Error("Competitor URL analysis requires the Pro plan or higher.");
  }
  if (analysisMode && analysisMode !== "competitors") {
    throw new Error("This analysis mode is not available.");
  }

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("name, product_url, product_description, ad_request, competitors")
    .eq("id", projectId)
    .eq("user_id", user.id)
    .single();

  if (projectError || !project) throw new Error("Project could not be found.");

  const monthlyQuota = PLAN_LIMITS[activePlan].analyses;
  const pageText = await readPublicHtmlPage(clean(project.product_url));
  const competitorText = analysisMode === "competitors"
    ? (await Promise.all((project.competitors ?? []).map(async (competitorUrl) => {
        try {
          return `${competitorUrl}\n${await readPublicHtmlPage(competitorUrl)}`;
        } catch (error) {
          console.warn(
            "Could not read competitor URL:",
            competitorUrl,
            error instanceof Error ? error.name : "unknown error",
          );
          return "";
        }
      }))).filter(Boolean).join("\n\n").slice(0, 20_000)
    : "";
  const useFullBrandBrain = hasPlanFeature(activePlan, "fullBrandBrain");
  const generated = await generateWithAi(apiKey, {
    name: clean(project.name),
    url: clean(project.product_url),
    description: clean(project.product_description),
    adRequest: clean(project.ad_request),
    pageText,
    competitorText,
    variationStyle,
    brandContext: {
      name: brand?.brand_name ?? "",
      description: brand?.brand_description ?? "",
      voice: brand?.brand_voice ?? "",
      values: useFullBrandBrain ? brand?.brand_values ?? "" : "",
      preferredWords: useFullBrandBrain ? brand?.preferred_words ?? "" : "",
      avoidWords: useFullBrandBrain ? brand?.avoid_words ?? "" : "",
    },
  });
  const { analysis, strategy, variants } = restrictGeneratedInsights(generated, activePlan);

  const { data: saved, error: saveError } = await supabase.rpc("save_project_insights", {
    p_project_id: projectId,
    p_user_id: user.id,
    p_analysis: analysis,
    p_strategy: strategy,
    p_variants: variants,
  });
  if (saveError) {
    console.error("Could not save project insights:", saveError.code ?? "unknown_error");
    throw new Error("Could not save your analysis. Please try again.");
  }
  if (!saved) {
    throw new Error(`Your monthly AI analysis quota is full (${monthlyQuota} analyses). Please try again next month.`);
  }

  revalidatePath(`/projects/${projectId}`);
}

export async function generateMoreHooks(
  _previousState: { error?: string; success?: string },
  formData: FormData,
) {
  const projectId = clean(String(formData.get("project_id") ?? ""));
  const mode = clean(String(formData.get("mode") ?? "")) || "more-hooks";
  const source = clean(String(formData.get("source") ?? ""));
  if (!projectId) return { error: "Project ID is required." };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "You must be signed in to generate variants." };
  const apiKey = clean(process.env.AI_PROVIDER_API_KEY || process.env.GEMINI_API_KEY);
  if (!apiKey) return { error: "Gemini API key is not configured on the server." };

  const { data: subscription } = await supabase
    .from("subscriptions")
    .select("plan_id, status, cancelled, provider_subscription_id")
    .eq("user_id", user.id)
    .maybeSingle();
  const activePlan = await resolvePaddleEntitledPlan(subscription);
  if (!hasPlanFeature(activePlan, "additionalHookGeneration")) {
    return { error: "Additional hook generation requires the Pro plan or higher." };
  }

  const { data: project } = await supabase
    .from("projects")
    .select("name, product_description")
    .eq("id", projectId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!project) return { error: "Project could not be found." };

  const modeInstruction = mode === "aggressive"
    ? "Make the hooks bold, urgent, and sales-focused without making unsupported claims."
    : mode === "soft"
      ? "Make the hooks empathetic, human, and storytelling-led while still including a clear CTA."
      : "Create three distinct direct-response hooks for A/B testing.";
  try {
    const requestBody = {
      system_instruction: {
        parts: [{ text: `Return only valid JSON in this shape: {"variants":[{"kind":"hook","content":{"title":"string","body":"string","cta":"string","angle":"string"},"position":0}]}. ${modeInstruction} Never use generic slogans. Keep copy ready to paste into Meta or TikTok.` }],
      },
      contents: [{ role: "user", parts: [{ text: `Product: ${project.name}\nDescription: ${project.product_description ?? ""}\nExisting creative: ${source}` }] }],
      generationConfig: { temperature: 0.8, responseMimeType: "application/json" },
    };
    const models = getGeminiModelCandidates(process.env.AI_MODEL);
    const requestSignal = AbortSignal.timeout(45_000);
    let response: Response | undefined;
    for (const model of models) {
      response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
        cache: "no-store",
        signal: requestSignal,
      });
      if (response.ok || ![404, 500, 502, 503, 504].includes(response.status)) break;
      if (model !== models[models.length - 1]) {
        console.warn(`Gemini model ${model} returned HTTP ${response.status}; trying ${models[models.indexOf(model) + 1]}.`);
      }
    }
    if (!response) return { error: "Gemini did not return a response. Please try again." };
    if (!response.ok) {
      console.error("AI hook generation failed:", response.status);
      return { error: `Gemini request failed (HTTP ${response.status}).` };
    }
    const payload = await response.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
    const content = payload.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("");
    if (!content) return { error: "Gemini returned an empty response." };
    const parsed = JSON.parse(content) as { variants?: Array<{ kind: "hook"; content: Record<string, string>; position: number }> };
    if (!parsed.variants?.length || parsed.variants.some((variant) => !variant.content?.title || !variant.content?.body || !variant.content?.cta)) {
      return { error: "Gemini returned incomplete hook variants. Please try again." };
    }
    const { data: saved, error: saveError } = await supabase.rpc("save_hook_variants", {
      p_project_id: projectId,
      p_user_id: user.id,
      p_variants: parsed.variants.map((variant) => ({
        kind: "hook",
        content: variant.content,
      })),
    });
    if (saveError) {
      console.error("Could not save hook variants:", saveError.code ?? "unknown_error");
      return { error: "Could not save hook variants. Please try again." };
    }
    if (!saved) {
      return {
        error: `Your monthly AI analysis quota is full (${PLAN_LIMITS[activePlan].analyses} analyses). Please try again next month.`,
      };
    }
    revalidatePath(`/projects/${projectId}`);
    return { success: "Three new hook variants generated." };
  } catch (error) {
    console.error(
      "Could not generate hook variants:",
      error instanceof Error ? error.name : "unknown error",
    );
    return { error: "Could not generate hook variants. Please try again." };
  }
}
