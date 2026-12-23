# Tasky

Tasky is a task management starter with a React/Vite dashboard, an Express API, and MongoDB storage. It includes employee and manager accounts, assignments, task statuses and priorities, subtasks, shared links, comments, and progress reports.

## Run locally

1. Install Node.js 20.19 or later and run `npm install`.
2. Copy `.env.example` to `.env`. The default MongoDB database name is `taskmanagement`; set `MONGODB_URI` if your database uses a different connection string. Also set a long random `JWT_SECRET` and a private `MANAGER_INVITE_CODE`.
3. Start MongoDB locally or provide a MongoDB Atlas connection string.
4. Run `npm run dev`. The UI is at `http://localhost:5173` and the API is at `http://localhost:5000`.
5. Register an employee account. To register a manager account, enter the configured manager invite code.

The API requires `MONGODB_URI` and `JWT_SECRET`. `CLIENT_ORIGIN` controls allowed browser origins; separate multiple origins with commas.

## Deploy

Deploy the Vite frontend to Vercel and deploy `nodejs/src/index.js` as a persistent Node.js service that can reach MongoDB. Configure `VITE_API_URL` in the Vercel project to the API's origin (for example, `https://api.example.com`, without a trailing slash). Configure the API's `CLIENT_ORIGIN` to the Vercel site's origin and provide its MongoDB and JWT environment variables. The Vercel project builds the frontend with `npm run build` and serves `dist`.

The source is separated into `reactjs/src` for the Vite/React UI and `nodejs/src` for the Express API. The API is organized into `controllers` for request handling, `routes` for endpoint wiring, `models` for MongoDB schemas, and `middleware` for authentication. Root-level npm scripts run and build both applications.

## Roles

- Employees can view tasks assigned to them or created by them, update task status and subtasks, and comment.
- Managers can view the workspace, create and assign tasks, edit task details, and delete tasks.
- Manager registration is protected by `MANAGER_INVITE_CODE`; never expose that value in frontend configuration.

Attachments are currently shared as external HTTP/HTTPS links; binary file uploads are not configured.
