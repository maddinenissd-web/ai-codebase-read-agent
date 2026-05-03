# Codebase Agent

An AI-powered web application for analyzing, understanding, and querying codebases with natural language processing and visual dependency mapping.

## Features

### Core Features (MVP)

1. **File Browser & Search** - Browse your codebase file tree with real-time search capabilities
2. **Code Viewer** - View source code with language detection and line counting
3. **Natural Language Queries** - Ask questions about your codebase in plain English
4. **Code Analysis** - Get metrics including lines of code, functions, imports, and complexity scores
5. **Dependency Visualization** - View file dependencies and complexity metrics with interactive charts
6. **File Upload** - Drag-and-drop support for uploading code files to projects

### Authentication

- Supabase Auth integration with email/password authentication
- Secure session management with HTTP-only cookies
- Protected routes requiring authentication

### Data Management

- Multi-project support with full project isolation via Row Level Security (RLS)
- Per-user data storage and access control
- Query history tracking for frequently asked questions

## Tech Stack

**Frontend:**
- Next.js 16 with App Router
- React 19
- shadcn/ui components
- Tailwind CSS v4
- Recharts for data visualization
- Lucide React icons

**Backend:**
- Next.js API Routes
- Supabase PostgreSQL database
- Row Level Security (RLS) for data protection
- pgvector extension for semantic search (future)

**Authentication & Storage:**
- Supabase Auth
- Supabase PostgreSQL
- Row Level Security policies

## Project Structure

```
/app
  /api                          # API routes
    /projects                   # Project management endpoints
      /[projectId]
        /files                  # File CRUD operations
          /[fileId]            # Individual file operations
        /dependencies          # Dependency graph endpoints
        /search                # File search endpoint
    /query                     # Natural language query processing
  /auth                        # Authentication pages
    /callback                  # OAuth/email confirmation callback
    /login                     # Login page
    /sign-up                   # Sign-up page
  /dashboard                   # Dashboard pages
    /[projectId]              # Project detail view
  /layout.tsx                  # Root layout with error boundary
  /page.tsx                    # Home page (redirects to dashboard)

/components
  /ui                          # shadcn/ui components
  FileTreeBrowser.tsx         # File tree navigation component
  CodeViewer.tsx              # Code display component
  QueryPanel.tsx              # NL query interface
  DependencyGraph.tsx         # Visualization component
  FileUploadArea.tsx          # File upload interface
  CodeAnalysis.tsx            # Code metrics display
  ErrorBoundary.tsx           # Error handling wrapper
  LoadingStates.tsx           # Loading skeletons
  StateComponents.tsx         # Error and empty states

/lib
  /supabase
    client.ts                 # Client-side Supabase setup
    server.ts                 # Server-side Supabase setup
    proxy.ts                  # Session proxy middleware

/middleware.ts                # Next.js middleware for auth
```

## Database Schema

### Tables

- **projects** - User projects for organizing codebases
- **files** - Individual code files within projects
- **code_analysis** - Analysis results for files
- **embeddings** - Vector embeddings for semantic search
- **query_history** - User query history for learning
- **dependencies** - File dependency relationships

All tables include RLS policies to ensure users can only access their own data.

## Getting Started

### Prerequisites

1. Node.js 18+ and pnpm
2. Supabase project with configured API keys
3. Environment variables configured

### Installation

```bash
# Install dependencies
pnpm install

# Set up environment variables (see .env.example)
cp .env.example .env.local

# Run development server
pnpm dev
```

The application will be available at `http://localhost:3000`

## Environment Variables

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

## API Endpoints

### Projects
- `GET /api/projects` - List all user projects
- `POST /api/projects` - Create new project

### Files
- `GET /api/projects/[projectId]/files` - List project files
- `POST /api/projects/[projectId]/files` - Upload new file
- `GET /api/projects/[projectId]/files/[fileId]` - Get file content
- `DELETE /api/projects/[projectId]/files/[fileId]` - Delete file

### Dependencies
- `GET /api/projects/[projectId]/dependencies` - List file dependencies
- `POST /api/projects/[projectId]/dependencies` - Create dependency relationship

### Search
- `GET /api/projects/[projectId]/search?q=query` - Full-text file search

### Query
- `POST /api/query` - Process natural language query about codebase

## Security

- **Row Level Security (RLS)** - Database policies enforce per-user data isolation
- **Authentication** - Email/password auth via Supabase
- **Session Management** - Secure HTTP-only cookies
- **Input Validation** - API routes validate request data
- **CORS** - Properly configured for Supabase and API endpoints

## Future Enhancements

1. **AI-Powered Analysis** - Integration with OpenAI/Claude for deeper code insights
2. **Semantic Search** - Vector embeddings for smarter code searching
3. **Dependency Graphing** - Visual network graphs of file dependencies
4. **Git Integration** - Import directly from GitHub/GitLab
5. **Code Refactoring Suggestions** - AI-powered refactoring recommendations
6. **Performance Metrics** - Track code health over time
7. **Collaboration** - Share projects and insights with team members
8. **Export & Reports** - Generate codebase analysis reports

## Performance Optimizations

- **Streaming** - Large file uploads use streaming
- **Pagination** - File lists paginated to prevent overload
- **Caching** - Query results cached in database
- **Lazy Loading** - Components load on demand
- **Image Optimization** - Automatic image optimization via Next.js

## License

MIT
