const pool = require("../db");

async function createAttempt({ session_id, student_id }) {
  const result = await pool.query(
    `INSERT INTO attempts (session_id, student_id, status, started_at)
     VALUES ($1, $2, 'in_progress', NOW()) RETURNING *`,
    [session_id, student_id]
  );
  return result.rows[0];
}

async function getAttemptBySessionAndStudent(session_id, student_id) {
  const result = await pool.query(
    "SELECT * FROM attempts WHERE session_id = $1 AND student_id = $2",
    [session_id, student_id]
  );
  return result.rows[0] || null;
}

async function getAttemptById(attempt_id, student_id) {
  const result = await pool.query(
    `SELECT a.*, se.access_code, e.title AS exam_title, s.name AS subject_name
     FROM attempts a
     JOIN exam_sessions se ON a.session_id = se.id
     JOIN exams e ON se.exam_id = e.id
     JOIN subjects s ON e.subject_id = s.id
     WHERE a.id = $1 AND a.student_id = $2`,
    [attempt_id, student_id]
  );
  return result.rows[0] || null;
}

async function submitAttempt(attempt_id, student_id) {
  try {
    const checkResult = await pool.query(
      "SELECT id, status FROM attempts WHERE id = $1 AND student_id = $2",
      [attempt_id, student_id]
    );

    if (checkResult.rows.length === 0) return null;

    const attempt = checkResult.rows[0];
    if (attempt.status === "submitted") return attempt;

    const result = await pool.query(
      `UPDATE attempts 
       SET status = 'submitted', submitted_at = NOW()
       WHERE id = $1 AND student_id = $2 AND status = 'in_progress'
       RETURNING *`,
      [attempt_id, student_id]
    );

    return result.rows[0] || null;
  } catch (error) {
    console.error("Error in submitAttempt:", error.message);
    throw error;
  }
}

async function saveAnswer({
  attempt_id,
  question_id,
  chosen_choice,
  student_id,
}) {
  // Kiểm tra attempt thuộc về student
  const attemptCheck = await pool.query(
    "SELECT 1 FROM attempts WHERE id = $1 AND student_id = $2",
    [attempt_id, student_id]
  );

  if (attemptCheck.rows.length === 0) return null;

  // Chuyển ký tự (A/B/C/D) sang answer_id
  const answerResult = await pool.query(
    "SELECT id FROM answers WHERE question_id = $1 AND label = $2",
    [question_id, chosen_choice]
  );

  if (answerResult.rows.length === 0) return null;

  const answer_id = answerResult.rows[0].id;

  const result = await pool.query(
    `INSERT INTO attempt_answers (attempt_id, question_id, answer_id)
     VALUES ($1, $2, $3)
     ON CONFLICT (attempt_id, question_id)
     DO UPDATE SET answer_id = EXCLUDED.answer_id, updated_at = NOW()
     RETURNING *`,
    [attempt_id, question_id, answer_id]
  );

  return result.rows[0];
}

async function removeAnswer({ attempt_id, question_id, student_id }) {
  const result = await pool.query(
    `DELETE FROM attempt_answers 
     WHERE attempt_id = $1 AND question_id = $2
     AND attempt_id IN (SELECT id FROM attempts WHERE student_id = $3)
     RETURNING *`,
    [attempt_id, question_id, student_id]
  );
  return result.rows[0] || null;
}

async function getStudentHistory(student_id) {
  const result = await pool.query(
    `SELECT 
       a.id,
       a.score,
       a.status,
       a.started_at,
       a.submitted_at,
       e.title AS exam_title,
       s.name AS subject_name,
       se.access_code
     FROM attempts a
     JOIN exam_sessions se ON a.session_id = se.id
     JOIN exams e ON se.exam_id = e.id
     JOIN subjects s ON e.subject_id = s.id
     WHERE a.student_id = $1
     ORDER BY a.started_at DESC`,
    [student_id]
  );
  return result.rows;
}

async function getAttemptDetails(attempt_id, student_id) {
  const result = await pool.query(
    `SELECT 
       a.*,
       e.title AS exam_title,
       s.name AS subject_name,
       se.access_code,
       se.start_at,
       se.end_at,
       e.duration
     FROM attempts a
     JOIN exam_sessions se ON a.session_id = se.id
     JOIN exams e ON se.exam_id = e.id
     JOIN subjects s ON e.subject_id = s.id
     WHERE a.id = $1 AND a.student_id = $2`,
    [attempt_id, student_id]
  );
  return result.rows[0] || null;
}

async function getAttemptReview(attempt_id, student_id) {
  try {
    const attemptResult = await pool.query(
      `SELECT 
         a.*,
         e.title AS exam_title,
         s.name AS subject_name,
         se.access_code,
         se.start_at,
         se.end_at,
         e.duration
       FROM attempts a
       JOIN exam_sessions se ON a.session_id = se.id
       JOIN exams e ON se.exam_id = e.id
       JOIN subjects s ON e.subject_id = s.id
       WHERE a.id = $1 AND a.student_id = $2`,
      [attempt_id, student_id]
    );

    if (attemptResult.rows.length === 0) return null;
    const attempt = attemptResult.rows[0];

    // Lấy đầy đủ danh sách câu hỏi theo bộ đề mặc định (code = 1) của exam và kèm correctChoices/chosen
    const questionsResult = await pool.query(
      `SELECT 
         q.id,
         q.content AS text,
         json_agg(
           json_build_object(
             'id', ans.id,
             'label', ans.label,
             'content', ans.content,
             'is_correct', ans.is_correct
           ) ORDER BY ans.label
         ) AS answers,
         -- danh sách nhãn đáp án đúng
         ARRAY_REMOVE(ARRAY_AGG(CASE WHEN ans.is_correct THEN ans.label END ORDER BY ans.label), NULL) AS correct_choices,
         -- nhãn đáp án sinh viên đã chọn (nếu hỗ trợ multi-select thì sẽ trả về chuỗi 'A, C')
         COALESCE(
           (SELECT string_agg(sa.label, ', ' ORDER BY sa.label)
            FROM attempt_answers aa
            JOIN answers sa ON aa.answer_id = sa.id
            WHERE aa.attempt_id = $1 AND aa.question_id = q.id),
           NULL
         ) AS chosen,
         esq.order_index
       FROM attempts a
       JOIN exam_sessions es ON a.session_id = es.id
       JOIN exam_sets esets ON esets.exam_id = es.exam_id AND esets.code = 1
       JOIN exam_set_questions esq ON esq.exam_set_id = esets.id
       JOIN questions q ON esq.question_id = q.id
       LEFT JOIN answers ans ON ans.question_id = q.id
       WHERE a.id = $1
       GROUP BY q.id, q.content, esq.order_index
       ORDER BY esq.order_index`,
      [attempt_id]
    );

    const questions = questionsResult.rows.map((row) => ({
      id: row.id,
      text: row.text,
      question_text: row.text, // giữ compatibility với FE
      answers: row.answers || [],
      correctChoices: row.correct_choices || [],
      chosen: row.chosen || null,
    }));

    return { ...attempt, questions };
  } catch (error) {
    console.error("Error in getAttemptReview:", error.message);
    throw error;
  }
}

async function reportIssue({
  attempt_id,
  question_id,
  issue_type,
  note,
  student_id,
}) {
  const attemptCheck = await pool.query(
    "SELECT 1 FROM attempts WHERE id = $1 AND student_id = $2",
    [attempt_id, student_id]
  );

  if (attemptCheck.rows.length === 0) {
    throw new Error("Bạn không có quyền báo cáo lỗi cho bài thi này");
  }

  const result = await pool.query(
    `INSERT INTO issue_reports (attempt_id, question_id, issue_type, note)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [attempt_id, question_id, issue_type, note]
  );

  return result.rows[0];
}

async function logViolation({ attempt_id, type, description, student_id }) {
  const attemptCheck = await pool.query(
    "SELECT 1 FROM attempts WHERE id = $1 AND student_id = $2",
    [attempt_id, student_id]
  );

  if (attemptCheck.rows.length === 0) {
    throw new Error("Bạn không có quyền ghi log cho bài thi này");
  }

  const result = await pool.query(
    `INSERT INTO exam_violation_logs (attempt_id, type, description)
     VALUES ($1, $2, $3) RETURNING *`,
    [attempt_id, type, description]
  );

  return result.rows[0];
}

async function getStudentNotifications(student_id) {
  const result = await pool.query(
    `SELECT 
       ir.id,
       ir.description,
       ir.created_at,
       e.title as exam_title,
       CASE 
         WHEN ir.description LIKE 'CẢNH BÁO:%' THEN 'warning'
         ELSE 'info'
       END as type
     FROM incident_reports ir
     JOIN exam_sessions es ON ir.session_id = es.id
     JOIN exams e ON es.exam_id = e.id
     WHERE ir.student_id = $1
     ORDER BY ir.created_at DESC
     LIMIT 10`,
    [student_id]
  );

  return result.rows;
}

module.exports = {
  createAttempt,
  getAttemptBySessionAndStudent,
  getAttemptById,
  submitAttempt,
  saveAnswer,
  removeAnswer,
  getStudentHistory,
  getAttemptDetails,
  getAttemptReview,
  reportIssue,
  logViolation,
  getStudentNotifications,
};
