import { GoogleGenAI, Type } from "@google/genai";
import {
  ApprovedMemoryFact,
  Language,
  ResearchMode,
  ResearchSource,
  StoryPreset,
  StoryScene,
} from "../types";
import { getStoredUserGeminiKey } from "./apiHeaders";

const MODEL_NAME = "gemini-4-hydrogen";

export class ByokGeminiError extends Error {
  code: string;
  status: number;

  constructor(message: string, code: string, status = 500) {
    super(message);
    this.name = "ByokGeminiError";
    this.code = code;
    this.status = status;
  }
}

function getClient(language: Language): GoogleGenAI {
  const apiKey = getStoredUserGeminiKey();
  if (!apiKey) {
    const msg =
      language === "hi"
        ? "Google AI अभी कनेक्ट नहीं है। कृपया होम स्क्रीन या सेटिंग्स से अपना मुफ़्त Google AI पास जोड़ें।"
        : "Google AI isn't connected yet. Please paste your free Google AI Pass on the home screen or in Settings.";
    throw new ByokGeminiError(msg, "MISSING_API_KEY", 401);
  }
  return new GoogleGenAI({ apiKey });
}

export function formatByokError(
  error: unknown,
  language: Language
): { status: number; code: string; message: string } {
  if (error instanceof ByokGeminiError) {
    return { status: error.status, code: error.code, message: error.message };
  }

  const errObj = error as {
    status?: number;
    httpStatusCode?: number;
    code?: string;
    message?: string;
  };
  const rawMessage = errObj?.message || String(error || "Unknown Gemini API error");
  const status = Number(errObj?.status ?? errObj?.httpStatusCode ?? 0);

  const isQuota429 =
    status === 429 ||
    rawMessage.includes("429") ||
    rawMessage.includes("RESOURCE_EXHAUSTED") ||
    rawMessage.toLowerCase().includes("quota");

  if (isQuota429) {
    return {
      status: 429,
      code: "RESOURCE_EXHAUSTED",
      message:
        language === "hi"
          ? "आपका अपना दैनिक मुफ्त Gemini कोटा समाप्त हो गया है (HTTP 429)। यह कल अपने आप रीसेट हो जाएगा।"
          : "Your own daily free Gemini quota is exhausted (HTTP 429). It will reset automatically tomorrow.",
    };
  }

  const isInvalidKey =
    status === 400 ||
    status === 403 ||
    rawMessage.includes("API_KEY_INVALID") ||
    rawMessage.includes("PERMISSION_DENIED") ||
    rawMessage.toLowerCase().includes("api key not valid");

  if (isInvalidKey) {
    return {
      status: status || 400,
      code: rawMessage.includes("PERMISSION_DENIED") ? "PERMISSION_DENIED" : "API_KEY_INVALID",
      message:
        language === "hi"
          ? "आपका Google AI पास अमान्य है या अनुमति नहीं है। कृपया सेटिंग्स में जाकर नया पास पेस्ट करें।"
          : "Your Google AI Pass appears invalid or lacks permission. Please verify or re-paste it in Settings.",
    };
  }

  return {
    status: status || 500,
    code: errObj?.code || "GEMINI_API_ERROR",
    message: rawMessage,
  };
}

export async function generateAssistantReplyClient(params: {
  message: string;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  memoryFacts: ApprovedMemoryFact[];
  projectsContext: string;
  tasksContext: string;
  sopsContext: string;
  language: Language;
}): Promise<{ reply: string; model: string; latencyMs: number }> {
  const startedAt = Date.now();
  const ai = getClient(params.language);

  const approvedMemories = params.memoryFacts
    .filter((m) => m.activeInPrompt && !m.archived && m.fact.trim())
    .slice(0, 50)
    .map((m, idx) => `${idx + 1}. [${m.category || "General"}] ${m.fact.trim()}`)
    .join("\n");

  const languageInstruction =
    params.language === "hi"
      ? "CRITICAL LANGUAGE RULE — ACTIVE UI LANGUAGE IS HINDI (हिन्दी): You MUST respond strictly in natural Hindi (Devanagari script)—even if earlier messages in conversation history were in English—unless the user explicitly asks you in this message to reply in English or another language. Keep standard business/technical terms clear."
      : "CRITICAL LANGUAGE RULE — ACTIVE UI LANGUAGE IS ENGLISH (EN): You MUST respond strictly in clear, natural, professional English—even if earlier messages in conversation history were in Hindi—unless the user explicitly asks you in this message to reply in Hindi or another language.";

  const systemInstruction = [
    "You are abhi.fucher, an Independent AI Business Assistant running in 100% client-side BYOK mode.",
    languageInstruction,
    "Strict Privacy Rule: You have ZERO access to Gmail, Google Account, Google Calendar, or personal phone files. Only rely on what the user shares here, approved Private Chatbot Memory facts, and workspace context explicitly provided below.",
    approvedMemories
      ? `\nAPPROVED PRIVATE CHATBOT MEMORY (User-approved business facts & preferences — always honor these):\n${approvedMemories}`
      : "\nAPPROVED PRIVATE CHATBOT MEMORY: None saved yet.",
    params.projectsContext ? `\nACTIVE WORKSPACE PROJECTS:\n${params.projectsContext}` : "",
    params.tasksContext ? `\nRECENT ASSISTANT TASKS:\n${params.tasksContext}` : "",
    params.sopsContext ? `\nKNOWLEDGE LIBRARY SOPs:\n${params.sopsContext}` : "",
    "\nBe practical, structured, and action-oriented.",
  ]
    .filter(Boolean)
    .join("\n");

  const safeHistory = params.history.slice(-12).map((h) => ({
    role: h.role === "assistant" ? "model" : "user",
    parts: [{ text: h.content.trim() }],
  }));

  const contents = [
    ...safeHistory,
    { role: "user", parts: [{ text: params.message.trim() }] },
  ];

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents,
    config: { systemInstruction },
  });

  const reply = response.text?.trim() || "";
  if (!reply) {
    throw new ByokGeminiError("Gemini returned an empty response.", "EMPTY_RESPONSE", 502);
  }

  return { reply, model: MODEL_NAME, latencyMs: Date.now() - startedAt };
}

export async function generateGroundedResearchClient(params: {
  query: string;
  mode: ResearchMode;
  language: Language;
  preFetchedSources: ResearchSource[];
}): Promise<{
  answer: string;
  mode: ResearchMode;
  sources: ResearchSource[];
  searchQueries: string[];
  latencyMs: number;
}> {
  const startedAt = Date.now();
  const ai = getClient(params.language);

  const citationsContext =
    params.preFetchedSources.length > 0
      ? params.preFetchedSources
          .map(
            (src, idx) =>
              `[${idx + 1}] (${(src.provider || "web").toUpperCase()}) ${src.title}\nURL: ${
                src.uri
              }\nSummary: ${src.snippet || "No abstract/extract available."}`
          )
          .join("\n\n")
      : "No direct Wikipedia or OpenAlex records matched this exact phrasing; rely on Google Search grounding.";

  const modeInstructions: Record<ResearchMode, string> = {
    deep_analysis:
      "MODE: DEEP ANALYSIS. Provide a thorough, structured multi-part research brief covering background context, key evidence, academic/encyclopedic insights, practical implications, and strategic takeaways.",
    pros_cons:
      "MODE: PROS & CONS. Organize clearly into: 1) Overview, 2) Key Pros / Benefits / Opportunities, 3) Key Cons / Risks / Limitations, and 4) Balanced Verdict.",
    fact_check:
      "MODE: FACT CHECK. Evaluate the core claims or question with explicit verification labels (Verified / Partially Supported / Needs Evidence) grounded strictly in the provided Wikipedia, OpenAlex, and Search sources.",
    simple_summary:
      "MODE: SIMPLE SUMMARY. Provide a crisp, plain-language executive summary in 1 short paragraph followed by 4-6 concise bullet takeaways anyone can act on quickly.",
  };

  const langPrompt =
    params.language === "hi"
      ? "CRITICAL LANGUAGE RULE: Write your entire synthesized response strictly in natural, clear Hindi (Devanagari script), keeping technical/citation titles accurate, unless the user explicitly asks for another language."
      : "CRITICAL LANGUAGE RULE: Write your entire synthesized response strictly in clear, professional English, unless the user explicitly asks for another language.";

  const promptContents = [
    `Research Query: "${params.query}"`,
    `\nPre-fetched Verified Sources (Wikipedia OpenSearch & OpenAlex):\n${citationsContext}`,
    `\nInstructions: Synthesize these findings with verified citations (use inline references like [1], [2] and/or markdown links matching the exact source URLs above, supplemented by Google Search results where helpful).`,
  ].join("\n");

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: promptContents,
    config: {
      systemInstruction: `You are the AI Research Analyst for abhi.fucher. ${langPrompt} ${modeInstructions[params.mode]} Never fabricate citations or URLs; only cite URLs present in the pre-fetched Wikipedia/OpenAlex sources or live Google Search grounding.`,
      tools: [{ googleSearch: {} }],
    },
  });

  const answer = response.text?.trim() || "";
  const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const seenUris = new Set<string>();
  const sources: ResearchSource[] = [];

  for (const src of params.preFetchedSources) {
    if (src.uri && !seenUris.has(src.uri)) {
      seenUris.add(src.uri);
      sources.push(src);
    }
  }

  for (const chunk of rawChunks) {
    const uri = chunk?.web?.uri;
    const title = chunk?.web?.title;
    if (uri && typeof uri === "string" && !seenUris.has(uri)) {
      seenUris.add(uri);
      sources.push({
        uri,
        title: typeof title === "string" && title.trim() ? title.trim() : uri,
        provider: "web",
      });
    }
  }

  const searchQueries =
    response.candidates?.[0]?.groundingMetadata?.webSearchQueries || [];

  return {
    answer,
    mode: params.mode,
    sources,
    searchQueries,
    latencyMs: Date.now() - startedAt,
  };
}

export async function suggestMemoryFactsClient(
  text: string,
  language: Language
): Promise<{ suggestions: Array<{ fact: string; category: string }>; latencyMs: number }> {
  const startedAt = Date.now();
  const ai = getClient(language);

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: `Extract 1 to 2 concise, reusable business facts, preferences, or rules from this text that would help an independent business assistant remember context in future chats:\n\n"${text.trim()}"\n\nOutput language: ${language === "hi" ? "Hindi" : "English"}.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            fact: {
              type: Type.STRING,
              description: "A concise standalone business fact or preference.",
            },
            category: {
              type: Type.STRING,
              description: "Short category such as Business Profile, Client Rule, Pricing, Workflow, or Tone.",
            },
          },
          required: ["fact", "category"],
        },
      },
    },
  });

  let suggestions: Array<{ fact: string; category: string }> = [];
  try {
    const parsed = JSON.parse((response.text ?? "[]").trim());
    if (Array.isArray(parsed)) {
      suggestions = parsed
        .filter((item) => item && typeof item.fact === "string" && item.fact.trim())
        .slice(0, 3)
        .map((item) => ({
          fact: item.fact.trim(),
          category:
            typeof item.category === "string" && item.category.trim()
              ? item.category.trim()
              : "Business",
        }));
    }
  } catch {
    suggestions = [];
  }

  return { suggestions, latencyMs: Date.now() - startedAt };
}

export async function generateCreativeStoryClient(params: {
  topic: string;
  preset: StoryPreset;
  language: Language;
}): Promise<{
  title: string;
  moral: string;
  scenes: StoryScene[];
  latencyMs: number;
}> {
  const startedAt = Date.now();
  const ai = getClient(params.language);

  const presetGuide: Record<StoryPreset, string> = {
    kids_moral:
      "Write an engaging, heartwarming Kids Moral Story with relatable characters and a clear positive moral lesson.",
    short_video:
      "Write a punchy, high-retention Short Video Script (30-45 seconds total) with hook, crisp visual beats, and call-to-action or takeaway.",
    bedtime:
      "Write a calm, soothing Bedtime Story with gentle imagery and a peaceful, comforting ending.",
  };

  const targetLang = params.language === "hi" ? "Hindi (Devanagari)" : "English";
  const prompt = [
    `Topic: "${params.topic.trim()}"`,
    `Format: ${presetGuide[params.preset]}`,
    `Write title, moral/takeaway, scene titles, and scene narrations in ${targetLang}.`,
    `Create exactly 4 scenes. Keep each scene narration to 2-3 clear sentences suitable for voiceover narration.`,
    `For each scene's imagePrompt, write a vivid, safe, descriptive visual prompt in English (no text overlays) suitable for an AI image generator.`,
  ].join("\n");

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING, description: "Story or script title" },
          moral: { type: Type.STRING, description: "Moral lesson or key takeaway" },
          scenes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                sceneNumber: { type: Type.INTEGER },
                title: { type: Type.STRING },
                narration: { type: Type.STRING },
                imagePrompt: { type: Type.STRING },
              },
              required: ["sceneNumber", "title", "narration", "imagePrompt"],
            },
          },
        },
        required: ["title", "moral", "scenes"],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? "{}").trim()) as {
    title?: string;
    moral?: string;
    scenes?: Array<{
      sceneNumber?: number;
      title?: string;
      narration?: string;
      imagePrompt?: string;
    }>;
  };

  const scenes: StoryScene[] = Array.isArray(parsed.scenes)
    ? parsed.scenes.map((s, idx) => ({
        sceneNumber: Number(s.sceneNumber) || idx + 1,
        title: String(s.title || `Scene ${idx + 1}`).trim(),
        narration: String(s.narration || "").trim(),
        imagePrompt: String(s.imagePrompt || "").trim(),
      }))
    : [];

  return {
    title: String(parsed.title || params.topic.trim()).trim(),
    moral: String(parsed.moral || "").trim(),
    scenes,
    latencyMs: Date.now() - startedAt,
  };
}

export async function testByokConnectionClient(language: Language): Promise<{
  ok: boolean;
  latencyMs: number;
  model: string;
}> {
  const startedAt = Date.now();
  const ai = getClient(language);
  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: "Reply with OK.",
  });
  if (!response.text?.trim()) {
    throw new ByokGeminiError("Empty response during health check.", "EMPTY_RESPONSE", 502);
  }
  return { ok: true, latencyMs: Date.now() - startedAt, model: MODEL_NAME };
}
