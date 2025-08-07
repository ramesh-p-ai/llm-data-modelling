# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a **LLM-Driven Data Modeling Tool** - a full-stack, AI-powered React application that automates the end-to-end process of data modeling from various structured sources. The tool provides an interactive, tabbed interface for data analysis, profiling, schema design, and visualization.

## Technology Stack

- **Frontend**: React 19 with TypeScript
- **Build Tool**: Vite
- **UI Framework**: Material-UI (MUI) v6
- **State Management**: React useState (component-level)
- **Data Processing**: PapaParse (CSV), XLSX (Excel), D3 (visualizations)
- **Diagram Rendering**: ReactFlow
- **File Operations**: file-saver, jsPDF

## Project Structure

```
src/
├── components/
│   ├── tabs/                 # Tab components (6 main tabs)
│   ├── common/              # Shared components
│   └── exports/             # Export utilities
├── types/                   # TypeScript type definitions
├── utils/                   # Utility functions
├── hooks/                   # Custom React hooks
└── services/                # Data processing services
```

## Core Features & Tabs

1. **Data Inputs Tab**: File upload (CSV/TSV/Parquet/SQL/JSON)
2. **Column Profiling Tab**: Data quality analysis, statistics, pattern detection
3. **Conceptual & Logical Modeling Tab**: Entity relationship modeling, auto-inference
4. **ERD Visualization Tab**: Interactive diagram with ReactFlow
5. **Transformation & Mapping Tab**: Source-to-target mappings, ETL logic
6. **LLM Prompting Tab**: AI-powered analysis and recommendations

## Development Commands

```bash
# Install dependencies
cd llm-data-modeling-tool
npm install

# Development server
npm run dev

# Build for production  
npm run build

# Lint code
npm run lint

# Preview production build
npm run preview
```

## Key Architecture Patterns

- **State Management**: Single AppState object passed down through tabs
- **Data Flow**: File upload → Profiling → Entity inference → ERD → Export
- **Export Formats**: SQL, JSON, YAML, Excel, PDF, PNG, SVG, GraphML
- **Mock LLM**: Currently uses mock responses (integrate with real LLM API)

## Data Processing Pipeline

1. Files uploaded in Data Inputs tab
2. Auto-generate column profiles with statistics and quality checks
3. Infer entities and relationships from profiled data
4. Visualize as interactive ERD
5. Define transformations and mappings
6. Export in multiple formats (SQL DDL, JSON schema, etc.)

## Important TypeScript Types

- `AppState`: Main application state container
- `Entity`: Database table definition with columns and relationships
- `ColumnProfile`: Data quality and statistical analysis results  
- `TransformationMapping`: Source-to-target field mappings
- `LLMPrompt`: AI interaction history and responses

## Development Notes

- Dependencies are updated in package.json but need `npm install` to be run
- ReactFlow handles ERD visualization with custom entity nodes
- File processing is client-side only (no backend required)
- Export functionality generates files for download
- Mock data is used for LLM responses (replace with real API calls)

## Extensions Needed

- Real LLM API integration (OpenAI, Anthropic, etc.)
- Backend services for data processing at scale
- Database connectivity for live schema analysis
- Advanced visualization options beyond basic ERD
- Collaboration features for team-based modeling