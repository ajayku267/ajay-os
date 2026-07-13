# AJAY OS v4

## Added
- PIN login and server session
- SQLite database
- Real AI log extraction
- Structured workout history
- Structured meal/protein estimates
- Work-session history
- Dynamic dashboard metrics
- Pattern Brain
- AI weekly reports
- Mobile-first UI

## Run
1. Install Node.js 20+.
2. Extract this folder and open a terminal inside it.
3. Run `npm install`.
4. Copy `.env.example` to `.env`.
5. Set `OPENAI_API_KEY`, choose `AJAY_OS_PIN`, and set a long random `SESSION_SECRET`.
6. Run `npm start`.
7. Open `http://localhost:3000`.

The OpenAI API key stays server-side. Do not put it in public/app.js.

## Production deployment
Use HTTPS and a persistent disk/database. For multi-device production use, migrate SQLite to PostgreSQL and use a production session store.
