# Lovable Lite

> A lightweight, self-hosted AI website builder. Describe a site in plain English and get a real, static, multi-page website: generated, previewed live, and editable by chat.

[![React](https://img.shields.io/badge/React-18.3-blue.svg)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5+-blue.svg)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-20.x+-green.svg)](https://nodejs.org/)
[![Docker](https://img.shields.io/badge/Docker-ready-2496ED.svg)](https://www.docker.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

## ✨ What is Lovable Lite?

Lovable Lite is a lightweight, self-hosted take on AI website builders like Lovable. You describe a site, it generates a real multi-page static website (plain HTML/CSS/JS, no framework runtime needed), and you keep refining it through chat until it's right.

Everything runs on your own machine: your own Gemini API key, your own local SQLite database, your own generated files on disk. No accounts, no hosted backend, no vendor lock-in.

**Perfect for:**

- Quickly scaffolding a landing page, portfolio, or small multi-page site
- Anyone who wants an AI site builder without handing a hosted SaaS your prompts and API key
- Iterating on copy/design through conversation instead of hand-editing HTML
- Self-hosters who want a Docker-ready, single-`docker compose up` app

**Key Philosophy:** Static output, local-first, provider-neutral. The generated site is plain HTML/CSS/JS you can download and host anywhere, and the app itself keeps nothing in the cloud but the LLM call.

## 🚀 Key Features

### 🤖 **AI-Powered Multi-Page Generation**

- Describe a site in one prompt, get a full multi-page plan (nav, footer, shared components, per-page sections)
- Generation streams in live, section by section, with honest progress (no flicker, no fake spinners)
- Output is plain static HTML/CSS/JS, portable, no build step required to view it

### 💬 **Chat-Based Editing**

- Keep refining the site with follow-up messages in plain English
- Edits are scoped to just the sections that need to change
- Full chat history persisted per project, restored on reopen

### 👀 **Live Preview, Real Navigation**

- Preview runs in an actual iframe with a URL bar, not a static screenshot
- Click through pages the way a visitor would, in real time as sections finish generating

### 🧑‍💻 **Built-in Code Editor**

- Monaco-powered editor (the engine behind VS Code) with a file explorer for the generated site
- Switch between Preview and Code views at any point

### 📦 **Versioned History**

- Every generation and edit is saved as an immutable version with a parent chain
- Reopen a project days later and it restores exactly where you left off

### 🚀 **One-Click Netlify Deploy, or Download the ZIP**

- Ship the generated site straight to Netlify with your own personal access token
- Or just download everything as a ZIP and host it wherever you want

### 🐳 **Self-Hosted by Design**

- Single `docker compose up` brings up the whole stack (frontend + backend + SQLite)
- Your Gemini API key stays server-side, never touches the browser bundle
- Provider-neutral backend boundary, ready to support more LLM providers later

## 🏗️ Architecture

A small npm-workspaces monorepo:

```
lovable-lite/
├── apps/
│   ├── web/      React + Vite + Zustand + Tailwind + Monaco (the UI)
│   └── server/   Express + better-sqlite3 (API, generation orchestration, LLM proxy)
└── packages/
    └── shared/   Shared TypeScript types/contracts used by both
```

- **Frontend:** React 18, Vite, Zustand for state, Tailwind for styling, Monaco for the code editor, react-router for the two-page app (landing + project workspace)
- **Backend:** Express on Node 20, SQLite via `better-sqlite3` for projects/messages/versions, filesystem storage per project version
- **LLM:** Google Gemini, called server-side only, the API key never ships to the browser
- **Deploy target:** self-hosted via Docker (nginx serving the built frontend, proxying `/api` to the backend container)

## ⚙️ Quick Start

### Prerequisites

- **Node.js** 20 or higher
- **A Google Gemini API key**, get one free from [Google AI Studio](https://aistudio.google.com/app/apikey)

### Local development

```bash
# Clone the repository
git clone https://github.com/Divyanshu9822/lovable-lite.git
cd lovable-lite

# Install dependencies
npm install

# Set up your environment
cp .env.example .env
# then edit .env and add your GEMINI_API_KEY

# Start both the frontend and backend
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5001`

### Self-hosting with Docker

```bash
cp .env.example .env
# edit .env, set GEMINI_API_KEY

docker compose up --build
```

- App: `http://localhost:3000`
- Backend API: `http://localhost:5001`

Your projects and generated sites persist in `./data`, mounted as a volume.

## 🎯 Usage

1. **Describe the site** you want on the landing page ("A landing page for a coffee shop called Brew Haven, warm earthy tones, menu + about + contact pages")
2. **Watch it generate**: nav/footer plan, then each page's sections, streaming into the live preview as they finish
3. **Refine by chat**, things like "make the hero headline bigger", "add a testimonials section to the about page", "switch the navbar to dark theme"
4. **Switch to Code view** any time to inspect or hand-edit the generated files in Monaco
5. **Ship it**: download the ZIP, or hit Deploy to push it straight to Netlify

## ⚙️ Configuration

All configuration lives in a single `.env` file at the repo root (see `.env.example`):

| Variable                         | Required | Default                 | Description                                                                                                                         |
| -------------------------------- | -------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `GEMINI_API_KEY`                 | Yes      | none                    | Server-side only. Get one from [Google AI Studio](https://aistudio.google.com/app/apikey)                                           |
| `VITE_NETLIFY_TOKEN`             | No       | none                    | Only needed for the "Deploy to Netlify" button. [Create one here](https://app.netlify.com/user/applications#personal-access-tokens) |
| `VITE_SERVER_BASE`               | No       | `http://localhost:5001` | Set this when self-hosting on a remote machine so the preview iframe can reach the backend                                          |
| `VITE_MAX_LLM_RETRIES`           | No       | `3`                     | Retry attempts for failed LLM calls                                                                                                 |
| `VITE_RETRY_DELAY_BASE`          | No       | `1000`                  | Base delay (ms) between retries                                                                                                     |
| `VITE_MAX_PARALLEL_LLM_REQUESTS` | No       | `4`                     | Max concurrent section-generation requests                                                                                          |

> Vite inlines `VITE_*` variables at build time, so if you change one when self-hosting with Docker, rebuild with `docker compose up --build` for it to take effect.

## 🤝 Contributing

### Development Setup

```bash
git clone https://github.com/Divyanshu9822/lovable-lite.git
cd lovable-lite
npm install
npm run dev
```

### Development Workflow

1. **Fork** the repository
2. **Create** a feature branch (`git checkout -b feature/amazing-feature`)
3. **Make** your changes
4. **Check** your changes (`npm run lint && npm run typecheck`)
5. **Commit** with clear messages
6. **Push** to your branch and **open** a Pull Request

### Code Standards

- **TypeScript** throughout, strict mode
- **ESLint + Prettier**, enforced automatically on commit via Husky + lint-staged
- Keep the frontend/backend boundary clean: LLM calls and API keys stay server-side

## 🐛 Troubleshooting

**❓ "Netlify Not Configured" when I try to deploy**

- Add `VITE_NETLIFY_TOKEN` to `.env` and restart the dev server (or rebuild the Docker image). Vite inlines this at build time, so a plain refresh won't pick it up

**❓ Generation seems stuck**

- Check the server logs. Gemini occasionally returns transient `503 UNAVAILABLE` errors under load; the app retries automatically, but persistent failures usually mean an invalid or rate-limited API key

**❓ Preview iframe won't load when self-hosting remotely**

- Set `VITE_SERVER_BASE` to the public URL where your backend is reachable, then rebuild

**❓ Port already in use**

- Override the defaults: `SERVER_PORT` / `WEB_PORT` env vars for Docker, or stop whatever's already bound to `5001`/`5173` locally

## 📄 License

This project is licensed under the **MIT License**, see the [LICENSE](LICENSE) file for details.

---

<div align="center">

**Made with ❤️ by [Divyanshu9822](https://github.com/Divyanshu9822)**

[🌟 Star on GitHub](https://github.com/Divyanshu9822/lovable-lite) • [🐛 Report Bug](https://github.com/Divyanshu9822/lovable-lite/issues) • [✨ Request Feature](https://github.com/Divyanshu9822/lovable-lite/issues)

</div>
