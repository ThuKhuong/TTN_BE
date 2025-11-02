const XLSX = require("xlsx");
const pool = require("../../db");
const Question = require("../../models/Question");
const { upload, parseBool } = require("../helpers/teacherHelpers");

async function createQuestion(req, res) {
  const { subject_id, chapter_id, content, answers } = req.body;

  if (
    !subject_id ||
    !chapter_id ||
    !content ||
    !answers ||
    answers.length < 2
  ) {
    return res
      .status(400)
      .json({ message: "Thiếu dữ liệu câu hỏi hoặc đáp án" });
  }

  const hasCorrectAnswer = answers.some((answer) => answer.is_correct === true);
  if (!hasCorrectAnswer) {
    return res.status(400).json({ message: "Phải có ít nhất 1 đáp án đúng" });
  }

  try {
    const question = await Question.createQuestion({
      subject_id,
      chapter_id,
      content,
      answers,
      teacher_id: req.user.id,
    });
    res.status(201).json(question);
  } catch (err) {
    console.error("Lỗi thêm câu hỏi:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function listQuestions(req, res) {
  try {
    const questions = await Question.listQuestionsByTeacher(req.user.id);
    res.status(200).json(questions);
  } catch (err) {
    console.error("Lỗi lấy câu hỏi:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function getQuestionsBySubject(req, res) {
  const { subjectId } = req.params;
  try {
    const questions = await Question.getQuestionsBySubject(
      subjectId,
      req.user.id
    );
    res.status(200).json(questions);
  } catch (err) {
    console.error("Lỗi lấy câu hỏi theo môn:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function getQuestionsByChapter(req, res) {
  const { chapterId } = req.params;
  try {
    const questions = await Question.getQuestionsByChapter(
      chapterId,
      req.user.id
    );
    res.status(200).json(questions);
  } catch (err) {
    console.error("Lỗi lấy câu hỏi theo chương:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function getQuestionsByChapterForReplacement(req, res) {
  const { chapterId } = req.params;
  try {
    const questions = await Question.getQuestionsByChapter(
      chapterId,
      req.user.id
    );
    res.status(200).json(questions);
  } catch (err) {
    console.error("Lỗi lấy câu hỏi theo chương:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function updateQuestion(req, res) {
  const { id } = req.params;
  const { content, answers } = req.body;

  try {
    await Question.updateQuestion({
      question_id: id,
      teacher_id: req.user.id,
      content,
      answers,
    });
    res.status(200).json({ message: "Cập nhật câu hỏi thành công" });
  } catch (err) {
    console.error("Lỗi cập nhật câu hỏi:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function deleteQuestion(req, res) {
  const { id } = req.params;
  try {
    const deleted = await Question.deleteQuestion(id, req.user.id);
    if (!deleted) {
      return res.status(404).json({ message: "Không tìm thấy câu hỏi" });
    }
    res.status(204).send();
  } catch (err) {
    console.error("Lỗi xóa câu hỏi:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function getQuestionStats(req, res) {
  const { subjectId } = req.params;
  try {
    const stats = await Question.getQuestionStats(subjectId, req.user.id);
    res.status(200).json(stats);
  } catch (err) {
    console.error("Lỗi lấy thống kê câu hỏi:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

// POST /api/teacher/questions/import
// Upload field name: "file"
async function importQuestionsFromExcel(req, res) {
  try {
    if (!req.file) {
      return res
        .status(400)
        .json({ message: "Thiếu file Excel (field name: file)" });
    }

    // đọc sheet đầu tiên
    const wb = XLSX.read(req.file.buffer, { type: "buffer" });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(ws, {
      header: 1,
      raw: false,
      defval: "",
    });

    if (!rows || rows.length === 0) {
      return res.status(400).json({ message: "File Excel rỗng" });
    }

    let startIndex = 0;
    const firstCell = rows[0]?.[0]?.toString().trim().toLowerCase();
    if (["subject_id", "môn", "mon", "môn học"].includes(firstCell)) {
      startIndex = 1;
    }

    let imported = 0;

    for (let i = startIndex; i < rows.length; i++) {
      const r = rows[i];
      if (!r) continue;
      // đảm bảo 11 cột
      if (r.length < 11) continue;

      const subject_id = parseInt(r[0], 10);
      const chapter_id = parseInt(r[1], 10);
      const content = String(r[2] ?? "").trim();

      const A = String(r[3] ?? "").trim();
      const A_correct = parseBool(r[4]);
      const B = String(r[5] ?? "").trim();
      const B_correct = parseBool(r[6]);
      const C = String(r[7] ?? "").trim();
      const C_correct = parseBool(r[8]);
      const D = String(r[9] ?? "").trim();
      const D_correct = parseBool(r[10]);

      if (!subject_id || !chapter_id || !content) continue;

      try {
        // Chèn câu hỏi
        const qRes = await pool.query(
          `INSERT INTO questions (subject_id, chapter_id, content) VALUES ($1,$2,$3) RETURNING id`,
          [subject_id, chapter_id, content]
        );
        const questionId = qRes.rows[0].id;

        // Insert answers into 'answers' table (schema uses 'answers')
        const insertAns = `INSERT INTO answers (question_id, label, content, is_correct) VALUES ($1,$2,$3,$4)`;
        await pool.query(insertAns, [questionId, "A", A, A_correct]);
        await pool.query(insertAns, [questionId, "B", B, B_correct]);
        await pool.query(insertAns, [questionId, "C", C, C_correct]);
        await pool.query(insertAns, [questionId, "D", D, D_correct]);

        imported += 1;
      } catch (rowErr) {
        // skip this row and continue
        console.warn(`Import row ${i + 1} failed:`, rowErr.message);
      }
    }

    return res.status(200).json({ imported });
  } catch (err) {
    console.error("Import Excel error:", err.message);
    return res
      .status(500)
      .json({ message: "Lỗi server khi import", error: err.message });
  }
}

module.exports = {
  // upload middleware for excel
  upload,
  createQuestion,
  listQuestions,
  getQuestionsBySubject,
  getQuestionsByChapter,
  getQuestionsByChapterForReplacement,
  updateQuestion,
  deleteQuestion,
  getQuestionStats,
  importQuestionsFromExcel,
};
