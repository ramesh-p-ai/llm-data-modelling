# LLM Data Modeling Tool - Backend

Python FastAPI backend for the LLM-driven data modeling tool.

## Features

- **File Processing**: Upload and process CSV/TSV/Parquet/JSON/SQL files
- **Data Profiling**: Generate comprehensive data quality reports
- **Schema Analysis**: Auto-infer entities and relationships
- **LLM Integration**: AI-powered insights and recommendations
- **Export Capabilities**: Generate SQL, JSON, YAML output formats

## Quick Start

### Install Dependencies
```bash
cd backend
pip install -r requirements.txt
```

### Run Development Server
```bash
python main.py
# or
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

### API Documentation
- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

## API Endpoints

### Core Endpoints
- `POST /api/upload` - Upload data files
- `POST /api/profile` - Generate data profiles
- `POST /api/infer-schema` - Auto-infer schema
- `POST /api/llm/analyze` - LLM analysis
- `POST /api/export/schema` - Export schema

### Health & Status
- `GET /` - Basic health check
- `GET /api/health` - Detailed service status

## Configuration

### Environment Variables
```bash
# LLM API Keys (optional)
OPENAI_API_KEY=your_openai_key
ANTHROPIC_API_KEY=your_anthropic_key

# Database (if needed)
DATABASE_URL=postgresql://user:pass@localhost/dbname

# API Settings
API_HOST=127.0.0.1
API_PORT=8000
DEBUG=true
```

### Mock vs Real LLM
By default, the service uses mock LLM responses for testing. To use real LLM APIs:

1. Set appropriate API keys in environment variables
2. Uncomment the LLM client initialization in `services/llm_service.py`
3. Install additional dependencies: `pip install openai anthropic`

## Architecture

```
backend/
├── main.py              # FastAPI application entry point
├── requirements.txt     # Python dependencies
├── models/             # Pydantic models
│   └── data_models.py  # Data structure definitions
├── services/           # Business logic services
│   ├── data_processor.py    # File processing
│   ├── profiler.py         # Data quality analysis
│   ├── schema_analyzer.py  # Schema inference
│   └── llm_service.py     # LLM integration
└── utils/              # Utility functions
```

## Data Processing Pipeline

1. **Upload** → File validation and parsing
2. **Profile** → Statistical analysis and quality checks
3. **Infer** → Entity and relationship detection
4. **Analyze** → LLM-powered insights
5. **Export** → Schema generation in multiple formats

## Development Notes

- Uses FastAPI for high-performance async API
- Pandas for data processing and analysis
- Pydantic for data validation and serialization
- SQLAlchemy ready for database integration
- Structured logging and error handling

## Testing

```bash
# Run tests (when implemented)
pytest

# Test API endpoints
curl -X POST "http://localhost:8000/api/upload" \
  -H "Content-Type: multipart/form-data" \
  -F "file=@sample.csv"
```

## Production Deployment

For production deployment, consider:

- Use PostgreSQL/MySQL for persistent storage
- Add Redis for caching and task queues
- Implement proper logging and monitoring
- Use Docker containers for deployment
- Add authentication and authorization
- Implement rate limiting and API quotas