-- Runs once when the MySQL volume is first created. The image already creates the
-- `rental` user and the `rental_management` database; this lets the same user run
-- the backend test suite, which drops and recreates `rental_test`.
GRANT ALL PRIVILEGES ON `rental_test`.* TO 'rental'@'%';
