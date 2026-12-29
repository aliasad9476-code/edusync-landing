# A five-minute EduSync demonstration

## 1. Introduce the problem

A student may keep assignment dates in a chat, revision notes in a notebook and a timetable on paper. EduSync puts the next task, the time reserved for it and the relevant notes in a single personal planner. Only students use the learning dashboard.

The open book in the mark stands for learning. The teal check shows work completed. Both meet at the centre to connect making a plan with finishing it.

## 2. Show the landing page

Tick the maths worksheet in the sample. The completion ring updates immediately. Point to the two independent ways to explore the product. One starts a seven-day trial. The other schedules a 15-minute walkthrough. The monthly PKR 300 price appears before registration.

## 3. Demonstrate the planner

1. Choose **Explore sample planner**. The example student is Ayesha. Data dates follow the day of the demo.
2. Open **My tasks** and create a homework item called **Prepare revision cards**. Set the subject to Science and choose a deadline.
3. Go to **Timetable** and reserve 30 minutes tomorrow. Enter two weeks to create a second session the following week.
4. Open **Notes** and review the pinned algebra note. In **Practice**, choose the algebra quiz. For the first question the solution is 5. For the second, distributing 2 gives 2x + 6.
5. Return to tasks, tick the new homework and open **Progress**. The completed task count changes. Increase the chapter goal to show the difference between finishing a task and advancing a longer goal.

### Show the same data in Workbench

Before signing out, run [the sample report queries](../database/03-demo-reports.sql). Tick another pending task on the website, rerun the first query and compare the number of finished tasks. The quiz row shows the score saved by the API. Use only sample records in class. Avoid showing credentials, the outbox or the full users table.

## 4. Explain the business model

Exit the sample. On a personal test account, open **Settings** to see the precise access end time, data export and test checkout. Guardian-assisted accounts require approval before access. A simulated payment extends the account by one calendar month. Show the billing history and explain that real checkout would use a separate hosted payment and verification by an authorised operator.

## 5. Explain what the project measures

The dashboard uses each student's own work. The terminal command `node scripts/ops.js metrics` groups activated accounts by their trial or demo path. It counts accounts with a subject and task, operator-confirmed monthly payments, renewals and sandbox checkouts separately. Samples are excluded. Deleted accounts leave these totals. These are counts of current records. The app does not track unauthenticated visitors or report a marketing conversion rate.

Keep the operator terminal out of any public screen share when it contains personal addresses, approval URLs or support messages.
