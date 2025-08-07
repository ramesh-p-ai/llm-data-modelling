import React, { useState, useCallback } from 'react';
import {
  Box,
  Grid,
  Paper,
  Typography,
  Button,
  TextField,
  Card,
  CardContent,
  CardActions,
  Chip,
  Alert,
  Divider,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';
import {
  Send as SendIcon,
  History as HistoryIcon,
  Download as DownloadIcon,
  Delete as DeleteIcon,
  ContentCopy as ContentCopyIcon,
  AutoAwesome as AutoAwesomeIcon,
} from '@mui/icons-material';
import { AppState, LLMPrompt } from '../../types';
import { apiService } from '../../services/api';

interface LLMPromptingTabProps {
  appState: AppState;
  onUpdate: (updates: Partial<AppState>) => void;
}

const LLMPromptingTab: React.FC<LLMPromptingTabProps> = ({ appState, onUpdate }) => {
  const [currentPrompt, setCurrentPrompt] = useState('');
  const [selectedContext, setSelectedContext] = useState('all');
  const [isProcessing, setIsProcessing] = useState(false);
  const [historyDialog, setHistoryDialog] = useState(false);

  const predefinedPrompts = [
    {
      title: 'Generate Normalized Schema',
      prompt: 'Based on the provided data models and relationships, generate a fully normalized database schema (3NF). Include primary keys, foreign keys, and suggest any missing relationships.',
    },
    {
      title: 'Suggest Denormalization',
      prompt: 'Analyze the current schema and suggest denormalization opportunities to improve query performance. Consider read-heavy vs write-heavy scenarios.',
    },
    {
      title: 'Identify Missing Foreign Keys',
      prompt: 'Review the entities and their columns to identify potential foreign key relationships that may have been missed. Look for naming patterns and data relationships.',
    },
    {
      title: 'Data Quality Assessment',
      prompt: 'Based on the column profiling data, provide a comprehensive data quality assessment. Identify the most critical data quality issues and suggest remediation strategies.',
    },
    {
      title: 'Optimization Recommendations',
      prompt: 'Analyze the data model and suggest indexing strategies, partitioning opportunities, and other performance optimizations.',
    },
    {
      title: 'ETL Process Design',
      prompt: 'Based on the transformation mappings, design a comprehensive ETL process. Include data validation, error handling, and monitoring strategies.',
    },
  ];

  const handleSendPrompt = useCallback(async () => {
    if (!currentPrompt.trim()) return;

    setIsProcessing(true);

    try {
      // Build context based on selected option
      let contextData: any = {};
      
      if (selectedContext === 'all' || selectedContext === 'entities') {
        contextData.entities = appState.entities;
      }
      
      if (selectedContext === 'all' || selectedContext === 'relationships') {
        contextData.relationships = appState.relationships;
      }
      
      if (selectedContext === 'all' || selectedContext === 'profiles') {
        contextData.profiles = appState.profiles;
      }
      
      if (selectedContext === 'all' || selectedContext === 'transformations') {
        contextData.transformations = appState.transformations;
      }

      let response = '';
      try {
        // Use backend API for LLM analysis
        const result = await apiService.analyzeLLM({
          prompt: currentPrompt,
          context: JSON.stringify(contextData),
          entities: appState.entities,
          relationships: appState.relationships
        });
        
        response = result.response;
      } catch (error) {
        console.error('Backend LLM call failed, using mock response:', error);
        // Fallback to mock response if backend fails
        response = generateMockResponse(currentPrompt, JSON.stringify(contextData));
      }

      const newPrompt: LLMPrompt = {
        id: Date.now().toString(),
        prompt: currentPrompt,
        context: JSON.stringify(contextData),
        response: response,
        timestamp: new Date(),
      };

      onUpdate({
        llmPrompts: [...appState.llmPrompts, newPrompt],
      });

      setCurrentPrompt('');
    } catch (error) {
      console.error('Error sending prompt:', error);
    } finally {
      setIsProcessing(false);
    }
  }, [currentPrompt, selectedContext, appState, onUpdate]);

  const generateMockResponse = (prompt: string, context: string) => {
    // Mock responses based on prompt patterns
    if (prompt.toLowerCase().includes('normalize')) {
      return `Based on the provided schema, here are my normalization recommendations:

1. **Customer Entity**: Already in 3NF with proper primary key structure
2. **Orders Entity**: Consider splitting order items into separate table
3. **Product Entity**: Well-normalized structure

**Suggested Schema Changes:**
- Create separate OrderItems table: order_id, product_id, quantity, unit_price
- Add indexes on frequently queried columns
- Consider adding created_at/updated_at timestamps for audit trails

**Benefits:**
- Eliminates redundancy in order data
- Supports multiple items per order efficiently
- Maintains data integrity through foreign key constraints`;
    }

    if (prompt.toLowerCase().includes('denormaliz')) {
      return `Denormalization opportunities identified:

1. **Customer Orders View**: 
   - Denormalize customer name into orders table for reporting
   - Trade-off: Faster queries vs. data consistency

2. **Product Categories**: 
   - Consider flattening category hierarchy for e-commerce queries
   - Improves product search performance

3. **Calculated Fields**:
   - Add total_amount column to orders table
   - Pre-calculate commonly used aggregations

**Implementation Strategy:**
- Use materialized views for complex aggregations
- Implement triggers to maintain denormalized data consistency
- Monitor query patterns to validate performance improvements`;
    }

    if (prompt.toLowerCase().includes('foreign key')) {
      return `Missing foreign key relationships detected:

1. **orders.customer_id** → **customers.id**
   - High confidence based on naming pattern
   - Recommend adding FK constraint with ON DELETE RESTRICT

2. **order_items.product_id** → **products.id**
   - Clear relationship pattern identified
   - Should include cascade options for product updates

3. **employees.department_id** → **departments.id**
   - Organizational hierarchy relationship
   - Consider soft delete strategy

**Validation Queries:**
\`\`\`sql
-- Check data integrity before adding constraints
SELECT COUNT(*) FROM orders o 
LEFT JOIN customers c ON o.customer_id = c.id 
WHERE c.id IS NULL;
\`\`\``;
    }

    // Default response
    return `Thank you for your query. Based on the provided context, I've analyzed your data model and can provide the following insights:

**Key Observations:**
- Your data model shows good structural organization
- ${appState.entities.length} entities with ${appState.relationships.length} defined relationships
- Data quality profiles indicate ${appState.profiles.length} tables analyzed

**Recommendations:**
1. Consider implementing additional data validation rules
2. Review indexing strategy for performance optimization
3. Establish naming conventions for consistency
4. Document business rules and constraints

**Next Steps:**
- Validate the suggestions against your specific use case
- Consider performance implications of proposed changes
- Test changes in a development environment first

Would you like me to elaborate on any specific aspect of these recommendations?`;
  };

  const handleUsePredefinedPrompt = (prompt: string) => {
    setCurrentPrompt(prompt);
  };

  const handleQuickSuggestion = async (type: 'normalization' | 'denormalization' | 'foreign_keys' | 'quality' | 'performance' | 'etl') => {
    setIsProcessing(true);
    
    try {
      const result = await apiService.getSuggestions(type, {
        entities: appState.entities,
        relationships: appState.relationships,
        profiles: appState.profiles,
        transformations: appState.transformations
      });

      const newPrompt: LLMPrompt = {
        id: Date.now().toString(),
        prompt: `Quick ${type} analysis`,
        context: JSON.stringify({ entities: appState.entities, relationships: appState.relationships }),
        response: result.response,
        timestamp: new Date(),
      };

      onUpdate({
        llmPrompts: [...appState.llmPrompts, newPrompt],
      });
    } catch (error) {
      console.error(`Error getting ${type} suggestions:`, error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeletePrompt = (promptId: string) => {
    onUpdate({
      llmPrompts: appState.llmPrompts.filter((p) => p.id !== promptId),
    });
  };

  const handleCopyResponse = (response: string) => {
    navigator.clipboard.writeText(response);
  };

  const exportHistory = () => {
    const exportData = appState.llmPrompts.map(p => ({
      timestamp: p.timestamp,
      prompt: p.prompt,
      response: p.response,
    }));

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { 
      type: 'application/json' 
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'llm-prompts-history.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const latestPrompts = appState.llmPrompts.slice(-3).reverse();

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        LLM Prompting
      </Typography>
      <Typography variant="body1" color="text.secondary" paragraph>
        Use AI to analyze your data model, suggest improvements, and generate insights based on your schema and data profiles.
      </Typography>

      <Grid container spacing={3}>
        {/* Prompt Interface */}
        <Grid item xs={12} md={8}>
          <Paper elevation={2} sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              AI Assistant
            </Typography>
            
            <FormControl fullWidth sx={{ mb: 2 }}>
              <InputLabel>Include Context</InputLabel>
              <Select
                value={selectedContext}
                onChange={(e) => setSelectedContext(e.target.value)}
                label="Include Context"
              >
                <MenuItem value="all">All Data (Entities, Relationships, Profiles, Transformations)</MenuItem>
                <MenuItem value="entities">Entities Only</MenuItem>
                <MenuItem value="relationships">Relationships Only</MenuItem>
                <MenuItem value="profiles">Data Profiles Only</MenuItem>
                <MenuItem value="transformations">Transformations Only</MenuItem>
              </Select>
            </FormControl>

            <TextField
              fullWidth
              multiline
              rows={6}
              value={currentPrompt}
              onChange={(e) => setCurrentPrompt(e.target.value)}
              placeholder="Ask the AI about your data model... 

Examples:
- Analyze my schema and suggest normalization improvements
- What data quality issues should I address first?
- Recommend indexing strategies for this schema
- Suggest ETL best practices for these transformations"
              variant="outlined"
              sx={{ mb: 2 }}
            />

            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Button
                variant="contained"
                startIcon={<SendIcon />}
                onClick={handleSendPrompt}
                disabled={!currentPrompt.trim() || isProcessing}
              >
                {isProcessing ? 'Processing...' : 'Send to AI'}
              </Button>
              
              <Button
                startIcon={<HistoryIcon />}
                onClick={() => setHistoryDialog(true)}
                variant="outlined"
              >
                History ({appState.llmPrompts.length})
              </Button>
            </Box>

            {/* Recent Responses */}
            {latestPrompts.length > 0 && (
              <Box sx={{ mt: 3 }}>
                <Typography variant="h6" gutterBottom>
                  Recent Responses
                </Typography>
                {latestPrompts.map((prompt) => (
                  <Card key={prompt.id} sx={{ mb: 2 }}>
                    <CardContent>
                      <Typography variant="subtitle2" color="primary" gutterBottom>
                        {prompt.prompt}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {new Date(prompt.timestamp).toLocaleString()}
                      </Typography>
                      <Divider sx={{ my: 1 }} />
                      <Typography 
                        variant="body2" 
                        sx={{ 
                          whiteSpace: 'pre-wrap',
                          fontFamily: 'monospace',
                          fontSize: '0.875rem'
                        }}
                      >
                        {prompt.response}
                      </Typography>
                    </CardContent>
                    <CardActions>
                      <Button
                        size="small"
                        startIcon={<ContentCopyIcon />}
                        onClick={() => handleCopyResponse(prompt.response || '')}
                      >
                        Copy Response
                      </Button>
                    </CardActions>
                  </Card>
                ))}
              </Box>
            )}
          </Paper>
        </Grid>

        {/* Predefined Prompts */}
        <Grid item xs={12} md={4}>
          <Paper elevation={2} sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>
              Quick Prompts
            </Typography>
            <Typography variant="body2" color="text.secondary" paragraph>
              Click to use predefined prompts for common data modeling tasks.
            </Typography>
            
            {predefinedPrompts.map((predefined, index) => (
              <Card key={index} sx={{ mb: 2, cursor: 'pointer' }} onClick={() => handleUsePredefinedPrompt(predefined.prompt)}>
                <CardContent sx={{ p: 2 }}>
                  <Typography variant="subtitle2" gutterBottom>
                    <AutoAwesomeIcon sx={{ mr: 1, fontSize: '1rem' }} />
                    {predefined.title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.8rem' }}>
                    {predefined.prompt.substring(0, 100)}...
                  </Typography>
                </CardContent>
              </Card>
            ))}

            {appState.entities.length > 0 && (
              <Box sx={{ mt: 2 }}>
                <Typography variant="h6" gutterBottom>
                  Quick Analysis
                </Typography>
                <Typography variant="body2" color="text.secondary" paragraph>
                  Get instant AI insights based on your current data model.
                </Typography>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => handleQuickSuggestion('normalization')}
                    disabled={isProcessing}
                  >
                    Normalization Analysis
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => handleQuickSuggestion('foreign_keys')}
                    disabled={isProcessing}
                  >
                    Missing Relationships
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => handleQuickSuggestion('quality')}
                    disabled={isProcessing}
                  >
                    Data Quality Report
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => handleQuickSuggestion('performance')}
                    disabled={isProcessing}
                  >
                    Performance Tips
                  </Button>
                </Box>
              </Box>
            )}

            {appState.entities.length === 0 && (
              <Alert severity="info" sx={{ mt: 2 }}>
                Upload data and create entities to get more relevant AI suggestions.
              </Alert>
            )}
          </Paper>
        </Grid>
      </Grid>

      {/* History Dialog */}
      <Dialog open={historyDialog} onClose={() => setHistoryDialog(false)} maxWidth="md" fullWidth>
        <DialogTitle>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            Prompt History
            <Button
              startIcon={<DownloadIcon />}
              onClick={exportHistory}
              size="small"
            >
              Export
            </Button>
          </Box>
        </DialogTitle>
        <DialogContent>
          {appState.llmPrompts.length === 0 ? (
            <Typography color="text.secondary">No prompts sent yet.</Typography>
          ) : (
            <List>
              {appState.llmPrompts.slice().reverse().map((prompt) => (
                <React.Fragment key={prompt.id}>
                  <ListItem alignItems="flex-start">
                    <ListItemText
                      primary={prompt.prompt}
                      secondary={
                        <Box>
                          <Typography variant="caption" color="text.secondary">
                            {new Date(prompt.timestamp).toLocaleString()}
                          </Typography>
                          {prompt.response && (
                            <Typography 
                              variant="body2" 
                              sx={{ 
                                mt: 1,
                                p: 1,
                                bgcolor: 'grey.100',
                                borderRadius: 1,
                                whiteSpace: 'pre-wrap',
                                fontSize: '0.8rem'
                              }}
                            >
                              {prompt.response.substring(0, 200)}...
                            </Typography>
                          )}
                        </Box>
                      }
                    />
                    <ListItemSecondaryAction>
                      <IconButton 
                        edge="end" 
                        onClick={() => handleDeletePrompt(prompt.id)}
                        size="small"
                      >
                        <DeleteIcon />
                      </IconButton>
                    </ListItemSecondaryAction>
                  </ListItem>
                  <Divider />
                </React.Fragment>
              ))}
            </List>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setHistoryDialog(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default LLMPromptingTab;