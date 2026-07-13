# Deploy AJAY OS

The app is deployment-ready, but publishing it requires access to your hosting account and your own OpenAI API key.

## Render deployment
1. Create a private GitHub repository and upload this project.
2. Sign in to Render and create a Blueprint from the repository.
3. Render detects `render.yaml`.
4. Add secret environment values:
   - `OPENAI_API_KEY`
   - `AJAY_OS_PIN`
   `SESSION_SECRET` is generated automatically.
5. Deploy.
6. Open the HTTPS Render URL on Samsung Chrome.
7. Chrome menu > Add to Home screen / Install app.

## Security
Keep the repository private. Never commit `.env` or your API key.

## Persistence
The Render blueprint includes a persistent disk for the SQLite database.

## Important
The current PIN system is suitable for a single-user personal app. Before exposing the app broadly, replace it with stronger authentication and rate limiting.
