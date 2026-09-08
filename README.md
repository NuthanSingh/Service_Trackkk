# ServiceTrack

ServiceTrack is a beginner-friendly vehicle service management app. Keep your vehicles, service history, and upcoming maintenance dates together in one place.

## Features

- Create an account, sign in, and sign out.
- Add, view, edit, search, and delete vehicles.
- Track vehicle name, registration, make/model, fuel type, and purchase date.
- Log service dates, types, costs, and notes; review or delete service records.
- Set the next service date on a vehicle or when logging a service.
- View upcoming and overdue reminders, recent service records, and service spending.
- Responsive dashboard for desktop and mobile.

## Technology

- Frontend: React, Vite, JavaScript, CSS, Lucide icons
- Backend: Node.js, Express REST API
- Database: MongoDB with Mongoose
- Authentication: JSON Web Tokens and bcrypt password hashing

## Requirements

- Node.js 18 or newer and npm
- MongoDB running locally, or a MongoDB Atlas connection string

## Connect MongoDB locally

On macOS with Homebrew, install and start MongoDB Community Server:

```sh
brew tap mongodb/brew
brew install mongodb-community@8.0
brew services start mongodb-community@8.0
```

Confirm the local server responds:

```sh
mongosh --eval 'db.runCommand({ ping: 1 })'
```

Set `MONGODB_URI=mongodb://127.0.0.1:27017/servicetrack` in `backend/.env`. Mongoose creates the `servicetrack` database when the app first writes data. To stop the local service later, run `brew services stop mongodb-community@8.0`. If you use MongoDB Atlas instead, set `MONGODB_URI` to the connection string from your Atlas cluster and allow your development machine's IP in Atlas Network Access.

## Run locally

1. Start MongoDB locally, or create a database in MongoDB Atlas.
2. In a terminal, install the API dependencies and create its environment file:

   ```sh
   cd backend
   npm install
   cp ../.env.example .env
   ```

3. Edit `backend/.env`. Set `MONGODB_URI` to your MongoDB connection string and replace `JWT_SECRET` with a long, random value. The example uses a local database at `mongodb://127.0.0.1:27017/servicetrack`.
4. Start the API from the `backend` folder:

   ```sh
   npm run dev
   ```

   The API runs at `http://localhost:5000`. Keep this terminal open.
5. In a second terminal, install and start the frontend:

   ```sh
   cd frontend
   npm install
   cp .env.example .env
   npm run dev
   ```

6. Open the Vite URL shown in the terminal (normally `http://localhost:5173`) and create an account.

The frontend reads `VITE_API_URL` from `frontend/.env`. The backend reads `PORT`, `MONGODB_URI`, `JWT_SECRET`, and `CLIENT_ORIGIN` from `backend/.env`. Never commit either `.env` file.

## API overview

All vehicle endpoints require `Authorization: Bearer <token>`.

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Create an account |
| `POST` | `/api/auth/login` | Sign in |
| `GET` | `/api/auth/me` | Get the signed-in user |
| `GET` | `/api/vehicles` | List the user's vehicles |
| `POST` | `/api/vehicles` | Add a vehicle |
| `GET` | `/api/vehicles/:id` | Get a vehicle and its service history |
| `PUT` | `/api/vehicles/:id` | Update a vehicle |
| `DELETE` | `/api/vehicles/:id` | Delete a vehicle and its service history |
| `POST` | `/api/vehicles/:id/services` | Add a service record |
| `PUT` | `/api/vehicles/:id/services/:serviceId` | Update a service record |
| `DELETE` | `/api/vehicles/:id/services/:serviceId` | Delete a service record |
| `GET` | `/api/health` | Check API availability |

## Tests and production build

From `backend`, run `npm test` for API health, input validation, and authentication checks. From `frontend`, run `npm run build` to create the production frontend in `frontend/dist`.

## Screenshots

Run the app, sign in with a development account, and add sample vehicle and service data. Capture the dashboard and any other views you want to show (on macOS, use `Command+Shift+4` to select an area), then save the image files in a `screenshots/` folder at the project root. Embed an image in this README with Markdown, for example: `![ServiceTrack dashboard](screenshots/dashboard.png)`. Do not include real personal or vehicle information in published screenshots.

## Project layout

```text
backend/
  src/
    middleware/  Authentication middleware
    models/      User and vehicle/service data models
    routes/      Authentication and vehicle REST endpoints
    app.js       Express application and error handling
    server.js    MongoDB connection and API startup
  test/          API smoke tests
frontend/
  src/           React app, API client, and styles
  index.html
.env.example    Backend environment variable template
.gitignore
README.md
```

## Prepare a GitHub repository

Create an empty repository on GitHub, then run these commands from the project root. Replace the URL with your repository's URL. These commands do not run automatically and do not include environment files.

```sh
git init
git add .
git commit -m "Build ServiceTrack vehicle service app"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/servicetrack.git
git push -u origin main
```
