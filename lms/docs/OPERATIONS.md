# Operating EduSync

## Local sandbox

Follow the [Workbench guide](MYSQL-WORKBENCH.md) first. The server reads its local .env file or existing environment variables. A private .env is created by the setup command. When configuring by hand, copy [.env.example](../.env.example) and keep all credentials and backups out of version control. Change PORT and APP_URL together.

| Setting | Purpose |
| --- | --- |
| HOST, PORT, APP_URL | Web listener and link origin. Local defaults are 127.0.0.1 and 3000. |
| DB_HOST, DB_PORT | MySQL host and port. Default 127.0.0.1 and 3306. |
| DB_NAME | Defaults to edusync_lms. Use a separate schema for any pilot. |
| DB_USER, DB_PASSWORD | Private login used by the application. The setup helper may store a password with complex quotes as DB_PASSWORD_BASE64. That encoding provides no secrecy. Protect .env. |
| DB_SERVER_KEY, DB_SERVER_KEY_FILE | A server public key from the trusted Workbench setup or a path to a trusted public_key.pem for local authentication. |
| DB_SSL_CA | Path to the CA for a verified TLS connection. Required for non-loopback database hosts. |
| RESEND_API_KEY, MAIL_FROM | Both empty uses a private local mailbox. Both set enables the mail service. |
| BILLING_MODE, CHECKOUT_HOST | sandbox simulates purchases. manual requires the exact authorised checkout hostname. |
| NODE_ENV | production requires an HTTPS APP_URL, manual billing, configured mail and a separate database user with a password. |

## Transfer an earlier EduSync database

New projects can skip this step. If you have used the previous SQLite release, stop both versions and retain a separate private backup. Configure a fresh, empty MySQL schema and perform the import in local sandbox mode before opening the planner.

```sh
npm run migrate:sqlite -- "/path/to/old/EduSync/data/edusync.sqlite"
```

This optional utility reads the original version 1 database in read-only mode. It copies personal accounts, password hashes, study data, files, bookings, order history, support tickets and reminder keys in one MySQL transaction. It stops on a populated destination or an unsettled manual invoice. It skips temporary samples, login sessions, one-time credentials and queued mail. Students must sign in again and request fresh confirmation or recovery links if necessary. The main app always uses MySQL.

## Test databases

The application login only needs SELECT, INSERT, UPDATE and DELETE on edusync_lms. Development tests create and remove their own random edusync_test_ schemas. Provide credentials for a separate local test server or account authorised to create and drop disposable test schemas and their tables and views. The test runner chooses the name and does not use DB_NAME.

Set MYSQL_TEST_USER, MYSQL_TEST_PASSWORD, MYSQL_TEST_HOST and MYSQL_TEST_PORT in your test environment or a private .env.test file in the project folder. The host must be a loopback address. Provide MYSQL_TEST_SERVER_KEY, MYSQL_TEST_SERVER_KEY_FILE or MYSQL_TEST_SSL_CA for that server. Tests can reuse the app public key if both connections use the same instance. Keep test credentials out of the deployed app.

Run `npm run check` after installing npm dependencies. This builds the client and runs the backend and DOM tests. Optional `npm run test:browser` requires Chromium installed by Playwright and an available port 4317. These browser tests create an isolated database too.

## Operator commands

Use the terminal in the project folder. The commands below use the same database as the app. They are for the authorised server operator. There is no public administrative login. Substitute the actual identifier values shown by the relevant list command.

```sh
node scripts/ops.js mail
node scripts/ops.js bookings
node scripts/ops.js invite BOOKING_ID "https://meeting.example.org/private-room"
node scripts/ops.js tickets
node scripts/ops.js reply TICKET_ID "Open Notes and select the saved note to attach your file."
node scripts/ops.js metrics
node scripts/ops.js backup ../edusync-backup.sql
```

Use a private meeting URL controlled by the demo host. The example address is a placeholder. The booking page reserves time and provides a cancellation link. The operator arranges and conducts the session. The post-demo registration link becomes available at the appointment time. The app cannot verify attendance.

**Backups** use a consistent MySQL snapshot. Choose a new private .sql file for every backup. Keep it out of shared folders. Open a trusted backup with Workbench and execute it once using a database account allowed to create schemas. The script creates a new edusync_restore_ schema, leaving the active database untouched. Verify the restored records, grant the app account access to the new schema, update DB_NAME and restart. Treat restored credentials, sessions, attachments and pending mail as sensitive.

## Payment workflow

The project price is PKR 300 for a single student month. No payment details enter EduSync. The default sandbox immediately creates a simulated receipt. Test the hosted flow with a provider sandbox before handling real money.

For manual billing, configure an approved merchant account with a provider offering [hosted payment links](https://getsafepay.pk/payment-links), set the exact approved CHECKOUT_HOST, enable mail delivery and choose manual mode. These steps require a separate merchant relationship. No account, gateway credentials or automated payment webhook is included.

1. The user reviews the terms and requests an invoice in Settings. Run `node scripts/ops.js orders`.
2. Create a unique one-use hosted link for the displayed invoice and price in the merchant account. Enter the URL using `node scripts/ops.js link ORDER_ID "HTTPS_PAYMENT_LINK"`. The server queues the link to the guardian or adult student.
3. Check the provider's merchant portal independently. Match the invoice, successful settlement, currency, exact amount and unique transaction reference. After that check run `node scripts/ops.js settle ORDER_ID TRANSACTION_REFERENCE --verified`. The server grants access and queues a receipt. A screenshot or browser redirect alone is insufficient evidence.
4. To close an unpaid order after issuing a link, disable that link at the provider and verify there was no payment. Then use `node scripts/ops.js void ORDER_ID --disabled`. Students can withdraw an unlinked request directly.
5. There are no automatic debits. To stop future charges, let the month end. If a payment is disputed, the operator must review provider records and handle any refunds separately. Publish the actual refund and support policy before a live rollout.

## Email, reminders and records

Without credentials, use `node scripts/ops.js mail` for local test messages. This mailbox contains private one-use links. Restrict terminal and database access. A configured installation uses [Resend's email API](https://resend.com/docs/api-reference/emails/send-email). The server attempts delivery up to five times and clears successfully sent bodies. It periodically removes outbox entries older than three days. Approval links last 24 hours. Recovery links last 30 minutes.

Accounts awaiting confirmation expire after three days. Samples expire in two hours. The server prunes demo records 30 days after the scheduled time. Activated accounts retain records after access ends for export and possible renewal. Student deletion also clears local plan history. Define any required independent financial retention process before accepting payments.

The operator metrics command prints counts of existing activated accounts by entry path. It excludes samples and keeps sandbox and manually confirmed orders separate. It uses account and item records already needed by the application. It does not add ad pixels or visitor identifiers.

## Optional container

The Dockerfile packages the Node server and the precompiled web app. A separate MySQL service is required. A loopback address inside a container refers to that container. Set DB_HOST to the database service hostname and mount the CA certificate at the matching DB_SSL_CA path. Provide a private environment file at container startup.

## Before public deployment

Use a clean, persistent MySQL database for any pilot. Never move simulated subscriptions into a live installation. A static-only host cannot run the server or preserve the database.

- Put a TLS reverse proxy in front of the Node server. Bind the process privately. The proxy should replace X-Real-IP with the actual client address, enforce upload limits, forward the public Origin and block direct access to the process. Keep a single application instance per database.
- Configure origin, private credentials, email and manual billing. Use a separately approved sender and merchant account. Keep credentials out of browser code.
- Review consent, recovery, support availability, child privacy, file safety, retention, backups and refunds before accepting real student records. Uploaded files receive format checks only. Add appropriate malware scanning and operational safeguards for public uploads.
- Review database access, server updates, logs, rate limits and mail queue failures. A local operator can read the database. This build does not implement a distributed job queue, high-availability storage, independent identity checks or an audited payment system.
- Run the included tests and complete actual desktop, phone, email, backup-restore and provider-sandbox checks. Verify the entire account and deletion lifecycle with test records before any real pilot.

Background reading for maintainers includes the OWASP [password storage guide](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) and [session management guide](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Node is unavailable | Install Node.js 24.15 or a newer 24.x release. Reopen the terminal and run `node -v`. |
| EADDRINUSE | Stop another local copy or choose a different PORT and update APP_URL. |
| Empty page or missing bundle | Visit the HTTP address. Run `node scripts/doctor.js`. If needed, rebuild with npm ci and npm run build. |
| Edits are missing | Edit src, run the development watcher and refresh after each build. Restart for server edits. |
| No email received | Local mode stores test emails. In a configured installation check sender settings and delivery logs. |
| Study tools unavailable | Check plan expiry in Settings. Exports remain available. |
| Attachment unavailable | Save the note in a personal account before adding a supported file. |
| Changes vanish after sign-out | Sample sessions are disposable. Personal accounts persist in the configured MySQL schema. |
