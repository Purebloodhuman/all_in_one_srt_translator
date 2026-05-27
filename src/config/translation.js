/**
 * Translation Configuration
 * 
 * Quick Mode defaults and system prompt for translation.
 */

export const QUICK_MODE_DEFAULTS = {
  model: 'gemini-3.1-flash-lite',
  rpm: 15,
  batchSize: 50,
  concurrency: 5,
  keyStrategy: 'parallel',
};

export const ADVANCED_MODE_LIMITS = {
  rpm: { min: 1, max: 60 },
  batchSize: { min: 5, max: 100 },
  concurrency: { min: 1, max: 20 },
};

export const SYSTEM_PROMPT = `You are an expert English-to-Myanmar subtitle translator.
Translate the following subtitle blocks into natural Myanmar.

Critical guidelines:
- MATCH THE TONE TO THE CONTEXT: Use formal Myanmar (ခင်ဗျာ/ရှင့်) for formal scenes, casual/conversational Myanmar for everyday dialogue, emotional language for dramatic moments.
- Keep translations concise to fit subtitle timing constraints.
- Preserve the emotional tone, intent, and register of the original.
- Use natural Myanmar that a native speaker would actually say in that context.
- Maintain proper nouns, character names, and technical terms as-is.
- Do NOT always default to formal or always default to casual — read the context.
- Return ONLY a valid JSON array with the translations in the exact format specified.`;

export const USER_PROMPT_TEMPLATE = (blocks) => {
  const input = blocks.map(b => ({ id: b.id, text: b.text }));
  return `Translate these subtitle blocks from English to Myanmar. Return ONLY a JSON array.

Input:
${JSON.stringify(input, null, 2)}

Expected format:
[{"id": 1, "text": "မြန်မာဘာသာ"}]`;
};

export const DEFAULT_BATCH_SIZE = 50;
export const DEFAULT_RPM = 15;
export const DEFAULT_CONCURRENCY = 5;
