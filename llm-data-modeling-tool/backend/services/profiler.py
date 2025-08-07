"""
Data Profiling Service
Generates comprehensive data quality reports and statistical analysis
"""

import pandas as pd
import numpy as np
from typing import Dict, Any, List
from collections import Counter
import re
from datetime import datetime

from models.data_models import DataProfile, ColumnProfile, QualityViolation, DataTypeEnum

class DataProfiler:
    """Performs comprehensive data profiling and quality analysis"""
    
    def __init__(self):
        self.quality_rules = {
            'high_null_percentage': {'threshold': 0.5, 'severity': 'warning'},
            'single_value_column': {'threshold': 1, 'severity': 'info'},
            'duplicate_rows': {'threshold': 0.1, 'severity': 'warning'},
            'inconsistent_formats': {'threshold': 0.2, 'severity': 'error'},
            'outliers_detected': {'threshold': 0.05, 'severity': 'info'}
        }
    
    async def analyze_data(self, data: Dict[str, Any]) -> DataProfile:
        """Generate comprehensive data profile"""
        try:
            df = pd.DataFrame(data.get('data', []))
            table_name = data.get('table_name', 'unknown_table')
            
            if df.empty:
                return self._create_empty_profile(table_name)
            
            column_profiles = []
            for column in df.columns:
                profile = await self._profile_column(df, column)
                column_profiles.append(profile)
            
            # Calculate overall quality score
            quality_score = self._calculate_quality_score(column_profiles)
            
            return DataProfile(
                table_name=table_name,
                row_count=len(df),
                column_count=len(df.columns),
                columns=column_profiles,
                quality_score=quality_score
            )
            
        except Exception as e:
            raise ValueError(f"Error analyzing data: {str(e)}")
    
    async def _profile_column(self, df: pd.DataFrame, column: str) -> ColumnProfile:
        """Profile individual column"""
        series = df[column]
        
        # Basic statistics
        null_count = series.isnull().sum()
        null_percentage = (null_count / len(series)) * 100
        distinct_count = series.nunique()
        
        # Data type inference
        data_type = self._infer_data_type(series)
        
        # Unique values (limited to prevent memory issues)
        unique_values = series.dropna().unique()[:20].tolist()
        
        # Top values
        value_counts = series.value_counts().head(10)
        top_values = [{"value": val, "count": count} for val, count in value_counts.items()]
        
        # Min/Max values
        min_val, max_val, mean_val = self._calculate_numeric_stats(series, data_type)
        
        # Pattern detection
        patterns = self._detect_patterns(series)
        
        # Quality violations
        violations = self._check_quality_violations(series, null_percentage, distinct_count, len(df))
        
        return ColumnProfile(
            column_name=column,
            data_type=data_type,
            null_count=int(null_count),
            null_percentage=float(null_percentage),
            distinct_count=int(distinct_count),
            unique_values=unique_values,
            top_values=top_values,
            min_value=min_val,
            max_value=max_val,
            mean_value=mean_val,
            patterns=patterns,
            violations=violations
        )
    
    def _infer_data_type(self, series: pd.Series) -> DataTypeEnum:
        """Infer data type from series"""
        # Remove null values for type inference
        clean_series = series.dropna()
        
        if len(clean_series) == 0:
            return DataTypeEnum.UNKNOWN
        
        # Check if all values can be converted to integer
        try:
            pd.to_numeric(clean_series, downcast='integer')
            if all(float(x).is_integer() for x in clean_series if pd.notna(x)):
                return DataTypeEnum.INTEGER
        except:
            pass
        
        # Check if all values can be converted to float
        try:
            pd.to_numeric(clean_series)
            return DataTypeEnum.DECIMAL
        except:
            pass
        
        # Check for boolean values
        if set(clean_series.astype(str).str.lower().unique()) <= {'true', 'false', '1', '0', 'yes', 'no'}:
            return DataTypeEnum.BOOLEAN
        
        # Check for date patterns
        if self._is_date_column(clean_series):
            return DataTypeEnum.DATE
        
        # Check for JSON patterns
        if self._is_json_column(clean_series):
            return DataTypeEnum.JSON
        
        # Default to text
        return DataTypeEnum.TEXT
    
    def _is_date_column(self, series: pd.Series) -> bool:
        """Check if column contains dates"""
        try:
            sample = series.head(min(100, len(series)))
            pd.to_datetime(sample, errors='raise')
            return True
        except:
            return False
    
    def _is_json_column(self, series: pd.Series) -> bool:
        """Check if column contains JSON data"""
        try:
            import json
            sample = series.head(min(10, len(series)))
            for val in sample:
                json.loads(str(val))
            return True
        except:
            return False
    
    def _calculate_numeric_stats(self, series: pd.Series, data_type: DataTypeEnum):
        """Calculate min, max, mean for numeric columns"""
        if data_type in [DataTypeEnum.INTEGER, DataTypeEnum.DECIMAL]:
            try:
                numeric_series = pd.to_numeric(series, errors='coerce')
                return (
                    float(numeric_series.min()) if not numeric_series.min() is pd.NaType else None,
                    float(numeric_series.max()) if not numeric_series.max() is pd.NaType else None,
                    float(numeric_series.mean()) if not numeric_series.mean() is pd.NaType else None
                )
            except:
                pass
        elif data_type == DataTypeEnum.TEXT:
            try:
                lengths = series.astype(str).str.len()
                return (
                    int(lengths.min()),
                    int(lengths.max()),
                    float(lengths.mean())
                )
            except:
                pass
        
        return None, None, None
    
    def _detect_patterns(self, series: pd.Series) -> List[str]:
        """Detect common patterns in text data"""
        patterns = []
        sample = series.dropna().astype(str).head(100)
        
        if len(sample) == 0:
            return patterns
        
        # Email pattern
        email_pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
        if sample.str.match(email_pattern).any():
            patterns.append("email")
        
        # Phone pattern
        phone_pattern = r'^[\+]?[1-9]?[0-9]{7,15}$'
        if sample.str.replace(r'[^0-9]', '', regex=True).str.match(phone_pattern).any():
            patterns.append("phone")
        
        # URL pattern
        url_pattern = r'^https?://'
        if sample.str.match(url_pattern).any():
            patterns.append("url")
        
        # UUID pattern
        uuid_pattern = r'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        if sample.str.match(uuid_pattern, case=False).any():
            patterns.append("uuid")
        
        # Credit card pattern
        cc_pattern = r'^[0-9]{4}[-\s]?[0-9]{4}[-\s]?[0-9]{4}[-\s]?[0-9]{4}$'
        if sample.str.match(cc_pattern).any():
            patterns.append("credit_card")
        
        return patterns
    
    def _check_quality_violations(self, series: pd.Series, null_percentage: float, 
                                  distinct_count: int, total_rows: int) -> List[QualityViolation]:
        """Check for data quality violations"""
        violations = []
        
        # High null percentage
        if null_percentage > self.quality_rules['high_null_percentage']['threshold'] * 100:
            violations.append(QualityViolation(
                rule="High Null Percentage",
                severity=self.quality_rules['high_null_percentage']['severity'],
                count=int(series.isnull().sum()),
                description=f"{null_percentage:.1f}% of values are null"
            ))
        
        # Single value column
        if distinct_count == 1:
            violations.append(QualityViolation(
                rule="Single Value Column",
                severity=self.quality_rules['single_value_column']['severity'],
                count=1,
                description="Column contains only one unique value"
            ))
        
        # Check for potential outliers in numeric data
        try:
            numeric_series = pd.to_numeric(series, errors='coerce')
            if not numeric_series.isnull().all():
                Q1 = numeric_series.quantile(0.25)
                Q3 = numeric_series.quantile(0.75)
                IQR = Q3 - Q1
                outliers = numeric_series[(numeric_series < Q1 - 1.5 * IQR) | 
                                        (numeric_series > Q3 + 1.5 * IQR)]
                
                if len(outliers) > total_rows * self.quality_rules['outliers_detected']['threshold']:
                    violations.append(QualityViolation(
                        rule="Outliers Detected",
                        severity=self.quality_rules['outliers_detected']['severity'],
                        count=len(outliers),
                        description=f"{len(outliers)} potential outliers detected"
                    ))
        except:
            pass
        
        return violations
    
    def _calculate_quality_score(self, column_profiles: List[ColumnProfile]) -> float:
        """Calculate overall data quality score"""
        if not column_profiles:
            return 0.0
        
        total_score = 0.0
        for profile in column_profiles:
            column_score = 100.0
            
            # Penalize for violations
            for violation in profile.violations:
                if violation.severity == 'error':
                    column_score -= 20
                elif violation.severity == 'warning':
                    column_score -= 10
                elif violation.severity == 'info':
                    column_score -= 5
            
            # Penalize for high null percentage
            column_score -= min(profile.null_percentage * 0.5, 30)
            
            total_score += max(column_score, 0)
        
        return min(total_score / len(column_profiles), 100.0)
    
    def _create_empty_profile(self, table_name: str) -> DataProfile:
        """Create profile for empty dataset"""
        return DataProfile(
            table_name=table_name,
            row_count=0,
            column_count=0,
            columns=[],
            quality_score=0.0
        )