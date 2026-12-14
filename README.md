# ContextFlow Document Intelligence

**A local-first document assistant powered by retrieval-augmented generation (RAG).**

ContextFlow lets users upload documents, search their content semantically, and ask questions grounded in the uploaded material. The application combines a React frontend, a Spring Boot API, PostgreSQL with pgvector, and local language models served by Ollama.

## Features

- JWT-based registration and login
- Upload PDF, DOCX, TXT, and Markdown files, or ingest a web page by URL
- Extract and split document text into overlapping chunks
- Generate 768-dimensional embeddings with Ollama's `nomic-embed-text`
- Store vectors in PostgreSQL using pgvector and retrieve relevant chunks
- Generate answers with Ollama's `llama3:8b`
- Browse and delete documents; retain chat history by session
- Configure retrieval result count and similarity threshold in the chat UI

## Architecture

```mermaid
flowchart LR
    U[User] --> W[React + Vite]
    W -->|REST API / JWT| A[Spring Boot API]
    A -->|Embeddings and chat| O[Ollama]
    A -->|Metadata, history, vectors| D[(PostgreSQL + pgvector)]
```

### Technology

| Area | Technology |
| --- | --- |
| Backend | Java 17, Spring Boot 3.2, Spring Security, Spring Data JPA |
| AI | Spring AI with Ollama |
| Database | PostgreSQL and pgvector |
| Frontend | React 18, React Router, Axios, Vite |
| Document processing | Apache Tika, PDFBox, Apache POI, Jsoup, Flexmark |
| Authentication | JWT and BCrypt |

The checked-in configuration uses Ollama. Although some configuration classes mention other AI providers, OpenAI and Gemini are not wired into the current chat and embedding services.

## Requirements

- JDK 17
- Maven 3.6+
- Node.js 18+ and npm
- Docker, or PostgreSQL with pgvector installed
- Ollama

JDK 17 is the project baseline. Lombok annotation processing is explicitly configured, and the backend also builds with JDK 23.

## Getting Started

The commands below assume a fresh local setup. If PostgreSQL or Ollama is already running, reuse it and skip its start command.

### 1. Start PostgreSQL with pgvector

```bash
docker run -d \
  --name contextflow-postgres \
  --restart unless-stopped \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=ragdb \
  -p 127.0.0.1:5544:5432 \
  -v contextflow-postgres-data:/var/lib/postgresql/data \
  pgvector/pgvector:pg16
```

Enable the vector extension:

```bash
docker exec contextflow-postgres \
  psql -U postgres -d ragdb \
  -c "CREATE EXTENSION IF NOT EXISTS vector;"
```

The backend is configured to connect to `127.0.0.1:5544`, database `ragdb`, with the local-development credentials shown above.

> **Database safety:** Hibernate creates or updates the application's tables when it starts. The supplied `backend/src/main/resources/schema.sql` contains `DROP TABLE` statements; do not run it against a database whose data you need to keep.

### 2. Install and start Ollama

Install Ollama from [ollama.com](https://ollama.com/download), then start the service if it is not already running. Download the models used by this project:

```bash
ollama pull nomic-embed-text
ollama pull llama3:8b
```

The first model download can take several minutes. The first chat request can also take longer while Ollama loads the model.

### 3. Build and start the backend

In a terminal:

```bash
cd backend
mvn clean verify
mvn spring-boot:run
```

The backend listens on `http://localhost:8080` by default.
In VS Code, select **ContextFlow API (18080)** in Run and Debug to launch the backend with the Maven project classpath on port `18080`.

### 4. Install and start the frontend

In a second terminal:

```bash
cd frontend
npm ci
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)**.

The Vite development server proxies `/api` requests to `http://localhost:8080` by default. If that port is in use, run the backend and frontend on an alternate API port:

```bash
# Terminal 1, from backend/
SERVER_PORT=18080 mvn spring-boot:run

# Terminal 2, from frontend/
RAG_BACKEND_URL=http://127.0.0.1:18080 npm run dev
```

## Configuration

Defaults are in `backend/src/main/resources/application.properties`. Spring Boot environment variables can override the corresponding settings:

| Variable | Default | Description |
| --- | --- | --- |
| `SPRING_DATASOURCE_URL` | `jdbc:postgresql://127.0.0.1:5544/ragdb?autocommit=false` | PostgreSQL JDBC URL |
| `SPRING_DATASOURCE_USERNAME` | `postgres` | Database user |
| `SPRING_DATASOURCE_PASSWORD` | `postgres` | Database password |
| `SERVER_PORT` | `8080` | Backend HTTP port |
| `SPRING_AI_OLLAMA_BASE_URL` | `http://localhost:11434` | Ollama server URL |
| `SPRING_AI_OLLAMA_EMBEDDING_MODEL` | `nomic-embed-text` | Embedding model; must produce 768 dimensions |
| `SPRING_AI_OLLAMA_CHAT_MODEL` | `llama3:8b` | Chat model |
| `JWT_SECRET` | Development value in properties | Base64-encoded signing key; use a unique secret outside local development |
| `JWT_EXPIRATION` | `86400000` | Token lifetime in milliseconds |

Generate a signing key for a non-development environment with:

```bash
openssl rand -base64 32
```

Set the generated value as `JWT_SECRET` in the backend process environment. Do not commit credentials or production secrets.

For frontend development:

- `RAG_BACKEND_URL` changes the Vite proxy target.
- `VITE_API_BASE_URL` changes the frontend API base URL at build time. It defaults to the relative path `/api`.

The vector column is fixed at 768 dimensions. Changing the embedding model requires a compatible embedding size and a corresponding database migration.

The current retrieval defaults are 500-character chunks with 100-character overlap, up to five results, and a similarity threshold of `0.1`.

## Using the Application

1. Register an account from the frontend.
2. Select **Upload Documents** and upload a supported file or provide a URL.
3. Wait for ingestion and embedding generation to complete.
4. Ask a question in Chat. Answers use matching chunks from your documents as context.
5. Use the chat settings to adjust the number of retrieved chunks and similarity threshold.

Uploaded files are stored under `backend/uploads/`; document metadata, chat history, and embeddings are stored in PostgreSQL.

## API Reference

Document and chat routes require `Authorization: Bearer <token>`, except `/api/chat/health`. Registration, login, and the health endpoints are public; `/api/auth/validate` expects the bearer token it validates.

### Authentication

| Method | Route | Description |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Register a user |
| `POST` | `/api/auth/login` | Authenticate and obtain a JWT |
| `GET` | `/api/auth/validate` | Validate the supplied bearer token |
| `GET` | `/api/auth/health` | Authentication service health |

### Documents

| Method | Route | Description |
| --- | --- | --- |
| `POST` | `/api/documents/upload` | Upload a multipart file |
| `POST` | `/api/documents/upload-url` | Ingest content from a URL |
| `GET` | `/api/documents` | List the current user's documents |
| `GET` | `/api/documents/{id}` | Get document details |
| `DELETE` | `/api/documents/{id}` | Delete a document |

### Chat

| Method | Route | Description |
| --- | --- | --- |
| `POST` | `/api/chat` | Retrieve context and generate a response |
| `GET` | `/api/chat/history` | Get chat history |
| `GET` | `/api/chat/session/{sessionId}` | Get a session's messages |
| `DELETE` | `/api/chat/session/{sessionId}` | Clear a chat session |
| `GET` | `/api/chat/health` | Chat service health |

Example chat request:

```bash
curl -X POST http://localhost:8080/api/chat \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "message": "Summarize the main points in my documents",
    "sessionId": "replace-with-a-session-id",
    "maxResults": 5,
    "similarityThreshold": 0.1
  }'
```

## Build and Validation

```bash
# Backend
cd backend
mvn clean verify

# Frontend
cd ../frontend
npm ci
npm run build
```

The project currently has no automated backend test sources.

## Troubleshooting

- **Chat or API requests fail:** Confirm the backend is running and that the Vite proxy points to its port. In the browser, frontend API requests should use `/api`, not an unrelated service on port 8080.
- **Database connection fails:** Check the PostgreSQL port and credentials, then confirm `vector` is enabled in `ragdb`.
- **Embedding or chat requests fail:** Confirm Ollama is available at the configured base URL and that both configured models are installed with `ollama list`.
- **Embedding dimension error:** Use `nomic-embed-text` or another model that returns 768-dimensional vectors.
- **Upload fails:** Check that the file is supported and does not exceed the configured 10 MB upload limit.
- **Slow first answer:** Ollama may need to load the chat model into memory before generating a response.

## License

No license file is currently included. Add a license before redistributing this project.
