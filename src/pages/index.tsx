import React, { useState, useCallback } from 'react';
import { PDFUpload } from '../components/PDFUpload';
import { MarkdownDisplay } from '../components/MarkdownDisplay';
import { extractTextFromPDF, convertPDFToStructuredText, convertToMarkdown } from '../lib/pdf-utils';
import { FileText, Zap } from 'lucide-react';

export default function Home() {
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string>('');
  const [markdown, setMarkdown] = useState<string>('');
  const [fileName, setFileName] = useState<string>('');

  const handleFileSelect = useCallback(async (file: File) => {
    setError('');
    setIsProcessing(true);
    setFileName(file.name);

    try {
      // Extract text from PDF
      const pdfContent = await extractTextFromPDF(file);
      
      // Convert to structured text
      const structuredText = convertPDFToStructuredText(pdfContent);
      
      // Convert to Markdown
      const markdownText = convertToMarkdown(structuredText);
      
      setMarkdown(markdownText);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An unexpected error occurred';
      setError(errorMessage);
      setMarkdown('');
    } finally {
      setIsProcessing(false);
    }
  }, []);

  const handleReset = useCallback(() => {
    setMarkdown('');
    setError('');
    setFileName('');
  }, []);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-3">
              <div className="flex items-center space-x-2">
                <FileText className="w-8 h-8 text-blue-600" />
                <Zap className="w-6 h-6 text-yellow-500" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">
                  PDF to Markdown Converter
                </h1>
                <p className="text-sm text-gray-500">
                  Convert your PDF documents to Markdown format instantly
                </p>
              </div>
            </div>
            {markdown && (
              <button
                onClick={handleReset}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
              >
                New Conversion
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="space-y-8">
          {/* Instructions */}
          {!markdown && !isProcessing && (
            <div className="text-center">
              <div className="max-w-2xl mx-auto">
                <h2 className="text-2xl font-bold text-gray-900 mb-4">
                  Transform PDFs into Clean Markdown
                </h2>
                <p className="text-gray-600 mb-8">
                  Upload any PDF document and get instant conversion to Markdown format. 
                  Perfect for documentation, note-taking, and content migration.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
                  <div className="bg-white p-6 rounded-lg shadow-sm border">
                    <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
                      <FileText className="w-5 h-5 text-blue-600" />
                    </div>
                    <h3 className="font-semibold text-gray-900 mb-2">Upload PDF</h3>
                    <p className="text-gray-600 text-sm">
                      Drag and drop or click to select your PDF file. All processing happens locally in your browser.
                    </p>
                  </div>
                  <div className="bg-white p-6 rounded-lg shadow-sm border">
                    <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center mb-4">
                      <Zap className="w-5 h-5 text-green-600" />
                    </div>
                    <h3 className="font-semibold text-gray-900 mb-2">Auto Convert</h3>
                    <p className="text-gray-600 text-sm">
                      Our AI automatically extracts text and converts it to properly formatted Markdown.
                    </p>
                  </div>
                  <div className="bg-white p-6 rounded-lg shadow-sm border">
                    <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center mb-4">
                      <svg className="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                    </div>
                    <h3 className="font-semibold text-gray-900 mb-2">Download</h3>
                    <p className="text-gray-600 text-sm">
                      Preview, copy, or download your converted Markdown file ready for any platform.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Upload Section */}
          <div className={markdown ? 'hidden' : 'block'}>
            <PDFUpload
              onFileSelect={handleFileSelect}
              isProcessing={isProcessing}
              error={error}
            />
          </div>

          {/* Results Section */}
          {markdown && (
            <MarkdownDisplay
              markdown={markdown}
              title={fileName ? `${fileName.replace('.pdf', '')}.md` : 'Converted Markdown'}
            />
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center text-gray-500">
            <p className="text-sm">
              Powered by{' '}
              <a href="https://mozilla.github.io/pdf.js/" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                Mozilla PDF.js
              </a>
              {' '}• All processing happens locally in your browser • No data is sent to servers
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
