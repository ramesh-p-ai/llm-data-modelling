/**
 * API Service Layer for LLM Data Modeling Tool
 * Handles all communication with the FastAPI backend
 */

import { AppState, DataFile, TableProfile, Entity, Relationship, TransformationMapping, LLMPrompt } from '../types';

const API_BASE_URL = 'http://localhost:8000';

class ApiService {
  private baseUrl: string;

  constructor(baseUrl: string = API_BASE_URL) {
    this.baseUrl = baseUrl;
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    
    try {
      const response = await fetch(url, {
        headers: {
          'Content-Type': 'application/json',
          ...options.headers,
        },
        ...options,
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error(`API request failed: ${endpoint}`, error);
      throw error;
    }
  }

  // Health check
  async healthCheck(): Promise<{ status: string; services: Record<string, string> }> {
    return this.request('/api/health');
  }

  // File upload and processing
  async uploadFile(file: File): Promise<{
    success: boolean;
    filename: string;
    format: string;
    data: any;
    metadata: any;
    row_count: number;
    column_count: number;
    error?: string;
  }> {
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch(`${this.baseUrl}/api/upload`, {
        method: 'POST',
        body: formData,
      });

      return await response.json();
    } catch (error) {
      console.error('File upload failed:', error);
      throw error;
    }
  }

  // Data profiling
  async profileData(data: { 
    data: any[]; 
    table_name: string; 
  }): Promise<TableProfile> {
    return this.request('/api/profile', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // Schema inference
  async inferSchema(profiles: TableProfile[]): Promise<{
    entities: Entity[];
    relationships: Relationship[];
  }> {
    return this.request('/api/infer-schema', {
      method: 'POST',
      body: JSON.stringify(profiles),
    });
  }

  // Schema validation
  async validateSchema(entities: Entity[], relationships: Relationship[]): Promise<{
    is_valid: boolean;
    errors: string[];
    warnings: string[];
    suggestions: string[];
    score: number;
  }> {
    return this.request('/api/validate-schema', {
      method: 'POST',
      body: JSON.stringify({ entities, relationships }),
    });
  }

  // LLM analysis
  async analyzeLLM(request: {
    prompt: string;
    context?: string;
    entities?: Entity[];
    relationships?: Relationship[];
  }): Promise<{ response: string }> {
    return this.request('/api/llm/analyze', {
      method: 'POST',
      body: JSON.stringify(request),
    });
  }

  // Transformation preview
  async previewTransformation(request: {
    mappings: TransformationMapping[];
    source_data: Record<string, any>;
    preview_rows?: number;
  }): Promise<{
    success: boolean;
    preview_data?: any[];
    total_rows?: number;
    transformed_columns?: string[];
    error?: string;
  }> {
    return this.request('/api/transform/preview', {
      method: 'POST',
      body: JSON.stringify(request),
    });
  }

  // Schema export
  async exportSchema(
    format: string,
    entities: Entity[],
    relationships: Relationship[]
  ): Promise<{ content: string }> {
    return this.request(`/api/export/schema`, {
      method: 'POST',
      body: JSON.stringify({ format, entities, relationships }),
    });
  }

  // Batch file processing
  async processMultipleFiles(files: File[]): Promise<{
    success: boolean;
    results: any[];
    errors: string[];
  }> {
    const results = [];
    const errors = [];

    for (const file of files) {
      try {
        const result = await this.uploadFile(file);
        results.push(result);
      } catch (error) {
        errors.push(`${file.name}: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    return {
      success: errors.length === 0,
      results,
      errors,
    };
  }

  // Get suggestions from LLM for specific tasks
  async getSuggestions(type: 'normalization' | 'denormalization' | 'foreign_keys' | 'quality' | 'performance' | 'etl', context: any): Promise<{ response: string }> {
    const prompts = {
      normalization: 'Analyze this schema and provide normalization recommendations to achieve 3NF.',
      denormalization: 'Suggest denormalization opportunities to improve query performance while maintaining data integrity.',
      foreign_keys: 'Identify missing foreign key relationships based on column names and data patterns.',
      quality: 'Assess the data quality and provide recommendations for improvement.',
      performance: 'Analyze the schema and suggest performance optimizations including indexing strategies.',
      etl: 'Design an ETL process for these transformations with error handling and monitoring.'
    };

    return this.analyzeLLM({
      prompt: prompts[type],
      context: JSON.stringify(context),
      entities: context.entities,
      relationships: context.relationships,
    });
  }
}

// Create singleton instance
export const apiService = new ApiService();

// Export class for testing
export default ApiService;