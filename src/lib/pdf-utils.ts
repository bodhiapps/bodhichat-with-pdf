/* eslint-disable @typescript-eslint/no-explicit-any */

// Client-side PDF.js loading
let pdfjsPromise: Promise<any> | null = null;

const loadPdfJs = (): Promise<any> => {
  if (pdfjsPromise) {
    return pdfjsPromise;
  }

  pdfjsPromise = new Promise((resolve, reject) => {
    if (typeof window === 'undefined') {
      reject(new Error('PDF.js can only be used in the browser'));
      return;
    }

    // Check if PDF.js is already loaded
    if ((window as any).pdfjsLib) {
      resolve((window as any).pdfjsLib);
      return;
    }

    // Load PDF.js from CDN
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    
    script.onload = () => {
      const pdfjsLib = (window as any).pdfjsLib;
      if (pdfjsLib) {
        // Set up worker
        pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        resolve(pdfjsLib);
      } else {
        reject(new Error('PDF.js failed to initialize'));
      }
    };

    script.onerror = () => {
      reject(new Error('Failed to load PDF.js from CDN'));
    };

    document.head.appendChild(script);
  });

  return pdfjsPromise;
};

export interface PDFTextItem {
  str: string;
  dir: string;
  width: number;
  height: number;
  transform: number[];
  fontName?: string;
}

export interface PDFPage {
  pageNumber: number;
  text: string;
  textItems: PDFTextItem[];
}

export interface PDFContent {
  pages: PDFPage[];
  metadata: {
    title?: string;
    author?: string;
    subject?: string;
    creator?: string;
    producer?: string;
    creationDate?: Date;
    modificationDate?: Date;
    numPages: number;
  };
}

/**
 * Extract text content from a PDF file
 */
export async function extractTextFromPDF(file: File): Promise<PDFContent> {
  try {
    // Load PDF.js
    const pdfjs = await loadPdfJs();
    if (!pdfjs) {
      throw new Error('PDF.js could not be loaded');
    }

    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjs.getDocument({
      data: arrayBuffer,
      cMapUrl: '/cmaps/',
      cMapPacked: true,
    }).promise;

    const metadata = await pdf.getMetadata();
    const pages: PDFPage[] = [];

    // Extract text from each page
    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();
      
      const textItems = textContent.items
        .filter((item: any) => 'str' in item) // Filter out TextMarkedContent items
        .map((item: any) => ({
          str: item.str,
          dir: item.dir,
          width: item.width,
          height: item.height,
          transform: item.transform,
          fontName: item.fontName,
        }));

      // Combine text items into a single string for the page
      const pageText = textItems
        .map((item: any) => item.str)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();

      pages.push({
        pageNumber: pageNum,
        text: pageText,
        textItems,
      });
    }

    const info = metadata.info as any;
    return {
      pages,
      metadata: {
        title: info?.Title || undefined,
        author: info?.Author || undefined,
        subject: info?.Subject || undefined,
        creator: info?.Creator || undefined,
        producer: info?.Producer || undefined,
        creationDate: info?.CreationDate || undefined,
        modificationDate: info?.ModDate || undefined,
        numPages: pdf.numPages,
      },
    };
  } catch (error) {
    console.error('Error extracting text from PDF:', error);
    throw new Error('Failed to extract text from PDF. Please ensure the file is a valid PDF.');
  }
}

/**
 * Convert PDF content to structured text with basic formatting
 */
export function convertPDFToStructuredText(pdfContent: PDFContent): string {
  let structuredText = '';

  // Add document metadata if available
  if (pdfContent.metadata.title) {
    structuredText += `# ${pdfContent.metadata.title}\n\n`;
  }
  if (pdfContent.metadata.author) {
    structuredText += `**Author:** ${pdfContent.metadata.author}\n\n`;
  }
  if (pdfContent.metadata.subject) {
    structuredText += `**Subject:** ${pdfContent.metadata.subject}\n\n`;
  }

  // Process each page
  pdfContent.pages.forEach((page) => {
    if (pdfContent.pages.length > 1) {
      structuredText += `## Page ${page.pageNumber}\n\n`;
    }
    
    // Clean up and format the text
    const cleanText = cleanPDFText(page.text);
    if (cleanText) {
      structuredText += cleanText + '\n\n';
    }
  });

  return structuredText.trim();
}

/**
 * Clean and format extracted PDF text
 */
function cleanPDFText(text: string): string {
  return text
    // Remove excessive whitespace
    .replace(/\s+/g, ' ')
    // Remove page numbers and headers/footers (common patterns)
    .replace(/^\s*\d+\s*$/, '')
    // Clean up common PDF extraction artifacts
    .replace(/([a-z])([A-Z])/g, '$1 $2') // Add space between lowercase and uppercase
    .replace(/([.!?])([A-Z])/g, '$1 $2') // Add space after punctuation
    // Trim whitespace
    .trim();
}

/**
 * Convert structured text to Markdown format
 */
export function convertToMarkdown(structuredText: string): string {
  let markdown = structuredText;

  // Enhanced text processing for better Markdown formatting
  markdown = markdown
    // Convert headers (lines that are all caps and short)
    .replace(/^([A-Z\s]{2,30})$/gm, (match) => {
      const trimmed = match.trim();
      if (trimmed.length > 3 && trimmed.length < 50) {
        return `## ${trimmed}`;
      }
      return match;
    })
    // Convert bullet points
    .replace(/^[-•·]\s+/gm, '- ')
    // Convert numbered lists
    .replace(/^(\d+)\.?\s+/gm, '$1. ')
    // Ensure proper line breaks for paragraphs
    .replace(/\n{3,}/g, '\n\n')
    // Bold text (common patterns)
    .replace(/\b([A-Z][A-Z\s]+:)\s*/g, '**$1** ')
    // Clean up final formatting
    .trim();

  return markdown;
}