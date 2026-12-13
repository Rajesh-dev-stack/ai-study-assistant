import Groq from 'groq-sdk';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      error: 'GROQ_API_KEY environment variable is not configured on the server.',
    });
  }

  try {
    const { messages, model = 'qwen/qwen3.8-27b', max_tokens = 500 } = req.body || {};

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'Messages array is required.' });
    }

    const groq = new Groq({ apiKey });
    const completion = await groq.chat.completions.create({
      model,
      messages,
      temperature: 0.4,
      max_tokens,
    });

    const content = completion.choices?.[0]?.message?.content?.trim() || '';
    return res.status(200).json({ content });
  } catch (error) {
    console.error('Groq API error:', error);
    return res.status(500).json({
      error: error?.message || 'Failed to generate AI response.',
    });
  }
}
