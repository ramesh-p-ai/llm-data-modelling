"""
Schema Analysis Service
Infers entities, relationships, and validates database schemas
"""

import json
import yaml
from typing import Dict, Any, List, Tuple
import re
from datetime import datetime

from models.data_models import (
    EntityModel, RelationshipModel, ColumnDefinition, 
    RelationshipTypeEnum, SchemaValidationResult, ForeignKeyReference
)

class SchemaAnalyzer:
    """Analyzes data profiles to infer database schemas"""
    
    def __init__(self):
        self.naming_conventions = {
            'primary_key_patterns': ['id', '_id', 'pk_', 'key_'],
            'foreign_key_patterns': ['_id', '_key', '_fk'],
            'table_name_patterns': ['tbl_', 't_'],
            'common_relationships': {
                'customer': ['order', 'invoice', 'payment'],
                'order': ['order_item', 'line_item', 'product'],
                'product': ['category', 'supplier', 'inventory']
            }
        }
    
    async def infer_schema(self, profiles: List[Dict[str, Any]]) -> Tuple[List[EntityModel], List[RelationshipModel]]:
        """Infer entities and relationships from data profiles"""
        try:
            entities = []
            
            # Create entities from profiles
            for profile_data in profiles:
                entity = await self._create_entity_from_profile(profile_data)
                if entity:
                    entities.append(entity)
            
            # Infer relationships between entities
            relationships = await self._infer_relationships(entities)
            
            return entities, relationships
            
        except Exception as e:
            raise ValueError(f"Error inferring schema: {str(e)}")
    
    async def _create_entity_from_profile(self, profile_data: Dict[str, Any]) -> EntityModel:
        """Create entity model from data profile"""
        table_name = profile_data.get('table_name', 'unknown')
        columns_data = profile_data.get('columns', [])
        
        columns = []
        primary_keys = []
        
        for col_data in columns_data:
            column_name = col_data.get('column_name', '')
            data_type = self._map_data_type(col_data.get('data_type', 'text'))
            
            # Detect primary key
            is_pk = self._is_primary_key(column_name, col_data, profile_data)
            if is_pk:
                primary_keys.append(column_name)
            
            # Detect foreign key
            foreign_key = self._detect_foreign_key(column_name, data_type)
            
            column = ColumnDefinition(
                name=column_name,
                data_type=data_type,
                description=f"Inferred from {table_name} data analysis",
                nullable=col_data.get('null_percentage', 0) > 0,
                primary_key=is_pk,
                foreign_key=foreign_key
            )
            columns.append(column)
        
        # If no primary key detected, try to infer one
        if not primary_keys and columns:
            pk_candidate = self._find_primary_key_candidate(columns, profile_data)
            if pk_candidate:
                pk_candidate.primary_key = True
                primary_keys.append(pk_candidate.name)
        
        return EntityModel(
            id=table_name,
            name=table_name,
            columns=columns,
            primary_keys=primary_keys
        )
    
    def _map_data_type(self, inferred_type: str) -> str:
        """Map inferred data types to SQL types"""
        type_mapping = {
            'integer': 'INTEGER',
            'decimal': 'DECIMAL(10,2)',
            'text': 'VARCHAR(255)',
            'date': 'DATE',
            'boolean': 'BOOLEAN',
            'json': 'JSON',
            'unknown': 'TEXT'
        }
        return type_mapping.get(inferred_type.lower(), 'TEXT')
    
    def _is_primary_key(self, column_name: str, col_data: Dict, profile_data: Dict) -> bool:
        """Determine if column is likely a primary key"""
        # Check naming patterns
        column_lower = column_name.lower()
        for pattern in self.naming_conventions['primary_key_patterns']:
            if pattern in column_lower:
                # Additional checks
                distinct_count = col_data.get('distinct_count', 0)
                row_count = profile_data.get('row_count', 0)
                null_count = col_data.get('null_count', 0)
                
                # Must be unique and non-null
                if distinct_count == row_count and null_count == 0:
                    return True
        
        return False
    
    def _detect_foreign_key(self, column_name: str, data_type: str) -> ForeignKeyReference:
        """Detect potential foreign key relationships"""
        column_lower = column_name.lower()
        
        # Look for foreign key patterns
        for pattern in self.naming_conventions['foreign_key_patterns']:
            if column_lower.endswith(pattern):
                # Try to infer referenced table
                table_name = column_lower.replace(pattern, '')
                if table_name:
                    return ForeignKeyReference(
                        table=table_name,
                        column='id'  # Assume 'id' as default PK
                    )
        
        return None
    
    def _find_primary_key_candidate(self, columns: List[ColumnDefinition], 
                                   profile_data: Dict) -> ColumnDefinition:
        """Find the best primary key candidate"""
        row_count = profile_data.get('row_count', 0)
        
        # Look for columns with unique values and no nulls
        for column in columns:
            col_profile = next((c for c in profile_data.get('columns', []) 
                              if c.get('column_name') == column.name), None)
            
            if col_profile:
                distinct_count = col_profile.get('distinct_count', 0)
                null_count = col_profile.get('null_count', 0)
                
                if distinct_count == row_count and null_count == 0:
                    return column
        
        return None
    
    async def _infer_relationships(self, entities: List[EntityModel]) -> List[RelationshipModel]:
        """Infer relationships between entities"""
        relationships = []
        entity_dict = {entity.name: entity for entity in entities}
        
        for entity in entities:
            for column in entity.columns:
                if column.foreign_key:
                    target_entity_name = column.foreign_key.table
                    target_entity = entity_dict.get(target_entity_name)
                    
                    if target_entity:
                        relationship = RelationshipModel(
                            id=f"{entity.name}_{target_entity_name}_{column.name}",
                            name=f"{entity.name} -> {target_entity_name}",
                            from_entity=entity.name,
                            to_entity=target_entity_name,
                            from_column=column.name,
                            to_column=column.foreign_key.column,
                            relationship_type=RelationshipTypeEnum.MANY_TO_ONE
                        )
                        relationships.append(relationship)
        
        # Infer additional relationships based on naming conventions
        for entity1 in entities:
            for entity2 in entities:
                if entity1.name != entity2.name:
                    additional_rels = self._find_semantic_relationships(entity1, entity2)
                    relationships.extend(additional_rels)
        
        return relationships
    
    def _find_semantic_relationships(self, entity1: EntityModel, 
                                    entity2: EntityModel) -> List[RelationshipModel]:
        """Find relationships based on semantic analysis"""
        relationships = []
        
        # Check common relationship patterns
        for parent, children in self.naming_conventions['common_relationships'].items():
            if parent.lower() in entity1.name.lower():
                for child in children:
                    if child.lower() in entity2.name.lower():
                        # Find potential linking columns
                        pk_col = next((col.name for col in entity1.columns if col.primary_key), 'id')
                        fk_col = next((col.name for col in entity2.columns 
                                     if f"{parent}_id" in col.name.lower()), None)
                        
                        if fk_col:
                            relationship = RelationshipModel(
                                id=f"semantic_{entity1.name}_{entity2.name}",
                                name=f"{entity1.name} -> {entity2.name}",
                                from_entity=entity1.name,
                                to_entity=entity2.name,
                                from_column=pk_col,
                                to_column=fk_col,
                                relationship_type=RelationshipTypeEnum.ONE_TO_MANY
                            )
                            relationships.append(relationship)
        
        return relationships
    
    async def validate_schema(self, entities: List[Dict], relationships: List[Dict]) -> SchemaValidationResult:
        """Validate schema for consistency and best practices"""
        errors = []
        warnings = []
        suggestions = []
        
        # Validate entities
        for entity in entities:
            entity_name = entity.get('name', '')
            columns = entity.get('columns', [])
            primary_keys = entity.get('primary_keys', [])
            
            # Check for primary key
            if not primary_keys:
                warnings.append(f"Entity '{entity_name}' has no primary key defined")
            
            # Check for naming conventions
            if not entity_name or not entity_name.replace('_', '').isalnum():
                errors.append(f"Entity name '{entity_name}' contains invalid characters")
            
            # Check column definitions
            for column in columns:
                col_name = column.get('name', '')
                if not col_name or not col_name.replace('_', '').isalnum():
                    errors.append(f"Column name '{col_name}' in entity '{entity_name}' contains invalid characters")
        
        # Validate relationships
        entity_names = set(entity.get('name') for entity in entities)
        for relationship in relationships:
            from_entity = relationship.get('from_entity')
            to_entity = relationship.get('to_entity')
            
            if from_entity not in entity_names:
                errors.append(f"Relationship references unknown entity: '{from_entity}'")
            
            if to_entity not in entity_names:
                errors.append(f"Relationship references unknown entity: '{to_entity}'")
        
        # Generate suggestions
        if len(entities) > 10:
            suggestions.append("Consider organizing entities into logical modules or schemas")
        
        if not relationships:
            suggestions.append("No relationships defined - consider adding foreign key constraints")
        
        # Calculate validation score
        score = 100.0
        score -= len(errors) * 20
        score -= len(warnings) * 10
        score = max(score, 0.0)
        
        return SchemaValidationResult(
            is_valid=len(errors) == 0,
            errors=errors,
            warnings=warnings,
            suggestions=suggestions,
            score=score
        )
    
    async def export_schema(self, format: str, entities: List[Dict], 
                           relationships: List[Dict]) -> Dict[str, Any]:
        """Export schema in various formats"""
        try:
            if format.lower() == 'sql':
                return {"content": await self._export_sql(entities, relationships)}
            elif format.lower() == 'json':
                return {"content": await self._export_json(entities, relationships)}
            elif format.lower() == 'yaml':
                return {"content": await self._export_yaml(entities, relationships)}
            else:
                raise ValueError(f"Unsupported export format: {format}")
        
        except Exception as e:
            raise ValueError(f"Error exporting schema: {str(e)}")
    
    async def _export_sql(self, entities: List[Dict], relationships: List[Dict]) -> str:
        """Export as SQL DDL"""
        sql_lines = ["-- Generated SQL Schema", f"-- Generated at: {datetime.now().isoformat()}", ""]
        
        # Create tables
        for entity in entities:
            table_name = entity['name']
            columns = entity.get('columns', [])
            primary_keys = entity.get('primary_keys', [])
            
            sql_lines.append(f"-- Table: {table_name}")
            sql_lines.append(f"CREATE TABLE {table_name} (")
            
            column_definitions = []
            for column in columns:
                col_def = f"  {column['name']} {column['data_type']}"
                if not column.get('nullable', True):
                    col_def += " NOT NULL"
                column_definitions.append(col_def)
            
            # Add primary key constraint
            if primary_keys:
                pk_constraint = f"  PRIMARY KEY ({', '.join(primary_keys)})"
                column_definitions.append(pk_constraint)
            
            sql_lines.append(",\n".join(column_definitions))
            sql_lines.append(");\n")
        
        # Add foreign key constraints
        sql_lines.append("-- Foreign Key Constraints")
        for relationship in relationships:
            from_entity = relationship['from_entity']
            to_entity = relationship['to_entity']
            from_column = relationship['from_column']
            to_column = relationship['to_column']
            
            constraint_name = f"fk_{from_entity}_{to_entity}"
            sql_lines.append(
                f"ALTER TABLE {from_entity} ADD CONSTRAINT {constraint_name} "
                f"FOREIGN KEY ({from_column}) REFERENCES {to_entity}({to_column});"
            )
        
        return "\n".join(sql_lines)
    
    async def _export_json(self, entities: List[Dict], relationships: List[Dict]) -> str:
        """Export as JSON"""
        schema = {
            "schema_version": "1.0",
            "generated_at": datetime.now().isoformat(),
            "entities": entities,
            "relationships": relationships
        }
        return json.dumps(schema, indent=2)
    
    async def _export_yaml(self, entities: List[Dict], relationships: List[Dict]) -> str:
        """Export as YAML"""
        schema = {
            "schema_version": "1.0",
            "generated_at": datetime.now().isoformat(),
            "entities": entities,
            "relationships": relationships
        }
        return yaml.dump(schema, default_flow_style=False)