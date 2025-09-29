import React, { useState } from 'react';
import Renderer from 'marked-react';
import { Copy, Download, Eye, Code } from 'lucide-react';

interface MarkdownDisplayProps {
  markdown: string;
  title?: string;
}

export const MarkdownDisplay: React.FC<MarkdownDisplayProps> = ({ 
  markdown, 
  title = 'Converted Markdown' 
}) => {
  const [viewMode, setViewMode] = useState<'preview' | 'raw'>('preview');
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([markdown], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.toLowerCase().replace(/\s+/g, '-')}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (!markdown.trim()) {
    return (
      <div className="w-full max-w-4xl mx-auto p-8 text-center text-gray-500">
        <p>No content to display. Please upload and process a PDF file.</p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-4xl mx-auto">
      {/* Header with controls */}
      <div className="bg-white border border-gray-200 rounded-t-lg p-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-800">{title}</h2>
        <div className="flex items-center space-x-2">
          {/* View Mode Toggle */}
          <div className="flex rounded-md border border-gray-300 overflow-hidden">
            <button
              onClick={() => setViewMode('preview')}
              className={`px-3 py-1 text-sm flex items-center space-x-1 ${
                viewMode === 'preview'
                  ? 'bg-blue-500 text-white'
                  : 'bg-white text-gray-600 hover:bg-gray-50'
              }`}
            >
              <Eye className="w-3 h-3" />
              <span>Preview</span>
            </button>
            <button
              onClick={() => setViewMode('raw')}
              className={`px-3 py-1 text-sm flex items-center space-x-1 ${
                viewMode === 'raw'
                  ? 'bg-blue-500 text-white'
                  : 'bg-white text-gray-600 hover:bg-gray-50'
              }`}
            >
              <Code className="w-3 h-3" />
              <span>Raw</span>
            </button>
          </div>

          {/* Copy Button */}
          <button
            onClick={handleCopy}
            className="flex items-center space-x-1 px-3 py-1 text-sm text-gray-600 border border-gray-300 rounded-md hover:bg-gray-50"
          >
            <Copy className="w-3 h-3" />
            <span>{copied ? 'Copied!' : 'Copy'}</span>
          </button>

          {/* Download Button */}
          <button
            onClick={handleDownload}
            className="flex items-center space-x-1 px-3 py-1 text-sm text-white bg-blue-500 rounded-md hover:bg-blue-600"
          >
            <Download className="w-3 h-3" />
            <span>Download</span>
          </button>
        </div>
      </div>

      {/* Content Area */}
      <div className="bg-white border-x border-b border-gray-200 rounded-b-lg">
        {viewMode === 'preview' ? (
          <div className="prose prose-sm max-w-none p-6">
            <Renderer>{markdown}</Renderer>
          </div>
        ) : (
          <div className="p-6">
            <pre className="whitespace-pre-wrap text-sm text-gray-800 font-mono bg-gray-50 p-4 rounded border overflow-x-auto">
              {markdown}
            </pre>
          </div>
        )}
      </div>

      {/* Stats */}
      <div className="mt-4 text-sm text-gray-500 text-center">
        <span>{markdown.length.toLocaleString()} characters</span>
        <span className="mx-2">•</span>
        <span>{markdown.split('\n').length} lines</span>
        <span className="mx-2">•</span>
        <span>{markdown.split(/\s+/).filter(word => word.length > 0).length} words</span>
      </div>
    </div>
  );
};