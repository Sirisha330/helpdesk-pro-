# HelpDesk Pro

Customer Support Ticket Management System built using the MERN stack.

## Features
- User registration and login
- Secure password hashing
- JWT authentication
- Create support tickets
- Select ticket category and priority
- View submitted tickets
- Track ticket status

## Technologies
- React.js
- Node.js
- Express.js
- MongoDB Atlas
- Mongoose
- JavaScript
- Axios
- JWT
- bcryptjs

## Project Structure
- client – React frontend
- server – Express backend
- models – MongoDB models
- controllers – Application logic
- routes – API routes
- middleware – Authentication

## Local setup
1. Install Node.js and clone this repository.
2. Install backend and frontend dependencies with `npm ci --prefix server` and `npm ci --prefix client`.
3. Create `server/.env` from `server/.env.example` and set a MongoDB URI and a unique JWT secret. Never commit the real `.env` file.
4. In one terminal, start the backend with `npm start --prefix server`.
5. In another terminal, start the frontend with `npm run dev --prefix client`.
6. Open http://localhost:5173. For local development, the frontend defaults to the API at http://localhost:5000/api.

## Deployment preparation

The frontend and backend are separate applications. Configure the hosting service to use these project directories as their respective roots; do not use the duplicate root-level Vite files.

| Application | Root directory | Install command | Build command | Start or publish setting |
|---|---|---|---|---|
| Frontend | `client` | `npm ci` | `npm run build` | Publish the generated `dist/` directory as a static site |
| Backend | `server` | `npm ci` | None | `npm start` |

Set `VITE_API_URL` in the frontend host before building, using the deployed backend API base URL ending in `/api`. Vite embeds `VITE_` variables in browser code, so this value is public configuration and must never contain a secret.

Set these backend variables in the hosting service's environment/secret settings:
- `MONGO_URI` – production MongoDB Atlas connection string.
- `JWT_SECRET` – a unique, high-entropy secret generated for this deployment.
- `FRONTEND_ORIGIN` – the exact deployed frontend origin, such as `https://your-frontend.example.com`, with no path or trailing slash.
- `PORT` – use the port assigned by the hosting service; the application defaults to `5000` for local development.

For MongoDB Atlas, create a production database and a dedicated database user with only the permissions the app needs. Add the backend host's outbound IP addresses to Atlas Network Access where the host provides stable addresses. Use the Atlas TLS-enabled SRV URI and store it only in the backend host's secret settings; percent-encode special characters in database credentials. Do not reuse production credentials for local development or tests.

`/api/health` is a liveness check. `/api/ready` reports whether the MongoDB connection is ready and returns HTTP 503 while it is disconnected.

## Testing
- Registration tested
- Login tested
- Ticket creation tested
- Ticket retrieval tested
- MongoDB connection tested

## Limitations
Admin dashboard and admin ticket management are not yet implemented and verified.

## Code0 Experience
Add only the Code0 development activities actually completed and independently verified.

## Author
Rajam Shireesha