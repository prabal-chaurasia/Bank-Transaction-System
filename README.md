# 🏦 Bank Transaction System

A REST API built with Node.js, Express and MongoDB. Users can create accounts, check balances and transfer funds. Each completed transfer records a debit for the sender and an equal credit for the receiver.

**Balance = Total credits − Total debits.** The API calculates this from ledger entries whenever a balance is requested. A new account with no entries returns zero.

---

## 📌 Table of Contents

1. [Features](#features)
2. [Tech Stack and Required Packages](#packages)
3. [Project Structure](#structure)
4. [What You Need Before Starting](#requirements)
5. [Setup Guide](#setup)
6. [Environment Variables](#environment)
7. [API Endpoints](#api)
8. [How to Test in Postman](#postman)
9. [Common Errors and Fixes](#errors)
10. [Current Limitations](#limitations)
11. [Contributing](#contributing)

---

<a id="features"></a>

## ✨ Features

- **Authentication** — Register or log in with an email and password. The API hashes passwords with bcrypt and issues a JWT valid for three days.
- **Accounts** — Create accounts, list your accounts and check the balance of an account you own. Account status can be `ACTIVE`, `FROZEN` or `CLOSED`.
- **Transfers** — The regular transfer route checks both accounts and the available balance before writing the transaction and ledger entries in a MongoDB session.
- **Duplicate requests** — The regular transfer route checks the idempotency key before creating a transaction. The database schema declares a unique index on that key.
- **Email** — Nodemailer sends a welcome email after registration and attempts to notify the signed-in user after a regular transfer commits.

---

<a id="packages"></a>

## 🛠️ Tech Stack and Required Packages

The server runs on Node.js and stores data in MongoDB. The source imports these seven npm packages.

| Package | What it does |
| --- | --- |
| `express` | Routes HTTP requests and parses JSON bodies |
| `mongoose` | Defines schemas, runs balance aggregations and manages database sessions |
| `bcrypt` | Hashes passwords and checks them at login |
| `jsonwebtoken` | Signs and verifies JWTs |
| `cookie-parser` | Reads the authentication cookie |
| `dotenv` | Loads local configuration from `.env` |
| `nodemailer` | Sends plain-text and HTML emails through Gmail OAuth2 |

**Cloned the repo?** Run `npm ci` in the project folder. It installs the versions recorded in `package-lock.json`. Use `npm ls --depth=0` to see the installed versions.

**Setting up from source files alone?** If you have only `src/` and `server.js`, create the npm manifest and install the imported packages.

```bash
npm init -y
npm install express mongoose bcrypt jsonwebtoken cookie-parser dotenv nodemailer
```

**Optional development tool** — For automatic restarts while editing, install and run nodemon.

```bash
npm install --save-dev nodemon
npx nodemon server.js
```

---

<a id="structure"></a>

## 📁 Project Structure

```text
Bank-Transaction-System/
├── src/
│   ├── config/
│   │   └── db.js                      # MongoDB connection
│   ├── controllers/
│   │   ├── account.controller.js      # Create, list and check balances
│   │   ├── auth.controller.js         # Register and log in
│   │   └── transaction.controller.js  # Transfers and initial funding
│   ├── middlewares/
│   │   └── auth.middleware.js         # JWT and system-user checks
│   ├── models/
│   │   ├── account.model.js           # Account fields and getBalance()
│   │   ├── ledger.model.js            # Debit and credit entries
│   │   ├── transaction.model.js       # Transaction status and unique key
│   │   └── user.model.js              # User fields and password hashing
│   ├── routes/
│   │   ├── account.routes.js
│   │   ├── auth.routes.js
│   │   └── transaction.routes.js
│   ├── services/
│   │   └── email.service.js           # Gmail OAuth2 and email templates
│   └── app.js                         # Express middleware and routes
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
├── README.md
├── requirements.txt
└── server.js                          # Starts the API on port 3000
```

---

<a id="requirements"></a>

## ✅ What You Need Before Starting

| Requirement | Purpose |
| --- | --- |
| Node.js and npm | Run the API and install packages |
| Git | Clone the repository |
| MongoDB Atlas or a local replica set | Run database transactions. A standalone MongoDB server cannot process these transfers. |
| Google Cloud and a Gmail sender account | Configure OAuth2 for email notifications |
| Postman | Optional API client for the walkthrough below |

---

<a id="setup"></a>

## 🚀 Setup Guide

### 1. Clone the repository

```bash
git clone https://github.com/prabal-chaurasia/Bank-Transaction-System.git
cd Bank-Transaction-System
```

### 2. Check your tools and install dependencies

```bash
node --version
npm --version
npm ci
npm ls --depth=0
```

### 3. Configure the application

Copy `.env.example` to `.env` beside `server.js`. Set the six required environment variables before starting the server.

### 4. Start the server

```bash
node server.js
```

The API listens at `http://localhost:3000`. Wait for `Connected to DB` before testing. The email service reports its connection status separately.

---

<a id="environment"></a>

## 🔐 Environment Variables

```env
MONGO_URI = <mongodb-connection-string>
JWT_SECRET = <private-signing-secret>
db_username = <database-username>
db_password = <database-password>

CLIENT_ID = <google-oauth-client-id>
CLIENT_SECRET = <google-oauth-client-secret>
REFRESH_TOKEN = <google-oauth-refresh-token>
EMAIL_USER = <gmail-sender-address>
```

Replace the six required placeholders, including the angle brackets. The two lowercase fields are optional. The application passes `MONGO_URI` directly to Mongoose and does not insert `db_username` or `db_password` into the URI. Keep `.env` out of version control.

| Variable | Purpose |
| --- | --- |
| `MONGO_URI` | Connection string for the project database |
| `JWT_SECRET` | Private value used to sign and verify login tokens |
| `db_username` | Optional. Unused by the application. |
| `db_password` | Optional. Unused by the application. |
| `CLIENT_ID` | Google OAuth2 application identifier |
| `CLIENT_SECRET` | Secret for the same OAuth2 client |
| `REFRESH_TOKEN` | Refresh token authorized for that client and sender |
| `EMAIL_USER` | Gmail address used to send emails |

---

<a id="api"></a>

## 📡 API Endpoints

Use `http://localhost:3000` as the base URL. For POST requests, select **Body → raw → JSON**. Registration and login return a token in the response and set the `token` cookie. Keep that cookie for protected requests.

| Method | Path | Access | Result |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | Public | `201` · User and token |
| POST | `/api/auth/login` | Public | `200` · User and token |
| POST | `/api/accounts` | Signed in | `201` · Created account |
| GET | `/api/accounts` | Signed in | `200` · Your accounts |
| GET | `/api/accounts/balance/:accountId` | Account owner | `200` · Account ID and balance |
| POST | `/api/transactions` | Signed in | `201` · Newly completed transfer |
| POST | `/api/transactions/system/initial-funds` | System user | Initial funding limitation |

### 1. Register a user

`POST /api/auth/register`

```json
{
  "name": "Demo User",
  "email": "demo@example.com",
  "password": "replace-with-a-test-password"
}
```

### 2. Log in

`POST /api/auth/login`

```json
{
  "email": "demo@example.com",
  "password": "replace-with-a-test-password"
}
```

### 3. Create an account

`POST /api/accounts`

```json
{
  "status": "ACTIVE",
  "currency": "INR"
}
```

Copy `account._id` from the response. The user ID identifies the owner and the account ID identifies the account.

### 4. List your accounts

`GET /api/accounts`

The response contains an `accounts` array for the signed-in user.

### 5. Check a balance

`GET /api/accounts/balance/:accountId`

Replace `:accountId` with the account ID. A new account with no ledger entries returns a response like this.

```json
{
  "accountId": "<account-id>",
  "balance": 0
}
```

### 6. Transfer funds

`POST /api/transactions`

```json
{
  "fromAccount": "<funded-sender-account-id>",
  "toAccount": "<receiver-account-id>",
  "amount": 500,
  "idempotencyKey": "demo-transfer-001"
}
```

Use a fresh key for each new transfer. Reuse the original key when retrying the same request. A previously completed transfer returns HTTP `200` with the existing transaction.

### 7. Request initial funds

`POST /api/transactions/system/initial-funds`

```json
{
  "toAccount": "<receiver-account-id>",
  "amount": 10000,
  "idempotencyKey": "demo-initial-001"
}
```

The middleware requires `systemUser: true`. The controller looks up the source account using the signed-in system user's ID. Normal registration defaults to `systemUser: false`.

⚠️ **Known issue** — The supplied controller can save a pending transaction before the ledger entries are created. See [Current Limitations](#limitations) before testing this route.

---

<a id="postman"></a>

## 🧪 How to Test in Postman

1. Register a test user. Confirm that Postman saved the `token` cookie for `localhost`.
2. Create two active INR accounts. Save both account IDs.
3. Check the first account's balance. With no ledger entries, expect `0`.
4. Try sending ₹500 from that empty account. Expect HTTP `400` with an insufficient balance message.
5. For a successful transfer, use an account with a verified test balance. Submit the transfer and check both balances.
6. Repeat the successful request with the same key. Expect HTTP `200` and `Transaction already processed`. Check that both balances remain unchanged.

**Example** — With ₹10,000 in the sender account and ₹0 in the receiver account, the expected balances are as follows.

| Action | Sender | Receiver |
| --- | --- | --- |
| Before transfer | ₹10,000 | ₹0 |
| Transfer ₹500 | ₹9,500 | ₹500 |
| Retry the same completed request | ₹9,500 | ₹500 |

---

<a id="errors"></a>

## 🧯 Common Errors and Fixes

| Symptom | What to check |
| --- | --- |
| `Cannot POST /api/accounts/transactions` | Use `POST /api/transactions`. The route starts directly under `/api`. |
| `Cannot read status from an undefined body` | Select **Body → raw → JSON** and send the account fields with `Content-Type: application/json`. |
| `Account not found` | Check the account ID and confirm that the signed-in user owns it. |
| `Forbidden access, not a system user` | Check the signed-in user's `systemUser` field. An active account alone does not grant this role. |
| `Insufficient balance` | Check the sender's account ID and balance. A new account starts at zero. |
| `E11000 duplicate key` | Look up the existing transaction and both ledger entries before retrying. Changing the key creates a new request. |
| Gmail `invalid_grant` | Verify the sender and OAuth2 client. Renew an expired or revoked refresh token and restart the server. |

---

<a id="limitations"></a>

## ⚠️ Current Limitations

- **Initial funding** — The controller destructures a single document as an array and creates it outside the MongoDB session. A pending record alone does not prove the recipient was credited.
- **Sender ownership** — The regular transfer controller looks up the sender by account ID alone. It does not check whether the signed-in user owns that account.
- **Concurrent transfers** — The balance check runs before the transaction starts. Two simultaneous requests can both pass the same balance check.
- **Duplicate keys** — The regular controller checks the key globally without comparing the accounts or amount. The initial-funds controller relies on the database's unique index.
- **Authentication** — The header fallback uses `req.header.authorization` and can throw when the cookie is absent. Use the login cookie for testing.

---

<a id="contributing"></a>

## 🤝 Contributing

Fork the repository, create a branch for your change and open a pull request. Include the endpoint you tested and the response you observed. Remove credentials and tokens from any examples.
