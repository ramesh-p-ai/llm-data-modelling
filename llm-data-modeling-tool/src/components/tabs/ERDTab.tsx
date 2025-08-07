import React, { useCallback, useMemo, useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  List,
  ListItem,
  ListItemText,
  Chip,
  ButtonGroup,
} from '@mui/material';
import {
  Download as DownloadIcon,
  ZoomIn as ZoomInIcon,
  ZoomOut as ZoomOutIcon,
  CenterFocusStrong as CenterFocusStrongIcon,
} from '@mui/icons-material';
import ReactFlow, {
  Node,
  Edge,
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  Position,
  Handle,
} from 'reactflow';
import 'reactflow/dist/style.css';
import { AppState, Entity, Relationship } from '../../types';

interface ERDTabProps {
  appState: AppState;
  onUpdate: (updates: Partial<AppState>) => void;
}

const EntityNode = ({ data }: { data: { entity: Entity; onEntityClick: (entity: Entity) => void } }) => {
  return (
    <div
      style={{
        padding: '10px',
        background: '#fff',
        border: '2px solid #1976d2',
        borderRadius: '8px',
        minWidth: '200px',
        cursor: 'pointer',
        boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
      }}
      onClick={() => data.onEntityClick(data.entity)}
    >
      <Handle type="target" position={Position.Top} style={{ background: '#1976d2' }} />
      <Handle type="source" position={Position.Bottom} style={{ background: '#1976d2' }} />
      <Handle type="source" position={Position.Left} style={{ background: '#1976d2' }} />
      <Handle type="source" position={Position.Right} style={{ background: '#1976d2' }} />
      
      <div style={{ fontWeight: 'bold', marginBottom: '8px', color: '#1976d2' }}>
        {data.entity.name}
      </div>
      
      <div style={{ fontSize: '12px', color: '#666' }}>
        {data.entity.columns.slice(0, 5).map((column) => (
          <div key={column.name} style={{ marginBottom: '2px' }}>
            <span style={{ fontWeight: column.primaryKey ? 'bold' : 'normal' }}>
              {column.primaryKey ? '🔑 ' : ''}
              {column.name}
            </span>
            <span style={{ marginLeft: '8px', color: '#999' }}>
              {column.type}
            </span>
          </div>
        ))}
        {data.entity.columns.length > 5 && (
          <div style={{ fontStyle: 'italic', color: '#999' }}>
            ... and {data.entity.columns.length - 5} more
          </div>
        )}
      </div>
    </div>
  );
};

const nodeTypes = {
  entityNode: EntityNode,
};

const ERDTab: React.FC<ERDTabProps> = ({ appState, onUpdate }) => {
  const [selectedEntity, setSelectedEntity] = useState<Entity | null>(null);
  const [entityDetailOpen, setEntityDetailOpen] = useState(false);

  const handleEntityClick = useCallback((entity: Entity) => {
    setSelectedEntity(entity);
    setEntityDetailOpen(true);
  }, []);

  const { nodes, edges } = useMemo(() => {
    const nodes: Node[] = [];
    const edges: Edge[] = [];

    if (appState.entities.length === 0) {
      return { nodes, edges };
    }

    // Calculate positions in a grid layout
    const entitiesPerRow = Math.ceil(Math.sqrt(appState.entities.length));
    const spacing = 300;

    appState.entities.forEach((entity, index) => {
      const row = Math.floor(index / entitiesPerRow);
      const col = index % entitiesPerRow;
      
      nodes.push({
        id: entity.id,
        type: 'entityNode',
        position: { x: col * spacing, y: row * spacing },
        data: { entity, onEntityClick: handleEntityClick },
      });
    });

    // Create edges for relationships
    appState.relationships.forEach((relationship) => {
      const getCardinalityLabel = (type: string) => {
        switch (type) {
          case 'one-to-one': return '1:1';
          case 'one-to-many': return '1:N';
          case 'many-to-one': return 'N:1';
          case 'many-to-many': return 'N:N';
          default: return '';
        }
      };

      edges.push({
        id: relationship.id,
        source: relationship.fromEntity,
        target: relationship.toEntity,
        type: 'smoothstep',
        animated: true,
        label: getCardinalityLabel(relationship.type),
        style: { stroke: '#1976d2', strokeWidth: 2 },
        labelStyle: { 
          fill: '#1976d2', 
          fontWeight: 'bold',
          backgroundColor: 'white',
          padding: '2px 4px',
          borderRadius: '4px',
          border: '1px solid #1976d2'
        },
      });
    });

    return { nodes, edges };
  }, [appState.entities, appState.relationships, handleEntityClick]);

  const [flowNodes, setNodes, onNodesChange] = useNodesState(nodes);
  const [flowEdges, setEdges, onEdgesChange] = useEdgesState(edges);

  // Update flow when nodes/edges change
  React.useEffect(() => {
    setNodes(nodes);
    setEdges(edges);
  }, [nodes, edges, setNodes, setEdges]);

  const exportERD = (format: 'png' | 'svg' | 'json') => {
    if (format === 'json') {
      const exportData = {
        entities: appState.entities,
        relationships: appState.relationships,
        positions: flowNodes.map(node => ({
          id: node.id,
          position: node.position
        }))
      };
      
      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'erd-diagram.json';
      a.click();
      URL.revokeObjectURL(url);
      return;
    }

    // For PNG/SVG export, we would typically use html2canvas or similar library
    // For now, we'll show an alert
    alert(`${format.toUpperCase()} export would be implemented with html2canvas or similar library`);
  };

  if (appState.entities.length === 0) {
    return (
      <Box>
        <Typography variant="h4" gutterBottom>ERD Visualization</Typography>
        <Alert severity="info">
          Please create entities and relationships in the Conceptual & Logical Modeling tab first.
        </Alert>
      </Box>
    );
  }

  return (
    <Box>
      <Typography variant="h4" gutterBottom>ERD Visualization</Typography>
      <Typography variant="body1" color="text.secondary" paragraph>
        Interactive Entity-Relationship Diagram showing tables, relationships, and cardinalities.
      </Typography>

      <Box sx={{ mb: 2 }}>
        <ButtonGroup variant="outlined" sx={{ mr: 2 }}>
          <Button startIcon={<DownloadIcon />} onClick={() => exportERD('png')}>
            PNG
          </Button>
          <Button startIcon={<DownloadIcon />} onClick={() => exportERD('svg')}>
            SVG
          </Button>
          <Button startIcon={<DownloadIcon />} onClick={() => exportERD('json')}>
            JSON
          </Button>
        </ButtonGroup>
        
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          Click on entities to view details. Drag to rearrange layout.
        </Typography>
      </Box>

      <Paper elevation={2} sx={{ height: 600, position: 'relative' }}>
        <ReactFlow
          nodes={flowNodes}
          edges={flowEdges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          nodeTypes={nodeTypes}
          fitView
          minZoom={0.1}
          maxZoom={2}
          defaultViewport={{ x: 0, y: 0, zoom: 1 }}
        >
          <Background />
          <Controls showInteractive={false} />
        </ReactFlow>
      </Paper>

      {/* Entity Detail Dialog */}
      <Dialog 
        open={entityDetailOpen} 
        onClose={() => setEntityDetailOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          Entity Details: {selectedEntity?.name}
        </DialogTitle>
        <DialogContent>
          {selectedEntity && (
            <Box>
              <Typography variant="h6" gutterBottom>
                Columns ({selectedEntity.columns.length})
              </Typography>
              <List>
                {selectedEntity.columns.map((column) => (
                  <ListItem key={column.name} divider>
                    <ListItemText
                      primary={
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Typography variant="body1" component="span">
                            {column.name}
                          </Typography>
                          <Chip label={column.type} size="small" />
                          {column.primaryKey && (
                            <Chip label="Primary Key" size="small" color="primary" />
                          )}
                          {!column.nullable && (
                            <Chip label="NOT NULL" size="small" color="warning" />
                          )}
                          {column.foreignKey && (
                            <Chip label="Foreign Key" size="small" color="secondary" />
                          )}
                        </Box>
                      }
                      secondary={column.description}
                    />
                  </ListItem>
                ))}
              </List>

              {selectedEntity.primaryKeys.length > 0 && (
                <Box sx={{ mt: 2 }}>
                  <Typography variant="h6" gutterBottom>
                    Primary Keys
                  </Typography>
                  <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                    {selectedEntity.primaryKeys.map((pk) => (
                      <Chip key={pk} label={pk} color="primary" />
                    ))}
                  </Box>
                </Box>
              )}

              <Box sx={{ mt: 2 }}>
                <Typography variant="h6" gutterBottom>
                  Relationships
                </Typography>
                {appState.relationships
                  .filter(rel => rel.fromEntity === selectedEntity.id || rel.toEntity === selectedEntity.id)
                  .map((rel) => (
                    <Chip
                      key={rel.id}
                      label={`${rel.name} (${rel.type})`}
                      variant="outlined"
                      sx={{ mr: 1, mb: 1 }}
                    />
                  ))}
              </Box>
            </Box>
          )}
        </DialogContent>
      </Dialog>
    </Box>
  );
};

export default ERDTab;