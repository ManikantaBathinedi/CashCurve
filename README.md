# CashCurve

**See tomorrow's money, today.**

CashCurve is a free, AI-powered personal finance app that helps you understand your money, forecast your future, and build better financial habits — all 100% private on your device.

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss)
![License](https://img.shields.io/badge/License-MIT-green)

## Features

| Module | What it does |
|---|---|
| **Dashboard** | Financial overview with health score, cash forecast, salary split, and smart alerts |
| **Income & Flow** | Track income and expenses with monthly bar charts and financial calendar |
| **Where Money Goes** | Category-based spending analysis with donut charts and trend tracking |
| **Investments & Assets** | Portfolio tracker for mutual funds, stocks, gold, FDs, crypto — with allocation charts |
| **Loans** | EMI tracker with amortization schedules and prepayment impact analysis |
| **Goals** | Savings goals with progress tracking, milestones, and projected completion |
| **What If** | Financial simulator — model scenarios like raises, big purchases, or market changes |
| **Ask CashCurve** | AI-powered financial advisor for personalized insights and recommendations |
| **Inbox** | Smart alerts for overspending, due dates, low balances, and weekly digests |
| **Accounts** | Multi-account management (bank, cash, credit card, wallet) |
| **Financial Tools** | EMI calculator, SIP calculator, compound interest, rent vs buy, and more |
| **Monthly Review** | Detailed month-by-month and yearly financial summaries |

## Tech Stack

- **Framework:** Next.js 16 (App Router) with React 19
- **Language:** TypeScript 5
- **Styling:** Tailwind CSS v4 with oklch color system
- **Charts:** Recharts
- **AI:** OpenAI-compatible advisor (optional, works without API key)
- **State:** React Context + localStorage (zero backend)
- **Testing:** Vitest
- **Theme:** Light/Dark with next-themes
- **PWA:** Service worker with offline support

## Getting Started

```bash
# Clone
git clone https://github.com/ManikantaBathinedi/CashCurve.git
cd CashCurve

# Install dependencies
npm install

# Run dev server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### AI Advisor (Optional)

To enable the AI-powered financial advisor, create a `.env.local` file:

```
OPENAI_API_KEY=your_key_here
```

The app works fully without an API key — the AI advisor feature is optional.

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start development server |
| `npm run build` | Production build |
| `npm run start` | Start production server |
| `npm run test` | Run test suite |
| `npm run lint` | Run ESLint |

## Privacy

CashCurve stores all data in your browser's localStorage. **No financial data is ever sent to any server.** The optional AI advisor sends only the conversation context (not your raw financial data) to the configured AI endpoint.

## License

MIT
