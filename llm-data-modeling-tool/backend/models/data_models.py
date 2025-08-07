"""
Pydantic models for data structures used in the LLM Data Modeling Tool
"""

from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional, Union
from datetime import datetime
from enum import Enum

class DataTypeEnum(str, Enum):
    INTEGER = "integer"
    DECIMAL = "decimal"
    TEXT = "text"
    DATE = "date"
    BOOLEAN = "boolean"
    JSON = "json"
    UNKNOWN = "unknown"

class TransformationTypeEnum(str, Enum):
    DIRECT = "direct"
    CALCULATED = "calculated"
    LOOKUP = "lookup"
    CONSTANT = "constant"

class RelationshipTypeEnum(str, Enum):
    ONE_TO_ONE = "one-to-one"
    ONE_TO_MANY = "one-to-many"
    MANY_TO_ONE = "many-to-one"
    MANY_TO_MANY = "many-to-many"

class QualityViolation(BaseModel):
    rule: str
    severity: str = Field(..., pattern="^(error|warning|info)$")
    count: int
    description: str

class ColumnProfile(BaseModel):
    column_name: str
    data_type: DataTypeEnum
    null_count: int
    null_percentage: float
    distinct_count: int
    unique_values: List[Any] = []
    top_values: List[Dict[str, Any]] = []
    min_value: Optional[Any] = None
    max_value: Optional[Any] = None
    mean_value: Optional[float] = None
    patterns: List[str] = []
    violations: List[QualityViolation] = []

class DataProfile(BaseModel):
    table_name: str
    row_count: int
    column_count: int
    columns: List[ColumnProfile]
    quality_score: float = Field(..., ge=0, le=100)
    created_at: datetime = Field(default_factory=datetime.now)

class ForeignKeyReference(BaseModel):
    table: str
    column: str

class ColumnDefinition(BaseModel):
    name: str
    data_type: str
    description: Optional[str] = None
    nullable: bool = True
    primary_key: bool = False
    foreign_key: Optional[ForeignKeyReference] = None
    constraints: List[str] = []

class EntityModel(BaseModel):
    id: str
    name: str
    columns: List[ColumnDefinition]
    primary_keys: List[str] = []
    indexes: List[Dict[str, Any]] = []
    constraints: List[str] = []

class RelationshipModel(BaseModel):
    id: str
    name: Optional[str] = None
    from_entity: str
    to_entity: str
    from_column: str
    to_column: str
    relationship_type: RelationshipTypeEnum
    cascade_rules: Dict[str, str] = {}

class TransformationMapping(BaseModel):
    id: str
    source_column: str
    target_column: str
    source_table: Optional[str] = None
    target_table: Optional[str] = None
    expression: Optional[str] = None
    transformation_type: TransformationTypeEnum

class TransformationRequest(BaseModel):
    mappings: List[TransformationMapping]
    source_data: Dict[str, Any]
    preview_rows: int = 10

class LLMPromptRequest(BaseModel):
    prompt: str
    context: Optional[str] = None
    entities: List[Dict[str, Any]] = []
    relationships: List[Dict[str, Any]] = []
    include_profiles: bool = True
    include_transformations: bool = True

class SchemaValidationResult(BaseModel):
    is_valid: bool
    errors: List[str] = []
    warnings: List[str] = []
    suggestions: List[str] = []
    score: float = Field(..., ge=0, le=100)

class ExportRequest(BaseModel):
    format: str = Field(..., pattern="^(sql|json|yaml|xlsx|py)$")
    entities: List[Dict[str, Any]]
    relationships: List[Dict[str, Any]]
    include_comments: bool = True
    include_constraints: bool = True
    include_indexes: bool = True

class DataQualityReport(BaseModel):
    table_name: str
    overall_score: float
    total_violations: int
    critical_issues: List[str] = []
    recommendations: List[str] = []
    column_scores: Dict[str, float] = {}

class InferenceConfig(BaseModel):
    min_confidence: float = 0.7
    detect_primary_keys: bool = True
    detect_foreign_keys: bool = True
    detect_relationships: bool = True
    naming_conventions: Dict[str, str] = {}

class ProcessingStatus(BaseModel):
    task_id: str
    status: str = Field(..., pattern="^(pending|processing|completed|failed)$")
    progress: float = Field(..., ge=0, le=100)
    message: Optional[str] = None
    result: Optional[Dict[str, Any]] = None
    error: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.now)
    updated_at: datetime = Field(default_factory=datetime.now)