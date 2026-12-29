-- Open Explore sample planner in the running site. Keep it open while using these queries.
-- Only fictional sample data appears here. Repeat a query after ticking a task or taking a quiz.
USE edusync_lms;
SELECT student_name, task_count, finished_tasks, open_tasks, percent_complete
FROM v_student_progress WHERE entry_path='sample';

SELECT student_name, subject_name, task_title, priority, due_date, due_time, task_status
FROM v_task_list WHERE entry_path='sample' ORDER BY due_date,due_time;

SELECT u.name AS student, COALESCE(s.title,'General') AS subject_name,
       p.title AS study_session,p.study_date,p.start_time,p.duration AS minutes
FROM study_sessions p JOIN users u ON u.id=p.owner
LEFT JOIN subjects s ON s.id=p.subject AND s.owner=p.owner
WHERE u.path='sample' ORDER BY p.study_date,p.start_time;

SELECT student_name, quiz_title,score,total,percentage,attempted_on
FROM v_quiz_results WHERE entry_path='sample' ORDER BY attempted_on DESC;
