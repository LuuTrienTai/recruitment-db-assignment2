-- =============================================================================
-- M4 — SC15b test/demo: prevent an Employer from having overlapping scheduled Interviews
-- Prerequisites:
--   1. The recruitment_db database has been created.
--   2. database/schema/01_schema.sql has been executed.
--   3. database/seeds/01_seed.sql has been executed.
--   4. database/triggers/m4_business_constraint.sql has been executed.
--
-- Execution instructions:
--   SECTION 0: inspect the data and trigger.
--   SECTION A: execute the entire block in a transaction; it ends with ROLLBACK.
--   SECTION B: run each INSERT/UPDATE statement marked EXPECT ERROR separately.
--            Each statement should return SQLSTATE 45000. Do not execute all of SECTION B at once.
--
-- Relevant Interview records in the seed data:
--   901: Employer 202, completed, 2026-11-12 09:00–10:00
--   902: Employer 201, scheduled, 2026-11-20 14:00–15:30
--   903: Employer 203, scheduled, 2026-11-19 10:00–11:00
--   904: Employer 204, scheduled, 2026-11-21 13:30–14:30
--   905: Employer 210, scheduled, 2026-11-23 09:30–10:15
--   906: Employer 209, cancelled, 2026-11-25 09:00–09:45
--
-- Applications 802, 803, and 805 exist in the seed data and are used as valid foreign-key references.
-- =============================================================================

USE recruitment_db;

-- =============================================================== SECTION 0
-- Verify the current database, table, and created trigger.


SELECT DATABASE() AS current_database;

SHOW TRIGGERS
WHERE `Table` = 'interview';

SELECT interview_id, application_id, conducting_employer_id,
       start_time, end_time, interview_status
FROM interview
ORDER BY interview_id;

-- =============================================================== SECTION A
-- Cases that MUST BE ACCEPTED.
-- All test data in this section is rolled back at the end.

START TRANSACTION;

-- A1. The same Employer (201), but the new interview starts exactly when Interview 902 ends.
--     15:30–16:00 immediately follows 14:00–15:30; there is no overlap, so the INSERT should succeed.
INSERT INTO interview
(interview_id, application_id, conducting_employer_id,
 start_time, end_time, interview_mode, venue_or_meeting_link,
 interview_status, feedback, round_type)
VALUES
(9901, 802, 201, '2026-11-20 15:30:00', '2026-11-20 16:00:00',
 'online', 'https://meet.example.test/m4-a1',
 'scheduled', NULL, 'technical');

-- A2. Employer 202 is allowed to have an interview at the same time as Employer 201.
--     Interview 902 for Employer 201 is scheduled from 14:00 to 15:30.
--     Employer 202 is allowed to have an interview from 14:30 to 15:00.
INSERT INTO interview
(interview_id, application_id, conducting_employer_id,
 start_time, end_time, interview_mode, venue_or_meeting_link,
 interview_status, feedback, round_type)
VALUES
(9902, 802, 202, '2026-11-20 14:30:00', '2026-11-20 15:00:00',
 'online', 'https://meet.example.test/m4-a2',
 'scheduled', NULL, 'technical');

-- A3. A completed Interview does not reserve a time slot.
--     Employer 202 has Interview 901 marked completed from 09:00 to 10:00 on November 12.
--     A scheduled interview in the same time slot should be accepted.
INSERT INTO interview
(interview_id, application_id, conducting_employer_id,
 start_time, end_time, interview_mode, venue_or_meeting_link,
 interview_status, feedback, round_type)
VALUES
(9903, 802, 202, '2026-11-12 09:00:00', '2026-11-12 10:00:00',
 'online', 'https://meet.example.test/m4-a3',
 'scheduled', NULL, 'technical');

-- A4. A cancelled Interview does not reserve a time slot.
--     Employer 209 has Interview 906 marked cancelled from 09:00 to 09:45 on November 25.
INSERT INTO interview
(interview_id, application_id, conducting_employer_id,
 start_time, end_time, interview_mode, venue_or_meeting_link,
 interview_status, feedback, round_type)
VALUES
(9904, 805, 209, '2026-11-25 09:00:00', '2026-11-25 09:45:00',
 'online', 'https://meet.example.test/m4-a4',
 'scheduled', NULL, 'technical');

-- A5. The UPDATE does not create a conflict: change Interview 9901 to 16:00–16:30.
UPDATE interview
SET start_time = '2026-11-20 16:00:00',
    end_time   = '2026-11-20 16:30:00'
WHERE interview_id = 9901;

-- A6. Update a record and change its status from scheduled.
--     Changing the status to cancelled must not be blocked by the trigger.
UPDATE interview
SET interview_status = 'cancelled'
WHERE interview_id = 9902;

-- Review the successful INSERT/UPDATE results before rolling back.
SELECT interview_id, conducting_employer_id,
       start_time, end_time, interview_status
FROM interview
WHERE interview_id BETWEEN 9901 AND 9904
ORDER BY interview_id;

-- Remove all test data from Section A; the seed data remains unchanged.
ROLLBACK;

-- =============================================================== SECTION B
-- Cases that MUST BE REJECTED with SQLSTATE 45000.
--
-- IMPORTANT:
--   Execute only ONE INSERT/UPDATE statement at a time.
--   Each statement below is independent and is expected to raise a trigger error.
--   To continue after a statement raises an error, select and execute the next statement.
-- ===============================================================

-- B1. INSERT an interview that overlaps with Interview 902:
--     Employer 201 already has an interview scheduled from 14:00 to 15:30 on November 20.
--     The 14:30–15:00 time slot overlaps; EXPECT ERROR.
INSERT INTO interview
(application_id, conducting_employer_id,
 start_time, end_time, interview_mode, venue_or_meeting_link,
 interview_status, feedback, round_type)
VALUES
(802, 201, '2026-11-20 14:30:00', '2026-11-20 15:00:00',
 'online', 'https://meet.example.test/m4-b1',
 'scheduled', NULL, 'technical');

-- B2. UPDATE an interview in a way that creates an overlap:
--     Step 1: execute the INSERT below separately to create a valid Interview 9905
--             for Employer 203 from 11:30 to 12:00 on November 19.
--     Step 2: execute the following UPDATE separately, changing the time to 10:30–10:45.
--             Interview 903 for Employer 203 is scheduled from 10:00 to 11:00,
--             so the UPDATE must be rejected.
--     B3. After testing, delete Interview 9905 if the INSERT in Step 1 succeeded.

-- B2 - Step 1: EXPECT SUCCESS (execute separately)
INSERT INTO interview
(interview_id, application_id, conducting_employer_id,
 start_time, end_time, interview_mode, venue_or_meeting_link,
 interview_status, feedback, round_type)
VALUES
(9905, 803, 203, '2026-11-19 11:30:00', '2026-11-19 12:00:00',
 'online', 'https://meet.example.test/m4-b2',
 'scheduled', NULL, 'technical');

-- B2 - Step 2: EXPECT ERROR (execute separately after Step 1 succeeds)
UPDATE interview
SET start_time = '2026-11-19 10:30:00',
    end_time   = '2026-11-19 10:45:00'
WHERE interview_id = 9905;

-- B3. Clean up test record 9905 after completing B2.
--     Execute separately; DELETE cannot create a scheduling conflict.
DELETE FROM interview
WHERE interview_id = 9905;

-- =============================================================== SECTION C
-- Verify the seed data again after testing.
-- No Interview with ID 9901–9905 should remain.
SELECT interview_id, conducting_employer_id,
       start_time, end_time, interview_status
FROM interview
ORDER BY interview_id;

SELECT COUNT(*) AS remaining_test_rows
FROM interview
WHERE interview_id BETWEEN 9901 AND 9905;
-- Expected result: 0
