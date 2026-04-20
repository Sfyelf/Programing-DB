# 🚀 ClassicModels Dashboard & AI Chatbot

Welcome to the **ClassicModels Fullstack Project**! This project is a complete, modern web application built around the famous `classicmodels` sample database. It features dynamic sales analytics, interactive order search, pivot tables, and a smart AI Chatbot integrated directly into the dashboard.

## 🌟 Key Features

*   **📊 Dynamic Sales Dashboard**: Visualize product line sales using beautifully themed Chart.js bar charts.
*   **🔎 Customer Order Tracking**: Instantly search and retrieve order history by Customer ID.
*   **📈 Cross-tab Pivot Table**: A custom 100% Vanilla JS Pivot Table showing Orders Quantity aggregated by Status and Month.
*   **🤖 Gemini AI Assistant**: A built-in floating chatbot powered by **Google Gemini**. Simply ask "Tính tổng doanh thu" and the AI will analyze the natural language, query the database, and respond with accurate financial data in a friendly tone!
*   **🎨 Premium UI/UX**: Designed with a sleek Dark Mode and Glassmorphism aesthetics.

## 🛠️ Technology Stack

*   **Backend**: Node.js & Express.js
*   **Database**: MySQL 8.0 (Containerized)
*   **ORM**: Prisma (for robust, type-safe database access and introspection)
*   **Frontend**: HTML5, Vanilla CSS3 (Glassmorphism UI), Vanilla JS, Chart.js
*   **AI Integration**: `@google/generative-ai` (Gemini 1.5 Flash)
*   **Deployment**: Docker & Docker Compose

## 🚀 Getting Started

Follow these instructions to run the project on your local machine.

### Prerequisites
*   [Docker Desktop](https://www.docker.com/products/docker-desktop) installed and running.
*   [Node.js](https://nodejs.org/) (v20+ recommended) and npm.

### 1. Start the Database (Docker)
The project uses Docker Compose to easily spin up a MySQL database pre-seeded with the `classicmodels` data.
\`\`\`bash
docker-compose up -d
\`\`\`
*(Note: On the first run, the database will automatically initialize using the provided SQL script).*

### 2. Configure Environment
Navigate to the `backend` folder and ensure your `.env` file exists with the following variables:
\`\`\`env
DATABASE_URL="mysql://root:root@localhost:3306/classicmodels"
GEMINI_API_KEY="your_google_gemini_api_key_here"
\`\`\`
*(**Important:** Never commit your `.env` file to version control. It is already added to `.gitignore`).*

### 3. Install Dependencies
\`\`\`bash
cd backend
npm install
\`\`\`

### 4. Setup Prisma ORM
Introspect the database and generate the Prisma Client:
\`\`\`bash
npx prisma db pull
npx prisma generate
\`\`\`

### 5. Start the Server
\`\`\`bash
npm run start
\`\`\`
The server will start on `http://localhost:3000`. Open this URL in your browser to view the Dashboard!

## 🤖 AI Chatbot Pipeline (3-Phase)
This project implements an advanced "Natural Language to SQL" pipeline:
1.  **Extract Intent**: Gemini parses the user's message to find the action (e.g., `TOTAL_REVENUE`) and parameters.
2.  **Execute Query**: Node.js maps the intent to Prisma `$queryRaw` queries to fetch exact numbers from MySQL.
3.  **Generate Response**: The raw data is passed back to Gemini to formulate a friendly, conversational response for the user.

---
*Developed as a Fullstack Lab Project.*
