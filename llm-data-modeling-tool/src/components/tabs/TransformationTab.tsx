import React, { useState, useCallback } from 'react';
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
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Chip,
  Alert,
  Card,
  CardContent,
  IconButton,
  Tabs,
  Tab,
} from '@mui/material';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  Download as DownloadIcon,
  PlayArrow as PlayArrowIcon,
  Visibility as VisibilityIcon,
} from '@mui/icons-material';
import { AppState, TransformationMapping } from '../../types';
import * as XLSX from 'xlsx';
import { apiService } from '../../services/api';

interface TransformationTabProps {
  appState: AppState;
  onUpdate: (updates: Partial<AppState>) => void;
}

const TransformationTab: React.FC<TransformationTabProps> = ({ appState, onUpdate }) => {
  const [addMappingDialog, setAddMappingDialog] = useState(false);
  const [previewDialog, setPreviewDialog] = useState(false);
  const [activeTab, setActiveTab] = useState(0);
  const [newMapping, setNewMapping] = useState({
    sourceColumn: '',
    targetColumn: '',
    sourceTable: '',
    targetTable: '',
    expression: '',
    transformationType: 'direct' as const,
  });
  const [previewData, setPreviewData] = useState<any[]>([]);

  const handleAddMapping = useCallback(() => {
    if (!newMapping.sourceColumn || !newMapping.targetColumn) return;

    const mapping: TransformationMapping = {
      id: Date.now().toString(),
      ...newMapping,
    };

    onUpdate({
      transformations: [...appState.transformations, mapping],
    });

    setNewMapping({
      sourceColumn: '',
      targetColumn: '',
      sourceTable: '',
      targetTable: '',
      expression: '',
      transformationType: 'direct',
    });
    setAddMappingDialog(false);
  }, [newMapping, appState.transformations, onUpdate]);

  const handleRemoveMapping = useCallback((mappingId: string) => {
    onUpdate({
      transformations: appState.transformations.filter((t) => t.id !== mappingId),
    });
  }, [appState.transformations, onUpdate]);

  const generatePreview = useCallback(async () => {
    if (appState.transformations.length === 0) {
      alert('No transformation mappings defined. Please add some mappings first.');
      return;
    }

    if (appState.dataFiles.length === 0) {
      alert('No source data available. Please upload data files first.');
      return;
    }

    try {
      // Get source data from the first available data file
      const sourceFile = appState.dataFiles.find(f => ['csv', 'tsv', 'json'].includes(f.type));
      if (!sourceFile) {
        alert('No compatible data files found for preview.');
        return;
      }

      let sourceData: any = {};
      
      if (sourceFile.type === 'csv' || sourceFile.type === 'tsv') {
        const content = sourceFile.content as string;
        const lines = content.split('\n').filter(line => line.trim());
        if (lines.length < 2) return;

        const headers = lines[0].split(sourceFile.type === 'tsv' ? '\t' : ',').map(h => h.trim().replace(/"/g, ''));
        const dataRows = lines.slice(1).map(line => 
          line.split(sourceFile.type === 'tsv' ? '\t' : ',').map(cell => cell.trim().replace(/"/g, ''))
        );
        
        sourceData = dataRows.slice(0, 10).map(row => {
          const obj: any = {};
          headers.forEach((header, idx) => {
            obj[header] = row[idx] || null;
          });
          return obj;
        });
      } else if (sourceFile.type === 'json') {
        const content = sourceFile.content as string;
        const jsonData = JSON.parse(content);
        sourceData = Array.isArray(jsonData) ? jsonData.slice(0, 10) : [jsonData];
      }

      // Use backend API for transformation preview
      try {
        const result = await apiService.previewTransformation({
          mappings: appState.transformations,
          source_data: { data: sourceData },
          preview_rows: 10
        });

        if (result.success && result.preview_data) {
          setPreviewData(result.preview_data);
        } else {
          throw new Error(result.error || 'Unknown preview error');
        }
      } catch (error) {
        console.error('Backend preview failed, using frontend fallback:', error);
        
        // Fallback to simple frontend preview
        const previewData = sourceData.slice(0, 5).map((row: any, index: number) => {
          const transformedRow: any = { ...row };
          
          appState.transformations.forEach((mapping) => {
            if (mapping.transformationType === 'direct' && row[mapping.sourceColumn] !== undefined) {
              transformedRow[mapping.targetColumn] = row[mapping.sourceColumn];
            } else if (mapping.transformationType === 'constant' && mapping.expression) {
              transformedRow[mapping.targetColumn] = mapping.expression;
            } else if (mapping.transformationType === 'calculated' && mapping.expression) {
              // Simple expression evaluation (in production, use a safer approach)
              try {
                transformedRow[mapping.targetColumn] = eval(mapping.expression.replace(/source_df\[(['"]\w+['"])\]/g, (match, col) => {
                  const colName = col.replace(/['"]/g, '');
                  return `row['${colName}']`;
                }));
              } catch {
                transformedRow[mapping.targetColumn] = null;
              }
            }
          });
          
          return transformedRow;
        });
        
        setPreviewData(previewData);
      }

      setPreviewDialog(true);
    } catch (error) {
      console.error('Error generating preview:', error);
      alert('Error generating preview. Please check your data files and mappings.');
    }
  }, [appState.transformations, appState.dataFiles]);

  const exportMappings = useCallback((format: 'xlsx' | 'sql' | 'py' | 'json') => {
    if (format === 'xlsx') {
      const ws = XLSX.utils.json_to_sheet(
        appState.transformations.map(t => ({
          'Source Table': t.sourceTable || '',
          'Source Column': t.sourceColumn,
          'Target Table': t.targetTable || '',
          'Target Column': t.targetColumn,
          'Transformation Type': t.transformationType,
          'Expression': t.expression || '',
        }))
      );

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Transformations');
      
      const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      const data = new Blob([excelBuffer], { 
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' 
      });
      
      const url = URL.createObjectURL(data);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'transformations.xlsx';
      a.click();
      URL.revokeObjectURL(url);
    } else if (format === 'sql') {
      let sql = '-- Data Transformation SQL\n\n';
      
      appState.transformations.forEach((t) => {
        sql += `-- Mapping: ${t.sourceColumn} -> ${t.targetColumn}\n`;
        if (t.transformationType === 'direct') {
          sql += `UPDATE target_table SET ${t.targetColumn} = source_table.${t.sourceColumn};\n`;
        } else if (t.transformationType === 'calculated' && t.expression) {
          sql += `UPDATE target_table SET ${t.targetColumn} = ${t.expression};\n`;
        }
        sql += '\n';
      });

      const blob = new Blob([sql], { type: 'text/sql' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'transformations.sql';
      a.click();
      URL.revokeObjectURL(url);
    } else if (format === 'py') {
      let python = '# Data Transformation Python Script\nimport pandas as pd\n\n';
      python += 'def apply_transformations(source_df, target_df):\n';
      
      appState.transformations.forEach((t) => {
        python += `    # Mapping: ${t.sourceColumn} -> ${t.targetColumn}\n`;
        if (t.transformationType === 'direct') {
          python += `    target_df['${t.targetColumn}'] = source_df['${t.sourceColumn}']\n`;
        } else if (t.transformationType === 'calculated' && t.expression) {
          python += `    target_df['${t.targetColumn}'] = ${t.expression}\n`;
        }
        python += '\n';
      });
      
      python += '    return target_df\n';

      const blob = new Blob([python], { type: 'text/python' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'transformations.py';
      a.click();
      URL.revokeObjectURL(url);
    } else if (format === 'json') {
      const json = JSON.stringify(appState.transformations, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'transformations.json';
      a.click();
      URL.revokeObjectURL(url);
    }
  }, [appState.transformations]);

  const getTransformationTypeColor = (type: string) => {
    switch (type) {
      case 'direct': return 'primary';
      case 'calculated': return 'secondary';
      case 'lookup': return 'warning';
      case 'constant': return 'info';
      default: return 'default';
    }
  };

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Transformation & Mapping
      </Typography>
      <Typography variant="body1" color="text.secondary" paragraph>
        Define source-to-target column mappings and transformation logic with preview capabilities.
      </Typography>

      <Box sx={{ mb: 3 }}>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => setAddMappingDialog(true)}
          sx={{ mr: 2 }}
        >
          Add Mapping
        </Button>
        <Button
          variant="outlined"
          startIcon={<PlayArrowIcon />}
          onClick={generatePreview}
          sx={{ mr: 2 }}
        >
          Preview Transformation
        </Button>
        <Button
          variant="outlined"
          startIcon={<DownloadIcon />}
          onClick={() => exportMappings('xlsx')}
          sx={{ mr: 1 }}
        >
          Excel
        </Button>
        <Button
          variant="outlined"
          startIcon={<DownloadIcon />}
          onClick={() => exportMappings('sql')}
          sx={{ mr: 1 }}
        >
          SQL
        </Button>
        <Button
          variant="outlined"
          startIcon={<DownloadIcon />}
          onClick={() => exportMappings('py')}
          sx={{ mr: 1 }}
        >
          Python
        </Button>
        <Button
          variant="outlined"
          startIcon={<DownloadIcon />}
          onClick={() => exportMappings('json')}
        >
          JSON
        </Button>
      </Box>

      {appState.transformations.length === 0 ? (
        <Alert severity="info">
          No transformation mappings defined yet. Click "Add Mapping" to create your first transformation rule.
        </Alert>
      ) : (
        <Grid container spacing={3}>
          <Grid item xs={12}>
            <Paper elevation={2}>
              <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
                <Tabs value={activeTab} onChange={(_, newValue) => setActiveTab(newValue)}>
                  <Tab label={`Mappings (${appState.transformations.length})`} />
                  <Tab label="Mapping Rules Summary" />
                </Tabs>
              </Box>

              {activeTab === 0 && (
                <TableContainer>
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableCell>Source</TableCell>
                        <TableCell>Target</TableCell>
                        <TableCell>Type</TableCell>
                        <TableCell>Expression</TableCell>
                        <TableCell>Actions</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {appState.transformations.map((mapping) => (
                        <TableRow key={mapping.id}>
                          <TableCell>
                            <Box>
                              <Typography variant="body2" fontWeight="bold">
                                {mapping.sourceColumn}
                              </Typography>
                              {mapping.sourceTable && (
                                <Typography variant="caption" color="text.secondary">
                                  from {mapping.sourceTable}
                                </Typography>
                              )}
                            </Box>
                          </TableCell>
                          <TableCell>
                            <Box>
                              <Typography variant="body2" fontWeight="bold">
                                {mapping.targetColumn}
                              </Typography>
                              {mapping.targetTable && (
                                <Typography variant="caption" color="text.secondary">
                                  to {mapping.targetTable}
                                </Typography>
                              )}
                            </Box>
                          </TableCell>
                          <TableCell>
                            <Chip
                              label={mapping.transformationType}
                              color={getTransformationTypeColor(mapping.transformationType)}
                              size="small"
                            />
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
                              {mapping.expression || '-'}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <IconButton
                              onClick={() => handleRemoveMapping(mapping.id)}
                              color="error"
                              size="small"
                            >
                              <DeleteIcon />
                            </IconButton>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}

              {activeTab === 1 && (
                <Box sx={{ p: 3 }}>
                  <Grid container spacing={2}>
                    <Grid item xs={12} sm={6} md={3}>
                      <Card>
                        <CardContent>
                          <Typography variant="h6" color="primary">
                            {appState.transformations.filter(t => t.transformationType === 'direct').length}
                          </Typography>
                          <Typography variant="body2">Direct Mappings</Typography>
                        </CardContent>
                      </Card>
                    </Grid>
                    <Grid item xs={12} sm={6} md={3}>
                      <Card>
                        <CardContent>
                          <Typography variant="h6" color="secondary">
                            {appState.transformations.filter(t => t.transformationType === 'calculated').length}
                          </Typography>
                          <Typography variant="body2">Calculated Fields</Typography>
                        </CardContent>
                      </Card>
                    </Grid>
                    <Grid item xs={12} sm={6} md={3}>
                      <Card>
                        <CardContent>
                          <Typography variant="h6" color="warning.main">
                            {appState.transformations.filter(t => t.transformationType === 'lookup').length}
                          </Typography>
                          <Typography variant="body2">Lookup Fields</Typography>
                        </CardContent>
                      </Card>
                    </Grid>
                    <Grid item xs={12} sm={6} md={3}>
                      <Card>
                        <CardContent>
                          <Typography variant="h6" color="info.main">
                            {appState.transformations.filter(t => t.transformationType === 'constant').length}
                          </Typography>
                          <Typography variant="body2">Constant Values</Typography>
                        </CardContent>
                      </Card>
                    </Grid>
                  </Grid>
                </Box>
              )}
            </Paper>
          </Grid>
        </Grid>
      )}

      {/* Add Mapping Dialog */}
      <Dialog open={addMappingDialog} onClose={() => setAddMappingDialog(false)} maxWidth="md" fullWidth>
        <DialogTitle>Add Transformation Mapping</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={6}>
              <TextField
                fullWidth
                label="Source Table (optional)"
                value={newMapping.sourceTable}
                onChange={(e) => setNewMapping({ ...newMapping, sourceTable: e.target.value })}
              />
            </Grid>
            <Grid item xs={6}>
              <TextField
                fullWidth
                label="Source Column"
                value={newMapping.sourceColumn}
                onChange={(e) => setNewMapping({ ...newMapping, sourceColumn: e.target.value })}
                required
              />
            </Grid>
            <Grid item xs={6}>
              <TextField
                fullWidth
                label="Target Table (optional)"
                value={newMapping.targetTable}
                onChange={(e) => setNewMapping({ ...newMapping, targetTable: e.target.value })}
              />
            </Grid>
            <Grid item xs={6}>
              <TextField
                fullWidth
                label="Target Column"
                value={newMapping.targetColumn}
                onChange={(e) => setNewMapping({ ...newMapping, targetColumn: e.target.value })}
                required
              />
            </Grid>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>Transformation Type</InputLabel>
                <Select
                  value={newMapping.transformationType}
                  onChange={(e) => setNewMapping({ ...newMapping, transformationType: e.target.value as any })}
                  label="Transformation Type"
                >
                  <MenuItem value="direct">Direct Mapping</MenuItem>
                  <MenuItem value="calculated">Calculated Field</MenuItem>
                  <MenuItem value="lookup">Lookup</MenuItem>
                  <MenuItem value="constant">Constant Value</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            {(newMapping.transformationType === 'calculated' || newMapping.transformationType === 'constant') && (
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Expression"
                  value={newMapping.expression}
                  onChange={(e) => setNewMapping({ ...newMapping, expression: e.target.value })}
                  multiline
                  rows={3}
                  placeholder={
                    newMapping.transformationType === 'calculated' 
                      ? "e.g., source_df['first_name'] + ' ' + source_df['last_name']"
                      : "e.g., 'Default Value'"
                  }
                />
              </Grid>
            )}
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAddMappingDialog(false)}>Cancel</Button>
          <Button onClick={handleAddMapping} variant="contained">Add Mapping</Button>
        </DialogActions>
      </Dialog>

      {/* Preview Dialog */}
      <Dialog open={previewDialog} onClose={() => setPreviewDialog(false)} maxWidth="lg" fullWidth>
        <DialogTitle>Transformation Preview</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" paragraph>
            Sample transformation output based on your mapping rules:
          </Typography>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  {previewData.length > 0 && Object.keys(previewData[0]).map((key) => (
                    <TableCell key={key}>{key}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {previewData.map((row, index) => (
                  <TableRow key={index}>
                    {Object.values(row).map((value, idx) => (
                      <TableCell key={idx}>{String(value)}</TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPreviewDialog(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default TransformationTab;