import React, { useState, useCallback } from 'react';
import {
  Box,
  Grid,
  Paper,
  Typography,
  Button,
  Card,
  CardContent,
  CardActions,
  Chip,
  List,
  ListItem,
  ListItemText,
  Divider,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from '@mui/material';
import {
  AutoFixHigh as AutoFixHighIcon,
  Download as DownloadIcon,
  Add as AddIcon,
  Key as KeyIcon,
  Link as LinkIcon,
} from '@mui/icons-material';
import { AppState, Entity, Relationship, ColumnDefinition } from '../../types';
import { apiService } from '../../services/api';

interface ModelingTabProps {
  appState: AppState;
  onUpdate: (updates: Partial<AppState>) => void;
}

const ModelingTab: React.FC<ModelingTabProps> = ({ appState, onUpdate }) => {
  const [selectedEntity, setSelectedEntity] = useState<string | null>(null);
  const [addEntityDialog, setAddEntityDialog] = useState(false);
  const [addRelationshipDialog, setAddRelationshipDialog] = useState(false);
  const [newEntity, setNewEntity] = useState({ name: '', columns: [] as ColumnDefinition[] });
  const [newRelationship, setNewRelationship] = useState({
    fromEntity: '',
    toEntity: '',
    fromColumn: '',
    toColumn: '',
    type: 'one-to-many' as const,
    name: ''
  });

  const autoInferEntities = useCallback(async () => {
    if (appState.profiles.length === 0) {
      alert('No data profiles available. Please upload and profile data first.');
      return;
    }

    try {
      // Use backend API to infer schema
      const result = await apiService.inferSchema(appState.profiles);
      onUpdate({ 
        entities: result.entities, 
        relationships: result.relationships 
      });
    } catch (error) {
      console.error('Error inferring entities from backend:', error);
      
      // Fallback to frontend inference if backend fails
      const entities: Entity[] = [];
      
      appState.profiles.forEach((profile) => {
        const columns: ColumnDefinition[] = profile.columns.map((col) => ({
          name: col.columnName,
          type: col.dataType,
          description: `Inferred from ${profile.tableName}`,
          nullable: col.nullPercentage > 0,
          primaryKey: col.columnName.toLowerCase().includes('id') && col.distinctCount === profile.rowCount,
        }));

        const primaryKeys = columns.filter(col => col.primaryKey).map(col => col.name);
        if (primaryKeys.length === 0 && columns.length > 0) {
          const firstColumn = columns[0];
          if (firstColumn.name.toLowerCase().includes('id')) {
            firstColumn.primaryKey = true;
            primaryKeys.push(firstColumn.name);
          }
        }

        entities.push({
          id: profile.tableName,
          name: profile.tableName,
          columns,
          primaryKeys,
          relationships: []
        });
      });

      const relationships: Relationship[] = [];
      entities.forEach((entity1) => {
        entity1.columns.forEach((col1) => {
          if (col1.name.toLowerCase().endsWith('_id') || col1.name.toLowerCase().includes('id')) {
            entities.forEach((entity2) => {
              if (entity1.id !== entity2.id) {
                const potentialMatch = entity2.columns.find(col2 => 
                  col2.primaryKey && (
                    col1.name.toLowerCase().includes(entity2.name.toLowerCase()) ||
                    col1.name.toLowerCase().replace('_id', '') === col2.name.toLowerCase()
                  )
                );

                if (potentialMatch) {
                  const relationshipId = `${entity1.id}_${entity2.id}_${col1.name}_${potentialMatch.name}`;
                  if (!relationships.find(r => r.id === relationshipId)) {
                    relationships.push({
                      id: relationshipId,
                      fromEntity: entity1.id,
                      toEntity: entity2.id,
                      fromColumn: col1.name,
                      toColumn: potentialMatch.name,
                      type: 'many-to-one',
                      name: `${entity1.name} -> ${entity2.name}`
                    });
                  }
                }
              }
            });
          }
        });
      });

      onUpdate({ entities, relationships });
    }
  }, [appState.profiles, onUpdate]);

  const handleAddEntity = () => {
    if (!newEntity.name) return;

    const entity: Entity = {
      id: Date.now().toString(),
      name: newEntity.name,
      columns: newEntity.columns,
      primaryKeys: newEntity.columns.filter(c => c.primaryKey).map(c => c.name),
      relationships: []
    };

    onUpdate({ entities: [...appState.entities, entity] });
    setNewEntity({ name: '', columns: [] });
    setAddEntityDialog(false);
  };

  const handleAddRelationship = () => {
    if (!newRelationship.fromEntity || !newRelationship.toEntity) return;

    const relationship: Relationship = {
      id: Date.now().toString(),
      ...newRelationship,
      name: newRelationship.name || `${newRelationship.fromEntity} -> ${newRelationship.toEntity}`
    };

    onUpdate({ relationships: [...appState.relationships, relationship] });
    setNewRelationship({
      fromEntity: '',
      toEntity: '',
      fromColumn: '',
      toColumn: '',
      type: 'one-to-many',
      name: ''
    });
    setAddRelationshipDialog(false);
  };

  const exportSchema = async (format: 'sql' | 'json' | 'yaml') => {
    try {
      // Use backend API for export
      const result = await apiService.exportSchema(format, appState.entities, appState.relationships);
      
      const blob = new Blob([result.content], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `schema.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Backend export failed, using frontend fallback:', error);
      
      // Fallback to frontend export
      let output = '';

      if (format === 'sql') {
        appState.entities.forEach((entity) => {
          output += `-- Table: ${entity.name}\n`;
          output += `CREATE TABLE ${entity.name} (\n`;
          
          entity.columns.forEach((column, index) => {
            const nullable = column.nullable ? '' : ' NOT NULL';
            const pk = column.primaryKey ? ' PRIMARY KEY' : '';
            output += `  ${column.name} ${column.type.toUpperCase()}${nullable}${pk}`;
            if (index < entity.columns.length - 1) output += ',';
            output += '\n';
          });
          
          output += ');\n\n';

          entity.columns.forEach((column) => {
            if (column.description) {
              output += `COMMENT ON COLUMN ${entity.name}.${column.name} IS '${column.description}';\n`;
            }
          });
        });

        appState.relationships.forEach((rel) => {
          output += `-- Foreign Key: ${rel.name}\n`;
          output += `ALTER TABLE ${rel.fromEntity} ADD CONSTRAINT fk_${rel.id} `;
          output += `FOREIGN KEY (${rel.fromColumn}) REFERENCES ${rel.toEntity}(${rel.toColumn});\n\n`;
        });
      } else if (format === 'json') {
        output = JSON.stringify({ entities: appState.entities, relationships: appState.relationships }, null, 2);
      } else if (format === 'yaml') {
        output = `entities:\n`;
        appState.entities.forEach((entity) => {
          output += `  - name: ${entity.name}\n`;
          output += `    columns:\n`;
          entity.columns.forEach((column) => {
            output += `      - name: ${column.name}\n`;
            output += `        type: ${column.type}\n`;
            output += `        nullable: ${column.nullable}\n`;
            output += `        primary_key: ${column.primaryKey}\n`;
          });
        });
        output += `relationships:\n`;
        appState.relationships.forEach((rel) => {
          output += `  - name: ${rel.name}\n`;
          output += `    from_entity: ${rel.fromEntity}\n`;
          output += `    to_entity: ${rel.toEntity}\n`;
          output += `    type: ${rel.type}\n`;
        });
      }

      const blob = new Blob([output], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `schema.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  if (appState.profiles.length === 0) {
    return (
      <Box>
        <Typography variant="h4" gutterBottom>Conceptual & Logical Modeling</Typography>
        <Alert severity="info">
          Please upload and profile data files first to begin conceptual and logical modeling.
        </Alert>
      </Box>
    );
  }

  return (
    <Box>
      <Typography variant="h4" gutterBottom>Conceptual & Logical Modeling</Typography>
      <Typography variant="body1" color="text.secondary" paragraph>
        Automatically infer entities, relationships, and create logical data models from your profiled data.
      </Typography>

      <Box sx={{ mb: 3 }}>
        <Button
          variant="contained"
          startIcon={<AutoFixHighIcon />}
          onClick={autoInferEntities}
          sx={{ mr: 2 }}
        >
          Auto-Infer Entities & Relationships
        </Button>
        <Button
          variant="outlined"
          startIcon={<AddIcon />}
          onClick={() => setAddEntityDialog(true)}
          sx={{ mr: 2 }}
        >
          Add Entity
        </Button>
        <Button
          variant="outlined"
          startIcon={<LinkIcon />}
          onClick={() => setAddRelationshipDialog(true)}
        >
          Add Relationship
        </Button>
      </Box>

      <Grid container spacing={3}>
        {/* Entities List */}
        <Grid item xs={12} md={6}>
          <Paper elevation={2} sx={{ p: 2, height: 600, overflow: 'auto' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="h6">Entities ({appState.entities.length})</Typography>
              <Box>
                <Button size="small" onClick={() => exportSchema('sql')}>SQL</Button>
                <Button size="small" onClick={() => exportSchema('json')}>JSON</Button>
                <Button size="small" onClick={() => exportSchema('yaml')}>YAML</Button>
              </Box>
            </Box>
            
            {appState.entities.map((entity) => (
              <Card
                key={entity.id}
                sx={{
                  mb: 2,
                  cursor: 'pointer',
                  bgcolor: selectedEntity === entity.id ? 'primary.light' : 'background.paper'
                }}
                onClick={() => setSelectedEntity(selectedEntity === entity.id ? null : entity.id)}
              >
                <CardContent sx={{ pb: 1 }}>
                  <Typography variant="h6">{entity.name}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {entity.columns.length} columns • {entity.primaryKeys.length} primary keys
                  </Typography>
                  <Box sx={{ mt: 1 }}>
                    {entity.primaryKeys.map((pk) => (
                      <Chip key={pk} icon={<KeyIcon />} label={pk} size="small" color="primary" sx={{ mr: 0.5 }} />
                    ))}
                  </Box>
                </CardContent>
                {selectedEntity === entity.id && (
                  <CardContent sx={{ pt: 0 }}>
                    <Divider sx={{ mb: 2 }} />
                    <Typography variant="subtitle2" gutterBottom>Columns:</Typography>
                    <List dense>
                      {entity.columns.map((column) => (
                        <ListItem key={column.name} sx={{ px: 0 }}>
                          <ListItemText
                            primary={
                              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                <Typography variant="body2" sx={{ mr: 1 }}>
                                  {column.name}
                                </Typography>
                                <Chip label={column.type} size="small" sx={{ mr: 1 }} />
                                {column.primaryKey && <Chip label="PK" size="small" color="primary" sx={{ mr: 1 }} />}
                                {!column.nullable && <Chip label="NOT NULL" size="small" color="warning" />}
                              </Box>
                            }
                            secondary={column.description}
                          />
                        </ListItem>
                      ))}
                    </List>
                  </CardContent>
                )}
              </Card>
            ))}
          </Paper>
        </Grid>

        {/* Relationships List */}
        <Grid item xs={12} md={6}>
          <Paper elevation={2} sx={{ p: 2, height: 600, overflow: 'auto' }}>
            <Typography variant="h6" gutterBottom>Relationships ({appState.relationships.length})</Typography>
            
            {appState.relationships.map((relationship) => (
              <Card key={relationship.id} sx={{ mb: 2 }}>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    {relationship.name || `${relationship.fromEntity} → ${relationship.toEntity}`}
                  </Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                    <Chip label={relationship.fromEntity} color="primary" sx={{ mr: 1 }} />
                    <Typography variant="body2" sx={{ mr: 1 }}>
                      ({relationship.fromColumn})
                    </Typography>
                    <Typography variant="body2" sx={{ mr: 1 }}>→</Typography>
                    <Chip label={relationship.toEntity} color="secondary" sx={{ mr: 1 }} />
                    <Typography variant="body2">
                      ({relationship.toColumn})
                    </Typography>
                  </Box>
                  <Chip
                    label={relationship.type.replace('-', ' ').toUpperCase()}
                    variant="outlined"
                    size="small"
                  />
                </CardContent>
              </Card>
            ))}
          </Paper>
        </Grid>
      </Grid>

      {/* Add Entity Dialog */}
      <Dialog open={addEntityDialog} onClose={() => setAddEntityDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add New Entity</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            label="Entity Name"
            value={newEntity.name}
            onChange={(e) => setNewEntity({ ...newEntity, name: e.target.value })}
            margin="normal"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAddEntityDialog(false)}>Cancel</Button>
          <Button onClick={handleAddEntity} variant="contained">Add</Button>
        </DialogActions>
      </Dialog>

      {/* Add Relationship Dialog */}
      <Dialog open={addRelationshipDialog} onClose={() => setAddRelationshipDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add New Relationship</DialogTitle>
        <DialogContent>
          <FormControl fullWidth margin="normal">
            <InputLabel>From Entity</InputLabel>
            <Select
              value={newRelationship.fromEntity}
              onChange={(e) => setNewRelationship({ ...newRelationship, fromEntity: e.target.value })}
            >
              {appState.entities.map((entity) => (
                <MenuItem key={entity.id} value={entity.id}>
                  {entity.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          
          <FormControl fullWidth margin="normal">
            <InputLabel>To Entity</InputLabel>
            <Select
              value={newRelationship.toEntity}
              onChange={(e) => setNewRelationship({ ...newRelationship, toEntity: e.target.value })}
            >
              {appState.entities.map((entity) => (
                <MenuItem key={entity.id} value={entity.id}>
                  {entity.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl fullWidth margin="normal">
            <InputLabel>Relationship Type</InputLabel>
            <Select
              value={newRelationship.type}
              onChange={(e) => setNewRelationship({ ...newRelationship, type: e.target.value as any })}
            >
              <MenuItem value="one-to-one">One to One</MenuItem>
              <MenuItem value="one-to-many">One to Many</MenuItem>
              <MenuItem value="many-to-one">Many to One</MenuItem>
              <MenuItem value="many-to-many">Many to Many</MenuItem>
            </Select>
          </FormControl>

          <TextField
            fullWidth
            label="Relationship Name (optional)"
            value={newRelationship.name}
            onChange={(e) => setNewRelationship({ ...newRelationship, name: e.target.value })}
            margin="normal"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAddRelationshipDialog(false)}>Cancel</Button>
          <Button onClick={handleAddRelationship} variant="contained">Add</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default ModelingTab;