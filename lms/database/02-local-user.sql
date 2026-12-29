-- Optional. Run only on the local development server with a MySQL administrator.
-- MySQL returns the generated password in the result grid on the first run.
-- Keep it private and use it with npm run setup. The server keeps existing passwords.
CREATE USER IF NOT EXISTS 'edusync_app'@'localhost' IDENTIFIED BY RANDOM PASSWORD;
GRANT SELECT, INSERT, UPDATE, DELETE ON edusync_lms.* TO 'edusync_app'@'localhost';
SHOW GRANTS FOR 'edusync_app'@'localhost';

-- Copy the full cell from the final result grid for npm run setup.
-- This is the server public key for this MySQL instance, encoded on one line.
SELECT REPLACE(TO_BASE64(VARIABLE_VALUE),CHAR(10),'') AS edusync_server_key
FROM performance_schema.global_status
WHERE VARIABLE_NAME='Caching_sha2_password_rsa_public_key';
