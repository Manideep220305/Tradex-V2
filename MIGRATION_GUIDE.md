# TradeX Migration Guide

This document explains the move from the current MongoDB + Mongoose setup to the new Supabase Postgres setup in simple terms.

It is written for beginners, so it focuses on:
- what is changing
- why we are changing it
- the order we will follow
- what I will do
- what you need to know as the project owner

---

## 1. Big Picture

TradeX currently uses:
- MongoDB for data storage
- Mongoose for database models
- JWT + bcrypt for login/authentication

The new V2 direction uses:
- Supabase as the hosted Postgres provider
- plain Postgres SQL instead of Mongoose
- Clerk for authentication instead of JWT + bcrypt

The frontend will still be React + Vite.
The backend will still be Node + Express.

The biggest change is the database layer.

---

## 2. Simple Explanation Of The Tools

### Postgres
Postgres is the actual database.
Think of it like the storage engine that keeps users, orders, portfolios, and stock cache data.

### Supabase
Supabase is the cloud service that hosts the Postgres database.
It gives us a managed database so we do not need to run Postgres ourselves.

### SQL
SQL is the language we use to create tables, insert data, read data, update data, and delete data.
We will write SQL directly instead of using Mongoose models.

### Clerk
Clerk handles login and user sessions.
Instead of us creating JWT tokens and hashing passwords manually, Clerk will manage authentication.

---

## 3. Why We Are Migrating

We are moving to Postgres because:
- it is better for relational data like users, portfolios, and orders
- it supports stronger transaction logic
- it is a better fit for structured trading data
- it is easier to build reliable financial flows with SQL transactions

We are moving to Clerk because:
- it removes password handling from our code
- it simplifies login and session management
- it is safer and easier to maintain

---

## 4. What Changes And What Stays

### Stays the same
- React frontend
- Express backend
- existing UI styling
- trading workflow
- watchlist workflow
- AI chat workflow

### Changes
- MongoDB goes away
- Mongoose models go away
- JWT + bcrypt go away
- database access becomes SQL-based
- user auth becomes Clerk-based

---

## 5. Current Status

Right now, the project is still on the old stack.

That means:
- MongoDB is still active
- Mongoose models are still active
- JWT auth is still active
- the frontend still talks to the current backend

So the migration will happen in phases, not all at once.

---

## 6. Migration Plan

We will follow this order:

1. Connect the backend to Supabase Postgres.
2. Create the SQL tables.
3. Move the backend data logic from Mongoose to SQL.
4. Replace JWT + bcrypt with Clerk.
5. Update all protected routes to use Clerk user IDs.
6. Move the trading, portfolio, and history logic to transactions in Postgres.
7. Add wallet deposit and withdrawal support.
8. Move stock quote calls into backend proxy routes.
9. Update the frontend to use the new backend flow.
10. Clean up old MongoDB/JWT code after everything is working.

---

## 7. Tables We Will Create

We will create these main database tables:

- `users`
- `portfolios`
- `orders`
- `stock_cache`

### `users`
Stores the app user account.

Important fields:
- `clerk_user_id`
- `email`
- `name`
- `wallet_balance`
- `is_pro`
- `is_deleted`

### `portfolios`
Stores what stocks a user owns.

Important fields:
- `id`
- `user_id`
- `stock_symbol`
- `quantity`
- `avg_buy_price`

### `orders`
Stores every trade and wallet action.

Important fields:
- `id`
- `user_id`
- `type`
- `stock_symbol`
- `quantity`
- `price`
- `total_amount`
- `created_at`

### `stock_cache`
Stores the latest quote data for symbols we have already fetched.

Important fields:
- `symbol`
- `price`
- `change`
- `last_updated`

---

## 8. How The Migration Will Work In Practice

### Step 1: Set up Supabase Postgres
I will connect the backend to the database using the `DATABASE_URL` you already provided.

### Step 2: Create SQL schema
We will write SQL to create tables, unique constraints, indexes, and foreign keys.

### Step 3: Replace database logic
I will update the backend controllers so they stop using Mongoose and instead run SQL queries.

### Step 4: Add transactions
For trading and wallet operations, the backend will use a database transaction so the whole action succeeds or fails together.

### Step 5: Replace auth
Clerk will handle login and session checks.
The backend will read the authenticated Clerk user ID instead of trusting a custom JWT user ID.

### Step 6: Update APIs
Any route that depends on the user being logged in will be updated to use the new auth flow.

### Step 7: Update frontend requests
The frontend will keep using the app normally, but the headers and auth flow will change to match Clerk.

### Step 8: Remove old code
Once the new flow works, old MongoDB models, JWT auth, and bcrypt code can be removed.

---

## 9. What You Need To Know As The Owner

You do not need to understand every SQL detail to follow the project.

The most important ideas are:
- each table stores one type of data
- foreign keys connect related tables
- transactions keep money-related actions safe
- Clerk will manage login
- Supabase will host the database

You mainly need to help with:
- approving design choices when there are options
- giving me any environment values we need
- telling me if you want a simpler or more advanced version of a feature

---

## 10. Important Beginner Concepts

### Table
A table is like a spreadsheet inside the database.

### Row
A row is one record in a table.

### Column
A column is one field in a table.

### Primary Key
A primary key is the unique ID of a row.

### Foreign Key
A foreign key is a field that points to another table.

### Unique Constraint
A unique constraint prevents duplicate records.

### Transaction
A transaction groups multiple database actions together.
If one step fails, all steps are rolled back.

This matters a lot for trading because we do not want money to be deducted without creating the order, or vice versa.

---

## 11. What I Need From You

At this stage, I need very little from you.

Mostly:
- confirm when you want me to start the migration work
- tell me if you want plain SQL files or a migration script approach
- answer any simple product questions if a design choice matters

You do not need to know SQL to keep going.

---

## 12. What I Will Do Next

Next I will start the actual migration work:
- connect the backend to Postgres
- create the SQL schema
- begin replacing MongoDB model usage in the backend

After that, I will move to auth replacement with Clerk.

---

## 13. Suggested Reading Order

If you are new and want to understand the migration with the least confusion, read in this order:

1. This file
2. `V2_SPEC.md`
3. `PROJECT_DOCUMENTATION.md`
4. `backend/server.js`
5. `backend/controllers/tradeController.js`
6. `backend/controllers/userController.js`

That order gives you the easiest path from big picture to actual code.

---

## 14. Final Note

The migration is a big change, but we are handling it in a controlled way.
We are not rewriting everything randomly.
We are moving one layer at a time so the project stays understandable and safe.
