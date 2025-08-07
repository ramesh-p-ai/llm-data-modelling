import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Grid,
  Paper,
  Typography,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  LinearProgress,
  Alert,
  Card,
  CardContent,
  IconButton,
  Collapse,
} from '@mui/material';
import {
  ExpandMore as ExpandMoreIcon,
  Download as DownloadIcon,
  Warning as WarningIcon,
  Error as ErrorIcon,
  Info as InfoIcon,
} from '@mui/icons-material';
import { AppState, TableProfile, ColumnProfile, QualityViolation } from '../../types';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import { apiService } from '../../services/api';

interface ColumnProfilingTabProps {
  appState: AppState;
  onUpdate: (updates: Partial<AppState>) => void;
}

const ColumnProfilingTab: React.FC<ColumnProfilingTabProps> = ({ appState, onUpdate }) => {
  const [selectedTable, setSelectedTable] = useState<string | null>(null);
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [isProcessing, setIsProcessing] = useState(false);

  const generateProfiles = useCallback(async () => {
    if (appState.dataFiles.length === 0) return;

    setIsProcessing(true);
    
    try {
      const profiles: TableProfile[] = [];
      
      for (const file of appState.dataFiles.filter(f => ['csv', 'tsv', 'json'].includes(f.type))) {
        let data: any[] = [];
        
        if (file.type === 'csv' || file.type === 'tsv') {
          const content = file.content as string;
          const lines = content.split('\n').filter(line => line.trim());
          if (lines.length < 2) continue;

          const headers = lines[0].split(file.type === 'tsv' ? '\t' : ',').map(h => h.trim().replace(/"/g, ''));
          const dataRows = lines.slice(1).map(line => 
            line.split(file.type === 'tsv' ? '\t' : ',').map(cell => cell.trim().replace(/"/g, ''))
          );
          
          data = dataRows.map(row => {
            const obj: any = {};
            headers.forEach((header, idx) => {
              obj[header] = row[idx] || null;
            });
            return obj;
          });
        } else if (file.type === 'json') {
          const content = file.content as string;
          const jsonData = JSON.parse(content);
          data = Array.isArray(jsonData) ? jsonData : [jsonData];
        }

        if (data.length === 0) continue;

        try {
          // Use backend API for profiling
          const profile = await apiService.profileData({
            data: data,
            table_name: file.name.replace(/\.[^/.]+$/, '')
          });
          
          profiles.push(profile);
        } catch (error) {
          console.error(`Error profiling ${file.name}:`, error);
          // Fallback to frontend processing if backend fails
          const fallbackProfile = await generateFallbackProfile(file, data);
          if (fallbackProfile) {
            profiles.push(fallbackProfile);
          }
        }
      }

      onUpdate({ profiles });
    } catch (error) {
      console.error('Error generating profiles:', error);
    } finally {
      setIsProcessing(false);
    }
  }, [appState.dataFiles, onUpdate]);

  // Fallback profile generation for when backend is unavailable
  const generateFallbackProfile = async (file: any, data: any[]): Promise<TableProfile | null> => {
    try {
      if (data.length === 0) return null;
      
      const columns = Object.keys(data[0]);
      const columnProfiles: ColumnProfile[] = columns.map(columnName => {
        const values = data.map(row => row[columnName]).filter(v => v !== null && v !== undefined && v !== '');
        const nullCount = data.length - values.length;
        const distinctValues = Array.from(new Set(values));
        
        const valueCount = values.reduce((acc, val) => {
          acc[val] = (acc[val] || 0) + 1;
          return acc;
        }, {} as Record<string, number>);

        const topValues = Object.entries(valueCount)
          .sort(([,a], [,b]) => b - a)
          .slice(0, 10)
          .map(([value, count]) => ({ value, count }));

        const inferDataType = (vals: any[]) => {
          if (vals.length === 0) return 'unknown';
          const sample = vals.slice(0, 100);
          
          if (sample.every(v => !isNaN(Number(v)) && !String(v).includes('.'))) return 'integer';
          if (sample.every(v => !isNaN(Number(v)))) return 'decimal';
          if (sample.every(v => /^\d{4}-\d{2}-\d{2}/.test(String(v)))) return 'date';
          if (sample.every(v => String(v).toLowerCase() === 'true' || String(v).toLowerCase() === 'false')) return 'boolean';
          return 'text';
        };

        const dataType = inferDataType(values);
        let min: any, max: any, mean: number | undefined;

        if (dataType === 'integer' || dataType === 'decimal') {
          const numValues = values.map(Number).filter(n => !isNaN(n));
          if (numValues.length > 0) {
            min = Math.min(...numValues);
            max = Math.max(...numValues);
            mean = numValues.reduce((a, b) => a + b, 0) / numValues.length;
          }
        } else if (dataType === 'text') {
          const lengths = values.map(v => String(v).length);
          min = Math.min(...lengths);
          max = Math.max(...lengths);
          mean = lengths.reduce((a, b) => a + b, 0) / lengths.length;
        }

        const violations: QualityViolation[] = [];
        
        if (nullCount / data.length > 0.5) {
          violations.push({
            rule: 'High Null Percentage',
            severity: 'warning',
            count: nullCount,
            description: `${((nullCount / data.length) * 100).toFixed(1)}% of values are null`
          });
        }

        if (distinctValues.length === 1) {
          violations.push({
            rule: 'Single Value Column',
            severity: 'info',
            count: 1,
            description: 'Column contains only one unique value'
          });
        }

        return {
          columnName: columnName,
          dataType,
          nullCount,
          nullPercentage: (nullCount / data.length) * 100,
          distinctCount: distinctValues.length,
          uniqueValues: distinctValues.slice(0, 20),
          topValues,
          min,
          max,
          mean,
          patterns: [],
          violations
        };
      });

      const qualityScore = columnProfiles.reduce((acc, col) => {
        let score = 100;
        col.violations.forEach(violation => {
          if (violation.severity === 'error') score -= 20;
          else if (violation.severity === 'warning') score -= 10;
          else if (violation.severity === 'info') score -= 5;
        });
        return acc + Math.max(score, 0);
      }, 0) / columnProfiles.length;

      return {
        tableName: file.name.replace(/\.[^/.]+$/, ''),
        rowCount: data.length,
        columnCount: columns.length,
        columns: columnProfiles,
        qualityScore: Math.round(qualityScore)
      };
    } catch (error) {
      console.error('Fallback profile generation failed:', error);
      return null;
    }
  };


  useEffect(() => {
    if (appState.dataFiles.length > 0 && appState.profiles.length === 0) {
      generateProfiles();
    }
  }, [appState.dataFiles.length, appState.profiles.length, generateProfiles]);

  const handleRowExpand = (columnName: string) => {
    const newExpanded = new Set(expandedRows);
    if (newExpanded.has(columnName)) {
      newExpanded.delete(columnName);
    } else {
      newExpanded.add(columnName);
    }
    setExpandedRows(newExpanded);
  };

  const exportToExcel = () => {
    if (!selectedTable) return;
    
    const profile = appState.profiles.find(p => p.tableName === selectedTable);
    if (!profile) return;

    const ws = XLSX.utils.json_to_sheet(
      profile.columns.map(col => ({
        'Column Name': col.columnName,
        'Data Type': col.dataType,
        'Null Count': col.nullCount,
        'Null %': col.nullPercentage.toFixed(2),
        'Distinct Count': col.distinctCount,
        'Min': col.min,
        'Max': col.max,
        'Mean': col.mean?.toFixed(2) || '',
        'Violations': col.violations.length
      }))
    );

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Column Profile');
    
    const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const data = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    saveAs(data, `${selectedTable}_profile.xlsx`);
  };

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'error': return <ErrorIcon color="error" fontSize="small" />;
      case 'warning': return <WarningIcon color="warning" fontSize="small" />;
      case 'info': return <InfoIcon color="info" fontSize="small" />;
      default: return null;
    }
  };

  if (appState.dataFiles.length === 0) {
    return (
      <Box>
        <Typography variant="h4" gutterBottom>Column Profiling</Typography>
        <Alert severity="info">
          Please upload data files in the Data Inputs tab to begin column profiling.
        </Alert>
      </Box>
    );
  }

  return (
    <Box>
      <Typography variant="h4" gutterBottom>Column Profiling</Typography>
      <Typography variant="body1" color="text.secondary" paragraph>
        Analyze your data quality, patterns, and statistics for each column.
      </Typography>

      {isProcessing && (
        <Box sx={{ mb: 3 }}>
          <Typography variant="body2" gutterBottom>Processing data files...</Typography>
          <LinearProgress />
        </Box>
      )}

      <Grid container spacing={3}>
        {/* Table Selection */}
        <Grid item xs={12} md={3}>
          <Paper elevation={2} sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>Tables</Typography>
            {appState.profiles.map((profile) => (
              <Card
                key={profile.tableName}
                sx={{
                  mb: 1,
                  cursor: 'pointer',
                  bgcolor: selectedTable === profile.tableName ? 'primary.light' : 'background.paper'
                }}
                onClick={() => setSelectedTable(profile.tableName)}
              >
                <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                  <Typography variant="subtitle2">{profile.tableName}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {profile.rowCount} rows • {profile.columnCount} columns
                  </Typography>
                  <Box sx={{ mt: 1 }}>
                    <Chip 
                      label={`Quality: ${profile.qualityScore}%`} 
                      size="small" 
                      color={profile.qualityScore > 80 ? 'success' : profile.qualityScore > 60 ? 'warning' : 'error'}
                    />
                  </Box>
                </CardContent>
              </Card>
            ))}
          </Paper>
        </Grid>

        {/* Column Details */}
        <Grid item xs={12} md={9}>
          {selectedTable ? (
            <Paper elevation={2} sx={{ p: 2 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Typography variant="h6">{selectedTable} - Column Analysis</Typography>
                <Button
                  startIcon={<DownloadIcon />}
                  onClick={exportToExcel}
                  variant="outlined"
                >
                  Export Excel
                </Button>
              </Box>

              <TableContainer>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>Column</TableCell>
                      <TableCell>Type</TableCell>
                      <TableCell align="right">Null %</TableCell>
                      <TableCell align="right">Distinct</TableCell>
                      <TableCell align="right">Min/Max</TableCell>
                      <TableCell>Violations</TableCell>
                      <TableCell></TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {appState.profiles.find(p => p.tableName === selectedTable)?.columns.map((column) => (
                      <React.Fragment key={column.columnName}>
                        <TableRow>
                          <TableCell>{column.columnName}</TableCell>
                          <TableCell>
                            <Chip label={column.dataType} size="small" />
                          </TableCell>
                          <TableCell align="right">
                            {column.nullPercentage.toFixed(1)}%
                          </TableCell>
                          <TableCell align="right">{column.distinctCount}</TableCell>
                          <TableCell align="right">
                            {column.min !== undefined && column.max !== undefined
                              ? `${column.min} / ${column.max}`
                              : '-'}
                          </TableCell>
                          <TableCell>
                            {column.violations.map((violation, idx) => (
                              <Chip
                                key={idx}
                                icon={getSeverityIcon(violation.severity)}
                                label={violation.rule}
                                size="small"
                                sx={{ mr: 0.5, mb: 0.5 }}
                                color={violation.severity === 'error' ? 'error' : 
                                       violation.severity === 'warning' ? 'warning' : 'default'}
                              />
                            ))}
                          </TableCell>
                          <TableCell>
                            <IconButton
                              onClick={() => handleRowExpand(column.columnName)}
                              sx={{
                                transform: expandedRows.has(column.columnName) ? 'rotate(180deg)' : 'rotate(0deg)',
                                transition: 'transform 0.2s'
                              }}
                            >
                              <ExpandMoreIcon />
                            </IconButton>
                          </TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell colSpan={7} sx={{ py: 0, border: 0 }}>
                            <Collapse in={expandedRows.has(column.columnName)}>
                              <Box sx={{ p: 2, bgcolor: 'grey.50' }}>
                                <Typography variant="subtitle2" gutterBottom>Top Values:</Typography>
                                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2 }}>
                                  {column.topValues.slice(0, 10).map((item, idx) => (
                                    <Chip 
                                      key={idx}
                                      label={`${item.value} (${item.count})`}
                                      size="small"
                                      variant="outlined"
                                    />
                                  ))}
                                </Box>
                                {column.violations.length > 0 && (
                                  <>
                                    <Typography variant="subtitle2" gutterBottom>Quality Issues:</Typography>
                                    {column.violations.map((violation, idx) => (
                                      <Alert key={idx} severity={violation.severity} sx={{ mb: 1 }}>
                                        <strong>{violation.rule}:</strong> {violation.description}
                                      </Alert>
                                    ))}
                                  </>
                                )}
                              </Box>
                            </Collapse>
                          </TableCell>
                        </TableRow>
                      </React.Fragment>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Paper>
          ) : (
            <Paper elevation={2} sx={{ p: 4, textAlign: 'center' }}>
              <Typography variant="h6" color="text.secondary">
                Select a table to view column profiling details
              </Typography>
            </Paper>
          )}
        </Grid>
      </Grid>
    </Box>
  );
};

export default ColumnProfilingTab;