import { Voy } from 'voy-search';
import { createDocumentEmbeddings, createSimpleEmbedding } from './embedding-utils';

export interface VectorDocument {
  id: string;
  fileName: string;
  title: string;
  content: string;
  chunks: Array<{
    id: string;
    text: string;
    embedding: Float32Array;
  }>;
  timestamp: number;
}

export interface SearchResult {
  id: string;
  fileName: string;
  title: string;
  chunkText: string;
  similarity: number;
}

export class VectorDatabase {
  private voy: Voy;
  private documents: Map<string, VectorDocument> = new Map();
  private indexVersion = 0;

  constructor() {
    // Initialize Voy without parameters - the WASM version might have different constructor
    this.voy = new Voy();
  }

  /**
   * Add a document to the vector database
   */
  async addDocument(
    id: string,
    fileName: string,
    title: string,
    markdownContent: string
  ): Promise<void> {
    try {
      // Create embeddings for the document chunks
      const chunks = createDocumentEmbeddings(markdownContent, 500, 50);
      
      // Prepare resources for Voy - it expects a specific format
      const resources = {
        embeddings: chunks.map((chunk, index) => ({
          id: `${id}_chunk_${index}`,
          title: `${title} - Chunk ${index + 1}`,
          url: `doc://${fileName}#chunk_${index}`,
          embeddings: Array.from(chunk.embedding)
        }))
      };

      // Add to Voy index
      this.voy.add(resources);
      
      // Store document metadata
      const document: VectorDocument = {
        id,
        fileName,
        title,
        content: markdownContent,
        chunks,
        timestamp: Date.now()
      };
      
      this.documents.set(id, document);
      this.indexVersion++;
      
      console.log(`Added document ${fileName} with ${chunks.length} chunks to vector database`);
    } catch (error) {
      console.error('Error adding document to vector database:', error);
      throw error;
    }
  }

  /**
   * Search for similar documents/chunks
   */
  async search(query: string, topK: number = 5): Promise<SearchResult[]> {
    try {
      if (this.documents.size === 0) {
        return [];
      }

      // Create embedding for the search query
      const queryEmbedding = createSimpleEmbedding(query);
      
      // Search using Voy
      const searchResults = this.voy.search(queryEmbedding, topK);
      
      // Map results back to our document structure
      const results: SearchResult[] = [];
      
      for (const result of searchResults.neighbors) {
        // Extract document ID and chunk index from the result ID
        const [docId, , chunkIndex] = result.id.split('_');
        const document = this.documents.get(docId);
        
        if (document && chunkIndex !== undefined) {
          const chunkIdx = parseInt(chunkIndex);
          const chunk = document.chunks[chunkIdx];
          
          if (chunk) {
            results.push({
              id: result.id,
              fileName: document.fileName,
              title: document.title,
              chunkText: chunk.text,
              similarity: 0.8 // Voy doesn't return similarity scores in this version
            });
          }
        }
      }
      
      return results;
    } catch (error) {
      console.error('Error searching vector database:', error);
      throw error;
    }
  }

  /**
   * Get all documents in the database
   */
  getAllDocuments(): VectorDocument[] {
    return Array.from(this.documents.values());
  }

  /**
   * Get a specific document by ID
   */
  getDocument(id: string): VectorDocument | undefined {
    return this.documents.get(id);
  }

  /**
   * Remove a document from the database
   */
  removeDocument(id: string): boolean {
    const document = this.documents.get(id);
    if (!document) {
      return false;
    }

    // Remove from Voy index (this is a limitation - Voy doesn't have a direct remove method)
    // We'd need to rebuild the index without this document
    this.rebuildIndexExcluding(id);
    
    this.documents.delete(id);
    return true;
  }

  /**
   * Clear all documents
   */
  clear(): void {
    this.voy = new Voy();
    this.documents.clear();
    this.indexVersion = 0;
  }

  /**
   * Get database statistics
   */
  getStats(): {
    documentCount: number;
    totalChunks: number;
    indexVersion: number;
  } {
    const totalChunks = Array.from(this.documents.values())
      .reduce((sum, doc) => sum + doc.chunks.length, 0);
    
    return {
      documentCount: this.documents.size,
      totalChunks,
      indexVersion: this.indexVersion
    };
  }

  /**
   * Rebuild index excluding a specific document
   * This is a workaround for Voy not having a direct remove method
   */
  private rebuildIndexExcluding(excludeId: string): void {
    const newVoy = new Voy();

    // Add all documents except the excluded one
    for (const [docId, document] of this.documents) {
      if (docId !== excludeId) {
        const resources = {
          embeddings: document.chunks.map((chunk, index) => ({
            id: `${docId}_chunk_${index}`,
            title: `${document.title} - Chunk ${index + 1}`,
            url: `doc://${document.fileName}#chunk_${index}`,
            embeddings: Array.from(chunk.embedding)
          }))
        };
        
        newVoy.add(resources);
      }
    }

    this.voy = newVoy;
    this.indexVersion++;
  }

  /**
   * Export the vector database for persistence
   */
  export(): string {
    const exportData = {
      documents: Array.from(this.documents.entries()).map(([id, doc]) => ({
        id,
        fileName: doc.fileName,
        title: doc.title,
        content: doc.content,
        timestamp: doc.timestamp,
        // Note: We don't export embeddings as they can be regenerated
      })),
      indexVersion: this.indexVersion
    };
    
    return JSON.stringify(exportData);
  }

  /**
   * Import and rebuild the vector database
   */
  async import(exportedData: string): Promise<void> {
    try {
      const data = JSON.parse(exportedData);
      
      this.clear();
      
      // Rebuild documents and index
      for (const docData of data.documents) {
        await this.addDocument(
          docData.id,
          docData.fileName,
          docData.title,
          docData.content
        );
      }
      
      console.log(`Imported ${data.documents.length} documents to vector database`);
    } catch (error) {
      console.error('Error importing vector database:', error);
      throw error;
    }
  }
}