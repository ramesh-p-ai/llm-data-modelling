# 🧠 LLM-Driven Data Modeling Tool

A full-stack, AI-powered application for automated data modeling, profiling, and schema design.

## 🚀 Quick Start

### Prerequisites
- **Node.js** 18+ and npm
- **Python** 3.8+ and pip

### Installation & Setup

1. **Install Frontend Dependencies**
   ```bash
   npm install
   ```

2. **Install Backend Dependencies**
   ```bash
   pip install -r backend/requirements.txt
   ```

3. **Start Full Application** (Both Frontend & Backend)
   ```bash
   python start_full_application.py
   ```

   Or start them separately:
   ```bash
   # Terminal 1: Start Backend
   python start_backend.py

   # Terminal 2: Start Frontend  
   npm run dev
   ```

### 🌐 Access Points
- **Frontend UI**: http://localhost:5173 or http://localhost:5174
- **Backend API**: http://localhost:8000
- **API Documentation**: http://localhost:8000/docs

## 📋 Features

### ✅ **Fully Functional Tabs**

1. **📁 Data Inputs**
   - Upload CSV, TSV, Parquet, JSON, SQL files
   - Backend integration for file processing
   - Support for multiple file formats

2. **📊 Column Profiling**
   - Comprehensive data quality analysis
   - Statistical profiling with backend API
   - Export reports in Excel, JSON, PDF formats
   - Quality violation detection

3. **🏗️ Conceptual & Logical Modeling**
   - AI-powered entity & relationship inference
   - Backend schema analysis
   - Manual entity/relationship creation
   - Export as SQL DDL, JSON, YAML

4. **🗺️ ERD Visualization**
   - Interactive entity-relationship diagrams
   - ReactFlow-powered visualizations
   - Entity details on click
   - Export as PNG, SVG, JSON

5. **🔄 Transformation & Mapping**
   - Source-to-target column mappings
   - Backend transformation preview
   - Expression editor for calculated fields
   - Export mappings as Excel, SQL, Python

6. **🧠 LLM Prompting**
   - AI-powered data modeling insights
   - Backend LLM integration (with fallbacks)
   - Quick analysis buttons
   - Prompt history and export

## 🔧 Architecture

### Frontend (React + TypeScript)
- **Framework**: Vite + React 19 + TypeScript
- **UI Library**: Material-UI (MUI) v6
- **Visualization**: ReactFlow for ERD diagrams
- **Data Processing**: PapaParse, XLSX, file-saver
- **State Management**: React useState (component-level)

### Backend (Python FastAPI)
- **Framework**: FastAPI with async support
- **Data Processing**: Pandas, NumPy for analysis
- **Schema Analysis**: Custom inference algorithms
- **LLM Integration**: OpenAI & Anthropic API support
- **Export**: SQL DDL, JSON, YAML generation

## 🎯 Data Flow

```
File Upload → Backend Processing → Data Profiling → 
Schema Inference → ERD Generation → Transformations → 
LLM Analysis → Export
```

## 🔧 Development

### Frontend Development
```bash
npm run dev          # Start development server
npm run build        # Build for production
npm run lint         # Lint code
npm run preview      # Preview production build
```

### Backend Development
```bash
cd backend
python main.py       # Start with auto-reload
# or
uvicorn main:app --reload --port 8000
```

### API Testing
- **Swagger UI**: http://localhost:8000/docs
- **Health Check**: http://localhost:8000/api/health

## 📊 Key Features Working

✅ **File Upload & Processing** - Both frontend and backend  
✅ **Data Profiling** - Backend API with frontend fallback  
✅ **Entity/Relationship Inference** - Backend AI analysis  
✅ **Interactive ERD** - ReactFlow visualization  
✅ **Transformation Preview** - Backend processing  
✅ **LLM Integration** - Backend API with mock responses  
✅ **Multi-format Export** - SQL, JSON, YAML, Excel, PDF  
✅ **Professional UI** - Material-UI components  

## 🔌 Backend Integration Status

- ✅ **File Processing API** - `/api/upload`
- ✅ **Data Profiling API** - `/api/profile` 
- ✅ **Schema Inference API** - `/api/infer-schema`
- ✅ **LLM Analysis API** - `/api/llm/analyze`
- ✅ **Transformation Preview API** - `/api/transform/preview`
- ✅ **Schema Export API** - `/api/export/schema`

## 🤖 LLM Integration

The application supports both **real LLM APIs** and **mock responses**:

### Mock Mode (Default)
- No API keys required
- Comprehensive mock responses for all analysis types
- Perfect for testing and development

### Real LLM Mode
Set environment variables:
```bash
OPENAI_API_KEY=your_openai_key
ANTHROPIC_API_KEY=your_anthropic_key
```

## 📈 Supported Analysis Types

- **Normalization Analysis** - 3NF recommendations
- **Denormalization Suggestions** - Performance optimization
- **Foreign Key Detection** - Missing relationships
- **Data Quality Assessment** - Issues and recommendations  
- **Performance Optimization** - Indexing strategies
- **ETL Process Design** - Transformation workflows

## 🎮 Usage Examples

1. **Upload Sample Data** → CSV/JSON files
2. **View Data Quality** → Column profiling with statistics
3. **Auto-Generate Schema** → Click "Auto-Infer Entities"
4. **Visualize ERD** → Interactive diagram view
5. **Create Transformations** → Map source to target columns
6. **Get AI Insights** → LLM analysis and recommendations
7. **Export Results** → SQL DDL, documentation, reports

## 🔒 Security Notes

- Frontend processing for sensitive data
- Backend APIs with error handling
- No data persistence by default
- Local file processing only

## 🐛 Troubleshooting

### Backend Connection Issues
- Ensure backend is running on port 8000
- Check for CORS errors in browser console
- Verify API endpoints at http://localhost:8000/docs

### Frontend Build Issues  
- Run `npm install` to ensure dependencies
- Material-UI v6 may have React 19 compatibility warnings
- TypeScript strict mode can be adjusted in `tsconfig.json`

## 📚 Documentation

- **Backend API**: http://localhost:8000/docs
- **Component Architecture**: `/src/components/tabs/`
- **Type Definitions**: `/src/types/index.ts`
- **Backend Services**: `/backend/services/`

---

**🚀 The application is fully functional with comprehensive backend integration!**
