export interface Project {
  id: string;
  dexNumber: string;
  title: string;
  subtitle: string;
  description: string;
  overview: string;
  features: string[];
  techStack: string[];
  pokemonType: [string, string];
  color: string;
  image: string;
  github?: string;
  liveDemo?: string;
  pypi?: string;
  docs?: string;
  researchPaper?: string;
  stats: {
    label: string;
    value: number; // 0 to 100
  }[];
}

export interface Experience {
  id: string;
  role: string;
  company: string;
  location: string;
  duration: string;
  description: string[];
  technologies: string[];
  badgeName: string;
}

export interface Education {
  degree: string;
  institution: string;
  year: string;
  highlights: string[];
}

export interface GymBadge {
  id: string;
  name: string;
  gymCity: string;
  leaderTitle: string;
  description: string;
  iconColor: string;
  unlocked: boolean;
}

export interface SkillPocket {
  category: string;
  pocketName: string;
  icon: string;
  items: {
    name: string;
    level: string;
    description: string;
    tag: string;
  }[];
}

export interface SocialLink {
  platform: string;
  username: string;
  url: string;
  color: string;
  description: string;
}

export const PORTFOLIO_DATA = {
  trainer: {
    name: "Aritro Saha",
    alias: "Megh",
    title: "Software Engineer 1",
    company: "Bristol Myers Squibb",
    idNo: "2025-BMS",
    level: 99,
    money: "999,999",
    pokedexSeen: 9,
    pokedexCaught: 9,
    badgesCount: 8,
    location: "Pallet Cloud, Tech Region",
    email: "aritrosaha2025@gmail.com",
    avatar: "/assets/profile.webp",
    bio: "Software Engineer 1 at Bristol Myers Squibb with a strong background in distributed data pipelines, cloud architecture (AWS/GCP), and AI clinical decision support systems. LeetCode Knight (Peak Rating: 1868, 630+ solved, Top 6% globally), Hack4Bengal 3.0 Winner, and VIT Chennai graduate.",
    quote: "Every exception caught is a step closer to zero-crash production.",
    cgpa: "8.53 / 10.0",
    leetcode: {
      rating: 1868,
      rank: "Knight Badge (Top 6% Globally)",
      solved: "630+ Problems"
    }
  },

  projects: [
    {
      id: "byakugan-scan",
      dexNumber: "#001",
      title: "Byakugan Scan",
      subtitle: "Instant In-Memory Screen OCR, QR Code & Barcode Recognition Utility for macOS",
      description: "Instant, in-memory screen OCR, QR code, and barcode recognition utility for macOS powered by the Apple Neural Engine in under 50ms.",
      overview: "Byakugan Scan is a native macOS menu bar utility for instant, in-memory screen OCR, QR code, and barcode recognition. Unlike conventional screenshot OCR tools that write temporary image files to disk and trigger Spotlight or media analysis daemons, Byakugan Scan captures selected screen regions directly into NSPasteboard memory as a CGImage buffer and processes them on the Apple Neural Engine in under 50ms—with zero temporary files, zero network calls, and zero external Swift package dependencies.",
      features: [
        "Zero-Disk In-Memory Pipeline: Captures screen selections straight into RAM via NSPasteboard and runs Apple Vision requests (VNRecognizeTextRequest and VNDetectBarcodesRequest) on the Neural Engine in under 50ms.",
        "60/120Hz Custom AppKit Overlay: Smooth multi-display selection reticle with customizable theme accents (Byakugan Violet, Tenseigan Cyan, Sharingan Crimson, Sage Emerald, Nine-Tails Amber) and adjustable backdrop dimming.",
        "Multi-Language OCR & Barcode Decoding: Supports automatic language detection across 13+ languages alongside QR, MicroQR, EAN-8/13, UPC-E, Code 128/39/93, PDF417, Aztec, and Data Matrix symbologies.",
        "Floating HUD & Contextual Actions: Frosted-glass HUD toast displaying character/word counts and one-click actions to open URLs, compose emails, or dial phone numbers without cluttering Notification Center.",
        "URL Scheme Automation & Local History: Deep-link automation via byakugan:// for Raycast, Alfred, and Shortcuts, plus a searchable local scan history with category filters and pinning."
      ],
      techStack: ["Swift 6.0", "AppKit", "SwiftUI", "Apple Vision Framework", "Neural Engine", "macOS 14+", "Homebrew Cask"],
      pokemonType: ["Psychic", "Steel"],
      color: "#8b5cf6",
      image: "/assets/Byakugan-Scan.webp",
      github: "https://github.com/halcyon-past/byakugan-scan",
      liveDemo: "https://byakugan-scan.aritro.cloud",
      docs: "https://byakugan-scan.aritro.cloud/support",
      stats: [
        { label: "OCR Latency (<50ms)", value: 99 },
        { label: "Zero-Disk Privacy", value: 100 },
        { label: "120Hz Native UI", value: 98 },
        { label: "Vision Accuracy", value: 97 }
      ]
    },
    {
      id: "sutrakey",
      dexNumber: "#002",
      title: "SutraKey",
      subtitle: "Instant Shift+Select Radial Pie Menu for Video, Audio & Clean Document Actions on macOS",
      description: "Native macOS menu bar utility in Swift 6.0 summoning an under-cursor radial pie menu on Shift+Select to download videos, audio, subtitles, or clean reader-mode PDFs directly into ~/Downloads with 0% idle CPU.",
      overview: "SutraKey (सूत्र) is a native, lightweight macOS utility designed as an invisible thread connecting text selection to instant media and document actions. When you hold Shift and select any URL or text, an under-cursor radial pie menu smoothly appears, letting you download videos, extract high-bitrate audio, pull clean subtitles, scrape gallery images, or generate ad-free reader-mode PDFs directly into ~/Downloads—with 0% idle CPU and zero background bloat.",
      features: [
        "Exclusive Shift + Select / ⌘⇧S / ⌥⇧S Trigger: Uses CGEventTap with bitwise modifier evaluation (NSEvent.modifierFlags) ensuring the radial menu only summons when Shift is exclusively held (or via ⌘⇧S / ⌥⇧S), completely avoiding interference with standard shortcuts.",
        "60 FPS Under-Cursor Radial Menu: A frameless, transparent, non-activating NSPanel with 5 radial slices (Video MP4 via yt-dlp+ffmpeg, 320kbps MP3 Audio, Clean Subtitles, High-Res Image Gallery, Reader-Mode Clean PDF via offscreen WKWebView) and a dead-zone center for instant flick-cancelling.",
        "Ephemeral Menu Bar Presence: Remains 100% invisible when idle; dynamically surfaces a monochrome progress indicator in the macOS menu bar only during active conversion tasks and auto-vanishes 1.5s after completion.",
        "Frosted Glass Toast HUD: Native floating status notifications with macOS .ultraThinMaterial blur displaying transfer speeds, ETA, and one-click 'Show in Finder' buttons.",
        "Strict Sandboxed Output & Security: Strictly confines all downloads to ~/Downloads with automatic path-traversal guards (--no-exec, --restrict-filenames)."
      ],
      techStack: ["Swift 6.0", "AppKit", "SwiftUI", "CGEventTap", "macOS 14+ Sonoma", "yt-dlp", "ffmpeg", "Homebrew Cask"],
      pokemonType: ["Steel", "Flying"],
      color: "#f59e0b",
      image: "/assets/SutraKey.webp",
      github: "https://github.com/halcyon-past/SutraKey",
      liveDemo: "https://sutrakey.aritro.cloud",
      docs: "https://sutrakey.aritro.cloud",
      stats: [
        { label: "Zero-Idle CPU", value: 100 },
        { label: "Radial Response", value: 99 },
        { label: "Conversion Speed", value: 96 },
        { label: "Native UI Blend", value: 98 }
      ]
    },
    {
      id: "quarantine",
      dexNumber: "#003",
      title: "Quarantine",
      subtitle: "Resilient Error-Handling & Dead-Letter Queue Library for Python ETL",
      description: "Resilient error-handling library for Python ETL pipelines with dynamic dead-letter queues preventing batch failures for loops of 10,000+ items.",
      overview: "Quarantine is an open-source, resilient error-handling library for Python ETL pipelines. It implements a dynamic dead-letter queue that prevents batch failures and ensures continuous execution for loops of 10,000+ items. Integrates with AWS, Azure, and GCP to isolate malformed records, reducing debugging and data recovery time by over 40%. Distributed via GitHub Actions CI/CD to PyPI and Conda-Forge.",
      features: [
        "Dynamic Dead-Letter Queue: Prevents batch failures and ensures continuous execution for multi-hour loops of 10,000+ items.",
        "Multi-Cloud Error Isolation: Integrates with AWS, Azure, and GCP to isolate malformed records, reducing debugging time by over 40%.",
        "Automated Multi-Platform CI/CD: Automated distribution via GitHub Actions to both PyPI and Conda-Forge.",
        "Local Web UI & Observability: Built-in local web UI and live telemetry dashboard for inspecting dead-lettered payloads, tracebacks, and replay queues.",
        "Production Reliability: Maintains strict semantic versioning and >90% test coverage with surgical replay CLI tooling."
      ],
      techStack: ["Python", "AWS", "Azure", "GCP", "CI/CD", "Conda-Forge", "PyPI", "Pytest"],
      pokemonType: ["Steel", "Poison"],
      color: "#f43f5e",
      image: "/assets/Quarantine.webp",
      github: "https://github.com/halcyon-past/quarantine",
      pypi: "https://pypi.org/project/quarantine-py/",
      liveDemo: "https://pypi.org/project/quarantine-py/",
      docs: "https://quarantine-py.aritro.cloud",
      stats: [
        { label: "Loop Resilience", value: 99 },
        { label: "Isolation Speed", value: 96 },
        { label: "Test Coverage", value: 92 },
        { label: "Recovery Boost", value: 95 }
      ]
    },
    {
      id: "tldextract-rs",
      dexNumber: "#004",
      title: "tldextract-rs",
      subtitle: "Rust-Powered Public Suffix & URL Domain Extraction for Python",
      description: "Blazing-fast, zero-dependency Rust drop-in replacement for Python's tldextract. Extract subdomains, domains, and public suffixes 100x+ faster with GIL-free batching.",
      overview: "tldextract-rs is a zero-dependency Rust drop-in replacement for Python's tldextract, built with PyO3, maturin, and rayon. It compiles the Public Suffix List (PSL) into a static binary trie (~0.83 ms cold start, 106.35x faster than Python) and releases the GIL for multi-core batch extraction at 7.15M+ URLs/sec—with #![forbid(unsafe_code)] and 100% upstream API parity.",
      features: [
        "1-Line Drop-In Swap: import tldextract_rs as tldextract with 100% API and Public Suffix List parity (extract, TLDExtract, ExtractResult, registered_domain, fqdn, ipv4, ipv6, is_private).",
        "Zero Python Runtime Dependencies: Pure abi3 Rust extension wheel (dependencies = []) with no requests, filelock, or idna Python overhead.",
        "Compile-Time Static PSL Trie: Bakes the Public Suffix List into a static binary trie for ~0.83 ms cold starts (106.35x faster) and 2.27x lower peak RSS.",
        "GIL-Free Multi-Core Batching: extract_many() and the zero-object extract_domains_many() fast path release the Python GIL and parallelize across all CPU cores via rayon (7.15M+ URLs/sec).",
        "Memory-Safe & Panic-Free: Enforces #![forbid(unsafe_code)] across the entire Rust workspace with zero .unwrap() or .expect() calls in library code, plus a streaming CLI."
      ],
      techStack: ["Rust", "Python 3.10–3.13t", "PyO3", "Maturin", "Rayon", "PyPI", "Conda-Forge", "abi3 Wheels", "Public Suffix List", "CLI"],
      pokemonType: ["Steel", "Electric"],
      color: "#f59e0b",
      image: "/assets/tldextract-rs.webp",
      github: "https://github.com/halcyon-past/tldextract-rs",
      pypi: "https://pypi.org/project/tldextract-rs/",
      liveDemo: "https://tldextract-rs.aritro.cloud/",
      docs: "https://tldextract-rs.aritro.cloud/",
      stats: [
        { label: "Cold Start (106x)", value: 100 },
        { label: "7.15M+ URLs/sec", value: 99 },
        { label: "Zero Unsafe Rust", value: 100 },
        { label: "API Parity", value: 100 }
      ]
    },
    {
      id: "structurify",
      dexNumber: "#005",
      title: "Structurify: ETL Data Pipeline",
      subtitle: "Serverless Fan-Out Architecture with LangGraph, Gemini & GCP",
      description: "Serverless fan-out architecture on GCP with Cloud Run and Pub/Sub processing up to 1M rows with 99.8% schema validation accuracy.",
      overview: "Structurify is an enterprise-grade ETL data pipeline with a serverless fan-out architecture on GCP utilizing Cloud Run and Pub/Sub (500 rows/chunk). Decouples API gateways to process datasets of up to 1M rows, eliminating server timeouts and ensuring 99% availability under high-concurrency burst loads. Utilizes a LangGraph and Gemini AI Map-Reduce pipeline with retry state machines, 10-row Sandbox Preview, Auto-Clean mode, DuckDB reduction, Admin RBAC (/admin) with token-burn telemetry & Pub/Sub Kill Switch, Firebase Identity Platform (Google OAuth, SAML, OIDC), and Terraform IaC.",
      features: [
        "Serverless Fan-Out on GCP: Uses Cloud Run and Pub/Sub with 500 rows/chunk dynamic batching to process datasets up to 1M rows with 99% availability under burst loads.",
        "LangGraph & Gemini Map-Reduce: Fault-tolerant ETL pipeline with retry state machine, 10-row Sandbox Preview, and Auto-Clean mode achieving 99.8% schema validation accuracy.",
        "Distributed DuckDB Reduction: Compiles multi-vendor chunks over 40% faster while tracking atomic LLM token usage in Firestore for enterprise billing.",
        "Admin RBAC & Sub-200ms Real-Time Client: Next.js frontend synchronized with Firestore listeners delivering sub-200ms live progress updates authenticated via Firebase Identity Platform (Google OAuth, SAML, OIDC), plus Admin RBAC (/admin) with token-burn telemetry & Pub/Sub Kill Switch."
      ],
      techStack: ["GCP", "Cloud Run", "Pub/Sub", "LangGraph", "Google Gemini", "DuckDB", "Next.js", "Firebase", "Terraform"],
      pokemonType: ["Psychic", "Electric"],
      color: "#10b981",
      image: "/assets/Structurify.webp",
      github: "https://github.com/halcyon-past/Structurify",
      liveDemo: "https://structurify.aritro.cloud",
      stats: [
        { label: "Schema Accuracy", value: 99 },
        { label: "Throughput (1M Rows)", value: 97 },
        { label: "Latency (<200ms)", value: 95 },
        { label: "Availability", value: 99 }
      ]
    },
    {
      id: "luffy-laser-dodge",
      dexNumber: "#006",
      title: "Luffy Laser Dodge",
      subtitle: "Interactive 3D reflex game dodging laser beams using actual head movements via webcam",
      description: "Interactive 3D reflex game dodging laser beams using physical head movements in real time via MediaPipe WASM and Three.js.",
      overview: "Luffy Laser Dodge is an interactive, browser-based 3D reflex game where you use your actual head movements via webcam to dodge laser beams shot by Kuma! The game seamlessly melds computer vision with 3D web rendering to create a unique physically interactive experience—all running 100% locally in your browser.",
      features: [
        "Real-Time AI Head Tracking: Uses Google's MediaPipe via WebAssembly (WASM) to detect face and lean angles instantly.",
        "Dynamic 3D Scene: Powered by Three.js and React Three Fiber with fully rigged 3D models with bone-level procedural animation.",
        "100% Client-Side GPU Processing: Webcam data is processed entirely on the local device for zero latency and privacy.",
        "Serverless WASM Architecture: Zero backend latency with full physics simulation directly in browser workers."
      ],
      techStack: ["React", "Vite", "React Three Fiber", "Three.js", "MediaPipe AI", "WebAssembly", "FastAPI"],
      pokemonType: ["Fighting", "Flying"],
      color: "#f59e0b",
      image: "/assets/luffy-laser-dodge.webp",
      github: "https://github.com/halcyon-past/Luffy-Laser-Dodge",
      liveDemo: "https://onepiece.aritro.cloud/",
      stats: [
        { label: "Tracking Latency", value: 98 },
        { label: "3D Animation", value: 94 },
        { label: "Reflex Challenge", value: 96 },
        { label: "Creativity", value: 100 }
      ]
    },
    {
      id: "glide-connect",
      dexNumber: "#007",
      title: "GlideConnect",
      subtitle: "Virtual Mouse Control using Gesture Recognition and Voice Assistant Krishna",
      description: "Final Year VIT Capstone project featuring contactless mouse control via MediaPipe hand tracking and Gemini-powered voice assistant Krishna.",
      overview: "A Final Year Project for VIT, this project demonstrates a novel way to control a computer interface using hand gestures and voice commands. It leverages MediaPipe for real-time gesture recognition, integrates a custom voice assistant named Krishna, and incorporates generative AI (using Google Gemini) for enhanced query responses.",
      features: [
        "Cursor Control: Move the mouse pointer with sub-pixel precision using fingertip tracking.",
        "Gestural Clicks: Left, right, and double-clicks mapped to distinct finger pinch gestures.",
        "System Controls: Adjust system volume and screen brightness smoothly using pinch sliders.",
        "Voice Assistant (Krishna): Hands-free system navigation, app launching, and web searches.",
        "Divine Mode (GenAI): Multi-modal screen reasoning powered by Google Gemini Flash."
      ],
      techStack: ["Python 3.9", "MediaPipe", "OpenCV", "Google Gemini API", "PyAutoGUI", "PyCAW"],
      pokemonType: ["Psychic", "Dragon"],
      color: "#3b82f6",
      image: "/assets/GlideConnect.webp",
      github: "https://github.com/halcyon-past/Glide-Connect",
      researchPaper: "https://doi.org/10.64643/IJIRT180711",
      stats: [
        { label: "Gesture Accuracy", value: 93 },
        { label: "Voice Latency", value: 91 },
        { label: "Research Rigor", value: 98 },
        { label: "Innovation", value: 95 }
      ]
    },
    {
      id: "pawsitive",
      dexNumber: "#008",
      title: "PAWsitive",
      subtitle: "Centralized Platform for Pet Healthcare & Blood Donors (Hack4Bengal 3.0 Winner)",
      description: "Award-winning centralized platform for pet healthcare, blood donor coordination, and emergency vet clinic discovery.",
      overview: "PAWsitive is a comprehensive web application designed to help pet owners find blood donors, veterinary clinics, and rescue centers with ease. Built at Hack4Bengal, Eastern India's Largest Hackathon, where it won 1st place overall.",
      features: [
        "Blood Donors & Vet Directory: Real-time search and geo-filtering for pet emergency services.",
        "Rescue Centers Directory: Ambulance dispatch and hospital connectivity for stray and domestic animals.",
        "Registration Portals: Verified clinic portals, donor profiles, and adoption event registries.",
        "AI Veterinary Chatbot: Gemini-powered diagnostic assistant for instant first-aid guidance.",
        "Voice Support: Accessible telephone support integration via Callchimp.AI."
      ],
      techStack: ["React", "Next.js", "TypeScript", "MongoDB", "Tailwind CSS", "Node.js", "Kinde Auth", "Callchimp.AI"],
      pokemonType: ["Fairy", "Normal"],
      color: "#8b5cf6",
      image: "/assets/Pawsitive.webp",
      github: "https://github.com/halcyon-past/PAW-sitive",
      liveDemo: "https://www.bepawsitive.xyz",
      stats: [
        { label: "Hackathon Impact", value: 100 },
        { label: "Full Stack Quality", value: 95 },
        { label: "UX Empathy", value: 97 },
        { label: "Reliability", value: 94 }
      ]
    },
    {
      id: "siliconsync",
      dexNumber: "#009",
      title: "SiliconSync & Veripyed",
      subtitle: "Daily AI Engineering News Platform & Video Tech Channel",
      description: "Automated daily tech intelligence curation engine analyzing breakthroughs in LLMs, robotics, and cloud infra, paired with YouTube tutorials.",
      overview: "SiliconSync is a daily AI news blog that aggregates and breaks down breakthrough papers and enterprise developments in artificial intelligence. Paired with @veripyed on YouTube, Aritro creates video deep-dives exploring software engineering and AI implementations.",
      features: [
        "Daily Automated AI Digest: Synthesizes top arxiv preprints, open-source models, and developer tooling.",
        "YouTube Deep-Dives: Tutorials on Python distributed patterns, Next.js optimization, and computer vision.",
        "Clean Minimalist Reader: Lightning-fast markdown reading experience with syntax highlighting."
      ],
      techStack: ["Next.js", "TypeScript", "Tailwind CSS", "Markdown", "YouTube Studio", "Content Delivery"],
      pokemonType: ["Electric", "Psychic"],
      color: "#06b6d4",
      image: "/assets/Eduhelper.webp",
      liveDemo: "https://siliconsync.aritro.cloud/",
      docs: "https://www.youtube.com/@veripyed",
      stats: [
        { label: "Content Quality", value: 96 },
        { label: "Engineering Depth", value: 94 },
        { label: "Community Reach", value: 91 },
        { label: "Consistency", value: 95 }
      ]
    }
  ] as Project[],

  experience: [
    {
      id: "bms",
      role: "Software Engineer 1",
      company: "Bristol Myers Squibb",
      location: "Hyderabad, India",
      duration: "Jul 2025 – Present",
      badgeName: "Enterprise Badge",
      description: [
        "Reduced diagnostic review time for NSCLC cases by 30%, by architecting a medical diagnostic assistant with LLM-driven clinical decision support and system design integration.",
        "Reduced release cycle time by 40+ engineering hours per cycle, by architecting a company-wide Databricks accelerator with standardized ETL/ELT microservices and YAML-driven CI/CD pipeline generation.",
        "Owned end-to-end delivery of a self-service LLM marketplace plugin adopted by 20+ internal teams, sharply reducing recurring support tickets by replacing manual deployment requests with automated workflows.",
        "Scaled data ingestion to handle 5M+ records per hour by building serverless, distributed AWS Lambda pipelines with Glue-crawler metadata enrichment and DynamoDB persistence."
      ],
      technologies: ["Python", "Spark Databricks", "SQL", "AWS Lambda", "AWS S3", "DynamoDB", "AWS Glue", "AWS Bedrock", "SageMaker", "OpenSearch", "Redshift"]
    },
    {
      id: "bajaj",
      role: "Data Science Engineer Intern",
      company: "Bajaj Finserv Health",
      location: "Pune, India",
      duration: "Feb 2025 – Jun 2025",
      badgeName: "HealthTech Badge",
      description: [
        "Cut OPD claims processing failure rate by 60%, by redesigning a distributed, vision-based NER pipeline scaled to 40,000+ claims/day.",
        "Designed and implemented a regex-based NER mapping service for ICD-10 codes, eliminating third-party API dependencies and accelerating throughput by 98%.",
        "Improved P99 backend latency by 35% (800ms to 520ms), by refactoring FastAPI endpoint serialization and adding unit test coverage across critical paths."
      ],
      technologies: ["Python", "FastAPI", "ElasticSearch", "MongoDB", "Google Gemini", "OpenAI", "Azure DevOps"]
    },
    {
      id: "wipro",
      role: "Software Engineering Intern",
      company: "WIPRO",
      location: "Kolkata, India",
      duration: "Oct 2023 – Dec 2023",
      badgeName: "FullStack Badge",
      description: [
        "Built a 3D visualization engine in Three.js with optimized asset loading, making client-side render times roughly 3x faster.",
        "Increased deployment frequency by 50%, by automating CI/CD pipelines with Docker and Azure DevOps."
      ],
      technologies: ["React.js", "Node.js", "Three.js", "Git", "Docker", "Azure"]
    }
  ] as Experience[],

  education: [
    {
      degree: "Bachelor of Technology in Electronics and Computer Engineering",
      institution: "Vellore Institute of Technology",
      year: "Sep 2021 – Jul 2025",
      highlights: [
        "Graduated with CGPA: 8.53 / 10.0 from VIT Chennai, India.",
        "Published Research: KrishnaVision (Multimodal Virtual Interface for Context-Aware HCI) in IJIRT journal.",
        "Competitive Programming: LeetCode Knight Badge (Peak Rating: 1868, solved 630+ questions, top 6% globally)."
      ]
    }
  ] as Education[],

  badges: [
    {
      id: "hackathon",
      name: "Hack4Bengal Champion",
      gymCity: "Kolkata Arena",
      leaderTitle: "Hackathon Victor",
      description: "Won 1st Place overall at Eastern India's largest hackathon with PAWsitive.",
      iconColor: "#f59e0b",
      unlocked: true
    },
    {
      id: "bms",
      name: "Enterprise Dev",
      gymCity: "BMS Silicon Gym",
      leaderTitle: "Software Engineer 1",
      description: "Bristol Myers Squibb: Scaled AWS Lambda to 5M+ records/hr, Databricks accelerators, and NSCLC AI assistants.",
      iconColor: "#3b82f6",
      unlocked: true
    },
    {
      id: "vit",
      name: "VIT Chennai Scholar",
      gymCity: "Vellore Academy",
      leaderTitle: "B.Tech Graduate",
      description: "B.Tech in Electronics & Computer Engineering (CGPA: 8.53/10.0).",
      iconColor: "#10b981",
      unlocked: true
    },
    {
      id: "leetcode",
      name: "LeetCode Knight",
      gymCity: "Algorithm Citadel",
      leaderTitle: "Peak Rating 1868",
      description: "Solved 630+ algorithmic problems, placing in the top 6 percentile globally.",
      iconColor: "#eab308",
      unlocked: true
    },
    {
      id: "pypi",
      name: "PyPI Package Author",
      gymCity: "Python Foundry",
      leaderTitle: "Open Source Creator",
      description: "Published 'quarantine-py' & Conda-Forge package for fault-tolerant Python ETL loops.",
      iconColor: "#ef4444",
      unlocked: true
    },
    {
      id: "genai",
      name: "GenAI Architect",
      gymCity: "Gemini Citadel",
      leaderTitle: "Agentic AI Specialist",
      description: "LangGraph map-reduce ETL, Gemini AI dynamic batching, and 99.8% schema accuracy.",
      iconColor: "#8b5cf6",
      unlocked: true
    },
    {
      id: "wasm",
      name: "KrishnaVision Author",
      gymCity: "IJIRT Publications",
      leaderTitle: "HCI Researcher",
      description: "Published multimodal virtual mouse achieving 97.3% accuracy at 22ms latency in IJIRT.",
      iconColor: "#06b6d4",
      unlocked: true
    },
    {
      id: "beatbox",
      name: "Rhythm & Beatbox",
      gymCity: "Acoustic Corner",
      leaderTitle: "Audio Virtuoso",
      description: "Mastered vocal percussion, polyrhythmic beatboxing, and acoustic artistry.",
      iconColor: "#ec4899",
      unlocked: true
    }
  ] as GymBadge[],

  skillPockets: [
    {
      category: "Languages",
      pocketName: "Languages",
      icon: "key",
      items: [
        { name: "Python", level: "Expert", description: "AsyncIO, PyPI author, distributed pipelines, FastAPI, Pandas, Pytest", tag: "Core" },
        { name: "JavaScript", level: "Expert", description: "ES6+, event loop, async/await, React.js, Node.js ecosystem", tag: "Web" },
        { name: "TypeScript", level: "Advanced", description: "Strict static typing, Next.js, interfaces, generics, scalable architectures", tag: "FullStack" },
        { name: "Swift", level: "Advanced", description: "Swift 6.0, AppKit, SwiftUI, Apple Vision framework, Neural Engine macOS utilities", tag: "macOS" },
        { name: "Rust", level: "Advanced", description: "PyO3, maturin, rayon, zero-unsafe abi3 Python extensions, static tries & CLIs", tag: "Systems" },
        { name: "Java", level: "Proficient", description: "Object-oriented design, enterprise backends, multithreading, Spring basics", tag: "OOP" },
        { name: "C", level: "Proficient", description: "Low-level memory management, pointers, data structures, systems fundamentals", tag: "Systems" },
        { name: "SQL", level: "Expert", description: "Complex analytical joins, query profiling, indexing, Redshift & PostgreSQL", tag: "Data" }
      ]
    },
    {
      category: "Frontend",
      pocketName: "Frontend",
      icon: "layout",
      items: [
        { name: "React.js", level: "Expert", description: "Modern hooks, concurrent rendering, custom UI component systems, virtual DOM", tag: "UI" },
        { name: "Next.js", level: "Expert", description: "App router, SSR/SSG, server components, Turbopack, performance optimization", tag: "FullStack" },
        { name: "Vue.js", level: "Proficient", description: "Reactivity system, Vue 3 Composition API, component-driven interfaces", tag: "UI" },
        { name: "Three.js", level: "Advanced", description: "3D client-side WebGL rendering, shaders, optimized 60fps asset pipelines", tag: "3D" },
        { name: "Tailwind CSS", level: "Expert", description: "Utility-first responsive layouts, theme customization, zero-runtime styling", tag: "Styling" },
        { name: "HTML/CSS", level: "Expert", description: "Semantic markup, modern CSS grid, flexbox, canvas, responsive animations", tag: "Core" }
      ]
    },
    {
      category: "Backend",
      pocketName: "Backend",
      icon: "server",
      items: [
        { name: "PySpark", level: "Advanced", description: "Distributed dataframes, Databricks accelerators, high-throughput batch ETL", tag: "BigData" },
        { name: "Node.js", level: "Advanced", description: "Asynchronous I/O, event-driven microservices, high-concurrency runtimes", tag: "Runtime" },
        { name: "Express.js", level: "Advanced", description: "RESTful API services, middleware orchestration, authentication pipelines", tag: "API" },
        { name: "FastAPI", level: "Expert", description: "Pydantic validation, async OpenAPI endpoints, low-latency microservices", tag: "AsyncAPI" },
        { name: "Flask", level: "Advanced", description: "Lightweight WSGI Python microservices, rapid prototyping, modular blueprints", tag: "WebAPI" },
        { name: "REST APIs", level: "Expert", description: "Idempotent API design, rate-limiting, OpenAPI specifications, payload tuning", tag: "Architecture" },
        { name: "WebSockets", level: "Advanced", description: "Bidirectional real-time streaming, socket broadcasting, low-latency sync", tag: "Realtime" }
      ]
    },
    {
      category: "Cloud & DevOps",
      pocketName: "Cloud & DevOps",
      icon: "zap",
      items: [
        { name: "AWS", level: "Expert", description: "Lambda (serverless), S3, DynamoDB, Glue, SageMaker, Bedrock, OpenSearch, Redshift", tag: "Cloud" },
        { name: "GCP", level: "Advanced", description: "BigQuery, Dataflow, Dataproc, Cloud Run, Pub/Sub, GCS, Vertex AI, AlloyDB", tag: "Cloud" },
        { name: "Azure", level: "Proficient", description: "Azure Data Factory pipelines, Azure DevOps automated releases & testing", tag: "Enterprise" },
        { name: "Docker", level: "Advanced", description: "Multi-stage production containers, layer caching, isolated build runtimes", tag: "DevOps" },
        { name: "Jenkins", level: "Intermediate", description: "Automated continuous integration build agents and deployment pipelines", tag: "CI/CD" },
        { name: "Terraform", level: "Intermediate", description: "Declarative Infrastructure-as-Code (IaC), state management, cloud modules", tag: "IaC" }
      ]
    },
    {
      category: "AI/ML",
      pocketName: "AI/ML",
      icon: "disc",
      items: [
        { name: "OpenAI", level: "Advanced", description: "Function calling, embedding generation, GPT-4o fine-tuning, automated agents", tag: "LLMs" },
        { name: "Google Gemini", level: "Expert", description: "Multi-modal vision analysis, Gemini Flash structured JSON inference, agent pipelines", tag: "GenAI" },
        { name: "Databricks & Spark", level: "Advanced", description: "Company-wide accelerators, unified analytics, scalable ML data transformation", tag: "BigData" },
        { name: "LangChain & LangGraph", level: "Advanced", description: "Stateful agent graphs, cyclical workflows, Map-Reduce fault-tolerant pipelines", tag: "Agents" },
        { name: "Scikit-Learn", level: "Advanced", description: "Classical machine learning, classification, regression, model hyperparameter tuning", tag: "ML" },
        { name: "NLP & NER", level: "Advanced", description: "Named Entity Recognition, regex/vision token extraction, semantic parsing", tag: "NLP" },
        { name: "Computer Vision", level: "Advanced", description: "MediaPipe landmark tracking, OpenCV contour manipulation, gesture control", tag: "Vision" },
        { name: "Pandas & NumPy", level: "Expert", description: "Vectorized array processing, high-speed dataset aggregation and cleaning", tag: "DataScience" }
      ]
    },
    {
      category: "Databases",
      pocketName: "Databases",
      icon: "database",
      items: [
        { name: "SQL", level: "Expert", description: "Relational database schema architecture, normalization, complex analytics", tag: "RDBMS" },
        { name: "PostgreSQL", level: "Advanced", description: "ACID compliance, JSONB documents, connection pooling, indexing strategies", tag: "RDBMS" },
        { name: "MongoDB", level: "Advanced", description: "Flexible document stores, aggregation pipelines, replica sets", tag: "NoSQL" },
        { name: "DynamoDB", level: "Advanced", description: "Single-digit millisecond latency at scale, partition key design, TTL caching", tag: "NoSQL" },
        { name: "ElasticSearch", level: "Advanced", description: "Full-text fuzzy search, distributed shard indexing, log analytics", tag: "Search" },
        { name: "Firestore", level: "Advanced", description: "Real-time client synchronization listeners, security rules, serverless persistence", tag: "Realtime" }
      ]
    },
    {
      category: "Tools",
      pocketName: "Tools",
      icon: "shield",
      items: [
        { name: "Git", level: "Expert", description: "Distributed version control, branch rebasing, commit cherry-picking, hooks", tag: "VCS" },
        { name: "Linux", level: "Advanced", description: "Shell scripting, process management, POSIX permissions, system administration", tag: "OS" },
        { name: "Postman", level: "Expert", description: "Automated API contract testing, mock servers, environment collections", tag: "Testing" },
        { name: "JIRA", level: "Advanced", description: "Agile sprints, backlog grooming, cross-functional engineering ticket management", tag: "Agile" }
      ]
    }
  ] as SkillPocket[],

  socials: [
    {
      platform: "LinkedIn",
      username: "aritro-saha",
      url: "https://linkedin.com/in/aritro-saha",
      color: "#0a66c2",
      description: "Connect for professional collaborations and engineering discussions"
    },
    {
      platform: "GitHub",
      username: "halcyon-past",
      url: "https://github.com/halcyon-past",
      color: "#333333",
      description: "Explore open-source repositories, packages, and experiments"
    },
    {
      platform: "YouTube",
      username: "@veripyed",
      url: "https://www.youtube.com/@veripyed",
      color: "#ff0000",
      description: "Watch video tutorials on AI engineering and coding projects"
    },
    {
      platform: "Instagram",
      username: "halcyon-past",
      url: "https://instagram.com/halcyon-past",
      color: "#e1306c",
      description: "Follow creative endeavors, beatboxing, and football snippets"
    },
    {
      platform: "AI Tech Blog",
      username: "SiliconSync",
      url: "https://siliconsync.aritro.cloud/",
      color: "#10b981",
      description: "Read daily synthesized AI research and engineering news"
    }
  ] as SocialLink[]
};


export interface ShowcaseProject {
  title: string;
  category: string;
  imageSrc: string;
  img?: HTMLImageElement;
  tagline: string;
  badge: string;
}

export const SHOWCASE_PROJECTS: ShowcaseProject[] = [
  {
    title: 'Byakugan Scan',
    category: 'macOS Native Vision Utility',
    imageSrc: '/assets/Byakugan-Scan.webp',
    tagline: 'Sub-50ms in-memory OCR & QR scanner on Neural Engine',
    badge: 'SWIFT 6 • <50MS OCR',
  },
  {
    title: 'SutraKey',
    category: 'macOS Radial Action Utility',
    imageSrc: '/assets/SutraKey.webp',
    tagline: 'Instant Shift+Select radial menu for video, audio & PDF',
    badge: 'SWIFT 6 • RADIAL MENU',
  },
  {
    title: 'Quarantine',
    category: 'Python ETL Resilience',
    imageSrc: '/assets/Quarantine.webp',
    tagline: 'Dynamic dead-letter queue for 10K+ loops',
    badge: 'PYPI • 10K+ LOOPS',
  },
  {
    title: 'tldextract-rs',
    category: 'Rust + PyO3 URL Parser',
    imageSrc: '/assets/tldextract-rs.webp',
    tagline: '106x faster PSL extraction at 7.15M+ URLs/sec',
    badge: 'RUST • 7.15M URLS/S',
  },
  {
    title: 'Structurify',
    category: 'GCP Serverless ETL Pipeline',
    imageSrc: '/assets/Structurify.webp',
    tagline: 'LangGraph & Gemini Map-Reduce architecture',
    badge: 'GCP • 1M ROWS',
  },
  {
    title: 'PAWsitive',
    category: 'Pet Emergency Healthcare',
    imageSrc: '/assets/Pawsitive.webp',
    tagline: 'Hack4Bengal 3.0 Champion Blood Donor Hub',
    badge: 'WINNER • EMERGENCY',
  },
  {
    title: 'GlideConnect',
    category: 'Multimodal HCI & Voice AI',
    imageSrc: '/assets/GlideConnect.webp',
    tagline: 'Contactless MediaPipe gesture mouse & Gemini voice assistant',
    badge: 'IJIRT • 97.3% ACC',
  },
  {
    title: 'Luffy Laser Dodge',
    category: 'Interactive 3D WASM Game',
    imageSrc: '/assets/luffy-laser-dodge.webp',
    tagline: 'Webcam AI head-tracking via MediaPipe WASM',
    badge: 'THREE.JS • WASM',
  },
  {
    title: 'SiliconSync & Veripyed',
    category: 'AI News & Engineering Video',
    imageSrc: '/assets/Eduhelper.webp',
    tagline: 'Daily synthesized AI research & @veripyed video deep-dives',
    badge: 'AI • MEDIA',
  },
];
