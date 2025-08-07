#!/usr/bin/env python3
"""
Startup script to run both frontend and backend of the LLM Data Modeling Tool
"""

import os
import sys
import subprocess
import time
import threading
from pathlib import Path

def start_backend():
    """Start the FastAPI backend server"""
    print("🚀 Starting Backend Server...")
    backend_dir = Path(__file__).parent / "backend"
    
    if not backend_dir.exists():
        print("❌ Backend directory not found")
        return False
    
    try:
        os.chdir(backend_dir)
        subprocess.run([
            sys.executable, "-m", "uvicorn", 
            "main:app",
            "--reload",
            "--host", "127.0.0.1",
            "--port", "8000"
        ])
    except Exception as e:
        print(f"❌ Backend failed to start: {e}")
        return False
    
    return True

def start_frontend():
    """Start the React frontend development server"""
    print("🎨 Starting Frontend Server...")
    frontend_dir = Path(__file__).parent
    
    try:
        os.chdir(frontend_dir)
        subprocess.run(["npm", "run", "dev"])
    except Exception as e:
        print(f"❌ Frontend failed to start: {e}")
        return False
    
    return True

def check_dependencies():
    """Check if all dependencies are installed"""
    print("🔍 Checking dependencies...")
    
    # Check Python dependencies
    try:
        import fastapi
        import uvicorn
        import pandas
        print("✅ Python dependencies found")
    except ImportError as e:
        print(f"❌ Missing Python dependencies: {e}")
        print("Run: pip install -r backend/requirements.txt")
        return False
    
    # Check Node.js dependencies
    frontend_dir = Path(__file__).parent
    node_modules = frontend_dir / "node_modules"
    
    if not node_modules.exists():
        print("❌ Node modules not found")
        print("Run: npm install")
        return False
    
    print("✅ Node.js dependencies found")
    return True

def main():
    print("🧠 LLM Data Modeling Tool - Full Application Startup")
    print("=" * 55)
    
    if not check_dependencies():
        sys.exit(1)
    
    print("\n📋 Starting services...")
    print("Backend API: http://localhost:8000")
    print("Frontend UI: http://localhost:5173 or http://localhost:5174")
    print("API Docs: http://localhost:8000/docs")
    print("\n⛔ Press Ctrl+C to stop all services\n")
    
    # Start backend in a separate thread
    backend_thread = threading.Thread(target=start_backend, daemon=True)
    backend_thread.start()
    
    # Wait a moment for backend to start
    time.sleep(3)
    
    # Start frontend (blocking)
    try:
        start_frontend()
    except KeyboardInterrupt:
        print("\n👋 Shutting down services...")

if __name__ == "__main__":
    main()