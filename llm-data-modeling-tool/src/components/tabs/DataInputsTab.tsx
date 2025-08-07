import React, { useCallback } from 'react';
import {
  Box,
  Grid,
  Paper,
  Typography,
  Button,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  IconButton,
  Alert,
} from '@mui/material';
import {
  CloudUpload as CloudUploadIcon,
  Description as DescriptionIcon,
  Delete as DeleteIcon,
  Storage as StorageIcon,
} from '@mui/icons-material';
import { AppState, DataFile } from '../../types';
import { apiService } from '../../services/api';

interface DataInputsTabProps {
  appState: AppState;
  onUpdate: (updates: Partial<AppState>) => void;
}

const DataInputsTab: React.FC<DataInputsTabProps> = ({ appState, onUpdate }) => {
  const handleFileUpload = useCallback(async (event: React.ChangeEvent<HTMLInputElement>, fileType: string) => {
    const files = event.target.files;
    if (!files) return;

    for (const file of Array.from(files)) {
      try {
        // Try backend upload first
        const backendResult = await apiService.uploadFile(file);
        
        if (backendResult.success) {
          const newDataFile: DataFile = {
            id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
            name: backendResult.filename,
            type: backendResult.format as 'csv' | 'tsv' | 'parquet' | 'sql' | 'json',
            content: JSON.stringify(backendResult.data),
            size: file.size,
            lastModified: file.lastModified,
          };

          onUpdate({
            dataFiles: [...appState.dataFiles, newDataFile],
          });
        } else {
          throw new Error(backendResult.error || 'Upload failed');
        }
      } catch (error) {
        console.error(`Backend upload failed for ${file.name}, using frontend fallback:`, error);
        
        // Fallback to frontend file reading
        const reader = new FileReader();
        reader.onload = (e) => {
          const content = e.target?.result;
          if (!content) return;

          const newDataFile: DataFile = {
            id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
            name: file.name,
            type: fileType as 'csv' | 'tsv' | 'parquet' | 'sql' | 'json',
            content,
            size: file.size,
            lastModified: file.lastModified,
          };

          onUpdate({
            dataFiles: [...appState.dataFiles, newDataFile],
          });
        };
        
        if (fileType === 'parquet') {
          reader.readAsArrayBuffer(file);
        } else {
          reader.readAsText(file);
        }
      }
    }

    event.target.value = '';
  }, [appState.dataFiles, onUpdate]);

  const handleRemoveFile = useCallback((fileId: string) => {
    onUpdate({
      dataFiles: appState.dataFiles.filter((file) => file.id !== fileId),
    });
  }, [appState.dataFiles, onUpdate]);

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getFileIcon = (fileType: string) => {
    switch (fileType) {
      case 'csv':
      case 'tsv':
        return <DescriptionIcon color="primary" />;
      case 'sql':
        return <StorageIcon color="secondary" />;
      case 'parquet':
        return <StorageIcon color="success" />;
      default:
        return <DescriptionIcon />;
    }
  };

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Data Inputs
      </Typography>
      <Typography variant="body1" color="text.secondary" paragraph>
        Upload your data files, data dictionaries, and DDL structures to begin the modeling process.
      </Typography>

      <Grid container spacing={3}>
        {/* Sample Data Files */}
        <Grid item xs={12} md={6}>
          <Paper elevation={2} sx={{ p: 3, height: '100%' }}>
            <Typography variant="h6" gutterBottom>
              Sample Data Files
            </Typography>
            <Typography variant="body2" color="text.secondary" paragraph>
              Upload CSV, TSV, or Parquet files containing sample data for entities like Customers, Sales, Claims, etc.
            </Typography>
            
            <Box sx={{ mb: 2 }}>
              <input
                accept=".csv,.tsv,.parquet"
                style={{ display: 'none' }}
                id="sample-data-upload"
                type="file"
                multiple
                onChange={(e) => {
                  const extension = e.target.files?.[0]?.name.split('.').pop()?.toLowerCase();
                  let fileType = 'csv';
                  if (extension === 'tsv') fileType = 'tsv';
                  else if (extension === 'parquet') fileType = 'parquet';
                  handleFileUpload(e, fileType);
                }}
              />
              <label htmlFor="sample-data-upload">
                <Button
                  variant="contained"
                  component="span"
                  startIcon={<CloudUploadIcon />}
                  fullWidth
                >
                  Upload Sample Data Files
                </Button>
              </label>
            </Box>

            <List dense>
              {appState.dataFiles
                .filter((file) => ['csv', 'tsv', 'parquet'].includes(file.type))
                .map((file) => (
                  <ListItem
                    key={file.id}
                    secondaryAction={
                      <IconButton edge="end" onClick={() => handleRemoveFile(file.id)}>
                        <DeleteIcon />
                      </IconButton>
                    }
                  >
                    <ListItemIcon>{getFileIcon(file.type)}</ListItemIcon>
                    <ListItemText
                      primary={file.name}
                      secondary={`${file.type.toUpperCase()} • ${formatFileSize(file.size)}`}
                    />
                  </ListItem>
                ))}
            </List>
          </Paper>
        </Grid>

        {/* Data Dictionaries */}
        <Grid item xs={12} md={6}>
          <Paper elevation={2} sx={{ p: 3, height: '100%' }}>
            <Typography variant="h6" gutterBottom>
              Data Dictionaries
            </Typography>
            <Typography variant="body2" color="text.secondary" paragraph>
              Upload JSON or CSV files containing column definitions, data types, and descriptions.
            </Typography>
            
            <Box sx={{ mb: 2 }}>
              <input
                accept=".json,.csv"
                style={{ display: 'none' }}
                id="dictionary-upload"
                type="file"
                multiple
                onChange={(e) => handleFileUpload(e, 'json')}
              />
              <label htmlFor="dictionary-upload">
                <Button
                  variant="contained"
                  component="span"
                  startIcon={<CloudUploadIcon />}
                  fullWidth
                >
                  Upload Data Dictionaries
                </Button>
              </label>
            </Box>

            <List dense>
              {appState.dataFiles
                .filter((file) => file.type === 'json')
                .map((file) => (
                  <ListItem
                    key={file.id}
                    secondaryAction={
                      <IconButton edge="end" onClick={() => handleRemoveFile(file.id)}>
                        <DeleteIcon />
                      </IconButton>
                    }
                  >
                    <ListItemIcon>{getFileIcon(file.type)}</ListItemIcon>
                    <ListItemText
                      primary={file.name}
                      secondary={`Dictionary • ${formatFileSize(file.size)}`}
                    />
                  </ListItem>
                ))}
            </List>
          </Paper>
        </Grid>

        {/* DDL Structure Files */}
        <Grid item xs={12}>
          <Paper elevation={2} sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              DDL Structure Files
            </Typography>
            <Typography variant="body2" color="text.secondary" paragraph>
              Upload SQL files containing Data Definition Language (DDL) statements for existing database structures.
            </Typography>
            
            <Box sx={{ mb: 2, maxWidth: 300 }}>
              <input
                accept=".sql"
                style={{ display: 'none' }}
                id="ddl-upload"
                type="file"
                multiple
                onChange={(e) => handleFileUpload(e, 'sql')}
              />
              <label htmlFor="ddl-upload">
                <Button
                  variant="contained"
                  component="span"
                  startIcon={<CloudUploadIcon />}
                  fullWidth
                >
                  Upload DDL Files
                </Button>
              </label>
            </Box>

            <List dense>
              {appState.dataFiles
                .filter((file) => file.type === 'sql')
                .map((file) => (
                  <ListItem
                    key={file.id}
                    secondaryAction={
                      <IconButton edge="end" onClick={() => handleRemoveFile(file.id)}>
                        <DeleteIcon />
                      </IconButton>
                    }
                  >
                    <ListItemIcon>{getFileIcon(file.type)}</ListItemIcon>
                    <ListItemText
                      primary={file.name}
                      secondary={`DDL Structure • ${formatFileSize(file.size)}`}
                    />
                  </ListItem>
                ))}
            </List>
          </Paper>
        </Grid>

        {appState.dataFiles.length === 0 && (
          <Grid item xs={12}>
            <Alert severity="info">
              No files uploaded yet. Upload your data files to begin the modeling process.
            </Alert>
          </Grid>
        )}
      </Grid>
    </Box>
  );
};

export default DataInputsTab;