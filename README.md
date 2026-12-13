# AI PDF Summarizer

A React + Vite study assistant that extracts text from PDFs, generates structured summaries using Groq AI (`qwen/qwen3.8-27b`), and answers follow-up questions about the document.

## Features

- Client-side PDF text extraction with `pdfjs-dist` (supports large multi-page PDFs up to 50MB)
- Section-by-section chunked summarization for long documents
- Context-aware Q&A chat with optional browser voice input
- Light and dark mode toggle
- Copy, share, download, and regenerate summary actions
- Ready for Vercel deployment with serverless `/api/ai` support

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create a `.env.local` file in the project root:
   ```env
   VITE_GROQ_API_KEY=your_groq_api_key_here
   ```

3. Start the development server:
   ```bash
   npm run dev
   ```

## Build & Deployment

```bash
npm run build
```

For Vercel deployments, set `GROQ_API_KEY` in your Vercel project environment variables so requests are handled server-side through `api/ai.js`.
