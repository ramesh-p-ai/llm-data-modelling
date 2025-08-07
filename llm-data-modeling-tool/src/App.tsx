import React, { useState } from 'react';
import {
  AppBar,
  Toolbar,
  Typography,
  Container,
  Paper,
  Tabs,
  Tab,
  Box,
  ThemeProvider,
  createTheme,
  CssBaseline,
} from '@mui/material';
import {
  CloudUpload as CloudUploadIcon,
  Analytics as AnalyticsIcon,
  Schema as SchemaIcon,
  AccountTree as AccountTreeIcon,
  Transform as TransformIcon,
  Psychology as PsychologyIcon,
} from '@mui/icons-material';

import DataInputsTab from './components/tabs/DataInputsTab';
import ColumnProfilingTab from './components/tabs/ColumnProfilingTab';
import ModelingTab from './components/tabs/ModelingTab';
import ERDTab from './components/tabs/ERDTab';
import TransformationTab from './components/tabs/TransformationTab';
import LLMPromptingTab from './components/tabs/LLMPromptingTab';

import { AppState } from './types';

const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: '#1976d2',
    },
    secondary: {
      main: '#dc004e',
    },
  },
});

const initialState: AppState = {
  dataFiles: [],
  dataDictionaries: [],
  profiles: [],
  entities: [],
  relationships: [],
  transformations: [],
  llmPrompts: [],
  activeTab: 0,
};

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

function TabPanel({ children, value, index, ...other }: TabPanelProps) {
  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`tabpanel-${index}`}
      aria-labelledby={`tab-${index}`}
      {...other}
    >
      {value === index && <Box sx={{ p: 3 }}>{children}</Box>}
    </div>
  );
}

function App() {
  const [appState, setAppState] = useState<AppState>(initialState);
  const [activeTab, setActiveTab] = useState(0);

  const handleTabChange = (_: React.SyntheticEvent, newValue: number) => {
    setActiveTab(newValue);
    setAppState((prev) => ({ ...prev, activeTab: newValue }));
  };

  const updateAppState = (updates: Partial<AppState>) => {
    setAppState((prev) => ({ ...prev, ...updates }));
  };

  const tabs = [
    {
      label: 'Data Inputs',
      icon: <CloudUploadIcon />,
      component: <DataInputsTab appState={appState} onUpdate={updateAppState} />,
    },
    {
      label: 'Column Profiling',
      icon: <AnalyticsIcon />,
      component: <ColumnProfilingTab appState={appState} onUpdate={updateAppState} />,
    },
    {
      label: 'Conceptual & Logical Modeling',
      icon: <SchemaIcon />,
      component: <ModelingTab appState={appState} onUpdate={updateAppState} />,
    },
    {
      label: 'ERD Visualization',
      icon: <AccountTreeIcon />,
      component: <ERDTab appState={appState} onUpdate={updateAppState} />,
    },
    {
      label: 'Transformation & Mapping',
      icon: <TransformIcon />,
      component: <TransformationTab appState={appState} onUpdate={updateAppState} />,
    },
    {
      label: 'LLM Prompting',
      icon: <PsychologyIcon />,
      component: <LLMPromptingTab appState={appState} onUpdate={updateAppState} />,
    },
  ];

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box sx={{ flexGrow: 1 }}>
        <AppBar position="static" elevation={0}>
          <Toolbar>
            <Typography variant="h6" component="div" sx={{ flexGrow: 1 }}>
              🧠 LLM-Driven Data Modeling Tool
            </Typography>
          </Toolbar>
        </AppBar>
        
        <Container maxWidth="xl" sx={{ mt: 2 }}>
          <Paper elevation={1}>
            <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
              <Tabs
                value={activeTab}
                onChange={handleTabChange}
                variant="scrollable"
                scrollButtons="auto"
                allowScrollButtonsMobile
              >
                {tabs.map((tab, index) => (
                  <Tab
                    key={index}
                    icon={tab.icon}
                    iconPosition="start"
                    label={tab.label}
                    id={`tab-${index}`}
                    aria-controls={`tabpanel-${index}`}
                    sx={{ minHeight: 'auto', py: 2 }}
                  />
                ))}
              </Tabs>
            </Box>
            
            {tabs.map((tab, index) => (
              <TabPanel key={index} value={activeTab} index={index}>
                {tab.component}
              </TabPanel>
            ))}
          </Paper>
        </Container>
      </Box>
    </ThemeProvider>
  );
}

export default App;
