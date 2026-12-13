const DEFAULT_MODEL = 'qwen/qwen3.8-27b';
const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';

/**
 * Sends a prompt (and optional conversation messages) to Groq AI.
 * - Uses VITE_GROQ_API_KEY directly in local Vite dev if provided.
 * - Otherwise falls back to the /api/ai Vercel serverless endpoint (using GROQ_API_KEY).
 */
export async function askAI(prompt, options = {}) {
  const {
    systemPrompt = 'You are a helpful academic study assistant. Provide clear, accurate, and well-structured responses based on the uploaded document.',
    messages = [],
    model = DEFAULT_MODEL,
  } = options;

  const payloadMessages = [
    { role: 'system', content: systemPrompt },
    ...messages,
    { role: 'user', content: prompt },
  ];

  const clientApiKey = import.meta.env.VITE_GROQ_API_KEY;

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
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData?.error?.message || `Groq API error (${response.status})`);
    }

    const data = await response.json();
    return data.choices?.[0]?.message?.content?.trim() || 'No response generated.';
  }

  // Fallback to Vercel serverless function (/api/ai)
  const response = await fetch('/api/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      messages: payloadMessages,
    }),
  });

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
