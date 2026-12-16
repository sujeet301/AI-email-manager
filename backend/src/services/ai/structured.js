import { complete } from './provider.js';
import { ApiError } from '../../utils/ApiError.js';

const stripFences = (t) => t.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();

// Calls the model and validates its JSON with a zod schema. One repair retry, then a clean 502.
export async function runStructured({ system, user, schema, maxTokens, provider }) {
  let prompt = user;
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await complete({ system, user: prompt, maxTokens, provider });
    try {
      return { data: schema.parse(JSON.parse(stripFences(res.text))), provider: res.provider };
    } catch {
      prompt = `${user}\n\nYour previous reply was not valid JSON for the required schema. Reply with only the JSON object.`;
    }
  }
  throw new ApiError(502, 'AI returned an invalid response');
}
