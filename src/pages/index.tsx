import React, { useState, useCallback, useEffect } from 'react';
import { PDFUpload } from '../components/PDFUpload';
import { VectorSearch } from '../components/VectorSearch';
import { extractTextFromPDF, convertPDFToStructuredText, convertToMarkdown } from '../lib/pdf-utils';
import { VectorDatabase, SearchResult } from '../lib/vector-db';
import { FileText, Zap, Database, CheckCircle, Search as SearchIcon } from 'lucide-react';

interface StoredDocument {
  id: string;
  fileName: string;
  markdown: string;
  timestamp: number;
  characters: number;
  words: number;
}

export default function Home() {
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState<string>('');
  const [storedDocs, setStoredDocs] = useState<StoredDocument[]>([]);
  const [fileName, setFileName] = useState<string>('');
  const [vectorDB] = useState(() => new VectorDatabase());
  const [vectorStats, setVectorStats] = useState({ documentCount: 0, totalChunks: 0, indexVersion: 0 });

  // localStorage utilities
  const STORAGE_KEY = 'pdf-markdown-documents';

  const loadStoredDocs = useCallback(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch (error) {
      console.error('Error loading stored documents:', error);
      return [];
    }
  }, []);

  const saveDocToStorage = useCallback((doc: StoredDocument) => {
    try {
      const existing = loadStoredDocs();
      const updated = [doc, ...existing];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      setStoredDocs(updated);
      return true;
    } catch (error) {
      console.error('Error saving document:', error);
      return false;
    }
  }, [loadStoredDocs]);

  const clearStorage = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY);
      setStoredDocs([]);
      vectorDB.clear();
      setVectorStats({ documentCount: 0, totalChunks: 0, indexVersion: 0 });
      setSuccess('Storage and vector database cleared successfully!');
      setTimeout(() => setSuccess(''), 3000);
    } catch (error) {
      console.error('Error clearing storage:', error);
      setError('Failed to clear storage');
      setTimeout(() => setError(''), 3000);
    }
  }, [vectorDB]);

  // Vector search function
  const handleVectorSearch = useCallback(async (query: string): Promise<SearchResult[]> => {
    setIsSearching(true);
    try {
      const results = await vectorDB.search(query, 5);
      return results;
    } catch (error) {
      console.error('Vector search error:', error);
      throw error;
    } finally {
      setIsSearching(false);
    }
  }, [vectorDB]);

  // Load stored documents and rebuild vector database on component mount
  useEffect(() => {
    const loadData = async () => {
      const docs = loadStoredDocs();
      setStoredDocs(docs);
      
      // Rebuild vector database from stored documents
      try {
        for (const doc of docs) {
          await vectorDB.addDocument(
            doc.id,
            doc.fileName,
            doc.fileName.replace('.pdf', ''),
            doc.markdown
          );
        }
        setVectorStats(vectorDB.getStats());
      } catch (error) {
        console.error('Error rebuilding vector database:', error);
      }
    };
    
    loadData();
  }, [loadStoredDocs, vectorDB]);

  const handleFileSelect = useCallback(async (file: File) => {
    setError('');
    setSuccess('');
    setIsProcessing(true);
    setFileName(file.name);

    try {
      // Extract text from PDF
      const pdfContent = await extractTextFromPDF(file);
      
      // Convert to structured text
      const structuredText = convertPDFToStructuredText(pdfContent);
      
      // Convert to Markdown
      const markdownText = convertToMarkdown(structuredText);
      
      // Create document object
      const doc: StoredDocument = {
        id: Date.now().toString(),
        fileName: file.name,
        markdown: markdownText,
        timestamp: Date.now(),
        characters: markdownText.length,
        words: markdownText.split(/\s+/).filter(word => word.length > 0).length
      };
      
      // Save to localStorage
      const saved = saveDocToStorage(doc);
      
      if (saved) {
        // Also add to vector database
        try {
          await vectorDB.addDocument(
            doc.id,
            doc.fileName,
            doc.fileName.replace('.pdf', ''),
            markdownText
          );
          setVectorStats(vectorDB.getStats());
        } catch (vectorError) {
          console.error('Error adding to vector database:', vectorError);
          // Don't fail the whole operation if vector DB fails
        }
        
        setSuccess(`Successfully converted and saved "${file.name}" to local storage and vector database!`);
        setFileName('');
        setTimeout(() => setSuccess(''), 5000);
      } else {
        throw new Error('Failed to save document to local storage');
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An unexpected error occurred';
      setError(errorMessage);
      setTimeout(() => setError(''), 5000);
    } finally {
      setIsProcessing(false);
    }
  }, [saveDocToStorage]);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-3">
              <div className="flex items-center space-x-2">
                <FileText className="w-8 h-8 text-blue-600" />
                <Database className="w-6 h-6 text-green-500" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">
                  PDF to Markdown Converter
                </h1>
                <p className="text-sm text-gray-500">
                  Convert PDFs to Markdown and store locally
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <div className="text-right">
                <p className="text-sm font-medium text-gray-700">
                  {storedDocs.length} document{storedDocs.length !== 1 ? 's' : ''} stored
                </p>
                <p className="text-xs text-gray-500">
                  {storedDocs.reduce((total, doc) => total + doc.characters, 0).toLocaleString()} characters • {vectorStats.totalChunks} vectors
                </p>
              </div>
              {storedDocs.length > 0 && (
                <button
                  onClick={clearStorage}
                  className="px-4 py-2 text-sm font-medium text-red-600 bg-red-50 border border-red-200 rounded-md hover:bg-red-100"
                >
                  Clear Storage
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="space-y-8">
          {/* Success/Error Messages */}
          {success && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-center space-x-2">
              <CheckCircle className="w-5 h-5 text-green-500" />
              <p className="text-green-700">{success}</p>
            </div>
          )}

          {/* Instructions */}
          {!isProcessing && (
            <div className="text-center">
              <div className="max-w-2xl mx-auto">
                <h2 className="text-2xl font-bold text-gray-900 mb-4">
                  Convert PDFs and Store Locally
                </h2>
                <p className="text-gray-600 mb-8">
                  Upload PDF documents to convert them to Markdown format. All converted content is stored locally in your browser for easy access.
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
                      Text is automatically extracted and converted to properly formatted Markdown.
                    </p>
                  </div>
                  <div className="bg-white p-6 rounded-lg shadow-sm border">
                    <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center mb-4">
                      <Database className="w-5 h-5 text-purple-600" />
                    </div>
                    <h3 className="font-semibold text-gray-900 mb-2">Store Locally</h3>
                    <p className="text-gray-600 text-sm">
                      Converted Markdown is automatically saved to your browser's local storage.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Upload Section */}
          <PDFUpload
            onFileSelect={handleFileSelect}
            isProcessing={isProcessing}
            error={error}
          />

          {/* Stored Documents List */}
          {storedDocs.length > 0 && (
            <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
                <h3 className="text-lg font-semibold text-gray-900 flex items-center space-x-2">
                  <Database className="w-5 h-5" />
                  <span>Stored Documents ({storedDocs.length})</span>
                </h3>
                <p className="text-sm text-gray-600 mt-1">
                  All documents are stored locally in your browser
                </p>
              </div>
              <div className="divide-y divide-gray-200 max-h-96 overflow-y-auto">
                {storedDocs.map((doc) => (
                  <div key={doc.id} className="px-6 py-4 hover:bg-gray-50">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <h4 className="text-sm font-medium text-gray-900 truncate">
                          {doc.fileName}
                        </h4>
                        <div className="mt-1 flex items-center space-x-4 text-xs text-gray-500">
                          <span>{new Date(doc.timestamp).toLocaleString()}</span>
                          <span>{doc.characters.toLocaleString()} characters</span>
                          <span>{doc.words.toLocaleString()} words</span>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(doc.markdown);
                            setSuccess('Markdown copied to clipboard!');
                            setTimeout(() => setSuccess(''), 3000);
                          }}
                          className="text-xs px-2 py-1 text-blue-600 hover:bg-blue-50 rounded"
                        >
                          Copy
                        </button>
                        <button
                          onClick={() => {
                            const blob = new Blob([doc.markdown], { type: 'text/markdown' });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = `${doc.fileName.replace('.pdf', '')}.md`;
                            document.body.appendChild(a);
                            a.click();
                            document.body.removeChild(a);
                            URL.revokeObjectURL(url);
                          }}
                          className="text-xs px-2 py-1 text-green-600 hover:bg-green-50 rounded"
                        >
                          Download
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Vector Search Section */}
          {storedDocs.length > 0 && (
            <VectorSearch
              onSearch={handleVectorSearch}
              isSearching={isSearching}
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
              {' '}• All processing and storage happens locally • No data is sent to servers
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
