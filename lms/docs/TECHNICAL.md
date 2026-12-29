# Technical guide

## Structure

EduSync uses React, Vite, Node.js and MySQL Server. MySQL Workbench is the database design and inspection tool. The browser calls the Node HTTP API. The API validates the session and input, then runs parameterised MySQL2 statements through a connection pool. Database credentials stay on the server.

The browser uses hash navigation. The server receives requests under `/api/`. A session cookie identifies the account. A successful write reloads the owned workspace. A one-minute refresh and a window-focus check keep changes in sync. The client passes the last update time when editing or deleting records. A stale update gets a conflict response.

## Database

Run [the schema](../database/EduSync-Workbench.sql) once in Workbench. The app verifies that the expected tables exist. Each API request uses an InnoDB transaction. A write with an active session locks the student record for the transaction. Unique indexes protect booked slots and open invoices. The student and subject are paired in foreign keys to keep subjects linked to their owner.

![Key table relationships](EduSync-ERD.svg)

| Tables | Responsibility |
| --- | --- |
| users | Personal profile, guardian address, password hash, preferences, entry path and access dates. |
| sessions, tokens | Hashed session credentials and one-time confirmation or recovery tokens. |
| subjects | Student-specific subject names and colours. |
| tasks | Homework, exam, assignment and revision dates, reminders, priority and completion times. |
| study_sessions | Scheduled study blocks, durations and completion. Each weekly copy is a row. |
| notes, files | Text notes, pinning, file names and attachment bytes linked to a note. |
| goals | Target, unit, current progress and target date. |
| quizzes, quiz_questions, quiz_attempts | Quiz headers, ordered questions and scored attempts. JSON columns hold the arrays of options and submitted answer positions. |
| bookings | Demo reservations made before registration. Only booked records reserve a time slot. |
| orders | Invoices, whole PKR amounts, billing mode, settlement reference and granted access. |
| tickets | Student help requests and replies. |
| outbox, alerts | Queued messages, retry schedule and reminder deduplication. |

The reports v_student_progress, v_task_list and v_quiz_results show per-student data. Use [the filtered sample queries](../database/03-demo-reports.sql) when presenting. The backend maps the web API's blocks and attempts collections to study_sessions and quiz_attempts in [records.js](../server/records.js).

## HTTP interface

Routes below are relative to `/api`. Use the same origin, cookies, JSON content type and the header `X-EduSync: 1` for all writes, including an empty JSON object for logout and booking cancellation. Error responses have an `error` message. The browser helper in [ui.jsx](../src/ui.jsx) and examples in [api.test.js](../tests/api.test.js) show complete calls.

| Method | Route | Body or response |
| --- | --- | --- |
| GET | session | Price, mail availability, billing mode, signed-in profile, orders and tickets. Active access includes study records. |
| POST | sample | Opens an isolated workspace lasting two hours. |
| POST | signup | name, email, password, minor, guardian when needed, terms, and optional booking key after the scheduled demo. |
| POST | login, logout | Login takes email and password. Logout clears the current session. |
| POST | forgot, resend | Student email. The server sends a link to the applicable inbox. |
| POST | confirm, reset | Confirmation takes token and approved. Reset takes token and password. |
| POST | password, delete | Current password. Change also takes next. Account deletion removes owned study data and local billing history. |
| GET | slots | Available upcoming timestamps. The default schedule has three appointments per non-Sunday over ten days. |
| POST | bookings | name, email, slot, consent. Returns the booking ID and private key. |
| GET, DELETE | bookings/{key} | Check a reservation or cancel before the scheduled time. |
| POST | items/{kind} | Create a validated item. |
| PUT, DELETE | items/{kind}/{id} | Use a full item plus updated to replace. Delete needs updated. Attempts can be deleted but cannot be edited. |
| POST | files/{noteId} | File name in name and base64 bytes in content. |
| GET, DELETE | files/{fileId} | Download the attachment or delete it. |
| POST | profile | name, weeklyGoal and reminders. |
| POST | tickets | category and body. Replies appear when session data refreshes. |
| POST | checkout | agreed, price and mode. Test payments extend immediately. Manual payments open a pending invoice. |
| POST | cancel-order | Invoice id before a payment link is issued. |
| POST | renewal-notice | enabled controls plan-end email. Renewal is always manual. |
| GET | export | JSON download with the account's study records and base64 attachments, including after expiry. |

## Study item fields

All new items except attempts take a title. Except subjects and attempts, items may refer to a subject ID or an empty string for General. Server-managed IDs and update versions appear in responses.

| Kind | Additional fields |
| --- | --- |
| subjects | color from teal, blue, violet, amber, rose or green |
| tasks | date, time, reminder in minutes, description, boolean done, priority and type |
| blocks | date, time, duration in minutes, reminder, description, boolean done and optional weeks from 1 to 16 on creation |
| notes | body, pinned and server-returned file metadata |
| goals | date, target, current and unit |
| quizzes | questions with prompt, 2 to 4 options and the zero-based correct index |
| attempts | quiz ID in quiz, quizVersion from the quiz's updated field and zero-based answers. The server computes the score. |

Study dates are YYYY-MM-DD, times are HH:MM in Pakistan and timestamp values are Unix milliseconds. The client converts a completion timestamp back to a boolean before sending edits. Quizzes are for self-practice, so the student can view and edit answer keys. Editing a quiz preserves earlier numeric scores. Deleting it removes its attempts.

Example in the browser's own app code, after personal sign-in or sample start

```js
import { api } from './ui';
import { today } from '../shared';

const task = await api('items/tasks', {
  title: 'Review fractions',
  type: 'Revision',
  subject: '',
  priority: 'Normal',
  date: today(),
  time: '18:00',
  reminder: 30,
  done: false
});
await api('items/tasks/' + task.id, { ...task, done: true }, 'PUT');
```

## Limits

The server caps each account at 60 subjects, 1,500 tasks, 1,200 sessions, 300 notes, 100 goals, 80 quizzes and 1,000 attempts. Each note can hold four files. Attachments support PDF, JPG, PNG or UTF-8 text up to 2 MiB each, with 20 MiB total storage per account. These limits and signature checks are implemented in [study.js](../server/study.js).

A guardian email is a consent step in this prototype. Email access alone cannot establish a student's age or a guardian's legal authority. Review this workflow before using it with real students.
