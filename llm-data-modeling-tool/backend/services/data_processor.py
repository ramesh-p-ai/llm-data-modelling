"""
Data Processing Service
Handles file uploads, parsing, and data transformation operations
"""

import pandas as pd
import numpy as np
import json
import sqlparse
from typing import Dict, Any, List, Optional
from io import StringIO, BytesIO
import asyncio
from pathlib import Path

from models.data_models import TransformationRequest, ProcessingStatus

class DataProcessor:
    """Handles data file processing and transformations"""
    
    def __init__(self):
        self.supported_formats = {
            '.csv': self._process_csv,
            '.tsv': self._process_tsv, 
            '.json': self._process_json,
            '.sql': self._process_sql,
            '.parquet': self._process_parquet,
            '.xlsx': self._process_excel
        }
    
    async def process_file(self, filename: str, content: bytes) -> Dict[str, Any]:
        """Process uploaded file and return structured data"""
        try:
            file_ext = Path(filename).suffix.lower()
            
            if file_ext not in self.supported_formats:
                raise ValueError(f"Unsupported file format: {file_ext}")
            
            processor = self.supported_formats[file_ext]
            result = await processor(content, filename)
            
            return {
                "success": True,
                "filename": filename,
                "format": file_ext[1:],  # Remove the dot
                "data": result["data"],
                "metadata": result.get("metadata", {}),
                "row_count": result.get("row_count", 0),
                "column_count": result.get("column_count", 0)
            }
            
        except Exception as e:
            return {
                "success": False,
                "filename": filename,
                "error": str(e)
            }
    
    async def _process_csv(self, content: bytes, filename: str) -> Dict[str, Any]:
        """Process CSV file"""
        try:
            df = pd.read_csv(BytesIO(content))
            return {
                "data": df.to_dict('records'),
                "columns": df.columns.tolist(),
                "row_count": len(df),
                "column_count": len(df.columns),
                "metadata": {
                    "dtypes": df.dtypes.astype(str).to_dict(),
                    "memory_usage": df.memory_usage(deep=True).sum()
                }
            }
        except Exception as e:
            raise ValueError(f"Error processing CSV: {str(e)}")
    
    async def _process_tsv(self, content: bytes, filename: str) -> Dict[str, Any]:
        """Process TSV file"""
        try:
            df = pd.read_csv(BytesIO(content), sep='\t')
            return {
                "data": df.to_dict('records'),
                "columns": df.columns.tolist(),
                "row_count": len(df),
                "column_count": len(df.columns),
                "metadata": {
                    "dtypes": df.dtypes.astype(str).to_dict(),
                    "memory_usage": df.memory_usage(deep=True).sum()
                }
            }
        except Exception as e:
            raise ValueError(f"Error processing TSV: {str(e)}")
    
    async def _process_json(self, content: bytes, filename: str) -> Dict[str, Any]:
        """Process JSON file"""
        try:
            data = json.loads(content.decode('utf-8'))
            
            # If it's a list of objects, convert to DataFrame
            if isinstance(data, list) and data and isinstance(data[0], dict):
                df = pd.DataFrame(data)
                return {
                    "data": data,
                    "columns": df.columns.tolist(),
                    "row_count": len(data),
                    "column_count": len(df.columns)
                }
            else:
                return {
                    "data": data,
                    "columns": [],
                    "row_count": 0,
                    "column_count": 0,
                    "metadata": {"type": "raw_json"}
                }
                
        except Exception as e:
            raise ValueError(f"Error processing JSON: {str(e)}")
    
    async def _process_sql(self, content: bytes, filename: str) -> Dict[str, Any]:
        """Process SQL DDL file"""
        try:
            sql_content = content.decode('utf-8')
            parsed = sqlparse.parse(sql_content)
            
            tables = []
            for statement in parsed:
                if statement.get_type() == 'CREATE':
                    table_info = self._extract_table_info(statement)
                    if table_info:
                        tables.append(table_info)
            
            return {
                "data": tables,
                "columns": ["table_name", "column_definitions"],
                "row_count": len(tables),
                "column_count": 2,
                "metadata": {
                    "statements_count": len(parsed),
                    "ddl_type": "CREATE_TABLE"
                }
            }
            
        except Exception as e:
            raise ValueError(f"Error processing SQL: {str(e)}")
    
    async def _process_parquet(self, content: bytes, filename: str) -> Dict[str, Any]:
        """Process Parquet file"""
        try:
            df = pd.read_parquet(BytesIO(content))
            return {
                "data": df.to_dict('records'),
                "columns": df.columns.tolist(),
                "row_count": len(df),
                "column_count": len(df.columns),
                "metadata": {
                    "dtypes": df.dtypes.astype(str).to_dict(),
                    "memory_usage": df.memory_usage(deep=True).sum()
                }
            }
        except Exception as e:
            raise ValueError(f"Error processing Parquet: {str(e)}")
    
    async def _process_excel(self, content: bytes, filename: str) -> Dict[str, Any]:
        """Process Excel file"""
        try:
            df = pd.read_excel(BytesIO(content))
            return {
                "data": df.to_dict('records'),
                "columns": df.columns.tolist(),
                "row_count": len(df),
                "column_count": len(df.columns),
                "metadata": {
                    "dtypes": df.dtypes.astype(str).to_dict(),
                    "memory_usage": df.memory_usage(deep=True).sum()
                }
            }
        except Exception as e:
            raise ValueError(f"Error processing Excel: {str(e)}")
    
    def _extract_table_info(self, statement) -> Optional[Dict[str, Any]]:
        """Extract table information from CREATE TABLE statement"""
        try:
            tokens = list(statement.flatten())
            table_name = None
            columns = []
            
            in_table_name = False
            in_columns = False
            current_column = {}
            
            for token in tokens:
                if token.ttype is None and token.value.upper() == 'TABLE':
                    in_table_name = True
                elif in_table_name and token.ttype is None and token.value not in ('(', ')'):
                    table_name = token.value.strip('`"[]')
                    in_table_name = False
                elif token.value == '(':
                    in_columns = True
                elif token.value == ')':
                    in_columns = False
                elif in_columns and token.ttype is None:
                    # Simple column extraction logic
                    if current_column and 'name' in current_column:
                        columns.append(current_column)
                        current_column = {}
                    current_column['name'] = token.value.strip('`"[]')
            
            if table_name:
                return {
                    "table_name": table_name,
                    "columns": columns
                }
                
        except Exception:
            pass
        
        return None
    
    async def preview_transformation(self, request: TransformationRequest) -> Dict[str, Any]:
        """Preview data transformation results"""
        try:
            source_df = pd.DataFrame(request.source_data)
            target_df = source_df.copy()
            
            # Apply transformations
            for mapping in request.mappings:
                if mapping.transformation_type == "direct":
                    if mapping.source_column in source_df.columns:
                        target_df[mapping.target_column] = source_df[mapping.source_column]
                
                elif mapping.transformation_type == "calculated" and mapping.expression:
                    try:
                        # Simple expression evaluation (in production, use a safer approach)
                        target_df[mapping.target_column] = eval(mapping.expression.replace('source_df', 'source_df'))
                    except:
                        target_df[mapping.target_column] = None
                
                elif mapping.transformation_type == "constant" and mapping.expression:
                    target_df[mapping.target_column] = mapping.expression
            
            preview_data = target_df.head(request.preview_rows).to_dict('records')
            
            return {
                "success": True,
                "preview_data": preview_data,
                "total_rows": len(target_df),
                "transformed_columns": [m.target_column for m in request.mappings]
            }
            
        except Exception as e:
            return {
                "success": False,
                "error": str(e)
            }