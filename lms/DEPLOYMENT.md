# EduSync deployment checklist

Use this lms directory as the app root for a Node 24 service with persistent background jobs. The repository root serves the separate static preview. Keep the service private until the production checks below pass.

1. Provision an empty MySQL 8 database. Review database/EduSync-Workbench.sql before applying it with a migration account. For a provider-assigned schema adapt CREATE DATABASE and USE first. Grant the runtime account only the application privileges listed in database/02-local-user.sql. Use the provider CA for remote TLS.
2. Install with npm ci and rebuild with npm run build. The Dockerfile packages dist, so run the build before building the image.
3. Use a separate local test database and the test account instructions in docs/OPERATIONS.md. Run npm run check before release.
4. Store credentials in the host secret settings. Set DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD and DB_SSL_CA (mounted certificate path). Set HOST=0.0.0.0, the assigned PORT and an HTTPS APP_URL. Production requires NODE_ENV=production, BILLING_MODE=manual, CHECKOUT_HOST, RESEND_API_KEY and MAIL_FROM from a verified sender. Keep sandbox and the test mailbox local.
5. Start with npm start. Check sign-up, email verification, trial, demo booking, dashboard persistence and logout with synthetic records. Confirm analytics separately before reporting GA4 results. See docs/OPERATIONS.md for backups and billing controls.
