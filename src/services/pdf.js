import * as pdfjsLib from 'pdfjs-dist';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

/**
 * Extracts text page-by-page from a PDF File using pdfjs-dist.
 * Supports large multi-page PDFs without reading raw binary bytes.
 */
export async function extractTextFromPDF(file, onProgress) {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;
  const totalPages = pdf.numPages;
  const pages = [];

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    if (onProgress) {
      onProgress(`Extracting text (page ${pageNum} of ${totalPages})...`);
    }
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();
    const pageText = textContent.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (pageText) {
      pages.push(`[Page ${pageNum}]\n${pageText}`);
    }
  }

  const fullText = pages.join('\n\n').trim();
  if (!fullText) {
    throw new Error(
      'No readable text found in this PDF. It may be a scanned image-only PDF.'
    );
  }

  return { text: fullText, numPages: totalPages };
}
