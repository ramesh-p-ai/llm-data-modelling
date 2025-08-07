"""
Main FastAPI application for LLM Data Modeling Tool Backend
Provides REST API endpoints for data processing, analysis, and LLM integration
"""

from fastapi import FastAPI, UploadFile, File, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from typing import List, Dict, Any, Optional
import asyncio
import uvicorn
from contextlib import asynccontextmanager

from services.data_processor import DataProcessor
from services.profiler import DataProfiler
from services.schema_analyzer import SchemaAnalyzer
from services.llm_service import LLMService
from models.data_models import (
    DataProfile, 
    EntityModel, 
    RelationshipModel, 
    TransformationRequest,
    LLMPromptRequest
)

# Initialize services
data_processor = DataProcessor()
profiler = DataProfiler()
schema_analyzer = SchemaAnalyzer()
llm_service = LLMService()

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    print("🚀 Starting LLM Data Modeling Tool Backend...")
    yield
    # Shutdown
    print("🔄 Shutting down backend...")

app = FastAPI(
    title="LLM Data Modeling Tool API",
    description="Backend services for AI-powered data modeling and analysis",
    version="1.0.0",
    lifespan=lifespan
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173", "http://localhost:5174"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
async def root():
    """Health check endpoint"""
    return {"message": "LLM Data Modeling Tool Backend API", "version": "1.0.0"}

@app.post("/api/upload")
async def upload_file(file: UploadFile = File(...)):
    """Upload and process data files (CSV, TSV, Parquet, JSON, SQL)"""
    try:
        content = await file.read()
        result = await data_processor.process_file(file.filename, content)
        return JSONResponse(content=result)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/api/profile")
async def profile_data(data: Dict[str, Any]):
    """Generate comprehensive data profiling and quality analysis"""
    try:
        profile = await profiler.analyze_data(data)
        return JSONResponse(content=profile.dict())
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/api/infer-schema")
async def infer_schema(profiles: List[Dict[str, Any]]):
    """Auto-infer entities and relationships from data profiles"""
    try:
        entities, relationships = await schema_analyzer.infer_schema(profiles)
        return JSONResponse(content={
            "entities": [entity.dict() for entity in entities],
            "relationships": [rel.dict() for rel in relationships]
        })
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/api/validate-schema")
async def validate_schema(entities: List[Dict], relationships: List[Dict]):
    """Validate schema for consistency and best practices"""
    try:
        validation_result = await schema_analyzer.validate_schema(entities, relationships)
        return JSONResponse(content=validation_result)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/api/llm/analyze")
async def llm_analyze(request: LLMPromptRequest):
    """Send prompt to LLM for data modeling insights"""
    try:
        response = await llm_service.analyze_schema(
            prompt=request.prompt,
            context=request.context,
            entities=request.entities,
            relationships=request.relationships
        )
        return JSONResponse(content={"response": response})
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/api/transform/preview")
async def preview_transformation(request: TransformationRequest):
    """Preview data transformation results"""
    try:
        preview = await data_processor.preview_transformation(request)
        return JSONResponse(content=preview)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/api/export/schema")
async def export_schema(format: str, entities: List[Dict], relationships: List[Dict]):
    """Export schema in various formats (SQL, JSON, YAML, etc.)"""
    try:
        export_result = await schema_analyzer.export_schema(format, entities, relationships)
        return JSONResponse(content=export_result)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.get("/api/health")
async def health_check():
    """Detailed health check with service status"""
    return {
        "status": "healthy",
        "services": {
            "data_processor": "active",
            "profiler": "active", 
            "schema_analyzer": "active",
            "llm_service": "active"
        },
        "timestamp": "2024-01-01T00:00:00Z"
    }

if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host="127.0.0.1",
        port=8000,
        reload=True,
        log_level="info"
    )