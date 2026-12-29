# EduSync LMS

**Plan your studies. Own your progress.** A personal planner for students in any class. Each account owns its subjects, tasks, timetable, notes, self-practice quizzes and progress. There is one student-facing role. The local operator can coordinate demo appointments, support and monthly access from a terminal.

## Run with MySQL Workbench

Use [Node.js](https://nodejs.org/) 24.15 or a newer 24.x release, [MySQL Server](https://dev.mysql.com/downloads/mysql/) 8.0.18 or later in the 8.0 series and [MySQL Workbench](https://dev.mysql.com/downloads/workbench/) 8.0. The supplied client is compiled. The Node server uses MySQL2 to communicate with MySQL.

1. Extract the ZIP into a writable folder. In Workbench, connect to your local MySQL Server and run [database/EduSync-Workbench.sql](database/EduSync-Workbench.sql). Refresh the Schemas panel.
2. Run [database/02-local-user.sql](database/02-local-user.sql) once as the local MySQL administrator. Keep the generated password from the first result grid and the complete edusync_server_key cell from the final grid for setup.
3. Open a terminal in **EduSync-MySQL** and execute these commands in order.

```sh
npm ci
npm run setup
npm start
```

The setup command prompts for the host, port, user, password and server key. Accept the defaults for a local server running on 127.0.0.1 port 3306 with the edusync_app account. Setup saves a private .env file only after validating your connection. On Windows, **START-WINDOWS.cmd** performs the same first-run steps after the SQL files are run. On macOS or Linux, use `sh start.sh`.

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). Select **Explore sample planner** and run [the demo queries](database/03-demo-reports.sql) in Workbench. A private two-hour workspace opens with fictional data. Signing out of the sample discards it. Stop the web server with Ctrl+C. On subsequent visits keep MySQL Server running and use `npm start`.

- [Workbench setup, alternate credentials and EER modelling](docs/MYSQL-WORKBENCH.md)
- [Roman Urdu setup guide](START-HERE.txt)
- [Table relationship overview](docs/EduSync-ERD.svg)
- [Optional transfer from the earlier SQLite version](docs/OPERATIONS.md#transfer-an-earlier-edusync-database)

## What to try

| Screen | Workflow |
| --- | --- |
| Home | Tick a task on the interactive card and watch the progress ring. Start a trial, book a demo or open a temporary planner. |
| Dashboard | See deadlines, today's sessions, recent notes and weekly progress. Add a first task or subject. |
| Subjects | Choose colours and open the matching tasks, notes or quizzes. Move linked records before removing a subject. |
| My tasks | Create homework, assignments, exams or revision tasks. Set a due time, priority and reminder. Search and filter open, late or completed work. |
| Timetable | Pick a day in the week. Add a single session or repeat it weekly up to 16 weeks. Each copy is editable separately. |
| Notes | Save a note, open it again and add up to four attachments. Pin and search notes. Files require a personal account. |
| Practice | Write up to 25 multiple-choice questions per quiz. Submit answers, review mistakes and compare previous scores. |
| Progress | See weekly task completions, minutes of completed study sessions, quiz accuracy and subject totals. Track goals in units you choose. |
| Settings | Change study preferences or password, export your data, request help, inspect billing records or delete your account. |

The bell shows active reminders while the app is open. The server checks email reminders every 30 seconds while running. Study dates and times use Pakistan time. Week starts on Monday. Study minutes use the planned duration of finished sessions.

## Account and purchase paths

- **Trial** gives seven days from activation. Local adult test accounts activate at registration. With mail enabled, adults confirm by email. Students under 18 use a separate parent or guardian address for approval, recovery and billing. Use invented test data in the local sandbox.
- **Demo** reserves a real slot in this installation. Save the private management link to cancel or continue after the scheduled time. A host arranges the meeting. After the scheduled time the same link allows a student to register with the matching contact address and choose a subscription directly.
- **Monthly access** costs PKR 300 in the project model. In Settings select **Try test checkout** to simulate a one-month extension. Unused trial days carry over. There is no automatic renewal. Renewal opens in the last seven days. Access expires if no action is taken. Exports, account controls and support remain accessible.
- **Local mailbox** keeps approval, reset and reminder messages on the machine. The project owner can inspect test messages in a second terminal with `node scripts/ops.js mail`. Only a guardian should review and accept a younger student's request. With real email enabled the local reader is disabled.

## Edit and test

Open the entire folder in VS Code. These commands require npm and an internet connection for the initial dependency installation. Stop a previously running server before using the same port.

```sh
npm ci
npm run dev
```

The development process rebuilds the frontend when its source changes. Refresh the page to see the result. Restart the process for changes to the server or configuration. Production-style local start uses `npm start` or `node server/index.js`.

| Command | Purpose |
| --- | --- |
| `node scripts/doctor.js` | Check Node, compiled resources, the configured MySQL connection and 17 required tables. |
| `npm run build` | Rebuild dist from the editable source. |
| `npm test` | Run API, storage and service tests with Node's built-in runner. Uses the existing dist files. |
| `npm run test:ui` | Exercise the compiled React app with jsdom and a private test API. |
| `npm run check` | Build and run both test suites above. |
| `npx playwright install chromium` | Install Chromium on a development machine for optional visual checks. |
| `npm run test:browser` | Run the included desktop and mobile smoke checks and save snapshots to test-results. Requires port 4317. |
| `node scripts/ops.js` | List supported operator commands. |

The test suite requires a separate local MySQL test account as described in [Operations](docs/OPERATIONS.md#test-databases). The ordinary app login has no schema creation privileges.

## Project map

| Path | What to edit |
| --- | --- |
| `index.html`, `src/main.jsx`, `src/ui.jsx` | HTML entry, application state, navigation, API client and reusable interaction patterns. |
| `src/Landing.jsx`, `src/Access.jsx` | Marketing content, interactive sample, registration, sign-in, approval, recovery and booking. |
| `src/Workspace.jsx`, `src/Planner.jsx` | Dashboard, reminders, task filters, timetable and subjects. |
| `src/Editor.jsx`, `src/Study.jsx`, `src/Settings.jsx` | Record forms, notes, quizzes, progress, profile, support and plan screens. |
| `src/base.css`, `src/landing.css`, `src/workspace.css` | Layout, type, palette, states and mobile breakpoints. |
| `public/` | Book-and-check vector mark, local Lato fonts and font licence. |
| `shared.js` | Dates, study types, subject colours, time zone and reminder options shared with the backend. |
| `server/` | Node HTTP server, asset delivery, session handling, study API, bookings, billing, mail, settings and MySQL queries. |
| `database/` | Workbench schema, optional local app login and sample reports. |
| `scripts/`, `tests/` | Developer diagnostics, private operator CLI, automated backend and frontend tests. |
| `dist/` | Ready-to-serve web build. Rebuilding replaces its contents. |
| `docs/` | Technical notes, pilot operations, classroom walkthrough and bundled dependency licences. |

## Further reading

- [Class presentation and demo](docs/CLASS-DEMO.md)
- [Architecture, database and HTTP API](docs/TECHNICAL.md)
- [Local operation, backup and hosting](docs/OPERATIONS.md)

This is a runnable educational project. Public deployment, merchant approval, live payment reconciliation, real mail credentials and a staffed demo service are outside the archive. The supplied demo data, test receipts and earlier design images do not establish real customer adoption.
