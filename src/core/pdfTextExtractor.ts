import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

interface TextItemLike {
  str: string;
  transform: number[];
}

function groupTextItemsIntoLines(items: readonly TextItemLike[]): string[] {
  interface PlacedToken {
    x: number;
    y: number;
    text: string;
  }

  const tokens: PlacedToken[] = [];
  for (const item of items) {
    const normalized = item.str.replace(/[\u00A0\u202F]/g, ' ').trim();
    if (!normalized) continue;
    const x = item.transform?.[4] ?? 0;
    const y = item.transform?.[5] ?? 0;
    tokens.push({ x, y, text: normalized });
  }

  tokens.sort((a, b) => {
    const yDiff = b.y - a.y;
    if (Math.abs(yDiff) > 2.5) return yDiff;
    return a.x - b.x;
  });

  const rows: { y: number; tokens: PlacedToken[] }[] = [];
  for (const token of tokens) {
    const currentRow = rows[rows.length - 1];
    if (currentRow && Math.abs(currentRow.y - token.y) <= 2.5) {
      currentRow.tokens.push(token);
    } else {
      rows.push({ y: token.y, tokens: [token] });
    }
  }

  return rows
    .map((row) => {
      row.tokens.sort((a, b) => a.x - b.x);
      return row.tokens
        .map((t) => t.text)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
    })
    .filter((line) => line.length > 0);
}

/**
 * Extracts visual lines per page from a PDF ArrayBuffer using a lazy-loaded pdfjs-dist worker.
 */
export async function extractPdfPagesText(buffer: ArrayBuffer): Promise<string[][]> {
  const pdfjs = await import('pdfjs-dist');
  if (typeof window !== 'undefined' && pdfjs.GlobalWorkerOptions) {
    pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  }

  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(buffer),
  });

  const pdf = await loadingTask.promise;
  try {
    const pages: string[][] = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const items: TextItemLike[] = [];
      for (const item of content.items) {
        if ('str' in item && 'transform' in item) {
          items.push({ str: item.str, transform: item.transform });
        }
      }
      pages.push(groupTextItemsIntoLines(items));
    }
    return pages;
  } finally {
    await pdf.cleanup();
    await loadingTask.destroy();
  }
}
