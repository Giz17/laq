# LAQ RAG System

A privacy-preserving, locally-executable Retrieval-Augmented Generation (RAG) system for Legislative Assembly Questions (LAQs). Built for secure, offline document processing with modern AI capabilities.

## 🎯 Problem Statement

Government legislative documents are often inaccessible and difficult to query. LAQ PDFs contain critical Q&A data that citizens, researchers, and officials need to access efficiently. Traditional search methods fail on unstructured PDF content, while cloud-based solutions compromise data privacy and sovereignty.

## 💡 Solution

LAQ RAG provides:
- **Offline Processing**: Runs entirely on local hardware with no data transmission
- **AI-Powered Extraction**: Uses LLMs to structure unstructured PDF content into searchable Q&A pairs
- **Vector Search**: Semantic similarity matching for natural language queries
- **Modern Web Interface**: Responsive dashboard with search, chat, and data visualization
- **Production-Ready**: Containerized deployment with enterprise-grade architecture

## 🏗️ Architecture

```
laq/
├── frontend/              # React + Vite web application
│   ├── src/
│   │   ├── components/   # React components
│   │   ├── pages/        # Page components
│   │   ├── services/     # API service layer
│   │   └── styles/       # CSS styles
│   └── package.json
│
├── backend/              # FastAPI REST API
│   ├── app/
│   │   ├── api/         # API endpoints
│   │   ├── core/        # Configuration
│   │   ├── models/      # Pydantic schemas
│   │   └── services/    # Business logic
│   └── requirements.txt
│
└── docs/                 # Documentation
    ├── ARCHITECTURE.md   # System Architecture
    ├── DESIGN_GUIDE.md   # Design system
    ├── PERFORMANCE_IMPROVEMENTS.md # Performance optimizations
    └── STYLE_GUIDE.md    # UI style guide
```

## 🚀 Tech Stack

### Backend
- **Framework:** FastAPI (async, high-performance)
- **LLM:** Mistral (via Ollama)
- **Embeddings:** nomic-embed-text (via Ollama)
- **Vector DB:** ChromaDB (cosine similarity)
- **Document Processing:** Docling (PDF to Markdown)
- **Validation:** Pydantic

### Frontend
- **Framework:** React 18
- **Build Tool:** Vite (fast, modern)
- **Routing:** React Router v6
- **HTTP Client:** Axios
- **Styling:** Vanilla CSS (design system)

## 📋 Prerequisites

### Required
1. **Python 3.10+**
2. **Node.js 18+** and npm
3. **Ollama** with required models:
   ```bash
   # Install Ollama from https://ollama.ai
   ollama pull mistral
   ollama pull nomic-embed-text
   ```

### Verify Installation
```bash  
# Check Python
python --version

# Check Node.js
node --version

# Check Ollama
ollama list
```

## 🛠️ Installation

**Choose your installation method:**

### Option A: Docker (Recommended for Demos/Production) 🐳

Perfect for investor demos, deployments, and running on different machines.

**Requirements:**
- Docker Desktop (Windows/Mac) or Docker Engine (Linux)
- Ollama installed on host machine with models pre-downloaded
- Git

**Quick Start:**
```bash
# 1. Clone repository
git clone <repository-url>
cd minimal-local-RAG

# 2. Ensure Ollama is running with models
ollama list  # Should show mistral and nomic-embed-text

# 3. Start all services
docker-compose up -d

# 4. Access application
# Frontend: http://localhost:5173
# Backend: http://localhost:8000
# API Docs: http://localhost:8000/api/docs
```


---

### Option B: Manual Installation (For Development)

### 1. Clone Repository
```bash
git clone <repository-url>
```

### 2. Backend Setup
```bash
cd backend

# Create virtual environment
python -m venv venv

# Activate virtual environment
source venv/bin/activate  # Linux/Mac
# or
venv\Scripts\activate     # Windows

# Install dependencies
pip install -r requirements.txt

# Copy environment file
cp ../.env.example .env

# Edit .env if needed (optional)
```

### 3. Frontend Setup
```bash
cd ../frontend

# Install dependencies
npm install

# Copy environment file
cp .env.example .env

# Edit .env if needed (optional - default: http://localhost:8000)
```

## 🎯 Running the Application

### Start Backend (Terminal 1)
```bash
cd backend
source venv/bin/activate  # Activate venv
uvicorn app.main:app --reload --host 0.0.0.0 --port 8001   # Run Annexure_Support on port 8000
```

Backend will be available at:
- **API:** http://localhost:8000
- **Swagger Docs:** http://localhost:8000/api/docs
- **ReDoc:** http://localhost:8000/api/redoc

### Start Frontend (Terminal 2)
```bash
cd frontend
npm run dev
```

Frontend will be available at:
- **Web App:** http://localhost:5173

### Verify Everything Works
1. Open http://localhost:5173
2. You should see the LAQ RAG Dashboard
3. Check database stats on the dashboard

## 📚 API Endpoints

### 📤 Upload & Intake
- `POST /api/upload/` - Upload and process a new LAQ document (PDF).
- `POST /api/manual-entry/` - Manually create a new LAQ entry.
- `GET /api/manual-entry/{id}` - Fetch manual entry details.
- `PUT /api/manual-entry/{id}` - Update a manual entry.
- `DELETE /api/manual-entry/{id}` - Delete a manual entry.

### 📎 Annexures
- `GET /api/annexure/` - List all uploaded annexures.
- `POST /api/annexure/upload` - Upload an annexure file.
- `POST /api/laq/link` - Link an annexure to a specific LAQ.
- `POST /api/laq/unlink` - Unlink an annexure from a specific LAQ.

### 🔍 Search & Chat
- `POST /api/search/` - Run semantic search queries across LAQs.
- `POST /api/chat/` - Conversational RAG chat with context references.
  ```json
  {
    "question": "What is the education budget?",
    "top_k": 5
  }
  ```

### 🔬 Validation
- `GET /api/validation/` - Fetch discrepancy reports between AI-extracted and manual data.
- `POST /api/validation/verify` - Verify and accept extraction corrections.

### 🗄️ Database & Dashboard
- `GET /api/database/info` - Get database statistics and collection information.
- `POST /api/database/clear` - Clear database contents.
- `GET /api/dashboard/stats` - Fetch overall system statistics and counts.
- `GET /api/health` - Check health status of Ollama and Vector DB.

## 🎨 Features

### ✅ Implemented
- 🏠 **Dashboard:** High-level metrics showing total questions, parsed vs manual status, validation progress, and database stats.
- 💬 **Ask LAQ (Chat):** Full conversational chat interface with highlightable source citations, powered by local LLMs.
- 📤 **LAQ Intake (Upload):** Drag-and-drop file uploader with real-time logging and extraction status.
- 📝 **Manual Entry:** Structured web form to manually register new legislative questions or edit existing records.
- 📎 **Upload Annexures:** Auxiliary document uploader with tools to link/unlink support files to parent LAQs.
- 🔍 **Validation Pipeline:** Compare AI-extracted question details with manual entry values, highlighting mismatches for review and approval.
- 🗄️ **LAQ Repository (Database):** Table interface to browse, filter, inspect, clear, or export the stored questions.
- 🎨 **Dark Mode UI:** Premium government-style Dark Mode design following the Perplexity Pro-inspired design system.
- 📱 **Responsive Layout:** Mobile-friendly and tablet-friendly responsive UI.

## 🧪 Testing

### Backend Tests
```bash
cd backend
pytest tests/ -v

# With coverage
pytest tests/ --cov=app --cov-report=html
```

### Frontend Tests
```bash
cd frontend
npm test
```

## 📖 Usage Guide

### 1. Upload LAQ PDF
- Navigate to **LAQ Intake** page.
- Drag and drop or browse to select your PDF.
- The system uses Docling to automatically parse the PDF, extract structured Q&A content, generate embeddings, and index it.

### 2. Manual Entry
- If a document is scanned or needs manual insertion, navigate to **Manual Entry**.
- Fill out the form fields (Question Number, Date, Minister, Subject, Question & Answer text) and submit.

### 3. Upload & Link Annexures
- Go to the **Upload Annexures** page.
- Upload supporting annexure documents (PDFs/Images).
- Select a target LAQ and link the uploaded annexure to associate them.

### 4. Verify & Validate Data
- Open the **Validation** page.
- The system highlights fields where AI-extracted details mismatch your manual entry records.
- Make corrections or approve the discrepancies to synchronize your records.

### 5. Chat & Retrieve Information
- Navigate to **Ask LAQ**.
- Ask natural language questions; the system retrieves relevant context, lists citations, and provides answers.

## 🔧 Configuration

### Backend (.env)
```bash
# Database
DB_PATH=./laq_db
COLLECTION_NAME=laqs

# Ollama
OLLAMA_BASE_URL=http://localhost:11434
LLM_MODEL=mistral
EMBEDDING_MODEL=nomic-embed-text

# External Annexure Service
ANNEXURE_API_BASE_URL=
ANNEXURE_API_TIMEOUT_SECONDS=60
ANNEXURE_API_TOKEN=

# RAG Settings
TOP_K=5
SIMILARITY_THRESHOLD=0.6
TEMPERATURE=0.1
```

### Frontend (.env)
```bash
VITE_API_BASE_URL=http://localhost:8001
```

## 📁 Project Structure Details

### Backend Services
- **config.py:** Configuration settings and environment parsing.
- **database.py:** ChromaDB operations (vector creation, retrieval, deletion).
- **embeddings.py:** Local embeddings generation helper.
- **pdf_processor.py:** Extracts structured Q&A data from uploaded PDFs using Docling.
- **rag.py:** Search, context retrieval, and conversational LLM reasoning.
- **validation.py:** Handles discrepancy validation checks between manual entries and AI-parsed outputs.

### Frontend Pages
- **Dashboard:** Main workspace showing system KPIs and general health.
- **Chat (`Ask LAQ`):** Interface for querying the knowledge base with instant responses and citations.
- **Upload (`LAQ Intake`):** Real-time drag-and-drop ingestion page.
- **ManualLAQEntry:** Advanced form to input or edit legislative question details.
- **AnnexureUpload:** Supporting document manager to link files to specific questions.
- **Database (`LAQ Repository`):** Repository viewer with clearing and data exploration options.
- **Validation:** Visual comparison screen for matching and correcting data discrepancies.

## 🎨 Design System

The application follows a comprehensive design system inspired by Perplexity Pro:

- **Colors:** OKLCH color space, dark mode first
- **Typography:** System fonts, optimized weights
- **Spacing:** 8px grid system
- **Components:** Reusable, accessible UI components

See `docs/DESIGN_GUIDE.md` for complete design specifications.

## 🚀 Deployment (Future)

### Backend
```bash
# Production server
uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4
```

### Frontend
```bash
# Build for production
npm run build

# Preview production build
npm run preview
```

Serve the `dist/` folder with any static file server.

## 🐛 Troubleshooting

### Ollama Connection Error
```bash
# Ensure Ollama is running
ollama serve

# Check models are installed
ollama list
```

### Backend Import Errors
```bash
# Ensure you're in the backend directory
cd backend

# Ensure venv is activated
source venv/bin/activate

# Reinstall dependencies
pip install -r requirements.txt
```

### Frontend Build Errors
```bash
# Clear node_modules and reinstall
rm -rf node_modules package-lock.json
npm install
```

### CORS Errors
- Ensure backend is running on port 8001
- Check CORS configuration in `backend/app/main.py`
- Verify `VITE_API_BASE_URL` in frontend `.env`

## 📝 Development Notes

### Adding New API Endpoint
1. Create endpoint in `backend/app/api/endpoints/`
2. Add router to `backend/app/main.py`
3. Update frontend service in `frontend/src/services/api.js`
4. Create UI component in frontend

### Adding New Page
1. Create component in `frontend/src/pages/`
2. Add route in `frontend/src/App.jsx`
3. Add navigation link in `Sidebar.jsx`

## 🤝 Contributing

1. Follow the design guide (`docs/DESIGN_GUIDE.md`)
2. Maintain code style consistency
3. Write tests for new features
4. Update documentation

## 📄 License

[Your License Here]

## 🙏 Acknowledgments

- **Perplexity AI** - UI/UX inspiration
- **Ollama** - Local LLM infrastructure
- **ChromaDB** - Vector database
- **FastAPI** - Modern Python web framework
- **React** - UI library

## 📞 Support jeet 

For issues and questions:
- See API docs at http://localhost:8000/api/docs
- Review design guide in `docs/DESIGN_GUIDE.md`

---

**Built with ❤️ for privacy-focused local RAG**
