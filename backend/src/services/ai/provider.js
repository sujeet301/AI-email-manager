import { GoogleGenerativeAI } from '@google/generative-ai';
import OpenAI from 'openai';
import { env } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';
import { logger } from '../../utils/logger.js';

let gemini, openai;

// Centralised provider selection: user preference -> env default -> whichever key is configured.
export function resolveProvider(preferred) {
  const want = preferred || env.AI_PROVIDER;
  if (want === 'gemini' && env.GEMINI_API_KEY) return 'gemini';
  if (want === 'openai' && env.OPENAI_API_KEY) return 'openai';
  if (env.GEMINI_API_KEY) return 'gemini';
  if (env.OPENAI_API_KEY) return 'openai';
  throw new ApiError(503, 'No AI provider is configured (set GEMINI_API_KEY or OPENAI_API_KEY)');
}

export async function complete({ system, user, json = true, maxTokens = env.AI_MAX_OUTPUT_TOKENS, provider }) {
  const p = resolveProvider(provider);
  try {
    if (p === 'gemini') {
      gemini ||= new GoogleGenerativeAI(env.GEMINI_API_KEY);
      const model = gemini.getGenerativeModel({
        model: env.GEMINI_MODEL, systemInstruction: system,
        generationConfig: { maxOutputTokens: maxTokens, temperature: 0.2, responseMimeType: json ? 'application/json' : 'text/plain' },
      });
      const res = await model.generateContent(user);
      return { text: res.response.text(), provider: p };
    }
    openai ||= new OpenAI({ apiKey: env.OPENAI_API_KEY });
    const res = await openai.chat.completions.create({
      model: env.OPENAI_MODEL, max_tokens: maxTokens, temperature: 0.2,
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
      ...(json && { response_format: { type: 'json_object' } }),
    });
    return { text: res.choices[0]?.message?.content || '', provider: p };
  } catch (err) {
    if (err instanceof ApiError) throw err;
    logger.warn({ provider: p, msg: err?.message }, 'AI provider call failed');
    throw new ApiError(502, 'AI provider request failed');
  }
}
