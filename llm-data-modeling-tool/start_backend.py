#!/usr/bin/env python3
"""
Startup script for the LLM Data Modeling Tool Backend
Handles environment setup and starts the FastAPI server
"""

import os
import sys
import subprocess
from pathlib import Path

def check_python_version():
    """Check if Python version is compatible"""
    if sys.version_info < (3, 8):
        print("❌ Python 3.8 or higher is required")
        print(f"Current version: {sys.version}")
        sys.exit(1)
    print(f"✅ Python version: {sys.version.split()[0]}")

def check_dependencies():
    """Check if required dependencies are installed"""
    try:
        import fastapi
        import uvicorn
        import pandas
        print("✅ Core dependencies found")
        return True
    except ImportError as e:
        print(f"❌ Missing dependencies: {e}")
        print("Run: pip install -r backend/requirements.txt")
        return False

def start_server():
    """Start the FastAPI development server"""
    backend_dir = Path(__file__).parent / "backend"
    
    if not backend_dir.exists():
        print("❌ Backend directory not found")
        sys.exit(1)
    
    print("🚀 Starting LLM Data Modeling Tool Backend...")
    print("📊 API Documentation: http://localhost:8000/docs")
    print("🔗 Health Check: http://localhost:8000/health")
    print("⛔ Press Ctrl+C to stop")
    
    try:
        # Change to backend directory and start server
        os.chdir(backend_dir)
        subprocess.run([
            sys.executable, "-m", "uvicorn", 
            "main:app",
            "--reload",
            "--host", "127.0.0.1",
            "--port", "8000",
            "--log-level", "info"
        ])
    except KeyboardInterrupt:
        print("\n👋 Server stopped")
    except Exception as e:
        print(f"❌ Error starting server: {e}")

if __name__ == "__main__":
    print("🧠 LLM Data Modeling Tool - Backend Startup")
    print("=" * 50)
    
    check_python_version()
    
    if not check_dependencies():
        sys.exit(1)
    
    start_server()