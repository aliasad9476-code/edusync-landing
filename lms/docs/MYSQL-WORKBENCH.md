# EduSync in MySQL Workbench

## First connection

The website sends data to MySQL Server through a Node connection pool. Workbench lets you initialise the schema, inspect rows, run reports and model the relationships. Once setup is complete, you can close Workbench and leave MySQL Server running.

Use MySQL Server 8.0.18 or a later 8.0 release with MySQL Workbench 8.0. The SQL was tested on MySQL Community Server 8.0.46.

1. Start the local MySQL service. In Workbench, use an existing connection or the plus sign beside **MySQL Connections**. For a typical local server select **Standard TCP/IP**, host **127.0.0.1**, port **3306** and your assigned MySQL administrator username. Use **Test Connection**, then save and open the connection.
2. Choose **File → Open SQL Script** and open [EduSync-Workbench.sql](../database/EduSync-Workbench.sql). Clear any text selection. Click the lightning icon for the entire script. When the result appears, refresh **SCHEMAS**. The new **edusync_lms** schema contains 17 tables and three views. Rerunning the script keeps records and replaces the report definitions. Use a new schema if this name already belongs to an unrelated project.
3. Run [02-local-user.sql](../database/02-local-user.sql) on the same server. It gives a dedicated local account named **edusync_app** read and write access to the EduSync schema. The first result grid contains the new account password. The last grid contains **edusync_server_key**. Copy the full cell value, even if Workbench displays only part of it. Keep the password private. Repeated execution leaves an existing password unchanged.
4. Extract the project and open a terminal in the folder containing package.json. Run `npm ci`, then `npm run setup`. At the prompts enter the local host, port, app username, generated password and full server key. Setup checks the schema before creating a private .env file. Existing settings are preserved.
5. Run `npm start`. Visit [EduSync](http://127.0.0.1:3000), open **Explore sample planner** and leave it open.
6. Open [03-demo-reports.sql](../database/03-demo-reports.sql). Run it while the sample session is active. Complete a task or take a quiz on the site, then run the query again. All four queries limit their output to sample accounts.

## Expected results

A new sample starts with seven tasks. Three are complete. Marking another task complete changes the progress report from 42.9% to 57.1%. The quiz report stays empty until you submit a quiz. Signing out deletes the sample. The personal account workflow stores data across app restarts.

For an independent check, open a fresh SQL editor tab in Workbench and run the following read-only query.

```sql
SELECT student_name, finished_tasks, open_tasks, percent_complete
FROM edusync_lms.v_student_progress
WHERE entry_path = 'sample';
```

## Create an editable Workbench EER diagram

1. Choose **Database → Reverse Engineer** and the same connection.
2. Select **edusync_lms**. Select the tables and **Place imported objects on a diagram**. You can exclude views for a simpler diagram.
3. Finish the wizard, arrange the tables, then use **File → Save Model As** to save a native .mwb model on your machine.

A [relationship overview](EduSync-ERD.svg) is included, along with its [Graphviz source](EduSync-ERD.dot). The SQL file defines all columns, keys and constraints. Authentication sessions and timetable sessions have different tables. Demo bookings can exist before a student creates an account.

## Existing accounts and alternate setup

- **Already have an app login** with SELECT, INSERT, UPDATE and DELETE on this schema? Use it in setup. For the key, run only the final SELECT in 02-local-user.sql using a trusted Workbench connection. There is no need to create another user.
- **Missing result grid or empty key**. Ask the local database owner for MySQL’s public_key.pem or a trusted CA certificate. Copy [.env.example](../.env.example) to .env. Enter your actual account details. Set DB_SERVER_KEY_FILE to the path of the trusted public_key.pem, leaving DB_SERVER_KEY blank. Alternatively set DB_SSL_CA to the trusted CA path for a TLS server with a matching certificate. Use forward slashes for Windows paths. Keep all private server keys on the database server.
- **Password lost**. Use your local administrator’s normal account management process to reset the password for edusync_app. Update .env privately. Do not reissue the schema to reset a password.
- **Existing .env**. Edit the saved file locally, then run `npm run doctor`. Setup leaves existing files untouched. Use a dedicated app account and keep administrator credentials out of the project.
- **Remote database**. Configure a matching server hostname and DB_SSL_CA. The local app account script is for a server on the same computer. Arrange an authorised restricted login on the remote service separately.

## Official documentation

- [Creating a MySQL Workbench connection](https://dev.mysql.com/doc/workbench/en/wb-getting-started-tutorial-create-connection.html)
- [SQL editor toolbar](https://dev.mysql.com/doc/workbench/en/wb-sql-editor-toolbar.html)
- [Generating a model from a live database](https://dev.mysql.com/doc/workbench/en/wb-reverse-engineer-live.html)
- [MySQL account authentication and server public keys](https://dev.mysql.com/doc/refman/8.0/en/caching-sha2-pluggable-authentication.html)
- [MySQL2 TLS options](https://sidorares.github.io/node-mysql2/docs/documentation/ssl)
