// Core data types for the LLM Data Modeling Tool

export interface DataFile {
  id: string;
  name: string;
  type: 'csv' | 'tsv' | 'parquet' | 'sql' | 'json';
  content: string | ArrayBuffer;
  size: number;
  lastModified: number;
}

export interface DataDictionary {
  id: string;
  tableName: string;
  columns: ColumnDefinition[];
}

export interface ColumnDefinition {
  name: string;
  type: string;
  description?: string;
  nullable?: boolean;
  primaryKey?: boolean;
  foreignKey?: ForeignKeyReference;
}

export interface ForeignKeyReference {
  table: string;
  column: string;
}

export interface ColumnProfile {
  columnName: string;
  dataType: string;
  nullCount: number;
  nullPercentage: number;
  distinctCount: number;
  uniqueValues: any[];
  topValues: { value: any; count: number }[];
  min?: any;
  max?: any;
  mean?: number;
  patterns: string[];
  violations: QualityViolation[];
}

export interface QualityViolation {
  rule: string;
  severity: 'error' | 'warning' | 'info';
  count: number;
  description: string;
}

export interface TableProfile {
  tableName: string;
  rowCount: number;
  columnCount: number;
  columns: ColumnProfile[];
  qualityScore: number;
}

export interface Entity {
  id: string;
  name: string;
  columns: ColumnDefinition[];
  primaryKeys: string[];
  relationships: Relationship[];
}

export interface Relationship {
  id: string;
  fromEntity: string;
  toEntity: string;
  fromColumn: string;
  toColumn: string;
  type: 'one-to-one' | 'one-to-many' | 'many-to-one' | 'many-to-many';
  name?: string;
}

export interface ERDNode {
  id: string;
  type: 'entity';
  position: { x: number; y: number };
  data: {
    label: string;
    entity: Entity;
  };
}

export interface ERDEdge {
  id: string;
  source: string;
  target: string;
  type: 'smoothstep';
  label: string;
  data: {
    relationship: Relationship;
  };
}

export interface TransformationMapping {
  id: string;
  sourceColumn: string;
  targetColumn: string;
  sourceTable?: string;
  targetTable?: string;
  expression?: string;
  transformationType: 'direct' | 'calculated' | 'lookup' | 'constant';
}

export interface LLMPrompt {
  id: string;
  prompt: string;
  context?: string;
  response?: string;
  timestamp: Date;
}

export interface ExportOptions {
  format: 'json' | 'sql' | 'yaml' | 'xlsx' | 'pdf' | 'png' | 'svg' | 'graphml' | 'gexf' | 'py';
  includeComments?: boolean;
  includeMetadata?: boolean;
}

export interface AppState {
  dataFiles: DataFile[];
  dataDictionaries: DataDictionary[];
  profiles: TableProfile[];
  entities: Entity[];
  relationships: Relationship[];
  transformations: TransformationMapping[];
  llmPrompts: LLMPrompt[];
  activeTab: number;
}

export type TabType = 'data-inputs' | 'profiling' | 'modeling' | 'erd' | 'transformation' | 'llm';