Bank Transaction System
This Node.js and Express API manages users, accounts and fund transfers in MongoDB. Each regular transfer records a debit and a credit. The balance endpoint calculates the difference between total credits and total debits for the requested account.
Features
- User registration and login using JWT authentication and bcrypt password hashing.
- Bank account creation, retrieval and balance checking.
- Account statuses: ACTIVE, FROZEN and CLOSED.
- Fund transfers with account status and available balance validation.
- Double-entry ledger with debit and credit records.
- Ledger balance calculation using MongoDB aggregation.
- Unique idempotency keys and existing-transaction checks for regular transfers.
- MongoDB sessions for regular transaction processing.
- A system-user check on the initial-funds route. See Initial funds for its current limitation.
- Registration and successful transaction email notifications using Gmail OAuth2.
Tech Stack
Technology	Purpose
Node.js	JavaScript runtime
Express.js	REST API and routing
MongoDB	Database
Mongoose	Database models, aggregation and sessions
JSON Web Token (JWT)	Authentication
bcrypt	Password hashing and verification
cookie-parser	Cookie parsing
Nodemailer	Email notifications
Gmail OAuth2	Email authentication
dotenv	Environment variables
Project Structure
Bank_Transaction_System/
├── server.js
└── src/
    ├── app.js
    ├── config/
    │   └── db.js
    ├── controllers/
    │   ├── account.controller.js
    │   ├── auth.controller.js
    │   └── transaction.controller.js
    ├── middlewares/
    │   └── auth.middleware.js
    ├── models/
    │   ├── account.model.js
    │   ├── ledger.model.js
    │   ├── transaction.model.js
    │   └── user.model.js
    ├── routes/
    │   ├── account.routes.js
    │   ├── auth.routes.js
    │   └── transaction.routes.js
    └── services/
        └── email.service.js
Setup
Install the dependencies imported by the source files:
npm install express mongoose bcrypt jsonwebtoken cookie-parser nodemailer dotenv
Create a .env file in the project root:
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
EMAIL_USER=your_gmail_address
CLIENT_ID=your_google_oauth_client_id
CLIENT_SECRET=your_google_oauth_client_secret
REFRESH_TOKEN=your_google_oauth_refresh_token
Start the server:
node server.js
Base URL: http://localhost:3000

MongoDB must support transactions for session-based transaction processing.
API Endpoints
Method	Endpoint	Authentication	Description
POST	/api/auth/register	No	Register a user
POST	/api/auth/login	No	Log in a user
POST	/api/accounts	JWT	Create an account
GET	/api/accounts	JWT	Retrieve the logged-in user's accounts
GET	/api/accounts/balance/:accountId	JWT	Retrieve an owned account's balance
POST	/api/transactions	JWT	Transfer funds between accounts
POST	/api/transactions/system/initial-funds	System user	Initial funding (incomplete)
Register User
POST /api/auth/register
{
    "name": "Test User",
    "email": "user@example.com",
    "password": "examplePassword"
}
Login User
POST /api/auth/login
{
    "email": "user@example.com",
    "password": "examplePassword"
}
Registration and login return a JWT and set it in the token cookie. Tokens expire after three days. Keep the token cookie for protected requests. Both authentication middlewares read req.header.authorization when the cookie is absent, so the header fallback can throw before token verification.
Create Account
POST /api/accounts
{
    "status": "ACTIVE",
    "currency": "INR"
}
The account is associated with the authenticated user. The default account status is ACTIVE and the default currency is INR.
Get User Accounts
GET /api/accounts

Returns the accounts associated with the authenticated user.
Get Account Balance
GET /api/accounts/balance/:accountId

Returns the account ID and its calculated balance if the account belongs to the authenticated user.
Create Transaction
POST /api/transactions
{
    "fromAccount": "SENDER_ACCOUNT_ID",
    "toAccount": "RECEIVER_ACCOUNT_ID",
    "amount": 500,
    "idempotencyKey": "txn-001"
}
Initial funds
POST /api/transactions/system/initial-funds
{
    "toAccount": "RECEIVER_ACCOUNT_ID",
    "amount": 10000,
    "idempotencyKey": "initial-funds-001"
}
Implementation limitation. The controller passes one object to transactionModel.create() but destructures the returned document as an array. The insert runs outside the session, so it can leave a PENDING record before either ledger entry is written. A duplicate key alone does not confirm that funds were credited.

This endpoint requires an authenticated user with systemUser set to true and an associated account. The controller retrieves the source account using the authenticated system user's ID. Normal registration creates non-system users by default.
Transaction Workflow
The regular fund transfer controller follows these steps:
1. Validate required transaction fields.
2. Retrieve the sender and receiver accounts.
3. Check whether the idempotency key already exists.
4. Verify that both accounts are active.
5. Calculate the sender's balance and check available funds.
6. Start a MongoDB session and transaction.
7. Create a transaction with PENDING status.
8. Create a DEBIT ledger entry for the sender.
9. Create a CREDIT ledger entry for the receiver.
10. Update the transaction status to COMPLETED.
11. Commit the transaction and end the session.
12. Attempt to email the signed-in user and return HTTP 201 with the transaction. The email service logs delivery errors without undoing the transfer.
Database Models
Model	Fields (excluding generated IDs and timestamps)
User	email, name, password, systemUser
Account	user, status, currency
Transaction	fromAccount, toAccount, status, amount, idempotencyKey
Ledger	account, amount, transaction, type
Transaction statuses: PENDING, COMPLETED, FAILED, REVERSED.

Ledger types: DEBIT, CREDIT.
Ledger and Balance Calculation
The ledger model defines immutable fields and Mongoose middleware that rejects the configured update and delete operations.

Account balances are derived from ledger entries rather than stored as a separate balance field.
Balance = Total Credit - Total Debit
The getBalance() method in account.model.js uses MongoDB aggregation to calculate total credits and debits for an account. If no ledger entries exist, it returns zero.
Idempotency
The transaction model defines a unique index on idempotencyKey. The regular transfer controller looks up the key across all transactions. It does not compare the original account IDs or amount with the new request.
Existing status	HTTP response	Message
COMPLETED	200	Transaction already processed
PENDING	200	Transaction is still processing
FAILED	500	Transaction processing failed, please retry
REVERSED	500	Transaction was reversed, please retry
Email Notifications
The email service uses Nodemailer with Gmail OAuth2 authentication and supports plain-text and HTML emails.
- sendRegistrationEmail() — called after successful registration.
- sendTransactionSuccessEmail() — called after a regular transfer is committed.
- sendTransactionFailureEmail() — defined and exported, but not called by the supplied controllers.
Current Implementation Notes
- Initial-funds requests do not have the existing-transaction lookup implemented in regular transfers; duplicate keys are rejected by the unique index.
- Regular transfers check account existence and status but do not verify sender ownership. Balance validation occurs before the database transaction, so concurrent transfers are not protected against double spending by that check alone.
- Transaction status values include FAILED and REVERSED, but dedicated failure and reversal workflows are not implemented in the supplied controllers.