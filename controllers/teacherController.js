const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");

const subjectCtrl = require("./teacher/subjectController");
const chapterCtrl = require("./teacher/chapterController");
const questionCtrl = require("./teacher/questionController");
const User = require("../models/User");
const Subject = require("../models/Subject");
const Question = require("../models/Question");
const Exam = require("../models/Exam");
const ExamSet = require("../models/ExamSet");
const Session = require("../models/Session");
const ProctorAssignment = require("../models/ProctorAssignment");
const pool = require("../db");
const SECRET = process.env.JWT_SECRET || "secret123";

async function registerTeacher(req, res) {
  const { full_name, email, password } = req.body;
  if (!full_name || !email || !password) {
    return res.status(400).json({ message: "Thiếu thông tin" });
  }
  try {
    const existing = await User.findByEmail(email);
    if (existing)
      return res.status(400).json({ message: "Email đã được sử dụng" });
    const password_hash = await bcrypt.hash(password, 10);
    const user = await User.createTeacherPending({
      full_name,
      email,
      password_hash,
    });
    const token = jwt.sign(
      { id: user.id, role: user.role, status: user.status },
      SECRET,
      { expiresIn: "2h" }
    );
    res.status(201).json({ message: "Đăng ký thành công", token, user });
  } catch (err) {
    console.error("Lỗi đăng ký giáo viên:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function loginTeacher(req, res) {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: "Thiếu thông tin đăng nhập" });
  }
  try {
    const user = await User.findByEmail(email);
    if (!user || user.role !== "teacher") {
      return res
        .status(401)
        .json({ message: "Email hoặc mật khẩu không đúng" });
    }
    const bcrypt = require("bcrypt");
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res
        .status(401)
        .json({ message: "Email hoặc mật khẩu không đúng" });
    }
    const token = jwt.sign(
      { id: user.id, role: user.role, status: user.status },
      SECRET,
      { expiresIn: "2h" }
    );
    res.json({
      message: "Đăng nhập thành công",
      token,
      user: {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        role: user.role,
        status: user.status,
      },
    });
  } catch (err) {
    console.error("Lỗi đăng nhập giáo viên:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

// Exams
async function listExams(req, res) {
  try {
    const exams = await Exam.listExamsByTeacher(req.user.id);
    res.status(200).json(exams);
  } catch (err) {
    console.error("Lỗi lấy đề thi:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function createExam(req, res) {
  const { subject_id, title, duration, question_ids, questions } = req.body;

  if (!subject_id || !title || !duration) {
    return res.status(400).json({ message: "Thiếu thông tin đề thi" });
  }

  try {
    const exam = await Exam.createExam({
      subject_id,
      title,
      duration,
      teacher_id: req.user.id,
    });

    let questionIds = [];

    // Nếu có danh sách câu hỏi từ preview
    if (questions && questions.length > 0) {
      questionIds = questions.map((q) => q.id);
    }
    // Nếu có danh sách ID câu hỏi
    else if (question_ids && question_ids.length > 0) {
      questionIds = question_ids;
    }
    // Nếu không có câu hỏi cụ thể, lấy tất cả câu hỏi từ môn học
    else {
      const subjectQuestions = await Question.listQuestionsBySubject(
        subject_id
      );
      if (subjectQuestions.length > 0) {
        questionIds = subjectQuestions.map((q) => q.id);
      }
    }

    // Tạo bộ đề nếu có câu hỏi
    if (questionIds.length > 0) {
      await Exam.assignQuestionsToExam(exam.id, questionIds);
    }

    res.status(201).json({
      ...exam,
      questions_assigned: questionIds.length,
      has_questions: questionIds.length > 0,
    });
  } catch (err) {
    console.error("Lỗi tạo đề thi:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function generateExamPreview(req, res) {
  const { subject_id, total_questions, time_limit, chapter_distribution } =
    req.body;

  if (!subject_id || !total_questions || !chapter_distribution) {
    return res.status(400).json({ message: "Thiếu thông tin cấu hình đề thi" });
  }

  try {
    const previewQuestions = await Exam.generateExamPreview({
      subject_id,
      total_questions,
      chapter_distribution,
      teacher_id: req.user.id,
    });

    res.status(200).json(previewQuestions);
  } catch (err) {
    console.error("Lỗi sinh preview đề thi:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function getExamById(req, res) {
  const { id } = req.params;
  try {
    const exam = await Exam.getExamById(id, req.user.id);
    if (!exam) {
      return res.status(404).json({ message: "Không tìm thấy đề thi" });
    }
    res.status(200).json(exam);
  } catch (err) {
    console.error("Lỗi lấy đề thi:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function updateExam(req, res) {
  const { id } = req.params;
  const { title, duration, question_ids } = req.body;

  try {
    const updated = await Exam.updateExam({
      exam_id: id,
      teacher_id: req.user.id,
      title,
      duration,
    });
    if (!updated) {
      return res.status(404).json({ message: "Không tìm thấy đề thi" });
    }

    if (question_ids && question_ids.length > 0) {
      await Exam.assignQuestionsToExam(id, question_ids);
    }

    res.status(200).json(updated);
  } catch (err) {
    console.error("Lỗi cập nhật đề thi:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function deleteExam(req, res) {
  const { id } = req.params;
  try {
    // Kiểm tra xem đề thi có thuộc về giáo viên này không
    const exam = await Exam.getExamById(id, req.user.id);
    if (!exam) {
      return res.status(404).json({ message: "Không tìm thấy đề thi" });
    }

    // Kiểm tra xem có ca thi nào đang sử dụng đề thi này không
    const sessionsCheck = await pool.query(
      "SELECT COUNT(*) as count FROM exam_sessions WHERE exam_id = $1",
      [id]
    );

    if (sessionsCheck.rows[0].count > 0) {
      return res.status(409).json({
        message: "Không thể xóa đề thi đang được sử dụng trong ca thi",
      });
    }

    // Kiểm tra xem có sinh viên nào đã làm bài với exam_sets của đề thi này không
    const attemptsCheck = await pool.query(
      `SELECT COUNT(*) as count 
       FROM attempts a 
       JOIN exam_sets es ON a.exam_set_id = es.id 
       WHERE es.exam_id = $1`,
      [id]
    );

    if (attemptsCheck.rows[0].count > 0) {
      return res
        .status(409)
        .json({ message: "Không thể xóa đề thi đã có sinh viên làm bài" });
    }

    const deleted = await Exam.deleteExam(id, req.user.id);
    if (!deleted) {
      return res.status(404).json({ message: "Không tìm thấy đề thi" });
    }
    res.status(204).send();
  } catch (err) {
    console.error("Lỗi xóa đề thi:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

// Sessions
async function listSessions(req, res) {
  try {
    const sessions = await Session.listSessionsByTeacher(req.user.id);
    res.status(200).json(sessions);
  } catch (err) {
    console.error("Lỗi lấy ca thi:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function createSession(req, res) {
  const { exam_id, start_at, end_at, access_code } = req.body;

  if (!exam_id || !start_at || !end_at) {
    return res
      .status(400)
      .json({ message: "Thiếu thông tin bắt buộc: exam_id, start_at, end_at" });
  }

  // Tạo mã truy cập ngẫu nhiên nếu không có
  const finalAccessCode =
    access_code && access_code.trim()
      ? access_code.trim()
      : Math.random().toString(36).substring(2, 8).toUpperCase();

  try {
    const session = await Session.createSession({
      exam_id,
      start_at,
      end_at,
      access_code: finalAccessCode,
      teacher_id: req.user.id,
    });

    if (!session) {
      return res.status(404).json({
        message: "Không tìm thấy đề thi hoặc không có quyền truy cập",
      });
    }

    res.status(201).json(session);
  } catch (err) {
    console.error("Lỗi tạo ca thi:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function updateSession(req, res) {
  const { id } = req.params;
  const { exam_id, start_at, end_at, access_code } = req.body;

  if (!exam_id || !start_at || !end_at) {
    return res
      .status(400)
      .json({ message: "Thiếu thông tin bắt buộc: exam_id, start_at, end_at" });
  }

  try {
    const updated = await Session.updateSession({
      session_id: id,
      teacher_id: req.user.id,
      exam_id,
      start_at,
      end_at,
      access_code,
    });

    if (!updated) {
      return res.status(404).json({
        message: "Không tìm thấy ca thi hoặc không có quyền truy cập",
      });
    }

    res.status(200).json(updated);
  } catch (err) {
    console.error("Lỗi cập nhật ca thi:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function deleteSession(req, res) {
  const { id } = req.params;

  try {
    // Kiểm tra xem ca thi có đang diễn ra không
    const session = await Session.getSessionById(id, req.user.id);
    if (!session) {
      return res.status(404).json({
        message: "Không tìm thấy ca thi hoặc không có quyền truy cập",
      });
    }

    const now = new Date();
    const startTime = new Date(session.start_at);
    const endTime = new Date(session.end_at);

    if (now >= startTime && now <= endTime) {
      return res
        .status(409)
        .json({ message: "Không thể xóa ca thi đang diễn ra" });
    }

    // Kiểm tra xem có thí sinh nào đã tham gia không
    const attemptsCheck = await pool.query(
      "SELECT COUNT(*) as count FROM attempts WHERE session_id = $1",
      [id]
    );

    if (attemptsCheck.rows[0].count > 0) {
      return res
        .status(409)
        .json({ message: "Không thể xóa ca thi đã có thí sinh tham gia" });
    }

    const deleted = await Session.deleteSession(id, req.user.id);
    res.status(204).send();
  } catch (err) {
    console.error("Lỗi xóa ca thi:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function getSessionById(req, res) {
  const { id } = req.params;

  try {
    const session = await Session.getSessionById(id, req.user.id);

    if (!session) {
      return res.status(404).json({
        message: "Không tìm thấy ca thi hoặc không có quyền truy cập",
      });
    }

    res.status(200).json(session);
  } catch (err) {
    console.error("Lỗi lấy chi tiết ca thi:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function getSessionProctor(req, res) {
  const { id } = req.params;

  try {
    // Kiểm tra quyền truy cập session
    const session = await Session.getSessionById(id, req.user.id);
    if (!session) {
      return res.status(404).json({
        message: "Không tìm thấy ca thi hoặc không có quyền truy cập",
      });
    }

    const proctor = await Session.getSessionProctor(id);
    res.status(200).json(proctor);
  } catch (err) {
    console.error("Lỗi lấy thông tin giám thị:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function cancelSession(req, res) {
  const { id } = req.params;

  try {
    const cancelled = await Session.cancelSession(id, req.user.id);

    if (!cancelled) {
      return res.status(404).json({
        message: "Không tìm thấy ca thi hoặc không có quyền truy cập",
      });
    }

    res
      .status(200)
      .json({ message: "Hủy ca thi thành công", session: cancelled });
  } catch (err) {
    console.error("Lỗi hủy ca thi:", err.message);
    if (err.message.includes("đang diễn ra")) {
      res.status(409).json({ message: err.message });
    } else {
      res.status(500).json({ message: "Lỗi server" });
    }
  }
}

async function updateSessionStatuses(req, res) {
  try {
    const result = await Session.updateSessionStatuses();
    res.status(200).json({ message: "Cập nhật status thành công", ...result });
  } catch (err) {
    console.error("Lỗi cập nhật status:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function getSessionStats(req, res) {
  const { id } = req.params;
  try {
    const results = await Session.getSessionResults(id, req.user.id);
    if (!results || results.attempts.length === 0) {
      return res.status(404).json({
        message: "Không tìm thấy ca thi hoặc chưa có sinh viên làm bài",
      });
    }
    res.status(200).json(results);
  } catch (err) {
    console.error("Lỗi lấy kết quả ca thi:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

// các endpoint đặc biệt trước đây viết thẳng trong routes
async function saveExamSetChapterDistribution(req, res) {
  const { examSetId } = req.params;
  const { distribution } = req.body; // [{chapter_id, num_questions}]
  if (!Array.isArray(distribution) || distribution.length === 0) {
    return res.status(400).json({ message: "Thiếu dữ liệu phân bổ chương" });
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      "DELETE FROM exam_chapter_distribution WHERE exam_set_id = $1",
      [examSetId]
    );
    for (const item of distribution) {
      if (!item.chapter_id || !item.num_questions || item.num_questions <= 0) {
        await client.query("ROLLBACK");
        return res.status(400).json({ message: "Dữ liệu không hợp lệ" });
      }
      await client.query(
        `INSERT INTO exam_chapter_distribution (exam_set_id, chapter_id, num_questions) VALUES ($1, $2, $3)`,
        [examSetId, item.chapter_id, item.num_questions]
      );
    }
    await client.query("COMMIT");
    res.json({ message: "Lưu phân bổ chương thành công" });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Lỗi lưu phân bổ chương:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  } finally {
    client.release();
  }
}

async function shuffleExam(req, res) {
  const { subject_id, title, duration, num_questions, chapter_distribution } =
    req.body;
  if (
    !subject_id ||
    !title ||
    !duration ||
    !num_questions ||
    !chapter_distribution
  ) {
    return res.status(400).json({ message: "Thiếu thông tin đề thi" });
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const examResult = await client.query(
      "INSERT INTO exams (subject_id, title, duration) VALUES ($1, $2, $3) RETURNING *",
      [subject_id, title, duration]
    );
    const examId = examResult.rows[0].id;
    const examSetResult = await client.query(
      "INSERT INTO exam_sets (exam_id, title) VALUES ($1, $2) RETURNING *",
      [examId, title]
    );
    const examSetId = examSetResult.rows[0].id;
    const selectedQuestions = [];
    for (const dist of chapter_distribution) {
      const questionsResult = await client.query(
        `SELECT q.id FROM questions q 
         WHERE q.subject_id = $1 AND q.chapter_id = $2 
         ORDER BY RANDOM() LIMIT $3`,
        [subject_id, dist.chapter_id, dist.num_questions]
      );
      selectedQuestions.push(...questionsResult.rows.map((q) => q.id));
    }
    for (let i = 0; i < selectedQuestions.length; i++) {
      await client.query(
        "INSERT INTO exam_set_questions (exam_set_id, question_id, order_index) VALUES ($1, $2, $3)",
        [examSetId, selectedQuestions[i], i + 1]
      );
    }
    await client.query("COMMIT");
    res
      .status(201)
      .json({ exam: examResult.rows[0], exam_set: examSetResult.rows[0] });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Lỗi tạo đề thi trộn:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  } finally {
    client.release();
  }
}

async function listAvailableProctors(req, res) {
  try {
    const result = await pool.query(
      "SELECT id, full_name, email FROM users WHERE role IN ('teacher', 'proctor') ORDER BY full_name"
    );
    res.json({ proctors: result.rows });
  } catch (err) {
    console.error("Lỗi lấy danh sách giám thị:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function listExamSessions(req, res) {
  try {
    const result = await pool.query(
      `SELECT se.*, e.title AS exam_title, s.name AS subject_name
       FROM exam_sessions se
       JOIN exams e ON se.exam_id = e.id
       JOIN subjects s ON e.subject_id = s.id
       WHERE s.teacher_id = $1
       ORDER BY se.id DESC`,
      [req.user.id]
    );
    res.json({ sessions: result.rows });
  } catch (err) {
    console.error("Lỗi lấy danh sách ca thi:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function listAttemptsDebug(req, res) {
  try {
    const result = await pool.query(
      `SELECT a.*, u.full_name, e.title as exam_title
       FROM attempts a
       JOIN users u ON a.student_id = u.id
       JOIN exam_sessions se ON a.session_id = se.id
       JOIN exams e ON se.exam_id = e.id
       JOIN subjects s ON e.subject_id = s.id
       WHERE s.teacher_id = $1
       ORDER BY a.id DESC`,
      [req.user.id]
    );
    res.json({ attempts: result.rows });
  } catch (err) {
    console.error("Lỗi lấy attempts:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function getStudentAttemptInSession(req, res) {
  const { sessionId, studentId } = req.params;
  try {
    const result = await pool.query(
      `SELECT a.*, u.full_name, e.title as exam_title
       FROM attempts a
       JOIN users u ON a.student_id = u.id
       JOIN exam_sessions se ON a.session_id = se.id
       JOIN exams e ON se.exam_id = e.id
       JOIN subjects s ON e.subject_id = s.id
       WHERE a.session_id = $1 AND a.student_id = $2 AND s.teacher_id = $3`,
      [sessionId, studentId, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Không tìm thấy bài làm" });
    }
    res.json({ attempt: result.rows[0] });
  } catch (err) {
    console.error("Lỗi lấy chi tiết bài làm:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function getAvailableProctors(req, res) {
  try {
    const proctors = await User.getAvailableProctors();
    res.status(200).json(proctors);
  } catch (err) {
    console.error("Lỗi lấy danh sách giám thị:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function assignProctorsToSession(req, res) {
  const { sessionId } = req.params;
  const { proctorIds } = req.body;

  if (!Array.isArray(proctorIds)) {
    return res.status(400).json({ message: "Danh sách giám thị không hợp lệ" });
  }

  let client;
  try {
    client = await pool.connect();
    try {
      await client.query("BEGIN");

      // Xóa phân công cũ
      await client.query(
        "DELETE FROM proctor_assignments WHERE session_id = $1",
        [sessionId]
      );

      // Thêm phân công mới
      for (const proctorId of proctorIds) {
        await client.query(
          "INSERT INTO proctor_assignments (session_id, proctor_id) VALUES ($1, $2)",
          [sessionId, proctorId]
        );
      }

      await client.query("COMMIT");
      return res.status(200).json({ message: "Phân công giám thị thành công" });
    } catch (txErr) {
      if (client) {
        try {
          await client.query("ROLLBACK");
        } catch (rbErr) {
          console.error("Lỗi ROLLBACK:", rbErr.message);
        }
      }
      throw txErr;
    }
  } catch (err) {
    console.error("Lỗi phân công giám thị:", err.message);
    return res.status(500).json({ message: "Lỗi server" });
  } finally {
    if (client) client.release();
  }
}

async function assignSingleProctor(req, res) {
  const { session_id, proctor_id } = req.body;

  if (!session_id || !proctor_id) {
    return res
      .status(400)
      .json({ message: "Thiếu thông tin session_id hoặc proctor_id" });
  }

  try {
    // Kiểm tra session có thuộc về teacher này không
    const sessionCheck = await ProctorAssignment.checkSessionOwnership(
      session_id,
      req.user.id
    );
    if (!sessionCheck) {
      return res.status(403).json({
        message: "Bạn không có quyền phân công giám thị cho ca thi này",
      });
    }

    // Kiểm tra proctor có tồn tại và có quyền làm giám thị không
    const proctor = await User.getProctorById(proctor_id);
    if (!proctor) {
      return res.status(404).json({
        message: "Không tìm thấy giám thị hoặc giám thị không có quyền",
      });
    }

    // Kiểm tra proctor có bận ca thi nào khác trong cùng thời gian không
    const conflicts = await User.checkProctorConflict(proctor_id, session_id);
    if (conflicts.length > 0) {
      return res.status(400).json({
        message: "Giám thị đã được phân công ca thi khác trong cùng thời gian",
        conflict: conflicts[0],
      });
    }

    // Cập nhật proctor cho session
    const session = await ProctorAssignment.assignProctorToSession(
      session_id,
      proctor_id
    );

    res.json({
      message: "Phân công giám thị thành công",
      session,
      proctor,
    });
  } catch (err) {
    console.error("Lỗi phân công giám thị:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function getExamSets(req, res) {
  const { examId } = req.params;

  try {
    const examSets = await ExamSet.getExamSetsByExam(examId);
    res.status(200).json(examSets);
  } catch (err) {
    console.error("Lỗi lấy danh sách bộ đề:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function shuffleExam(req, res) {
  const { examId } = req.params;
  const { count } = req.body;

  // Validate input
  if (!count || count < 1 || count > 20) {
    return res.status(400).json({ message: "Số lượng bộ đề phải từ 1 đến 20" });
  }

  try {
    // Lấy thông tin đề thi
    const exam = await Exam.getExamById(examId, req.user.id);
    if (!exam) {
      return res.status(404).json({ message: "Không tìm thấy đề thi" });
    }

    // Kiểm tra xem có bộ đề gốc chưa
    const hasOriginalSet = await ExamSet.checkOriginalExamSetExists(examId);
    if (!hasOriginalSet) {
      return res.status(400).json({
        message:
          "Đề thi chưa có câu hỏi. Vui lòng tạo đề thi với câu hỏi trước.",
      });
    }

    // Lấy câu hỏi từ bộ đề gốc
    const originalQuestions = await ExamSet.getOriginalExamSetQuestions(examId);
    if (originalQuestions.length === 0) {
      return res.status(400).json({ message: "Đề thi chưa có câu hỏi" });
    }

    // Tạo các bộ đề mới
    await ExamSet.createShuffledExamSets(examId, count, originalQuestions);

    res.status(200).json({ message: `Đã tạo ${count} bộ đề thi thành công` });
  } catch (err) {
    console.error("Lỗi trộn đề thi:", err.message);
    res.status(500).json({ message: "Lỗi server: " + err.message });
  }
}

async function getExamSetQuestions(req, res) {
  const { examSetId } = req.params;

  try {
    const questions = await ExamSet.getExamSetQuestions(examSetId);

    // Tổ chức lại dữ liệu để nhóm câu trả lời theo câu hỏi
    const questionsWithAnswers = questions.reduce((acc, row) => {
      const questionId = row.id;
      if (!acc[questionId]) {
        acc[questionId] = {
          id: row.id,
          content: row.content,
          chapter_name: row.chapter_name,
          chapter_number: row.chapter_number,
          order_index: row.order_index, // Thêm order_index
          answers: [],
        };
      }

      if (row.label) {
        acc[questionId].answers.push({
          label: row.label,
          content: row.answer_content,
          is_correct: row.is_correct,
        });
      }

      return acc;
    }, {});

    // Chuyển đổi object thành mảng và sắp xếp theo order_index
    const result = Object.values(questionsWithAnswers).sort(
      (a, b) => a.order_index - b.order_index
    );

    res.status(200).json(result);
  } catch (err) {
    console.error("Lỗi lấy câu hỏi bộ đề:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function deleteExamSet(req, res) {
  const { examSetId } = req.params;

  try {
    const deleted = await ExamSet.deleteExamSet(examSetId);
    if (!deleted) {
      return res.status(404).json({ message: "Không tìm thấy bộ đề" });
    }
    res.status(200).json({ message: "Xóa bộ đề thành công" });
  } catch (err) {
    console.error("Lỗi xóa bộ đề:", err.message);
    if (err.message.includes("sinh viên làm bài")) {
      res.status(409).json({ message: err.message });
    } else {
      res.status(500).json({ message: "Lỗi server" });
    }
  }
}

// Lưu bộ đề do giáo viên tự tạo
async function saveExamSet(req, res) {
  const { examId } = req.params;
  const { questions } = req.body; // mảng các câu hỏi
  const teacherId = req.user.id;

  try {
    // Kiểm tra quyền truy cập đề thi
    const exam = await pool.query(
      `
      SELECT e.* FROM exams e 
      JOIN subjects s ON e.subject_id = s.id 
      WHERE e.id = $1 AND s.teacher_id = $2
    `,
      [examId, teacherId]
    );

    if (exam.rows.length === 0) {
      return res
        .status(404)
        .json({ message: "Không tìm thấy đề thi hoặc không có quyền" });
    }

    if (!questions || !Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ message: "Cần ít nhất 1 câu hỏi" });
    }

    await pool.query("BEGIN");

    try {
      // 1. Tạo mới exam_set
      const examSetResult = await pool.query(
        `
        INSERT INTO exam_sets (exam_id, code) 
        VALUES ($1, 1) 
        RETURNING *
      `,
        [examId]
      );

      const examSetId = examSetResult.rows[0].id;

      let savedQuestionCount = 0;
      // 2. Process each question
      for (let i = 0; i < questions.length; i++) {
        const q = questions[i];
        if (!q.question_text || !q.choices || q.choices.length < 2) {
          continue;
        }
        // Insert question
        const questionResult = await pool.query(
          `
          INSERT INTO questions (subject_id, content) 
          VALUES ($1, $2) 
          RETURNING *
        `,
          [exam.rows[0].subject_id, q.question_text]
        );
        const questionId = questionResult.rows[0].id;
        // Insert answers
        for (const choice of q.choices) {
          if (choice.label && choice.content) {
            await pool.query(
              `
              INSERT INTO answers (question_id, label, content, is_correct) 
              VALUES ($1, $2, $3, $4)
            `,
              [
                questionId,
                choice.label,
                choice.content,
                choice.is_correct || false,
              ]
            );
          }
        }
        // Link question to exam_set
        await pool.query(
          `
          INSERT INTO exam_set_questions (exam_set_id, question_id, order_index) 
          VALUES ($1, $2, $3)
        `,
          [examSetId, questionId, i + 1]
        );
        savedQuestionCount++;
      }

      // Commit transaction
      await pool.query("COMMIT");

      // ...existing code...

      res.json({
        message: `Đã lưu bộ đề thành công với ${savedQuestionCount} câu hỏi`,
        exam_set_id: examSetId,
        questions_saved: savedQuestionCount,
      });
    } catch (error) {
      await pool.query("ROLLBACK");
      throw error;
    }
  } catch (err) {
    console.error("Lỗi lưu bộ đề:", err.message);
    res.status(500).json({ message: "Lỗi server khi lưu bộ đề" });
  }
}

// API lấy tất cả kết quả thi của giáo viên
async function getAllResults(req, res) {
  try {
    const teacherId = req.user.id;

    const result = await pool.query(
      `SELECT 
         a.id as attempt_id,
         u.id as student_id,
         u.full_name as student_name,
         u.email as student_email,
         a.status,
         a.score,
         a.started_at,
         a.submitted_at,
         e.title as exam_title,
         s.name as subject_name,
         se.id as session_id,
         se.access_code,
         se.start_at,
         se.end_at,
         se.status as session_status
       FROM attempts a
       JOIN users u ON a.student_id = u.id
       JOIN exam_sessions se ON a.session_id = se.id
       JOIN exams e ON se.exam_id = e.id  
       JOIN subjects s ON e.subject_id = s.id
       WHERE s.teacher_id = $1
       ORDER BY a.submitted_at DESC, e.title, u.full_name`,
      [teacherId]
    );

    // Nhóm theo ca thi (session)
    const groupedResults = {};
    result.rows.forEach((row) => {
      const sessionKey = row.session_id;
      if (!groupedResults[sessionKey]) {
        groupedResults[sessionKey] = {
          session_id: row.session_id,
          exam_title: row.exam_title,
          subject_name: row.subject_name,
          access_code: row.access_code,
          start_at: row.start_at,
          end_at: row.end_at,
          status: row.session_status,
          total_students: 0,
          avg_score: 0,
          attempts: [],
        };
      }
      groupedResults[sessionKey].attempts.push({
        attempt_id: row.attempt_id,
        student_id: row.student_id,
        student_name: row.student_name,
        student_email: row.student_email,
        status: row.status,
        score: row.score,
        started_at: row.started_at,
        submitted_at: row.submitted_at,
      });
    });

    // Tính thống kê cho từng session
    Object.values(groupedResults).forEach((session) => {
      session.total_students = session.attempts.length;
      const scores = session.attempts
        .filter((a) => a.score !== null)
        .map((a) => a.score);
      session.avg_score =
        scores.length > 0
          ? scores.reduce((sum, score) => sum + score, 0) / scores.length
          : 0;
    });

    const results = Object.values(groupedResults);

    res.status(200).json(results);
  } catch (err) {
    console.error("Lỗi lấy tất cả kết quả thi:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

// API lấy chi tiết bài làm của sinh viên
async function getStudentExamDetail(req, res) {
  try {
    const { sessionId, studentId } = req.params;
    const teacherId = req.user.id;

    console.log(
      `GET /exam-sessions/${sessionId}/student/${studentId} - Teacher: ${teacherId}`
    );

    // Kiểm tra quyền truy cập
    const sessionCheck = await pool.query(
      `
      SELECT se.id, e.title as exam_title, s.name as subject_name
      FROM exam_sessions se
      JOIN exams e ON se.exam_id = e.id
      JOIN subjects s ON e.subject_id = s.id
      WHERE se.id = $1 AND s.teacher_id = $2
    `,
      [sessionId, teacherId]
    );

    if (sessionCheck.rows.length === 0) {
      return res
        .status(403)
        .json({ message: "Không có quyền truy cập ca thi này" });
    }

    // Lấy thông tin attempt
    const attemptResult = await pool.query(
      `
      SELECT a.*, u.full_name as student_name, u.email as student_email
      FROM attempts a
      JOIN users u ON a.student_id = u.id
      WHERE a.session_id = $1 AND a.student_id = $2
    `,
      [sessionId, studentId]
    );

    if (attemptResult.rows.length === 0) {
      return res
        .status(404)
        .json({ message: "Không tìm thấy bài làm của sinh viên này" });
    }

    const attempt = attemptResult.rows[0];

    // Lấy chi tiết câu trả lời
    const answersResult = await pool.query(
      `
      SELECT 
        ar.question_id,
        ar.selected_answer,
        ar.is_correct,
        q.content as question_text,
        q.correct_answer,
        a.content as choice_content,
        a.label as choice_label,
        a.is_correct as choice_is_correct
      FROM attempt_responses ar
      JOIN questions q ON ar.question_id = q.id
      LEFT JOIN answers a ON q.id = a.question_id
      WHERE ar.attempt_id = $1
      ORDER BY ar.question_id, a.label
    `,
      [attempt.id]
    );

    // Nhóm theo câu hỏi
    const questionsMap = {};
    answersResult.rows.forEach((row) => {
      if (!questionsMap[row.question_id]) {
        questionsMap[row.question_id] = {
          question_id: row.question_id,
          question_text: row.question_text,
          correct_answer: row.correct_answer,
          selected_answer: row.selected_answer,
          is_correct: row.is_correct,
          choices: [],
        };
      }

      if (row.choice_label) {
        questionsMap[row.question_id].choices.push({
          label: row.choice_label,
          content: row.choice_content,
          is_correct: row.choice_is_correct,
        });
      }
    });

    const questions = Object.values(questionsMap);

    res.status(200).json({
      session: sessionCheck.rows[0],
      attempt: {
        id: attempt.id,
        student_name: attempt.student_name,
        student_email: attempt.student_email,
        started_at: attempt.started_at,
        submitted_at: attempt.submitted_at,
        status: attempt.status,
        score: attempt.score,
      },
      questions: questions,
      total_questions: questions.length,
      correct_answers: questions.filter((q) => q.is_correct).length,
    });
  } catch (err) {
    console.error("Lỗi lấy chi tiết bài làm:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

module.exports = {
  registerTeacher,
  loginTeacher,
  // Subjects
  listSubjects: subjectCtrl.listSubjects,
  createSubject: subjectCtrl.createSubject,
  updateSubjectById: subjectCtrl.updateSubjectById,
  deleteSubjectById: subjectCtrl.deleteSubjectById,
  // Chapters
  listChaptersBySubject: chapterCtrl.listChaptersBySubjectId,
  createChapterForSubject: chapterCtrl.createChapterForSubject,
  updateChapterById: chapterCtrl.updateChapterById,
  deleteChapterById: chapterCtrl.deleteChapterById,
  // Questions
  createQuestion: questionCtrl.createQuestion,
  listQuestions: questionCtrl.listQuestions,
  getQuestionsBySubject: questionCtrl.getQuestionsBySubject,
  getQuestionsByChapter: questionCtrl.getQuestionsByChapter,
  updateQuestion: questionCtrl.updateQuestion,
  deleteQuestion: questionCtrl.deleteQuestion,
  getQuestionStats: questionCtrl.getQuestionStats,
  listExams,
  createExam,
  generateExamPreview,
  getExamById,
  updateExam,
  deleteExam,
  listSessions,
  createSession,
  updateSession,
  deleteSession,
  getSessionById,
  getSessionProctor,
  cancelSession,
  updateSessionStatuses,
  getSessionStats,
  saveExamSetChapterDistribution,
  shuffleExam,
  listAvailableProctors,
  listExamSessions,
  listAttemptsDebug,
  getStudentAttemptInSession,
  getQuestionsByChapterForReplacement:
    questionCtrl.getQuestionsByChapterForReplacement,
  getAvailableProctors,
  assignProctorsToSession,
  assignSingleProctor,
  getExamSets,
  getExamSetQuestions,
  deleteExamSet,
  saveExamSet,
  getAllResults,
  getStudentExamDetail,
  importQuestionsFromExcel: questionCtrl.importQuestionsFromExcel,
};
