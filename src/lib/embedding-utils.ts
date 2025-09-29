/**
 * Simple embedding utilities for converting text to vectors
 * In production, you'd want to use a more sophisticated embedding model
 * like OpenAI embeddings, Sentence Transformers, etc.
 */

/**
 * Simple hash-based embedding function
 * This creates a deterministic vector representation of text
 * Note: This is a simple implementation for demo purposes
 */
export function createSimpleEmbedding(text: string, dimensions: number = 384): Float32Array {
  const normalized = text.toLowerCase().replace(/[^\w\s]/g, '').trim();
  const words = normalized.split(/\s+/).filter(word => word.length > 0);
  
  const embedding = new Float32Array(dimensions);
  
  // Simple hash-based approach
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    let hash = 0;
    for (let j = 0; j < word.length; j++) {
      hash = ((hash << 5) - hash + word.charCodeAt(j)) & 0xffffffff;
    }
    
    // Distribute the hash across multiple dimensions
    const wordWeight = 1.0 / Math.sqrt(words.length);
    for (let dim = 0; dim < dimensions; dim++) {
      const dimHash = ((hash + dim * 7919) & 0xffffffff) / 0xffffffff;
      embedding[dim] += Math.sin(dimHash * Math.PI * 2) * wordWeight;
    }
  }
  
  // Normalize the embedding
  let norm = 0;
  for (let i = 0; i < dimensions; i++) {
    norm += embedding[i] * embedding[i];
  }
  norm = Math.sqrt(norm);
  
  if (norm > 0) {
    for (let i = 0; i < dimensions; i++) {
      embedding[i] /= norm;
    }
  }
  
  return embedding;
}

/**
 * Create embeddings for document chunks
 * Splits text into manageable chunks and creates embeddings for each
 */
export function createDocumentEmbeddings(
  text: string,
  chunkSize: number = 500,
  overlap: number = 50
): Array<{
  id: string;
  text: string;
  embedding: Float32Array;
}> {
  const chunks = splitTextIntoChunks(text, chunkSize, overlap);
  
  return chunks.map((chunk, index) => ({
    id: `chunk_${index}`,
    text: chunk,
    embedding: createSimpleEmbedding(chunk)
  }));
}

/**
 * Split text into overlapping chunks
 */
function splitTextIntoChunks(text: string, chunkSize: number, overlap: number): string[] {
  const words = text.split(/\s+/);
  const chunks: string[] = [];
  
  for (let i = 0; i < words.length; i += chunkSize - overlap) {
    const chunk = words.slice(i, i + chunkSize).join(' ');
    if (chunk.trim().length > 0) {
      chunks.push(chunk.trim());
    }
  }
  
  return chunks;
}

/**
 * Calculate cosine similarity between two embeddings
 */
export function cosineSimilarity(a: Float32Array, b: Float32Array): number {
  if (a.length !== b.length) {
    throw new Error('Embeddings must have the same dimensions');
  }
  
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  
  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  
  normA = Math.sqrt(normA);
  normB = Math.sqrt(normB);
  
  if (normA === 0 || normB === 0) {
    return 0;
  }
  
  return dotProduct / (normA * normB);
}