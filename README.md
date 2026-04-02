# Ramble

Ramble is a real-time travel pivot engine. It stress-tests itineraries against route + weather constraints, surfaces conflicts with evidence, and suggests safer next actions.

## Project Structure

- `frontend/` - Next.js app (UI, maps, auth pages, community/stays pages)
- `backend/` - Node.js HTTP API (analysis, auth, community, hotel search)

## Core APIs Used

- **Weather**: [WeatherAPI](https://www.weatherapi.com/)  
  Used for destination-specific forecast snapshots and hourly grounding.
- **Maps + Geocoding + Routing**: [Mapbox](https://www.mapbox.com/)  
  Used for map rendering, place search/geocoding, reverse geocoding, and route preview.
- **Hotel fallback search**: [OpenStreetMap Nominatim](https://nominatim.org/) (fallback only)  
  Used when primary hotel extraction returns weak/empty results.
- **Database**: [MongoDB Atlas](https://www.mongodb.com/atlas/database)  
  Used for users/auth data and community threads/messages.

## Main Features Implemented

- Landing page + app shell (`/`, `/command-center`)
- Stress test flow (`/stress-test`)
- Auth flow (`/sign-up`, `/sign-in`, `/account`)
- Community threads/messages (`/community`)
- Stays discovery + provider redirects (`/stays`)

## Dependencies (Installed)

### Frontend (`frontend/package.json`)

- `next`
- `react`, `react-dom`
- `mapbox-gl`
- `@mapbox/mapbox-gl-geocoder`
- `@mapbox/search-js-react`

### Backend (`backend/package.json`)

- `dotenv`
- `mongodb`

## Environment Variables

### `backend/.env`

```bash
WEATHERAPI_API_KEY=your_weatherapi_key_here
MAPBOX_ACCESS_TOKEN=your_mapbox_token_here
MONGODB_URI=your_mongodb_atlas_connection_string
MONGODB_DB_NAME=RambleDb
AUTH_SECRET=your_long_random_secret
```

### `frontend/.env.local`

```bash
NEXT_PUBLIC_API_BASE_URL=http://localhost:4000
NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN=your_mapbox_token_here
```

## Run Locally

### 1) Backend

```bash
cd backend
npm install
npm run dev
```

Backend default: `http://localhost:4000`

### 2) Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend default: `http://localhost:3000`

## Important API Endpoints

- `GET /health`
- `POST /auth/signup`
- `POST /auth/login`
- `GET /auth/me`
- `GET /community/threads`
- `POST /community/threads`
- `GET /community/threads/:id/messages`
- `POST /community/threads/:id/messages`
- `GET /stays/search?q=...`
- `POST /route/preview`
- `POST /locations/reverse`
- `POST /analyze`

## Notes

- Hotel results are discovery + redirect based (provider handoff model), not native OTA booking inventory.
- For public sharing, keep `.env` private and rotate tokens if they were ever exposed.