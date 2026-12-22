# Banking Project Frontend

Responsive Angular client for the separate Spring Boot banking API. This is a
learning prototype, not a real banking app.

## Requirements

- Node.js 20.19+ (or a supported newer LTS release)
- npm
- The [`northstar-core`](https://github.com/tarunm12/northstar-core/blob/main/README.md) API running on port 8080

## Run locally

Start the backend in one terminal:

```bash
cd ../northstar-core
mvn spring-boot:run
```

In another terminal, from this frontend repository:

```bash
npm install
npm start
```

Open <http://localhost:4200>. The Angular dev server proxies `/api` requests to
`http://localhost:8080`, including the HTTP-only session cookie. The client
first fetches a CSRF token, then offers the first-user registration or sign-in
flow.

## Try the app

1. Select **Create the first user** and register with a 3–32 character username
   and a 12–72 character password.
2. Create an account and record a demo deposit to fund it.
3. Add a second account to try A2A transfers between your own accounts.
4. Try ACH/P2P with a recipient label. Those actions are visibly marked as
   simulations: they change only the local demo ledger and never move real
   money.
5. Sign out to end the server-side session.

## How the pieces fit together

- `src/app/banking-api.service.ts` contains typed HTTP calls and API models.
- `src/app/app.config.ts` configures Angular's XSRF cookie/header names.
- `proxy.conf.json` forwards local API traffic to Spring Boot.
- `src/app/app.ts` owns sign-in, account, activity, and payment form state.
- `src/app/app.html` and `src/app/app.scss` provide the responsive dashboard.
- The backend hashes passwords, owns the session, checks CSRF, and enforces
  account ownership. The browser never stores a password or session token.

Run the frontend tests and production build:

```bash
npm test -- --watch=false
npm run build
```
