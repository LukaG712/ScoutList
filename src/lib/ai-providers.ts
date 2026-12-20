export type AIProviderId =
  | "gemini"
  | "opencode"
  | "github-models"
  | "openrouter"
  | "groq"
  | "openai"
  | "anthropic"
  | "custom";

export interface AIProviderMeta {
  id: AIProviderId;
  name: string;
  description: string;
  defaultModel: string;
  freeTierNote: string;
  baseUrl?: string;
  requiresKey: boolean;
  presets: { label: string; model: string }[];
}

export const AI_PROVIDERS: AIProviderMeta[] = [
  {
    id: "github-models",
    name: "GitHub Models",
    description: "Free inference using your GitHub Personal Access Token.",
    defaultModel: "openai/gpt-4o-mini",
    freeTierNote: "Free with GitHub PAT",
    baseUrl: "https://models.github.ai/inference/chat/completions",
    requiresKey: true,
    presets: [
      { label: "GPT-4o mini (Free)", model: "openai/gpt-4o-mini" },
      { label: "GPT-4.1 mini (Free)", model: "openai/gpt-4.1-mini" },
      { label: "DeepSeek V3 (Free)", model: "deepseek/DeepSeek-V3-0324" },
    ],
  },
  {
    id: "opencode",
    name: "OpenCode Zen / Console",
    description: "Multi-model gateway from OpenCode (opencode.ai/zen).",
    defaultModel: "deepseek-v4.1-flash-free",
    freeTierNote: "Includes free models + PAYG",
    baseUrl: "https://opencode.ai/zen/v1/chat/completions",
    requiresKey: true,
    presets: [
      { label: "DeepSeek V4.1 Flash Free", model: "deepseek-v4.1-flash-free" },
      { label: "MiMo-V2.6-Flash Free", model: "mimo-v2.6-flash-free" },
      { label: "GPT-5.5", model: "gpt-5.5" },
    ],
  },
  {
    id: "gemini",
    name: "Google Gemini",
    description: "Gemini with live Google Search grounding.",
    defaultModel: "gemini-2.5-flash",
    freeTierNote: "Free tier via AI Studio",
    requiresKey: true,
    presets: [
      { label: "Gemini 2.5 Flash (Free tier)", model: "gemini-2.5-flash" },
      { label: "Gemini 2.5 Pro", model: "gemini-2.5-pro" },
    ],
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    description: "Access 200+ models including :free community endpoints.",
    defaultModel: "google/gemini-2.0-flash-exp:free",
    freeTierNote: "Free :free models available",
    baseUrl: "https://openrouter.ai/api/v1/chat/completions",
    requiresKey: true,
    presets: [
      { label: "Gemini 2.0 Flash (:free)", model: "google/gemini-2.0-flash-exp:free" },
      { label: "DeepSeek V3 (:free)", model: "deepseek/deepseek-chat-v3-0324:free" },
      { label: "Llama 3.3 70B (:free)", model: "meta-llama/llama-3.3-70b-instruct:free" },
    ],
  },
  {
    id: "groq",
    name: "Groq",
    description: "Ultra-fast inference with generous free rate limits.",
    defaultModel: "llama-3.3-70b-versatile",
    freeTierNote: "Free tier available",
    baseUrl: "https://api.groq.com/openai/v1/chat/completions",
    requiresKey: true,
    presets: [
      { label: "Llama 3.3 70B (Free tier)", model: "llama-3.3-70b-versatile" },
      { label: "Llama 3.1 8B Instant", model: "llama-3.1-8b-instant" },
    ],
  },
  {
    id: "openai",
    name: "OpenAI",
    description: "Direct OpenAI Chat Completions API.",
    defaultModel: "gpt-4o-mini",
    freeTierNote: "Paid API key",
    baseUrl: "https://api.openai.com/v1/chat/completions",
    requiresKey: true,
    presets: [
      { label: "GPT-4o mini", model: "gpt-4o-mini" },
      { label: "GPT-4.1", model: "gpt-4.1" },
    ],
  },
  {
    id: "anthropic",
    name: "Anthropic Claude",
    description: "Direct Anthropic Messages API.",
    defaultModel: "claude-sonnet-4-20250514",
    freeTierNote: "Paid API key",
    baseUrl: "https://api.anthropic.com/v1/messages",
    requiresKey: true,
    presets: [
      { label: "Claude Sonnet 4", model: "claude-sonnet-4-20250514" },
      { label: "Claude 3.5 Haiku", model: "claude-3-5-haiku-latest" },
    ],
  },
  {
    id: "custom",
    name: "Custom / Ollama",
    description: "Any OpenAI-compatible endpoint (Ollama, LM Studio, vLLM).",
    defaultModel: "llama3.2",
    freeTierNote: "100% Free (local/self-hosted)",
    baseUrl: "http://localhost:11434/v1/chat/completions",
    requiresKey: false,
    presets: [{ label: "Llama 3.2 (Ollama)", model: "llama3.2" }],
  },
];

export interface ScoutSettings {
  provider: AIProviderId;
  model: string;
  apiKeys: Partial<Record<AIProviderId, string>>;
  customBaseUrl: string;
  githubToken: string;
  githubRepo: string;
  githubBranch: string;
  githubPath: string;
}

export const DEFAULT_SETTINGS: ScoutSettings = {
  provider: "github-models",
  model: "openai/gpt-4o-mini",
  apiKeys: {},
  customBaseUrl: "http://localhost:11434/v1/chat/completions",
  githubToken: "",
  githubRepo: "",
  githubBranch: "main",
  githubPath: "wishlist.md",
};
