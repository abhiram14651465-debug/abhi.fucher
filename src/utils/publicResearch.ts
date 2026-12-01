import { Language, ResearchMode, ResearchSource } from "../types";

function reconstructOpenAlexAbstract(
  invertedIndex: Record<string, number[]> | null | undefined
): string {
  if (!invertedIndex || typeof invertedIndex !== "object") return "";
  const words: string[] = [];
  for (const [word, positions] of Object.entries(invertedIndex)) {
    if (!Array.isArray(positions)) continue;
    for (const pos of positions) {
      if (typeof pos === "number" && pos >= 0 && pos < 400) {
        words[pos] = word;
      }
    }
  }
  const text = words.filter(Boolean).join(" ").trim();
  return text.length > 420 ? `${text.slice(0, 420)}...` : text;
}

async function fetchWikipediaBrowserHost(host: string, query: string): Promise<ResearchSource[]> {
  try {
    const searchUrl = `https://${host}/w/api.php?action=opensearch&search=${encodeURIComponent(
      query
    )}&limit=3&namespace=0&format=json&origin=*`;
    const res = await fetch(searchUrl, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return [];
    const data = (await res.json()) as [string, string[], string[], string[]];
    const titles = Array.isArray(data?.[1]) ? data[1] : [];
    const descriptions = Array.isArray(data?.[2]) ? data[2] : [];
    const urls = Array.isArray(data?.[3]) ? data[3] : [];
    if (titles.length === 0) return [];

    const extractMap = new Map<string, string>();
    try {
      const extractUrl = `https://${host}/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&titles=${encodeURIComponent(
        titles.join("|")
      )}&format=json&origin=*`;
      const exRes = await fetch(extractUrl, { signal: AbortSignal.timeout(5000) });
      if (exRes.ok) {
        const exData = (await exRes.json()) as {
          query?: { pages?: Record<string, { title?: string; extract?: string }> };
        };
        const pages = exData?.query?.pages || {};
        for (const page of Object.values(pages)) {
          if (page?.title && page?.extract) {
            const clean = page.extract.replace(/\s+/g, " ").trim();
            extractMap.set(
              page.title,
              clean.length > 450 ? `${clean.slice(0, 450)}...` : clean
            );
          }
        }
      }
    } catch {
      // keep OpenSearch description fallback
    }

    const out: ResearchSource[] = [];
    for (let i = 0; i < titles.length; i++) {
      const title = titles[i];
      const uri = urls[i];
      if (!uri) continue;
      out.push({
        title: `${title} (Wikipedia)`,
        uri,
        provider: "wikipedia",
        snippet: extractMap.get(title) || descriptions[i] || undefined,
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchOpenAlexBrowser(query: string): Promise<ResearchSource[]> {
  try {
    const url = `https://api.openalex.org/works?search=${encodeURIComponent(
      query
    )}&per-page=4&select=id,title,publication_year,doi,primary_location,open_access,abstract_inverted_index`;
    const res = await fetch(url, { signal: AbortSignal.timeout(5500) });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      results?: Array<{
        id?: string;
        title?: string;
        publication_year?: number;
        doi?: string;
        open_access?: { oa_url?: string };
        primary_location?: { landing_page_url?: string };
        abstract_inverted_index?: Record<string, number[]>;
      }>;
    };
    const works = Array.isArray(data?.results) ? data.results : [];
    const out: ResearchSource[] = [];
    for (const work of works) {
      const uri =
        work.open_access?.oa_url ||
        work.primary_location?.landing_page_url ||
        work.doi ||
        work.id;
      if (!uri || !work.title) continue;
      const yearTag = work.publication_year ? ` (${work.publication_year})` : "";
      const abstract = reconstructOpenAlexAbstract(work.abstract_inverted_index);
      out.push({
        title: `${work.title}${yearTag}`,
        uri,
        provider: "openalex",
        snippet: abstract || undefined,
      });
    }
    return out;
  } catch {
    return [];
  }
}

export async function fetchPublicResearchSources(query: string): Promise<ResearchSource[]> {
  const hasDevanagari = /[\u0900-\u097F]/.test(query);
  const wikiHosts = hasDevanagari
    ? ["hi.wikipedia.org", "en.wikipedia.org"]
    : ["en.wikipedia.org"];

  const [wikiSettled, openAlex] = await Promise.all([
    Promise.allSettled(wikiHosts.map((h) => fetchWikipediaBrowserHost(h, query))),
    fetchOpenAlexBrowser(query),
  ]);

  const wiki: ResearchSource[] = [];
  for (const r of wikiSettled) {
    if (r.status === "fulfilled") wiki.push(...r.value);
  }

  return [...wiki.slice(0, 4), ...openAlex];
}

export function generateFreeResearchSummary(
  query: string,
  mode: ResearchMode,
  language: Language,
  sources: ResearchSource[]
): string {
  const wikiSources = sources.filter((s) => s.provider === "wikipedia");
  const academicSources = sources.filter((s) => s.provider === "openalex");

  if (sources.length === 0) {
    return language === "hi"
      ? `### ${query}\n\n**मुफ़्त लाइव रिसर्च परिणाम:** Wikipedia और OpenAlex में इस सटीक खोज के लिए सीधे स्रोत नहीं मिले। कृपया छोटे या अंग्रेज़ी कीवर्ड आज़माएँ, या गहन वेब संश्लेषण के लिए मुफ़्त Google AI जोड़ें।`
      : `### ${query}\n\n**Free Live Research Results:** No direct matches were returned from Wikipedia OpenSearch or OpenAlex for this exact phrasing. Try broader keywords, or connect your free Google AI pass for deep web synthesis.`;
  }

  const formatItem = (src: ResearchSource) => {
    const idx = sources.indexOf(src) + 1;
    const summary = src.snippet
      ? src.snippet
      : language === "hi"
      ? "पूरा लेख पढ़ने के लिए नीचे दिए गए स्रोत लिंक पर क्लिक करें।"
      : "Open the verified link below to inspect the full publication.";
    return `- **[${idx}] [${src.title}](${src.uri})**\n  ${summary}`;
  };

  const modeHeading =
    language === "hi"
      ? {
          deep_analysis: "गहन स्रोत सारांश (Free Research Mode)",
          pros_cons: "संदर्भ और दृष्टिकोण (Free Research Mode)",
          fact_check: "स्रोत सत्यापन सारांश (Free Research Mode)",
          simple_summary: "सरल सारांश (Free Research Mode)",
        }[mode]
      : {
          deep_analysis: "Live Source Synthesis (Free Research Mode)",
          pros_cons: "Perspectives & Evidence (Free Research Mode)",
          fact_check: "Source Verification Summary (Free Research Mode)",
          simple_summary: "Quick Summary (Free Research Mode)",
        }[mode];

  const sections: string[] = [`### ${modeHeading}`];

  if (language === "hi") {
    sections.push(
      `**" ${query} "** के लिए Wikipedia और OpenAlex से **${sources.length} वास्तविक स्रोत** प्राप्त हुए हैं:`
    );
    if (wikiSources.length > 0) {
      sections.push(`#### विश्वकोश सारांश (Wikipedia)\n${wikiSources.map(formatItem).join("\n")}`);
    }
    if (academicSources.length > 0) {
      sections.push(`#### शोध पत्र और अकादमिक उद्धरण (OpenAlex)\n${academicSources.map(formatItem).join("\n")}`);
    }
    sections.push(
      `> *टिप्पणी: आप अभी Free Research Mode में हैं। Gemini द्वारा गहराई से तुलना और कस्टम रिपोर्ट बनाने के लिए ऊपर "मुफ़्त Google AI जोड़ें" पर टैप करें।*`
    );
  } else {
    sections.push(
      `Found **${sources.length} verified public sources** from Wikipedia and OpenAlex for **"${query}"**:`
    );
    if (wikiSources.length > 0) {
      sections.push(`#### Encyclopedia Summaries (Wikipedia)\n${wikiSources.map(formatItem).join("\n")}`);
    }
    if (academicSources.length > 0) {
      sections.push(`#### Academic Citations & Abstracts (OpenAlex)\n${academicSources.map(formatItem).join("\n")}`);
    }
    sections.push(
      `> *Running in Free Research Mode. Connect your free Google AI pass anytime for Gemini deep synthesis and custom comparisons.*`
    );
  }

  return sections.join("\n\n");
}
