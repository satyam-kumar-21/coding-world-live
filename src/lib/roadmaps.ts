export type RoadmapStage = {
  level: string;
  title: string;
  focus: string;
  topics: string[];
  practice: string;
  milestone: string;
};

export type Roadmap = {
  slug: string;
  label: string;
  title: string;
  metaTitle: string;
  metaDescription: string;
  description: string;
  prerequisites: string;
  stages: RoadmapStage[];
};

export const roadmaps: Roadmap[] = [
  {
    slug: "full-stack-web-development",
    label: "Full stack web",
    title: "Full Stack Web Development",
    metaTitle: "Full Stack Web Development Roadmap | Coding World",
    metaDescription:
      "A beginner-to-advanced full stack web development roadmap covering HTML, CSS, JavaScript, React, Next.js, Node.js, databases, testing, and deployment.",
    description:
      "Move from your first web page to a complete, deployed application. Learn the browser, frontend frameworks, server-side development, data, and the practices that bring them together.",
    prerequisites:
      "No prior web development experience is required. Basic computer use and curiosity are enough to begin.",
    stages: [
      {
        level: "01 / BEGINNER",
        title: "Understand the web",
        focus: "Learn how the web works and create clear, accessible pages.",
        topics: [
          "Computer and file basics: folders, file extensions, paths, and how to organize a small project",
          "How the internet works at a high level: clients, servers, browsers, and URLs",
          "HTML document structure: doctype, head, body, headings, paragraphs, and links",
          "Semantic HTML: navigation, main content, sections, lists, images, and forms",
          "CSS foundations: selectors, cascade, inheritance, units, and the box model",
          "Typography, color, spacing, Flexbox, and introductory CSS Grid",
          "Responsive layout with fluid sizing, breakpoints, and mobile-first thinking",
          "Accessibility basics: meaningful labels, keyboard use, contrast, and alt text",
          "Browser developer tools, reading errors, and debugging layout issues",
        ],
        practice: "Build a responsive personal profile page with semantic HTML and a clear layout.",
        milestone: "You can explain how a browser requests a page and build a small responsive page without copying a complete template.",
      },
      {
        level: "02 / FOUNDATIONS",
        title: "Program with JavaScript",
        focus: "Build programming fluency and make pages respond to people.",
        topics: [
          "JavaScript setup, console output, comments, and reading basic syntax",
          "Values, primitive types, variables, operators, and explicit type conversion",
          "Comparisons, Boolean logic, conditions, and loops",
          "Functions, parameters, return values, scope, and simple decomposition",
          "Arrays, objects, iteration, and choosing a useful data shape",
          "DOM selection, event listeners, forms, and updating the page",
          "Modules, imports, exports, and using browser APIs",
          "Errors, try/catch, promises, async/await, and network request basics",
          "Git essentials: status, add, commit, branches, and readable messages",
        ],
        practice: "Create a small interactive application such as a task list or quiz, and keep the code in Git.",
        milestone: "You can break a small problem into functions, render data in the browser, and explain an asynchronous loading state.",
      },
      {
        level: "03 / INTERMEDIATE",
        title: "Build modern interfaces",
        focus: "Compose reusable UI and understand how frontend applications manage state.",
        topics: [
          "React project structure, JSX, components, props, and one-way data flow",
          "Rendering lists with stable keys and showing conditional UI",
          "State, events, controlled inputs, and accessible form behavior",
          "Component composition, lifting state, and separating UI concerns",
          "Essential hooks: useState, useEffect, and when not to use an effect",
          "TypeScript basics: primitive types, arrays, objects, unions, and component props",
          "Routing, layouts, links, loading, and not-found states",
          "Next.js App Router: Server Components, Client Components, and data boundaries",
          "Images, metadata, semantic HTML, and keyboard accessibility",
        ],
        practice: "Build a multi-page interface with reusable components, typed data, and accessible forms.",
        milestone: "You can build a small multi-page interface, choose a sensible component boundary, and describe where state should live.",
      },
      {
        level: "04 / FULL STACK",
        title: "Connect servers and data",
        focus: "Understand requests, APIs, persistence, and safer application design.",
        topics: [
          "Node.js runtime, terminal commands, npm scripts, and environment configuration",
          "HTTP requests and responses, methods, headers, status codes, and JSON",
          "REST resource design, route parameters, query strings, and pagination",
          "Express application structure, routes, middleware, and centralized errors",
          "Database fundamentals: records, documents, relationships, and data modeling",
          "CRUD operations, validation, indexes, and safe query patterns",
          "Authentication versus authorization, sessions/tokens, and ownership checks",
          "CORS, secrets, input handling, and foundational web security practices",
          "Connecting a frontend to an API with loading, empty, and error states",
        ],
        practice: "Connect a frontend to a documented API backed by a database, with validation and clear error states.",
        milestone: "You can trace a request from a UI through an API to persisted data, and explain how invalid input is rejected.",
      },
      {
        level: "05 / ADVANCED",
        title: "Test, ship, and improve",
        focus: "Bring quality practices to a complete application and learn from its behavior.",
        topics: [
          "Unit, integration, and end-to-end testing: what each level verifies",
          "Test cases for success, validation, permissions, and failure paths",
          "Performance basics: image sizing, bundle awareness, caching, and Core Web Vitals",
          "Accessibility checks with keyboard navigation and assistive-technology basics",
          "Production configuration, environment variables, and secret hygiene",
          "Deployment concepts, build output, domains, and database connectivity",
          "Logging, health checks, monitoring signals, and incident debugging",
          "Maintainable architecture, dependency updates, and technical trade-offs",
          "Documentation, project walkthroughs, and reflecting on design decisions",
        ],
        practice: "Plan and deploy a capstone app with tests, a useful README, accessible UI, and a documented architecture.",
        milestone: "You can verify, deploy, document, and iteratively improve a full-stack project without exposing secrets.",
      },
    ],
  },
  {
    slug: "app-development",
    label: "App development",
    title: "App Development",
    metaTitle: "App Development Roadmap: Beginner to Advanced | Coding World",
    metaDescription:
      "Explore a practical app development roadmap from programming and UI fundamentals through React Native, APIs, testing, and deployment.",
    description:
      "A suggested path for building mobile applications, starting with programming and interface fundamentals and progressing toward polished, connected apps.",
    prerequisites:
      "You can start without app development experience. Familiarity with JavaScript helps, but the foundations stage introduces the core programming concepts.",
    stages: [
      {
        level: "01 / BEGINNER",
        title: "Programming and product foundations",
        focus: "Learn the building blocks of software and the needs behind a useful app.",
        topics: [
          "Computer and file basics: folders, paths, file extensions, and a tidy project",
          "Programming concepts: values, variables, types, and simple expressions",
          "Conditions, comparisons, loops, and step-by-step problem solving",
          "Functions, parameters, return values, arrays, and objects",
          "Terminal basics, package installation, and running a development command",
          "Git foundations: create a repository, commit changes, and review history",
          "Turning a user need into a small feature and a simple screen flow",
          "Mobile concepts: touch input, screen sizes, app lifecycle, and platform conventions",
        ],
        practice: "Sketch an app flow and implement its core logic as a small command-line or browser exercise.",
        milestone: "You can describe a simple app flow, write basic program logic, and use Git to save your progress.",
      },
      {
        level: "02 / FOUNDATIONS",
        title: "Design clear mobile interfaces",
        focus: "Create layouts that feel usable across screen sizes and input methods.",
        topics: [
          "Screen anatomy: status areas, safe areas, navigation, and content regions",
          "Visual hierarchy, typography, color, spacing, and consistent design tokens",
          "Touch targets, gestures, keyboard behavior, and accessible labels",
          "Layouts that adapt to device sizes, orientation, and text scaling",
          "Reusable controls, lists, cards, and form patterns",
          "Navigation maps, user flows, and clear back behavior",
          "Loading, empty, offline, permission-denied, and error states",
          "Respecting platform conventions while keeping the product visually coherent",
        ],
        practice: "Build a small set of screens for a focused app idea and check the flows on different viewport sizes.",
        milestone: "You can prototype a complete primary flow and explain how it works for keyboard, touch, and different screen sizes.",
      },
      {
        level: "03 / INTERMEDIATE",
        title: "Build with React Native",
        focus: "Learn a cross-platform app workflow with React Native and Expo as a practical starting stack.",
        topics: [
          "JavaScript refresh: modules, functions, arrays, objects, and async code",
          "React Native setup with Expo, project structure, and development tools",
          "Core components, styles, Flexbox layouts, and platform differences",
          "Components, props, state, events, and reusable UI",
          "Navigation stacks, tabs, route parameters, and screen transitions",
          "Forms, controlled inputs, validation, and keyboard handling",
          "TypeScript for component props, app data, and navigation parameters",
          "Lists, images, loading placeholders, and performance basics",
        ],
        practice: "Create a multi-screen app prototype with navigation, reusable components, and a clear empty state.",
        milestone: "You can build and run a typed multi-screen prototype and explain how its navigation and state are organized.",
      },
      {
        level: "04 / CONNECTED APPS",
        title: "Work with APIs and local data",
        focus: "Connect app experiences to services while handling unreliable networks thoughtfully.",
        topics: [
          "HTTP basics: URLs, methods, status codes, headers, and JSON",
          "Calling an API and keeping network code separate from presentation",
          "Async loading, cancellation, retries, timeouts, and offline behavior",
          "Parsing responses safely and showing useful error messages",
          "Local preferences and persistence concepts for small amounts of data",
          "Form validation, optimistic UI, and safe recovery from failed actions",
          "Authentication concepts and the limits of storing sensitive data on-device",
          "Permissions, privacy choices, and requesting only what the app needs",
        ],
        practice: "Build a small app that reads a public API, explains loading/error states, and saves a user preference locally.",
        milestone: "You can integrate a service without blocking the interface and provide understandable recovery paths.",
      },
      {
        level: "05 / ADVANCED",
        title: "Test and prepare for release",
        focus: "Improve reliability and understand what a production-ready release involves.",
        topics: [
          "Testing component behavior, navigation, forms, and failure states",
          "Performance profiling, list virtualization, image sizing, and memory awareness",
          "Accessibility review: screen readers, labels, contrast, and text resizing",
          "Platform-specific checks on simulators and physical devices",
          "Build profiles, signing concepts, and release-channel workflows",
          "Privacy review, data minimization, permissions, and user-facing disclosure",
          "Crash reporting and diagnostics concepts, with care around personal data",
          "Release checklist, versioning, store listing, and post-release iteration",
        ],
        practice: "Polish a capstone app with tests, a release checklist, privacy notes, and a concise project walkthrough.",
        milestone: "You can explain how to validate, package, and prepare an app for release while keeping user privacy in view.",
      },
    ],
  },
  {
    slug: "generative-ai",
    label: "Generative AI",
    title: "Generative AI",
    metaTitle: "Generative AI Roadmap: Python to Practical Apps | Coding World",
    metaDescription:
      "Follow a beginner-to-advanced generative AI roadmap through Python, data, machine learning, deep learning, language models, AI APIs, and responsible applications.",
    description:
      "Build a useful foundation before working with generative AI. This path moves from Python and data literacy through machine learning concepts to practical, responsible AI-powered applications.",
    prerequisites:
      "No AI experience is needed. Basic algebra is useful; the early stages introduce Python and the math concepts as they become relevant.",
    stages: [
      {
        level: "01 / BEGINNER",
        title: "Learn Python and work with data",
        focus: "Become comfortable writing small programs and exploring structured data.",
        topics: [
          "Computer and data basics: files, folders, paths, extensions, and structured values",
          "Python setup, running a script, the REPL, indentation, and comments",
          "Variables, strings, numbers, Boolean values, and type conversion",
          "Conditions, loops, functions, parameters, and return values",
          "Lists, dictionaries, tuples, sets, and choosing a useful collection",
          "Reading files, handling exceptions, importing modules, and using packages",
          "Virtual environments, pip, notebooks, and reproducible project setup",
          "NumPy arrays and Pandas data frames: inspect, select, filter, and summarize",
          "Data cleaning, missing values, simple charts, and communicating observations",
        ],
        practice: "Explore a small public dataset and explain its patterns with a simple notebook.",
        milestone: "You can write a small Python program, load a dataset, and describe what its columns and values mean.",
      },
      {
        level: "02 / FOUNDATIONS",
        title: "Build mathematical intuition",
        focus: "Learn the ideas that make model behavior easier to reason about.",
        topics: [
          "Algebra refresh: variables, equations, functions, and reading graphs",
          "Vectors as lists of values, vector operations, and geometric intuition",
          "Matrices as tables and transformations; dimensions and matrix multiplication intuition",
          "Rates of change, slopes, derivatives, and why optimization uses gradients",
          "Probability, events, conditional probability, and common distributions",
          "Mean, variance, sampling, uncertainty, and interpreting data summaries",
          "Loss functions as measurable error and parameters as adjustable values",
          "Training, validation, and test sets; leakage and fair evaluation",
        ],
        practice: "Use visual examples to explain how changing inputs and parameters changes a simple model.",
        milestone: "You can explain a model's inputs, adjustable parameters, error measure, and why a separate test set matters.",
      },
      {
        level: "03 / INTERMEDIATE",
        title: "Understand machine learning",
        focus: "Explore how models learn patterns and how to evaluate their limits.",
        topics: [
          "What machine learning is, where it helps, and when a simple rule is better",
          "Supervised learning, labels, features, and unsupervised learning",
          "Regression for numeric predictions and classification for categories",
          "Train a first baseline and compare it with a simple non-ML approach",
          "Feature preparation, categorical values, scaling, and missing data",
          "Metrics: accuracy, precision, recall, confusion matrix, and regression error",
          "Overfitting, underfitting, regularization intuition, and generalization",
          "Data leakage, class imbalance, bias, and limits of benchmark scores",
          "Reproducible experiments, random seeds, and recording model decisions",
        ],
        practice: "Train and evaluate a small model on a public dataset, then document where it performs poorly.",
        milestone: "You can compare a model against a baseline, select a relevant metric, and describe important limitations.",
      },
      {
        level: "04 / ADVANCED FOUNDATIONS",
        title: "Explore deep learning and language",
        focus: "Understand neural networks and the foundations behind language systems.",
        topics: [
          "Neural networks as layered functions with weights, activations, and outputs",
          "Loss, gradients, optimization, and training-loop intuition",
          "Embeddings as learned representations of items, tokens, or text",
          "Text preprocessing, tokenization, vocabulary, and sequence length",
          "NLP tasks: classification, extraction, summarization, and generation",
          "Attention as a way to relate tokens and transformer architecture intuition",
          "Pretraining and fine-tuning concepts without assuming models are always correct",
          "Context windows, sampling, uncertainty, and common model failure modes",
          "Compute costs, dataset quality, evaluation, and responsible model use",
        ],
        practice: "Compare a simple text-classification baseline with a pretrained model and discuss trade-offs.",
        milestone: "You can describe a high-level neural language model pipeline and identify where evaluation can fail.",
      },
      {
        level: "05 / PRACTICAL AI",
        title: "Build responsible generative AI applications",
        focus: "Use models through APIs with attention to quality, safety, and cost.",
        topics: [
          "Generative model basics: inputs, outputs, tokens, context, and probabilistic behavior",
          "Prompt structure, examples, instructions, and constrained output formats",
          "AI API integration, secret handling, rate limits, retries, and error states",
          "Retrieval and grounding: preparing trusted context and linking source material",
          "Application evaluation: representative tests, rubrics, regressions, and human review",
          "Hallucination checks, uncertainty, refusal behavior, and fallback design",
          "Privacy, data minimization, copyright awareness, and user consent",
          "Prompt injection and untrusted input boundaries at a high level",
          "Latency, cost, observability, and when not to use a model",
        ],
        practice: "Build a narrow AI-assisted tool using non-sensitive sample data, with citations or review steps and clear limitations.",
        milestone: "You can demonstrate a focused AI feature, evaluate its outputs, and explain its privacy and reliability limits.",
      },
    ],
  },
  {
    slug: "backend-development",
    label: "Backend development",
    title: "Backend Development",
    metaTitle: "Backend Development Roadmap: Beginner to Advanced | Coding World",
    metaDescription:
      "A backend development roadmap covering JavaScript, Node.js, HTTP, Express, databases, authentication, security, testing, and deployment.",
    description:
      "Understand the systems that power applications. Progress from programming and HTTP fundamentals to APIs, data modeling, security, testing, and deployment.",
    prerequisites:
      "Basic programming experience is helpful but not required. Begin with the JavaScript foundations and work forward at your own pace.",
    stages: [
      {
        level: "01 / BEGINNER",
        title: "Programming and web fundamentals",
        focus: "Build a reliable base in JavaScript and the request/response model.",
        topics: [
          "Computer basics: files, folders, paths, processes, and environment variables",
          "Terminal fundamentals: navigate folders, run commands, and inspect output",
          "JavaScript values, strings, numbers, variables, and type conversion",
          "Conditions, loops, functions, arrays, objects, and basic problem decomposition",
          "Modules, npm packages, scripts, and project structure",
          "Asynchronous JavaScript: promises, async/await, and rejected operations",
          "Git basics: initialize, stage, commit, inspect history, and use branches",
          "Internet foundations: DNS, clients, servers, ports, and request/response flow",
          "HTTP methods, headers, status codes, JSON, and browser network tools",
        ],
        practice: "Write a small Node.js script that reads structured input and reports clear validation errors.",
        milestone: "You can run and debug a small JavaScript program and trace the basic path of an HTTP request.",
      },
      {
        level: "02 / FOUNDATIONS",
        title: "Create your first API",
        focus: "Organize server code and design predictable endpoints.",
        topics: [
          "Node.js runtime, npm scripts, modules, and local development workflow",
          "Create a small server and understand ports, listening, and shutdown",
          "Express routes, route parameters, query strings, and request bodies",
          "HTTP methods and resource-oriented REST endpoint design",
          "Middleware order, request logging concepts, and reusable processing",
          "Input parsing, allowlists, validation, and useful client error responses",
          "Central error handling and separation of route, service, and data logic",
          "API contracts, JSON responses, status codes, and basic documentation",
        ],
        practice: "Create a small in-memory REST API with documented routes and input validation.",
        milestone: "You can design and explain an API contract and return predictable responses for both valid and invalid requests.",
      },
      {
        level: "03 / INTERMEDIATE",
        title: "Persist and model data",
        focus: "Choose data structures and persist application information.",
        topics: [
          "Database fundamentals: tables, rows, documents, keys, and relationships",
          "Relational versus document models and choosing based on access patterns",
          "MongoDB databases, collections, documents, and basic CRUD operations",
          "Query filters, sorting, pagination, projections, and safe parameter handling",
          "Schema validation, required fields, unique constraints, and data integrity",
          "Indexes, query cost, and reading basic explain-plan output",
          "Transactions and consistency concepts; avoiding partial updates",
          "Migrations, backups, restore planning, and separating data access from routes",
        ],
        practice: "Extend your API to persist records and implement filtered, paginated list endpoints.",
        milestone: "You can model a small domain, persist it, and explain how validation and indexes support data integrity.",
      },
      {
        level: "04 / ADVANCED FOUNDATIONS",
        title: "Protect and verify services",
        focus: "Understand identity, authorization, security, and service quality.",
        topics: [
          "Identity, authentication, sessions, tokens, and authorization: distinct responsibilities",
          "Password hashing concepts and why plain-text credential storage is unsafe",
          "Role-based and ownership-based access checks on every protected operation",
          "Cookie, CORS, CSRF, and browser security concepts",
          "Input validation, output encoding, injection risks, and safe database access",
          "Rate limiting, abuse controls, dependency updates, and secure configuration",
          "Unit and integration testing for normal, invalid, and unauthorized requests",
          "Threat modeling basics and minimizing sensitive data collection",
        ],
        practice: "Add role-aware access to a sample API and test both permitted and denied requests.",
        milestone: "You can explain who may perform a given action and demonstrate that denied requests cannot bypass that check.",
      },
      {
        level: "05 / PRODUCTION",
        title: "Deploy and operate backend systems",
        focus: "Prepare a service for real usage and make failures easier to diagnose.",
        topics: [
          "Environment-specific configuration and secret management without committing credentials",
          "Build and deployment lifecycle, runtime settings, and database connectivity",
          "Health and readiness checks and graceful shutdown concepts",
          "Structured logging, correlation identifiers, and avoiding sensitive log data",
          "Monitoring signals, latency, error rates, resource limits, and alert basics",
          "Pagination, caching, connection pooling, and performance trade-offs",
          "Rate limits, timeouts, retries, idempotency, and graceful failure",
          "API versioning, OpenAPI concepts, and clear consumer documentation",
          "Backups, recovery drills, dependency maintenance, and incident learning",
        ],
        practice: "Deploy a documented API with automated tests, safe configuration, health checks, and an operations note.",
        milestone: "You can deploy and troubleshoot a service, explain its operational risks, and identify a recovery path.",
      },
    ],
  },
];

export function getRoadmap(slug: string): Roadmap | undefined {
  return roadmaps.find((roadmap) => roadmap.slug === slug);
}
