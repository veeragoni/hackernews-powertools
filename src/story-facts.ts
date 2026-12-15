import { type Facts, type Rules, matching } from './facets.js';

export const storyAges = ['<3h', '3–6h', '6–12h', '12–24h', '1–2d', '2d+'];
const ageLimits = [3, 6, 12, 24, 48];
export const discussionSizes = ['None', '1–24', '25–99', '100–299', '300+'];
export const unclearTopic = 'Other';

// Titles only hint at a subject, so a story can match several topics or none.
const topics: Rules = [
  ['AI', /\b(AI|A\.I|AGI|LLMs?|GPT|ChatGPT|Claude|Gemini|DeepSeek|OpenAI|Anthropic|Mistral|Qwen\d*|Llama|MCP|agents|agentic|(coding|your|my) agent|machine learning|neural|open.(weight |source )?models?|language models?|diffusion|inference|copilot)\b/i],
  ['Security and privacy', /\b(security|cybersecurity|hacked|hackers?|hacking|vulnerabilit(y|ies)|CVE|exploits?|malware|spyware|ransomware|breach|privacy|surveillance|encrypt\w*|certificates?|passwords?|unauthorized|backdoors?|phishing|leaks?)\b/i],
  ['Programming', /\b(programming|Rust|Golang|Python|JavaScript|TypeScript|Java|Lisp|Haskell|Zig|Kotlin|compilers?|coding|developers?|devs|library|API|Git|GitHub|SQL|SQLite|Postgres\w*|databases?|framework|open.source|debugg\w+|WebAssembly|WASM|CSS|HTML|CLI|software engineering)\b|\bC\+\+|\bC (and|compiler|code)\b|\bGo (\d|talks|conference|module|library|generic|mutation)/i],
  ['Systems and infrastructure', /\b(Linux|kernel|Unix|\w*BSD|Haiku|Windows|macOS|servers?|cloud|AWS|Azure|Kubernetes|Docker|containers?|networks?|DNS|TCP|UDP|SSH|Nginx|Terraform|outage|offline|service degradation|BitTorrent|IPv[46]|browsers?|virtual machines?)\b/i],
  ['Hardware and devices', /\b(chips?|CPUs?|GPUs?|processors?|Qualcomm|Nvidia|Intel|AMD|iPhones?|MacBooks?|Macs?|Android|iOS|FPGA\w*|RISC-V|Raspberry Pi|keyboards?|phones?|robots?|batter(y|ies)|hardware|electronics|semiconductors?|sensors?)\b|\bArm\b/i],
  ['Science and health', /\b(research|stud(y|ies)|scientists?|physics|math\w*|proofs?|biology|medical|medicine|health|healthcare|cancer|brains?|space|NASA|climate|planets?|disease|drugs?|nursing|vaccines?|NIH|syndromes?)\b/i],
  ['Business and work', /\b(startups?|funding|IPO|acqui(re|res|red|sition)|CEOs?|layoffs?|jobs?|wages?|salar(y|ies)|markets?|economy|economics|billion|compan(y|ies)|revenue|hiring|pricing|philanthropy|banks?|wealth)\b/i],
  ['Policy and society', /\b(laws?|courts?|judge|congress|EU|government|ministry|regulat\w+|bans?|banned|police|lawsuits?|sues?|elections?|tax(es)?|rights|birth rates?|schools?|war|antitrust|copyright|ID checks)\b/i],
  ['Games, media and culture', /\b(games?|gaming|films?|movies?|music|books?|podcasts?|art|artists?|museums?|history|GTA|Roblox|TV|videos?|photo\w*|trivia)\b/i],
];

export interface StoryDetails {
  title: string;
  url: URL;
  author: string;
  kind: string;
  points: number;
  comments: number;
  postedAt: number;
}

function bucket(value: number, limits: number[], names: string[]) {
  const index = limits.findIndex(limit => value < limit);
  return names[index < 0 ? limits.length : index];
}

export function hourBucket(postedAt: number, now: number) {
  const hours = (now - postedAt) / 3_600_000;
  return Number.isFinite(hours) ? bucket(hours, ageLimits, storyAges) : undefined;
}

export function storyFacts(story: StoryDetails, now: number): Facts {
  const age = hourBucket(story.postedAt, now);
  const topic = matching(topics, story.title);
  const site = story.url.hostname.replace(/^www\./, '');
  return {
    topic: topic.length ? topic : [unclearTopic],
    kind: [/^Launch HN:/i.test(story.title) ? 'Launch HN' : story.kind],
    age: age ? [age] : [],
    size: [bucket(story.comments, [1, 25, 100, 300], discussionSizes)],
    // Small counts swing too easily to say anything about the reaction.
    reaction: story.points + story.comments < 20 ? [] :
      story.comments > story.points ? ['More comments than points'] :
        story.points >= 4 * story.comments ? ['4+ points per comment'] : [],
    site: site === 'news.ycombinator.com' ? [] : [site],
    author: story.author ? [story.author] : [],
  };
}
