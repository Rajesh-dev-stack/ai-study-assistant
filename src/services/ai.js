const DEFAULT_MODEL = 'qwen/qwen3.8-27b';
const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const SINGLE_PASS_LIMIT = 6000;
const CHUNK_SIZE = 5000;
const CHUNK_OVERLAP = 250;
const DEFAULT_MAX_TOKENS = 500;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Sends a prompt (and optional conversation messages) to Groq AI.
 * Retries automatically on 429 rate-limit responses for large multi-chunk PDFs.
 */
export async function askAI(prompt, options = {}) {
  const {
    systemPrompt = 'You are a helpful academic study assistant. Provide clear, accurate, and well-structured responses based on the uploaded document.',
    messages = [],
    model = DEFAULT_MODEL,
    maxTokens = DEFAULT_MAX_TOKENS,
    retries = 3,
  } = options;

  const payloadMessages = [
    { role: 'system', content: systemPrompt },
    ...messages,
    { role: 'user', content: prompt },
  ];

  const clientApiKey = import.meta.env.VITE_GROQ_API_KEY;

  for (let attempt = 0; attempt <= retries; attempt++) {
    if (clientApiKey && clientApiKey !== 'your_groq_api_key_here') {
      const response = await fetch(GROQ_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${clientApiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: payloadMessages,
          temperature: 0.4,
          max_tokens: maxTokens,
        }),
      });

      if (response.status === 429 && attempt < retries) {
        await sleep(5000 * (attempt + 1));
        continue;
      }

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData?.error?.message || `Groq API error (${response.status})`);
      }

      const data = await response.json();
      return data.choices?.[0]?.message?.content?.trim() || 'No response generated.';
    }

    const response = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: payloadMessages,
        max_tokens: maxTokens,
      }),
    });

    if (response.status === 429 && attempt < retries) {
      await sleep(5000 * (attempt + 1));
      continue;
    }

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(
        errorData?.error ||
          'Groq API key is not configured. Add VITE_GROQ_API_KEY to .env.local or GROQ_API_KEY in Vercel environment variables.'
      );
    }

    const data = await response.json();
    return data.content || 'No response generated.';
  }
}

/**
 * Splits large text into manageable chunks along page/paragraph boundaries.
 */
export function chunkText(text, maxChunkSize = CHUNK_SIZE, overlap = CHUNK_OVERLAP) {
  if (text.length <= maxChunkSize) return [text];

  const chunks = [];
  let start = 0;

  while (start < text.length) {
    let end = Math.min(start + maxChunkSize, text.length);

    if (end < text.length) {
      const lastBreak = Math.max(
        text.lastIndexOf('\n\n', end),
        text.lastIndexOf('. ', end)
      );
      if (lastBreak > start + maxChunkSize * 0.6) {
        end = lastBreak + 1;
      }
    }

    chunks.push(text.slice(start, end).trim());
    if (end >= text.length) break;
    start = Math.max(0, end - overlap);
  }

  return chunks;
}

/**
 * Summarizes any size PDF text using single-pass for small docs
 * and map-reduce chunked summarization for large PDFs.
 */
export async function summarizeDocument(fileName, text, onProgress) {
  if (text.length <= SINGLE_PASS_LIMIT) {
    if (onProgress) onProgress('Generating summary...');
    const prompt = `This is a study document named "${fileName}". Generate a clear academic summary in simple bullet points with key concepts and important points.\n\nDocument content:\n${text}`;
    return askAI(prompt, { maxTokens: 650 });
  }

  const chunks = chunkText(text);
  const partialSummaries = [];

  for (let i = 0; i < chunks.length; i++) {
    if (onProgress) {
      onProgress(`Summarizing section ${i + 1} of ${chunks.length}...`);
    }
    const chunkPrompt = `Summarize section ${i + 1} of ${chunks.length} from "${fileName}" in 3-5 concise bullet points:\n\n${chunks[i]}`;
    const partial = await askAI(chunkPrompt, { maxTokens: 300 });
    partialSummaries.push(`Section ${i + 1}:\n${partial}`);

    // Pace requests to stay under Groq's 1000 OTPM free-tier limit
    if (i < chunks.length - 1) {
      await sleep(1500);
    }
  }

  if (onProgress) {
    onProgress('Combining sections into final summary...');
  }

  const combinedText = partialSummaries.join('\n\n').slice(0, SINGLE_PASS_LIMIT);
  const finalPrompt = `Combine these section summaries of "${fileName}" into one cohesive academic summary in clear bullet points:\n\n${combinedText}`;
  return askAI(finalPrompt, { maxTokens: 650 });
}

/**
 * Picks the most relevant chunks from a large document for a user question.
 */
export function selectRelevantChunks(text, query, maxChars = SINGLE_PASS_LIMIT) {
  if (text.length <= maxChars) return text;

  const chunks = chunkText(text, 4000, 200);
  const keywords = query
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);

  const scored = chunks.map((chunk, index) => {
    const lower = chunk.toLowerCase();
    let score = 0;
    for (const kw of keywords) {
      if (lower.includes(kw)) score += 1;
    }
    return { chunk, index, score };
  });

  scored.sort((a, b) => b.score - a.score || a.index - b.index);

  const selected = [];
  let total = 0;
  for (const item of scored) {
    if (total + item.chunk.length > maxChars && selected.length > 0) break;
    selected.push(item);
    total += item.chunk.length;
  }

  // Restore original document order
  selected.sort((a, b) => a.index - b.index);
  return selected.map((s) => s.chunk).join('\n\n---\n\n');
}
