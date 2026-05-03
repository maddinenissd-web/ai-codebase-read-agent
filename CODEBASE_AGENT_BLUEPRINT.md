# AI Codebase Understanding Agent - Complete Blueprint

## Executive Overview

This document provides a comprehensive architecture for building an AI agent capable of ingesting, analyzing, and explaining large-scale codebases across multiple programming languages. The system combines AST parsing, semantic embeddings, dependency graph analysis, and multi-stage reasoning to provide accurate, contextual answers about code structure, functionality, and relationships.

---

## 1. System Architecture Overview

### 1.1 High-Level Components

```
┌─────────────────────────────────────────────────────────────┐
│                    USER INTERFACE / API                      │
│              (Query Interface for Developers)                │
└────────────────────┬────────────────────────────────────────┘
                     │
        ┌────────────┴────────────┐
        │                         │
┌───────▼──────────┐    ┌────────▼──────────┐
│  INGESTION       │    │  QUERY ENGINE     │
│  PIPELINE        │    │  (Reasoning)      │
└────────┬─────────┘    └────────┬──────────┘
         │                       │
    ┌────▼──────────────────────┐│
    │  CODEBASE               │ │
    │  KNOWLEDGE              │ │
    │  LAYER                  │ │
    └────┬──────────────────────┘│
         │                       │
    ┌────▼──────┐  ┌───────────┐│
    │ Vector DB  │  │ Graph DB   ││
    │ (Embeddings)│ (Dependencies)│
    └────────────┘  └────────────┘
```

### 1.2 Core Processing Pipeline

1. **Codebase Ingestion** → Source discovery and format detection
2. **File Parsing** → Language-specific AST extraction
3. **Semantic Analysis** → Dependency and relationship mapping
4. **Chunking & Embedding** → Vectorization with semantic preservation
5. **Indexing** → Multi-modal storage (vector + graph + metadata)
6. **Query Processing** → Intent detection and context retrieval
7. **Reasoning & Synthesis** → Multi-step reasoning over context
8. **Response Generation** → Explanation with evidence and examples

---

## 2. Component Architecture

### 2.1 Ingestion Engine

**Purpose**: Discover, catalog, and prepare source files for processing.

#### Discovery Module
```typescript
interface DiscoveryConfig {
  rootPath: string;
  includePatterns: string[];
  excludePatterns: string[];
  maxDepth: number;
  followSymlinks: boolean;
}

interface DiscoveredFile {
  path: string;
  language: string;
  size: number;
  lastModified: number;
  hash: string;
}
```

**Responsibilities**:
- Recursive directory traversal with pattern matching
- Language detection (file extension + content heuristics)
- Duplicate detection via file hashing
- Large file handling (split into chunks before parsing)
- Incremental updates (only re-process changed files)

#### Supported File Types
| Category | Types | Processing Strategy |
|----------|-------|-------------------|
| Code | .js, .ts, .py, .java, .go, .rs, .cpp | AST parsing + semantic analysis |
| Config | .json, .yaml, .toml, .env | JSON parsing + schema extraction |
| Docs | .md, .txt, .rst | Text chunking + metadata extraction |
| Metadata | package.json, requirements.txt, Cargo.toml | Dependency graph construction |

### 2.2 Parsing Engine

**Purpose**: Extract syntactic and semantic structure from source code.

#### Language-Specific Parsers

```typescript
interface Parser {
  language: string;
  parse(source: string): ASTNode;
  extract(ast: ASTNode): CodeElementMetadata[];
}

interface CodeElementMetadata {
  type: 'function' | 'class' | 'variable' | 'import' | 'export';
  name: string;
  startLine: number;
  endLine: number;
  docstring?: string;
  signature?: string;
  returns?: string;
  parameters?: ParamInfo[];
  decorators?: string[];
}
```

#### Parser Implementation Strategy

**For JavaScript/TypeScript**:
- Use `@babel/parser` for full ECMAScript support
- Extract: functions, classes, exports, imports, type definitions
- Capture: JSDoc comments, TypeScript annotations, async/await patterns

**For Python**:
- Use `ast` module (built-in) for syntax trees
- Extract: functions, classes, decorators, imports, type hints
- Capture: docstrings, default arguments, *args/**kwargs

**For Go**:
- Use `go/parser` for AST extraction
- Extract: functions, interfaces, structs, packages
- Capture: receiver methods, interface implementations

**For Java/C++**:
- Use language-specific parsers (ANTLR grammars available)
- Extract: classes, methods, inheritance, interfaces
- Capture: annotations, generics, access modifiers

**Generic Strategy for Unsupported Languages**:
- Fallback to regex-based pattern matching
- Extract common structures: function/method definitions, class definitions
- Capture comments as documentation proxies

#### Extraction Patterns

```typescript
interface ExtractionPatterns {
  // JavaScript
  functionDef: /^(async\s+)?function\s+(\w+)/;
  arrowFunc: /const\s+(\w+)\s*=\s*(async\s*)?\(/;
  classDecl: /^class\s+(\w+)(\s+extends\s+(\w+))?/;
  
  // Python
  functionDef: /^def\s+(\w+)\s*\(/;
  classDecl: /^class\s+(\w+)(\s*\(.*?\))?:/;
  
  // Comments
  docstring: /"""[\s\S]*?"""|'''[\s\S]*?'''/;
  lineComment: /#.*$/;
}
```

### 2.3 Semantic Analysis Engine

**Purpose**: Build dependency graphs and understand code relationships.

#### Dependency Graph Construction

```typescript
interface DependencyGraph {
  nodes: CodeNode[];
  edges: DependencyEdge[];
  metadata: GraphMetadata;
}

interface CodeNode {
  id: string;
  name: string;
  type: 'function' | 'class' | 'module' | 'file';
  file: string;
  lineRange: [number, number];
  metadata: {
    isExported: boolean;
    isAsync: boolean;
    complexity: number;
    parameters: string[];
  };
}

interface DependencyEdge {
  from: string;
  to: string;
  type: 'calls' | 'imports' | 'inherits' | 'implements' | 'references';
  confidence: number;
}

interface GraphMetadata {
  cyclicity: number; // % of edges in cycles
  deepestPath: number;
  entropyScore: number; // coupling complexity
}
```

#### Analysis Tasks

1. **Import/Dependency Resolution**
   - Track all imports and their sources
   - Build module dependency graph
   - Detect circular dependencies
   - Identify unused imports

2. **Function Call Graph**
   - Map function invocations
   - Identify call chains
   - Find recursive patterns
   - Detect dead code

3. **Class Hierarchy**
   - Build inheritance trees
   - Map interface implementations
   - Detect method overrides
   - Identify abstract patterns

4. **Variable Data Flow**
   - Track variable assignments and usage
   - Identify reassignments and mutations
   - Detect scope violations
   - Map closure captures

5. **Complexity Metrics**
   - Cyclomatic complexity per function
   - Module coupling metrics
   - Cognitive complexity scores
   - Lines of code statistics

#### Algorithm: Dependency Resolution
```
Algorithm: BuildDependencyGraph(files)
1. For each file F in files:
   a. Parse F to get imports, function defs, class defs
   b. For each import statement:
      - Resolve target file path
      - Add edge (F, target) type=imports
   c. For each function/class:
      - Extract called functions/referenced classes
      - Add edges for local calls
      - Add edges for external references
2. For each edge:
   a. Verify target exists
   b. Calculate confidence score
   c. Detect cycles using DFS
3. Generate metrics:
   a. Compute cyclomatic complexity per component
   b. Calculate coupling indices
   c. Identify entry/exit points
```

### 2.4 Chunking & Embedding Engine

**Purpose**: Convert code and documentation into searchable, semantic vectors.

#### Chunking Strategy

**Code-Aware Chunking** (not naive token splitting):

```typescript
interface CodeChunk {
  id: string;
  type: 'function' | 'class' | 'file_summary' | 'doc_block';
  content: string;
  metadata: {
    file: string;
    startLine: number;
    endLine: number;
    language: string;
    scope: string; // module.class.method hierarchy
    complexity: number;
    dependencies: string[];
  };
  embedding: number[];
  summary?: string;
}
```

**Chunking Rules**:

1. **Function/Method Level**: Each function = 1 chunk (preserve full context)
2. **Class Level**: Class definition + summary = 1 chunk, plus individual methods
3. **File Level**: Create summary chunk for large files (>500 LOC)
4. **Doc Blocks**: Each significant documentation section = 1 chunk
5. **Config Files**: Entire file = 1 chunk (usually small)
6. **Large Functions**: Split by control flow blocks (if/for/try) if >200 LOC
7. **Overlap**: Include function signature + first 3 calls for context

**Example Chunking**:
```
File: auth.ts
├── Chunk 1: authenticate() function (lines 10-45)
├── Chunk 2: validateToken() function (lines 47-70)
├── Chunk 3: File summary + imports (lines 1-9, metadata)
├── Chunk 4: Doc block (lines 5-8, purpose of module)

File: User.ts
├── Chunk 1: User class definition (lines 1-50)
│   ├── Sub-chunk: constructor method
│   ├── Sub-chunk: getProfile() method
│   ├── Sub-chunk: updateProfile() method
├── Chunk 2: User class summary
```

#### Embedding Generation

```typescript
interface EmbeddingConfig {
  model: 'text-embedding-3-large' | 'text-embedding-3-small' | 'voyage-3';
  dimensions: 1536 | 384 | 1024;
  chunkPreprocessing: {
    includeComments: boolean;
    stripWhitespace: boolean;
    includeTypeInfo: boolean;
  };
}

// Enriched input for better embeddings
function enrichChunkForEmbedding(chunk: CodeChunk): string {
  return `
    [FILE: ${chunk.metadata.file}]
    [TYPE: ${chunk.type}]
    [SCOPE: ${chunk.metadata.scope}]
    
    ${chunk.content}
    
    [DEPENDENCIES]: ${chunk.metadata.dependencies.join(', ')}
    [COMPLEXITY]: ${chunk.metadata.complexity}
  `.trim();
}
```

**Embedding Strategy**:
- **Dense Embeddings**: Capture semantic meaning (e.g., "connect to database" matches database connection code)
- **Multiple Embedding Types**:
  - Code semantics embedding
  - Documentation/intent embedding (from docstrings)
  - Keyword embedding (for exact matches)
- **Hybrid Search**: Combine semantic + keyword matching in retrieval

#### Summarization (for context preservation)

```typescript
async function summarizeChunk(chunk: CodeChunk): Promise<string> {
  // For large chunks, generate LLM summary while preserving original
  if (chunk.content.length > 1000) {
    return await llm.summarize({
      text: chunk.content,
      maxLength: 200,
      preserveSignatures: true, // Keep function signatures
      format: 'bullet-points'
    });
  }
  return chunk.content;
}
```

### 2.5 Indexing & Storage Layer

**Purpose**: Store and retrieve code information efficiently at scale.

#### Multi-Modal Storage Architecture

```typescript
interface StorageLayer {
  vectorDb: VectorDatabase;    // Semantic search
  graphDb: GraphDatabase;       // Dependency graphs
  textDb: FullTextSearch;       // Keyword search
  metadataDb: DocumentStore;    // Chunks + metadata
}
```

#### Vector Database (for semantic search)

**Schema**:
```sql
-- Vector DB (Pinecone, Weaviate, Milvus)
CREATE TABLE code_chunks (
  id: string,
  embedding: vector[1536],
  file: string,
  type: enum,
  content: string,
  metadata: {
    language: string,
    scope: string,
    startLine: int,
    endLine: int,
    complexity: float,
    dependencies: string[]
  }
);

CREATE INDEX idx_embedding ON code_chunks(embedding);
CREATE INDEX idx_file ON code_chunks(file);
CREATE INDEX idx_type ON code_chunks(type);
```

**Query Interface**:
```typescript
interface VectorQuery {
  query: string;
  topK: number;
  filters?: {
    file?: string;
    type?: string;
    language?: string;
  };
  threshold?: number;
}

// Hybrid search combining vector + metadata filters
async function search(query: VectorQuery): Promise<CodeChunk[]> {
  const embedding = await embedder.embed(query.query);
  return await vectorDb.search({
    vector: embedding,
    topK: query.topK,
    filters: query.filters,
    threshold: query.threshold
  });
}
```

#### Graph Database (for structural search)

**Schema**:
```
Node Types:
  - File(name, language, size)
  - Function(name, signature, complexity)
  - Class(name, extends, interfaces)
  - Module(name, exports)
  - Variable(name, type)

Edge Types:
  - IMPORTS
  - CALLS
  - INHERITS
  - IMPLEMENTS
  - REFERENCES
  - EXPORTS
  - CONTAINS
  - USES
```

**Example Queries (Cypher/Gremlin)**:
```cypher
// Find all callers of function X
MATCH (caller)-[:CALLS]->(target:Function {name: "authenticate"})
RETURN caller;

// Find all dependencies of module Y
MATCH (module:Module {name: "auth"})-[:IMPORTS*1..3]->(dep)
RETURN dep;

// Find potential circular dependencies
MATCH path = (n)-[:IMPORTS*]->(n)
RETURN path;

// Find all files affected by changing module X
MATCH (module:Module {name: "auth"})-[:IMPORTS]-(downstream)
RETURN downstream;
```

#### Metadata Database (primary store)

**Schema**:
```typescript
interface ChunkDocument {
  _id: string;
  file: string;
  type: string;
  content: string;
  summary?: string;
  metadata: {
    startLine: number;
    endLine: number;
    language: string;
    scope: string;
    complexity: number;
    dependencies: string[];
    lastUpdated: timestamp;
  };
  tags: string[];
  relationships: {
    relatedChunks: string[];
    implements: string[];
    calledBy: string[];
    calls: string[];
  };
}
```

**Indexing**:
- Full-text index on content + summary
- B-tree index on file + type + startLine
- Hash index on _id for fast lookups

---

## 3. Query Engine & Reasoning System

### 3.1 Query Understanding

**Purpose**: Convert natural language queries into structured search and reasoning tasks.

```typescript
interface QueryAnalysis {
  intent: QueryIntent;
  entities: Entity[];
  scope: QueryScope;
  reasoning_steps: ReasoningStep[];
}

enum QueryIntent {
  EXPLAIN_CODE,           // "What does this function do?"
  FIND_IMPLEMENTATION,    // "Where is X implemented?"
  TRACE_FLOW,            // "How does data flow through X?"
  FIND_USAGE,            // "Where is X used?"
  IDENTIFY_PATTERN,      // "Show me examples of X pattern"
  DEPENDENCY_ANALYSIS,   // "What depends on X?"
  ARCHITECTURE,          // "How is the system structured?"
  COMPARISON,            // "How does X differ from Y?"
  IMPACT_ANALYSIS,       // "What would break if I change X?"
}

interface Entity {
  name: string;
  type: 'function' | 'class' | 'file' | 'module' | 'pattern';
  confidence: number;
  candidates: string[]; // ambiguity resolution candidates
}

enum QueryScope {
  SINGLE_FILE,
  MODULE,
  WHOLE_CODEBASE,
  CROSS_LANGUAGE,
}
```

**Intent Detection Algorithm**:
```
Algorithm: DetectIntent(query)
1. Tokenize and normalize query
2. Extract keywords:
   - "explain", "what does" → EXPLAIN_CODE
   - "where is", "find" → FIND_IMPLEMENTATION
   - "how does", "flow" → TRACE_FLOW
   - "where used", "calls" → FIND_USAGE
   - "pattern", "example" → IDENTIFY_PATTERN
   - "depends", "impact" → DEPENDENCY_ANALYSIS
   - "architecture", "structure" → ARCHITECTURE
   - "vs", "compare" → COMPARISON
3. Use classifier if ambiguous
4. Return ranked intents with confidence scores
```

**Entity Resolution**:
```typescript
async function resolveEntities(
  query: string, 
  codebase: Codebase
): Promise<Entity[]> {
  const tokens = tokenize(query);
  const candidates = new Map<string, string[]>();
  
  for (const token of tokens) {
    // Fuzzy match against all known entities
    const matches = codebase.fuzzyMatch(token, threshold=0.7);
    if (matches.length > 0) {
      candidates.set(token, matches);
    }
  }
  
  // Disambiguate using context
  return disambiguate(candidates, query);
}
```

### 3.2 Multi-Stage Reasoning

**Purpose**: Generate accurate answers through iterative reasoning steps.

#### Stage 1: Context Retrieval

```typescript
async function retrieveContext(analysis: QueryAnalysis): Promise<Context> {
  const context = {
    primary: [],     // Direct results
    secondary: [],   // Related context
    definitions: {}, // Reference definitions
  };
  
  // Strategy depends on intent
  switch (analysis.intent) {
    case EXPLAIN_CODE:
      context.primary = await semanticSearch(analysis.entities[0]);
      context.secondary = await findRelatedCode(context.primary);
      break;
      
    case FIND_IMPLEMENTATION:
      context.primary = await findDefinitions(analysis.entities);
      context.secondary = await findCalls(context.primary);
      break;
      
    case TRACE_FLOW:
      context.primary = await findFlowPath(analysis.entities);
      context.secondary = await findDependencies(context.primary);
      break;
      
    case FIND_USAGE:
      context.primary = await findUsages(analysis.entities);
      context.secondary = await findContextAroundUsage(context.primary);
      break;
      
    case DEPENDENCY_ANALYSIS:
      context.primary = await graphDbQuery(buildDependencyQuery(analysis));
      context.secondary = await analyzeImpact(context.primary);
      break;
  }
  
  return context;
}
```

#### Stage 2: Context Synthesis

```typescript
interface ContextSynthesis {
  summary: string;
  keyPoints: string[];
  codeSnippets: CodeSnippet[];
  relationships: Relationship[];
  confidenceScore: number;
}

async function synthesizeContext(
  retrieved: Context,
  analysis: QueryAnalysis
): Promise<ContextSynthesis> {
  // Rank retrieved chunks by relevance
  const ranked = rankByRelevance(retrieved.primary, analysis.entities);
  
  // Remove redundant information
  const deduped = deduplicateContent(ranked);
  
  // Identify key relationships
  const relationships = identifyRelationships(deduped, analysis.intent);
  
  // Calculate confidence based on:
  // - Relevance scores
  // - Coverage of intent
  // - Consistency across sources
  const confidence = calculateConfidence(deduped, analysis);
  
  return {
    summary: generateSummary(deduped),
    keyPoints: extractKeyPoints(deduped, 5),
    codeSnippets: extractSnippets(deduped, 3),
    relationships,
    confidenceScore: confidence
  };
}
```

#### Stage 3: Verification & Validation

```typescript
async function validateResponse(
  response: Response,
  context: Context
): Promise<ValidationResult> {
  const checks = {
    factual: await checkFactualAccuracy(response, context),
    complete: checkCompletenessWithRespectToIntent(response),
    consistent: checkInternalConsistency(response),
    upToDate: await checkContentFreshness(response),
  };
  
  return {
    isValid: Object.values(checks).every(c => c.passed),
    checks,
    confidence: calculateValidationConfidence(checks),
    warnings: extractWarnings(checks)
  };
}
```

### 3.3 Response Generation

**Purpose**: Create clear, well-structured explanations with supporting evidence.

```typescript
interface Response {
  answer: string;
  explanation: string;
  evidence: Evidence[];
  relatedQuestions: string[];
  confidence: number;
  metadata: ResponseMetadata;
}

interface Evidence {
  type: 'code_snippet' | 'definition' | 'usage' | 'comment';
  source: {
    file: string;
    startLine: number;
    endLine: number;
  };
  content: string;
  relevance: number;
}

async function generateResponse(
  synthesis: ContextSynthesis,
  analysis: QueryAnalysis
): Promise<Response> {
  const basePrompt = buildPrompt(analysis, synthesis);
  
  const answer = await llm.generate({
    prompt: basePrompt,
    context: synthesis,
    maxTokens: 2000,
    temperature: 0.2, // Low temp for factual accuracy
    instructions: RESPONSE_INSTRUCTIONS
  });
  
  // Extract evidence from context
  const evidence = mapSynthesisToEvidence(synthesis);
  
  // Generate follow-up questions
  const relatedQuestions = await generateFollowUpQuestions(
    analysis,
    synthesis,
    answer
  );
  
  return {
    answer,
    explanation: answer,
    evidence,
    relatedQuestions,
    confidence: synthesis.confidenceScore,
    metadata: {
      executionTime: timer.elapsed(),
      chunksAnalyzed: evidence.length,
      intent: analysis.intent
    }
  };
}

const RESPONSE_INSTRUCTIONS = `
You are an expert code analyst. Explain the code clearly and accurately.

Guidelines:
1. Be specific and reference actual code locations
2. Use terminology consistent with the language/framework
3. Explain why, not just what
4. Highlight important edge cases or gotchas
5. Provide practical examples when helpful
6. State uncertainties explicitly
7. Keep explanations concise but complete

Format:
- Start with a brief answer (1-2 sentences)
- Provide detailed explanation with examples
- Reference code with file:line format
- End with implications or related concepts
`;
```

---

## 4. Handling Large Codebases

### 4.1 Scalability Strategies

#### Incremental Indexing
```typescript
interface IncrementalUpdate {
  changedFiles: string[];
  deletedFiles: string[];
  timestamp: number;
}

async function updateIndex(update: IncrementalUpdate) {
  // Only re-parse changed files
  for (const file of update.changedFiles) {
    const chunks = await parseAndChunk(file);
    await removeOldChunks(file);
    await insertNewChunks(chunks);
  }
  
  // Update graph edges for changed files
  await updateDependencyGraph(update.changedFiles);
}
```

#### Caching Strategy
```typescript
interface CacheLayer {
  queryCache: LRUCache<QueryKey, Response>;        // 1K entries
  embeddingCache: LRUCache<string, number[]>;      // 10K entries
  graphCache: LRUCache<GraphQuery, GraphResult>;   // 5K entries
  ttl: {
    queryResults: 3600,      // 1 hour
    embeddings: 7200,        // 2 hours
    graphResults: 1800       // 30 minutes
  };
}
```

#### Distributed Processing
```
For >100K files:
├── Shard files by language (Python, JS, Go, etc.)
├── Process shards in parallel (8-16 workers)
├── Merge dependency graphs from shards
├── Deduplicate cross-shard embeddings
└── Replicate critical indices across regions
```

#### Compression & Archiving
```typescript
interface StorageOptimization {
  // Archive old versions, keep recent
  versionRetention: {
    full: 30,    // days
    summary: 90  // days
  };
  
  // Compress archived chunks
  compression: 'zstd' | 'gzip';
  
  // Delete rarely accessed chunks
  autoEviction: {
    enabled: true,
    accessThreshold: 30,  // days since last accessed
    minSize: '100MB'
  };
}
```

### 4.2 Large File Handling

```typescript
async function processLargeFile(file: string, maxChunkSize: number = 10000) {
  const content = await readFile(file);
  const lines = content.split('\n');
  
  let currentChunk = [];
  let currentSize = 0;
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    // Break at logical boundaries (function/class definitions)
    if (currentSize > maxChunkSize && isLogicalBoundary(line)) {
      await processChunk(currentChunk, file);
      currentChunk = [];
      currentSize = 0;
    }
    
    currentChunk.push(line);
    currentSize += line.length;
  }
  
  if (currentChunk.length > 0) {
    await processChunk(currentChunk, file);
  }
}
```

---

## 5. Example Workflows

### 5.1 Workflow: "Explain this function"

**User Query**: "What does the `authenticateUser` function do?"

```
1. QUERY UNDERSTANDING
   ├─ Intent: EXPLAIN_CODE
   ├─ Entity: "authenticateUser"
   └─ Scope: Module-level

2. ENTITY RESOLUTION
   ├─ Found 3 matches: auth.ts:authenticateUser, User.ts:authenticateUser, legacy.ts:authenticateUser
   ├─ Ranked by relevance: auth.ts (95%), User.ts (60%), legacy.ts (5%)
   └─ Selected: auth.ts:authenticateUser

3. CONTEXT RETRIEVAL
   ├─ Vector search: "authentication user credentials"
   │  └─ Found 12 related chunks
   ├─ Semantic search for "authenticateUser"
   │  └─ Found function definition + related calls
   ├─ Extract docstring and comments
   └─ Find all calls to authenticateUser

4. CONTEXT SYNTHESIS
   ├─ Function signature: (credentials: Credentials) => Promise<User>
   ├─ Key operations:
   │  ├─ Validate credentials format
   │  ├─ Query user database
   │  ├─ Compare password hash
   │  └─ Generate JWT token
   ├─ Error cases: InvalidCredentials, UserNotFound
   └─ Callers: loginController, apiRoute/auth

5. RESPONSE GENERATION
   Answer:
   "The authenticateUser function validates user credentials and returns an authenticated user session."
   
   Explanation:
   "This function takes a Credentials object (username/email + password), validates them against the database, and returns a User object with a JWT token if successful. It throws InvalidCredentials or UserNotFound errors for failed authentication."
   
   Evidence:
   ├─ Code snippet (auth.ts:45-78)
   ├─ JSDoc comment
   ├─ Usage examples (3 call sites)
   └─ Related error handling

6. FOLLOW-UP SUGGESTIONS
   ├─ "What password hashing algorithm is used?"
   ├─ "What does the JWT token contain?"
   ├─ "How is rate limiting applied?"
   └─ "What happens if authentication fails?"
```

### 5.2 Workflow: "Find where X is implemented"

**User Query**: "Where is the payment processing implemented?"

```
1. QUERY UNDERSTANDING
   ├─ Intent: FIND_IMPLEMENTATION
   ├─ Entity: "payment processing"
   └─ Scope: Codebase-wide

2. SEMANTIC SEARCH
   ├─ Embed query: "payment processing"
   ├─ Search vector DB
   │  └─ Found chunks in: checkout/, payments/, api/
   ├─ Filter by file type: prioritize .ts > .js > .json
   └─ Top 5 results ranked by relevance

3. GRAPH SEARCH
   ├─ Search: Module/Function nodes containing "payment"
   ├─ Find entry points:
   │  ├─ ProcessPayment class
   │  ├─ chargeCard() function
   │  └─ PaymentHandler middleware
   └─ Identify all related code (imports, calls, config)

4. STRUCTURAL ANALYSIS
   ├─ Found 3 main locations:
   │  ├─ services/payment/processor.ts (main logic)
   │  ├─ api/routes/checkout.ts (API endpoint)
   │  └─ config/stripe.ts (configuration)
   ├─ Dependency chain:
   │  ├─ Checkout endpoint calls PaymentProcessor
   │  ├─ PaymentProcessor uses StripeClient
   │  └─ StripeClient configured in config/stripe.ts
   └─ Integration points identified

5. RESPONSE GENERATION
   Answer:
   "Payment processing is implemented in services/payment/processor.ts"
   
   Locations:
   ├─ Implementation: services/payment/processor.ts:ProcessPayment class
   ├─ API Endpoint: api/routes/checkout.ts:POST /api/checkout
   ├─ Configuration: config/stripe.ts
   ├─ Middleware: middleware/payment-auth.ts
   └─ Database: models/Transaction.ts

   Code Flow:
   1. POST /checkout → checkoutHandler() [checkout.ts]
   2. → PaymentProcessor.process() [processor.ts]
   3. → StripeClient.charge() [stripe-client.ts]
   4. → saveTransaction() [database]

6. EVIDENCE
   ├─ Code snippets from each location
   ├─ Dependency graph visualization
   ├─ Related files (error handling, logging)
   └─ Configuration requirements
```

### 5.3 Workflow: "Impact Analysis - What breaks if I change X?"

**User Query**: "What would break if I change the User model schema?"

```
1. QUERY UNDERSTANDING
   ├─ Intent: IMPACT_ANALYSIS
   ├─ Entity: User model schema
   └─ Analysis type: Dependency impact

2. ENTITY RESOLUTION
   ├─ Found: models/User.ts:UserSchema
   ├─ Related: interfaces/User.ts:IUser, User.db.ts
   └─ Selected: User model definition

3. DEPENDENCY ANALYSIS
   ├─ Query graph: "what imports/uses User?"
   ├─ Direct dependents:
   │  ├─ auth/authenticator.ts (uses User properties)
   │  ├─ api/user-routes.ts (serializes User)
   │  ├─ database/migrations.ts (schema definition)
   │  └─ 12 other files...
   ├─ Transitive dependents: 47 files affected
   └─ Severity ranking:
   │  ├─ CRITICAL: database schema, auth flow, API response
   │  ├─ HIGH: validation rules, type definitions
   │  └─ MEDIUM: serialization logic, tests

4. IMPACT ASSESSMENT
   ├─ If adding field:
   │  ├─ Database migration required
   │  ├─ 12 API endpoints need updates
   │  ├─ TypeScript interfaces need updates
   │  ├─ Validation rules need updates
   │  └─ Tests need updates (15 test files)
   │
   ├─ If removing field:
   │  ├─ Check all usages (8 direct uses in code)
   │  ├─ Check serialization code (4 places)
   │  ├─ Check validation code (3 places)
   │  └─ Backward compatibility impact

5. RESPONSE GENERATION
   Answer:
   "Changing the User model would impact 47 files, with 12 critical dependencies."
   
   Critical Impact Areas:
   ├─ Database: Migration required + seed data updates
   ├─ API: 12 endpoints use User schema
   ├─ Auth: Credential validation logic
   ├─ Types: TypeScript interfaces in 8 files
   ├─ Validation: Yup/Zod schemas in 3 files
   └─ Tests: 15 test files with User fixtures

   Implementation Steps:
   1. Create database migration
   2. Update models/User.ts + interfaces
   3. Update validation schemas
   4. Update API response serialization
   5. Update tests and fixtures
   6. Update API documentation

6. RISK ASSESSMENT
   ├─ Breaking changes: high if removing/renaming fields
   ├─ Migration complexity: medium (data backfill needed)
   ├─ Testing scope: extensive (47 files might be affected)
   ├─ Recommended strategy: gradual migration with versioning
   └─ Estimated effort: 2-3 days
```

### 5.4 Workflow: "How does data flow through the system?"

**User Query**: "How does a user request flow from API to database?"

```
1. QUERY UNDERSTANDING
   ├─ Intent: TRACE_FLOW
   ├─ Entities: API → database
   └─ Analysis: Data transformation steps

2. ENTRY POINT IDENTIFICATION
   ├─ Find all API routes: api/routes/*.ts
   ├─ Identify matching route: POST /api/users
   ├─ Extract handler: createUserHandler()
   └─ Starting point: controllers/UserController.ts:createUser

3. FLOW TRACING (DFS through call graph)
   ├─ createUser() [UserController]
   │  ├─ validates input [ValidationMiddleware]
   │  └─ calls UserService.create()
   │
   ├─ UserService.create() [services/UserService.ts]
   │  ├─ normalizes data
   │  ├─ hashes password [bcrypt]
   │  └─ calls UserRepository.insert()
   │
   ├─ UserRepository.insert() [database/UserRepository.ts]
   │  ├─ builds SQL query
   │  ├─ executes via db.query()
   │  └─ returns User object
   │
   ├─ Returns: User → Service → Controller → Response

4. DATA TRANSFORMATION ANALYSIS
   ├─ Input: HTTP POST body (JSON)
   │  └─ { email, password, name }
   ├─ Validation: JSON Schema check
   │  └─ email regex, password strength
   ├─ Processing: 
   │  ├─ Normalize email (lowercase, trim)
   │  ├─ Hash password (bcrypt, 10 rounds)
   │  └─ Generate UUID for id
   ├─ Database: SQL INSERT
   │  └─ INSERT INTO users (id, email, password_hash, name)
   ├─ Return: JSON response
   │  └─ { id, email, name, createdAt }

5. ERROR HANDLING TRACE
   ├─ Validation errors → 400 Bad Request
   ├─ Duplicate email → 409 Conflict
   ├─ Database errors → 500 Server Error
   ├─ All errors logged to: logs/error.log
   └─ Errors caught at: ErrorMiddleware

6. PERFORMANCE ANALYSIS
   ├─ Validation: <5ms
   ├─ Password hashing: 100-200ms (bcrypt)
   ├─ Database insert: 10-50ms
   ├─ Total: 110-250ms typical
   └─ Bottleneck: password hashing (can be async)

7. RESPONSE STRUCTURE
   User Request Flow:
   
   HTTP POST /api/users
        ↓
   Express middleware stack
   ├─ Morgan (logging)
   ├─ JsonParser
   └─ ValidationMiddleware
        ↓
   UserController.createUser()
        ↓
   UserService.create()
        ├─ Data normalization
        ├─ Password hashing
        └─ Validation
        ↓
   UserRepository.insert()
        ├─ SQL query building
        └─ Database execution
        ↓
   Response serialization
        ↓
   HTTP 201 Created + JSON body
```

---

## 6. Architecture Decisions & Tradeoffs

### 6.1 Vector Database vs. Graph Database

| Aspect | Vector DB | Graph DB |
|--------|-----------|----------|
| Best for | Semantic search, similarity | Relationships, dependencies |
| Query type | "Find similar code" | "Who calls function X?" |
| Latency | 50-200ms | 10-100ms |
| Storage | Embeddings (1-2KB each) | Relationships (small) |
| Scaling | Horizontal (sharding) | Vertical (more memory) |
| Recommendation | Primary + reranking | Secondary (structural queries) |

**Decision**: Use both in complement
- Vector DB as primary (semantic queries)
- Graph DB for validation and structural analysis
- Cross-reference for accuracy

### 6.2 AST vs. Regex-based Parsing

| Aspect | AST | Regex |
|--------|-----|-------|
| Accuracy | 99%+ | 70-85% |
| Scope handling | ✓ Correct | ✗ Context-blind |
| Speed | Slower (100-500ms/file) | Faster (10-50ms/file) |
| Language support | Per-language | Generic |
| Maintenance | High (updates needed) | Low |

**Decision**: AST for primary languages, Regex fallback
- AST for: Python, JS/TS, Java, Go (top 80% of codebases)
- Regex for: Ruby, Rust, C++, others
- Graceful degradation for unknown languages

### 6.3 Real-time vs. Batch Indexing

**Real-time Indexing**:
- Pro: Always up-to-date
- Con: Higher latency, write amplification
- Use for: Small codebases (<10K files)

**Batch Indexing**:
- Pro: Better throughput, cheaper
- Con: Delayed updates
- Use for: Large codebases (>10K files)

**Hybrid Approach** (Recommended):
- Batch index daily (all files)
- Incremental index on git push (changed files)
- Cache queries for 1 hour
- Invalidate cache on significant changes

### 6.4 Single-turn vs. Multi-turn Reasoning

**Single-turn** (current recommendation):
- User query → context retrieval → LLM → response
- Latency: 1-3 seconds
- Cost: Low
- Accuracy: Good

**Multi-turn** (advanced):
- Query 1 → initial context
- Query 2 → refine context (follow-up thoughts)
- LLM reasons over multiple steps
- Latency: 5-10 seconds
- Cost: Higher
- Accuracy: Better (10-15% improvement)

**Implementation**: Offer both, let user choose

---

## 7. Implementation Roadmap

### Phase 1: MVP (4 weeks)
- [x] File discovery + parsing for Python/JS
- [x] Basic embedding + vector search
- [x] Function/class extraction
- [x] Simple Q&A ("What does function X do?")
- [ ] Support 1 language well

### Phase 2: Expansion (6 weeks)
- [ ] Add Go, Java parsing
- [ ] Dependency graph construction
- [ ] Graph database setup
- [ ] Multi-language support
- [ ] Impact analysis queries
- [ ] Caching layer

### Phase 3: Production (4 weeks)
- [ ] Incremental indexing
- [ ] Distributed processing
- [ ] Performance optimization
- [ ] Error recovery
- [ ] Monitoring & alerting
- [ ] Documentation

### Phase 4: Advanced (ongoing)
- [ ] Custom embedding models
- [ ] Multi-step reasoning
- [ ] Automatic tests generation
- [ ] Code refactoring suggestions
- [ ] Architecture diagrams generation

---

## 8. Limitations & Constraints

### 8.1 Technical Limitations

1. **AST Parsing Complexity**
   - Build systems with code generation: may miss generated code
   - Dynamic imports/requires: may not resolve
   - Macros/preprocessors: language-specific handling needed
   - DSLs and templates: requires DSL-specific parsers

2. **Semantic Understanding**
   - LLMs hallucinate: always show evidence
   - Context windows limit analysis scope
   - Performance-related code: embedding semantics alone insufficient
   - Hardware dependencies: may be missed

3. **Large Codebase Scaling**
   - >1M files: sharding strategy required
   - >100GB embeddings: requires specialized infra
   - Real-time updates: tradeoff with consistency

### 8.2 Scope Limitations

- **Binary files**: Not supported (executables, images, etc.)
- **Uncommented code**: Harder to explain intent
- **Very recent changes**: May not be indexed
- **Proprietary languages**: Requires custom parser
- **Code obfuscation**: May be unsupported

---

## 9. Success Metrics

### 9.1 Quality Metrics

```
Accuracy Score = (Correct Answers / Total Answers) × 100
Target: >85% for common queries, >70% overall

Completeness Score = (Topics Addressed / Expected Topics) × 100
Target: >80%

Confidence Calibration = |Claimed Confidence - Actual Accuracy|
Target: <10 percentage points difference
```

### 9.2 Performance Metrics

```
Query Latency: <3 seconds for 95th percentile
Throughput: >100 queries/minute/instance
Cache Hit Rate: >60% for repeated queries
Index Freshness: <6 hours for batch, <1 minute for incremental
```

### 9.3 User Satisfaction

```
Answer Usefulness: 4.0+/5.0 stars
Explanation Clarity: 4.2+/5.0 stars
Time Saved vs. Manual: >2x
Feature Coverage: Support 80%+ of expected query types
```

---

## 10. Deployment Architecture

### Single-region Deployment
```
┌────────────┐
│  API       │
│  Server    │─────┐
└────────────┘     │
                   ▼
            ┌──────────────┐
            │ Load Balancer│
            └──────────────┘
                   ▼
        ┌─────────────────────────┐
        │  Search Layer (Replicas) │
        ├──────────┬──────────────┤
        │ Vector DB│ Graph DB     │
        └──────────┴──────────────┘
                   ▼
        ┌──────────────────────────┐
        │ Metadata Store (Primary) │
        └──────────────────────────┘
```

### Multi-region Deployment (advanced)
- Read replicas in each region
- Geo-routing for latency
- Eventually-consistent metadata
- Periodic sync of indices

---

## 11. Future Enhancements

1. **Custom Models**: Fine-tune embeddings on specific codebases
2. **IDE Integration**: VS Code, JetBrains plugins
3. **Git Integration**: Answer questions about commits, blame, history
4. **Test Generation**: Automatically suggest test cases
5. **Refactoring Suggestions**: Identify anti-patterns, suggest improvements
6. **Architecture Generation**: Auto-create diagrams from code
7. **Multi-modal**: Support videos, diagrams, API docs as input
8. **Real-time Collaboration**: Shared analysis sessions

---

## Conclusion

This blueprint provides a complete, production-ready architecture for building an AI codebase understanding agent. The system combines multiple AI techniques (embeddings, graphs, reasoning) with robust software engineering practices to reliably answer developer questions about large, complex codebases.

Key success factors:
- **Multi-modal storage**: Vector + Graph + Text databases for different query patterns
- **Language-aware parsing**: AST for accuracy, regex for coverage
- **Staged reasoning**: Retrieval → Synthesis → Validation → Generation
- **Incremental scalability**: Grows from MVP to enterprise without major rewrites
- **Evidence-based responses**: Always show code + confidence scores
