import React, { useState, useCallback } from 'react';
import { Search, FileText, Clock, Zap } from 'lucide-react';
import { SearchResult } from '../lib/vector-db';

interface VectorSearchProps {
  onSearch: (query: string) => Promise<SearchResult[]>;
  isSearching: boolean;
}

export const VectorSearch: React.FC<VectorSearchProps> = ({ 
  onSearch, 
  isSearching 
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [lastQuery, setLastQuery] = useState('');
  const [error, setError] = useState('');

  const handleSearch = useCallback(async (searchQuery: string) => {
    if (!searchQuery.trim()) {
      setResults([]);
      setLastQuery('');
      return;
    }

    try {
      setError('');
      const searchResults = await onSearch(searchQuery.trim());
      setResults(searchResults);
      setLastQuery(searchQuery.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed');
      setResults([]);
    }
  }, [onSearch]);

  const handleSubmit = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    handleSearch(query);
  }, [query, handleSearch]);

  const handleKeyPress = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSearch(query);
    }
  }, [query, handleSearch]);

  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
      {/* Search Header */}
      <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
        <h3 className="text-lg font-semibold text-gray-900 flex items-center space-x-2">
          <Search className="w-5 h-5" />
          <span>Vector Search</span>
        </h3>
        <p className="text-sm text-gray-600 mt-1">
          Search through all stored documents using semantic similarity
        </p>
      </div>

      {/* Search Input */}
      <div className="p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Enter your search query..."
              className="w-full px-4 py-3 pr-12 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              disabled={isSearching}
            />
            <button
              type="submit"
              disabled={isSearching || !query.trim()}
              className="absolute right-2 top-1/2 transform -translate-y-1/2 p-2 text-gray-400 hover:text-gray-600 disabled:opacity-50"
            >
              {isSearching ? (
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600"></div>
              ) : (
                <Search className="w-5 h-5" />
              )}
            </button>
          </div>

          {error && (
            <div className="text-red-600 text-sm">
              {error}
            </div>
          )}
        </form>

        {/* Search Results */}
        {lastQuery && (
          <div className="mt-6">
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-md font-medium text-gray-900">
                Results for "{lastQuery}"
              </h4>
              <span className="text-sm text-gray-500">
                {results.length} result{results.length !== 1 ? 's' : ''}
              </span>
            </div>

            {results.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <Search className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>No results found for your query.</p>
                <p className="text-sm mt-2">Try using different keywords or phrases.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {results.map((result, index) => (
                  <div
                    key={`${result.id}_${index}`}
                    className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50 transition-colors"
                  >
                    {/* Result Header */}
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center space-x-2">
                        <FileText className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
                        <h5 className="font-medium text-gray-900 truncate">
                          {result.fileName}
                        </h5>
                      </div>
                      <div className="flex items-center space-x-2 text-xs text-gray-500">
                        <Zap className="w-3 h-3" />
                        <span>{(result.similarity * 100).toFixed(0)}% match</span>
                      </div>
                    </div>

                    {/* Result Content */}
                    <div className="text-sm text-gray-700">
                      <p className="font-medium text-gray-800 mb-1">{result.title}</p>
                      <p className="line-clamp-3">{result.chunkText}</p>
                    </div>

                    {/* Result Footer */}
                    <div className="mt-3 flex items-center justify-between">
                      <div className="flex items-center space-x-2 text-xs text-gray-500">
                        <Clock className="w-3 h-3" />
                        <span>Chunk ID: {result.id}</span>
                      </div>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(result.chunkText);
                        }}
                        className="text-xs px-2 py-1 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                      >
                        Copy Text
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
