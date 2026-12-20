# MingleCart

**Discover. Connect. Shop.**

MingleCart is an AI-powered social-commerce platform that combines social posts, profiles, messaging, stores, product discovery, a 3D showroom, carts, checkout, orders, and AI assistants.

## Features

- JWT cookie authentication and protected APIs.
- User profiles, follows, posts, likes, comments, notifications, and direct messaging.
- Storefronts and active-product management.
- Public guest access to browse products and store pages; sign-in is required for cart and checkout actions.
- Marketplace search, category and price filters, product inspection, and 3D showroom.
- Cart operations and cash-on-delivery checkout with stock validation.
- Buyer order history and seller order management.
- Shopping, writing, and order assistant pages.
- Groq, Ollama, or OpenAI-compatible AI provider support.
- Product RAG support with Gemini embeddings and MongoDB Vector Search.

## Technology Stack

- Frontend: React 19, Vite, Tailwind CSS, TanStack Query, React Router, Socket.IO client.
- 3D storefront: React Three Fiber 9, Drei 10, and Three.js.
- Backend: Node.js, Express, Mongoose, Socket.IO, JWT, Cloudinary.
- Database: MongoDB.
- AI: Groq GPT-OSS models, optional Ollama/OpenAI-compatible providers, Gemini embeddings.
- Testing: Node test runner.

## Architecture

The frontend communicates with REST endpoints and Socket.IO under the Express server. MongoDB stores users, posts, stores, products, carts, orders, conversations, messages, and notifications. The AI shopping controller validates tool calls before executing database or cart operations.

## Installation

```bash
npm install
npm install --prefix frontend
```

Create a root `.env` file. Never commit real credentials.

```env
MONGO_URL=mongodb+srv://<username>:<password>@<cluster>/<database>
PORT=5000
JWT_SECRET=<long-random-secret>
NODE_ENV=development
CLIENT_URL=http://localhost:3000
AI_PROVIDER=groq
GROQ_API_KEY=<groq-api-key>
GROQ_MODEL=openai/gpt-oss-120b
GEMINI_API_KEY=<optional-gemini-api-key>
GEMINI_EMBEDDING_MODEL=gemini-embedding-001
GEMINI_EMBEDDING_DIMENSIONS=768
CLOUDINARY_CLOUD_NAME=<optional>
CLOUDINARY_API_KEY=<optional>
CLOUDINARY_API_SECRET=<optional>
```

## Running

Start the backend:

```bash
npm run dev
```

Start the frontend:

```bash
npm run dev --prefix frontend
```

Open `http://localhost:3000`.

Production build:

```bash
npm run build --prefix frontend
```

## Testing

```bash
npm test
npm run test:frontend
npm run build --prefix frontend
```

The backend suite currently includes AI provider, cart, order, RAG, recommendations, and shopping-tool validation tests. Browser workflows and live provider operations require credentials and manual verification.

## Project Structure

```text
backend/
frontend/
requirements/
design/
testing/
project-management/
reports/
```

## GitHub Workflow

1. Create a feature branch:
   `git switch -c feat/minglecart-update`
2. Review changes:
   `git diff`
3. Commit with a meaningful message:
   `git add <files>`
   `git commit -m "fix: resolve Groq tool calling error"`
4. Push:
   `git push -u origin feat/minglecart-update`
5. Open a pull request on GitHub.
6. Complete a review and merge only after checks and approval.

Do not claim that commits or a pull request exist until they have been created in the repository.

