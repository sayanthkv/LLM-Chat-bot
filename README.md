# CoreAI Studio: Streaming LLM Console, Tool Calling & Smart Resume Platform

A production-ready full-stack AI platform combining low-latency real-time token streaming, **live MongoDB tool/function calling**, **self-healing structured resume extraction**, and **AI job-description fit analysis**. Built to solve real-world LLM engineering challenges: JSON hallucinations, quota exhaustion, streaming connection drops, and database-grounded reasoning.

---

## 🔗 Live Deployment
- **Frontend App:** [https://your-app-name.vercel.app](https://your-app-name.vercel.app)
- **Backend Service:** [https://your-api-name.onrender.com](https://your-api-name.onrender.com)

---

## 📸 Demo Preview

| Real-Time Streaming Chat & Tool Calling | Smart Resume Extractor & JD Match |
| :---: | :---: |
| ![Chat Demo](./docs/chat-preview.gif) | ![Extractor Demo](./docs/extractor-preview.png) |

---

## ⚡ Key Features

### 1. Real-Time Token Streaming Chat Console
- **Sub-400ms Time-To-First-Token (TTFT):** Uses Node.js HTTP `Transfer-Encoding: chunked` (`X-Accel-Buffering: no`) paired with native client-side `ReadableStream` decoding and live **TTFT telemetry** per message.
- **Interactive LLM Parameter Controls:** Adjust `temperature` (`0.0`–`1.5`), `maxOutputTokens` (`512`–`4096`), and switch **System Personas** (*Default Assistant*, *Systems Architect*, *Strict Code Reviewer*, *Recruiter Copilot*) directly from the UI.
- **Stateful Conversational Memory:** Maps dialogue history to Gemini's multi-turn schema (`user` and `model` parts) and persists sessions in MongoDB embedded subdocuments.
- **Asynchronous Auto-Titling:** Evaluates Turn-1 prompts in the background to assign a 3–5 word title without blocking the active stream.
- **Modern UX & Controls:** Stream cancellation via `AbortController`, session search filtering, Markdown (`.md`) & JSON export, `Cmd/Ctrl + K` shortcut, Dark/Light theme toggle, and an interactive **Architecture & Specs** modal.

### 2. Live MongoDB Tool / Function Calling (Stage 3)
- **Database-Grounded AI:** Toggleable **DB Tools** (`search_candidates` and `get_candidate_stats`) declared via Gemini `functionDeclarations`.
- **Automated Execution Loop:** When Gemini requests a tool call, the Express backend queries the MongoDB `Extraction` collection, streams a visible tool-execution callout, feeds the `functionResponse` back to the model, and streams a grounded answer.

### 3. Smart Resume Extractor & JD Match Analyzer
- **Strict Zod Schema Enforcement:** Converts unstructured resume text into validated candidate records (`ENTRY`, `MID`, `SENIOR`, `LEAD`, skills, work timeline, education).
- **Self-Healing LLM Retry Loop:** If model output fails schema validation, a 2-turn correction loop feeds Zod's AST error tree back to Gemini for self-correction.
- **Few-Shot Prompt Engineering:** Seeds context with realistic input/output pairs for consistent date and seniority classification.
- **Dual-View & Export:** Inspect candidates in **Structured View**, **Raw JSON AST** (with copy & `.json` export), or load 1-click sample profiles.
- **Job Description (JD) Match & Gap Analyzer (`POST /api/match`):** Evaluates any extracted candidate against a target Job Description and returns a Zod-validated **0–100% Fit Score**, verdict badge, **Matched vs. Missing Skills**, and **3 tailored technical interview questions**.

### 4. Production Resilience & Security
- **Multi-Model Failover Cascade:** Automatically cascades across 6 Gemini Flash models (`gemini-3.8-flash`, `gemini-3.6-flash`, `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-2.5-flash`, `gemini-2.5-flash-lite`) on `429` quota exhaustion or `503` congestion.
- **Dual-Tier Rate Limiting:** IP-based rate limiting via `express-rate-limit` (100 requests / 15 min globally; 15 AI requests / min on `/api/chat` and extraction/match routes).
- **Windows IPv4 Priority:** Prevents residential ISP socket hangs with `--dns-result-order=ipv4first`.

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 8, Lucide Icons, `react-markdown`, `remark-gfm` |
| **Backend** | Node.js, Express 5, TypeScript, Zod 4, `express-rate-limit`, `tsx` |
| **AI Inference** | Google Gemini API (`@google/genai` SDK, Gemini Flash Cascade, Function Calling) |
| **Database** | MongoDB Atlas, Mongoose 9 (Embedded Subdocuments) |
| **Deployment** | Vercel (Client), Render (API Web Service) |

---

## 📡 API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Backend health check |
| `GET` | `/api/conversations` | List all chat sessions |
| `POST` | `/api/conversations` | Create a new chat session |
| `GET` | `/api/conversations/:id` | Fetch a session with all messages |
| `DELETE` | `/api/conversations/:id` | Delete a chat session |
| `POST` | `/api/chat` | Stream chat response with parameter controls & MongoDB tool calling |
| `POST` | `/api/extract` | Parse & Zod-validate resume text (with 2-turn self-healing) and save to MongoDB |
| `GET` | `/api/extractions` | Retrieve all saved candidate profiles |
| `DELETE` | `/api/extractions/:id` | Delete a saved candidate profile |
| `POST` | `/api/match` | Score a candidate against a Job Description with skill gaps & interview questions |

---

## 🚀 Running Locally

### Prerequisites
- Node.js (v18.x or higher)
- npm or yarn
- MongoDB Atlas account (or local MongoDB daemon)
- Google Gemini API Key from [Google AI Studio](https://aistudio.google.com/)

### 1. Clone the Repository
```bash
git clone https://github.com/your-username/llm-chat-app.git
cd llm-chat-app
```

### 2. Backend Setup (`server`)
Navigate to the `server` folder and install dependencies:
```bash
cd server
npm install
```

Create a `.env` file in the `server` directory:
```env
PORT=5000
CLIENT_URL=http://localhost:5173
MONGODB_URI=your_mongodb_connection_string
GEMINI_API_KEY=your_gemini_api_key
```

Start the backend development server:
```bash
npm run dev
```
The server runs at `http://localhost:5000` with hot-reloading enabled.

### 3. Frontend Setup (`client`)
Open a new terminal tab, navigate to the `client` folder, and install dependencies:
```bash
cd client
npm install
```

Create a `.env` file in the `client` directory:
```env
VITE_API_URL=http://localhost:5000
```

Launch the client:
```bash
npm run dev
```
The frontend will run at `http://localhost:5173`.

---

## 🧪 Testing & Verification

Run the automated extraction test suite on the server:
```bash
cd server
npx tsx src/test-step10.ts
```

Typecheck and build:
```bash
# Server typecheck
cd server
npx tsc --noEmit

# Client lint & production build
cd ../client
npm run lint
npm run build
```

---

## 🛡️ License
Distributed under the MIT License. See `LICENSE` for details.
