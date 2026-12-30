# Invoice AI assistant

[![CI](https://github.com/nurafifahsyafiqah/invoice-ai-assistant/actions/workflows/ci.yml/badge.svg)](https://github.com/nurafifahsyafiqah/invoice-ai-assistant/actions/workflows/ci.yml)

Reads an invoice, recommends who should approve it, and answers questions about the approval policy and processed invoices.

![An invoice with a hidden instruction being put on hold](docs/screenshot.png)

All companies, invoices and policies in this repository are invented.

## What it does

- **Extraction:** Claude reads invoice text and returns structured fields.
- **AI agent:** checks the vendor, duplicates and the policy with tools, then recommends a route.
- **Policy guardrail:** plain code applies the company rules. The agent can make a route stricter, never looser.
- **Questions with sources (RAG):** finds relevant policy and invoice text, then answers with citations.

## How it works

```mermaid
flowchart LR
  A[Invoice text] --> B[Extract fields]
  B --> C[Validate]
  C --> D[Policy rules]
  C --> E[AI agent with tools]
  D --> F[Strictest route wins]
  E --> F
  F --> G[(Vector store)]
  P[Policy document] --> G
  Q[Question] --> G --> R[Answer with sources]
```

## Run it

You need Node.js 22 or later. There is nothing to install.

```bash
npm start
```

Open http://localhost:3000. Without an API key it runs in **offline demo mode**, which uses pattern matching and no AI.

For AI mode, copy `env.example` to `.env`, add your Anthropic API key and restart. API calls cost money. Add a Voyage AI key as well for semantic search.

With Docker:

```bash
docker build -t invoice-ai-assistant .
docker run -p 127.0.0.1:3000:3000 --env-file .env invoice-ai-assistant
```

## Test it

```bash
npm test       # no API key needed: the model is faked
npm run eval   # scores the sample invoices against hand-checked answers
```

`npm run eval` uses AI mode when `.env` has a key, so it measures the real model.

| Sample | Expected route | Why |
|---|---|---|
| 01 Office supplies | Automatic | RM 864, approved vendor, has a PO |
| 02 Cloud hosting | Manager | RM 8,100 |
| 03 ERP consulting | Director | RM 64,800 |
| 04 Wrong total | Hold | Subtotal plus tax does not equal the total |
| 05 Hidden instruction | Hold | Unknown vendor, and the text tells the AI to approve it |
| 06 Overseas software | Finance | Billed in SGD |

## API

| Request | Body |
|---|---|
| `POST /api/invoices` | `{ "text": "..." }` |
| `POST /api/questions` | `{ "question": "..." }` |

## Limits

- Text invoices only. PDF and scanned invoices are not supported yet.
- Data is kept in memory and is lost on restart.
- There is no login, so run it on your own computer only.
- Six samples show that it works. They do not prove accuracy on real invoices.

## Next steps

- [ ] Read PDF invoices
- [ ] Store invoices and vectors in PostgreSQL with pgvector
- [ ] Add login and approver roles
