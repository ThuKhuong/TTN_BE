const Attempt = require("../../models/Attempt");

async function saveAnswer(req, res) {
  const { attempt_id, question_id, chosen_choice } = req.body;
  const studentId = req.user.id;

  try {
    const answer = await Attempt.saveAnswer({
      attempt_id,
      question_id,
      chosen_choice,
      student_id: studentId,
    });

    if (!answer) {
      return res
        .status(404)
        .json({ message: "Không tìm thấy bài thi hoặc đáp án" });
    }

    res.json({ message: "Lưu đáp án thành công", answer });
  } catch (err) {
    console.error("Lỗi lưu đáp án:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function removeAnswer(req, res) {
  const { attempt_id, question_id } = req.body;
  const studentId = req.user.id;

  try {
    const result = await Attempt.removeAnswer({
      attempt_id,
      question_id,
      student_id: studentId,
    });

    if (!result) {
      return res.status(404).json({ message: "Không tìm thấy đáp án" });
    }

    res.json({ message: "Xóa đáp án thành công" });
  } catch (err) {
    console.error("Lỗi xóa đáp án:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function submitExam(req, res) {
  const attempt_id = req.body.attempt_id;
  const studentId = req.user.id;

  try {
    const attempt = await Attempt.submitAttempt(attempt_id, studentId);

    if (!attempt) {
      return res.status(404).json({ message: "Không tìm thấy bài thi" });
    }

    // Tính điểm sau khi submit
    let score;
    try {
      score = await calculateScore(attempt_id);
    } catch (scoreError) {
      console.error(`Error in calculateScore: ${scoreError.message}`);
      // Use default score if calculation fails
      score = {
        total_score: 0,
        correct_count: 0,
        total_questions: 0,
      };
    }

    // Cập nhật điểm vào database
    const pool = require("../../db");
    await pool.query("UPDATE attempts SET score = $1 WHERE id = $2", [
      score.total_score,
      attempt_id,
    ]);

    res.json({
      message: "Nộp bài thành công",
      score: score.total_score,
      correct_answers: score.correct_count,
      total_questions: score.total_questions,
      attempt_id: attempt.id,
      status: attempt.status,
      submitted_at: attempt.submitted_at,
    });
  } catch (error) {
    res.status(500).json({ message: "Lỗi nộp bài: " + error.message });
  }
}

async function calculateScore(attempt_id) {
  const pool = require("../../db");

  try {
    // Lấy thông tin exam và scoring method
    const examInfoResult = await pool.query(
      `
      SELECT e.id as exam_id, s.name as subject_name, e.duration
      FROM attempts a
      JOIN exam_sessions es ON a.session_id = es.id
      JOIN exams e ON es.exam_id = e.id
      JOIN subjects s ON e.subject_id = s.id
      WHERE a.id = $1
    `,
      [attempt_id]
    );
    const examInfo = examInfoResult.rows[0];
    const maxScore = 10.0; 

    // Lấy tất cả câu trả lời của sinh viên với thông tin đúng/sai
    const answersResult = await pool.query(
      `
      SELECT aa.question_id, aa.answer_id,
             a.label as chosen_label, a.is_correct
      FROM attempt_answers aa
      JOIN answers a ON aa.answer_id = a.id
      WHERE aa.attempt_id = $1
    `,
      [attempt_id]
    );

    // Lấy tổng số câu hỏi trong bài thi
    const totalQuestionsResult = await pool.query(
      `
      SELECT COUNT(DISTINCT q.id) as total
      FROM attempts att
      JOIN exam_sessions es ON att.session_id = es.id
      JOIN exam_sets est ON es.exam_id = est.exam_id
      JOIN exam_set_questions esq ON est.id = esq.exam_set_id
      JOIN questions q ON esq.question_id = q.id
      WHERE att.id = $1
    `,
      [attempt_id]
    );

    const totalQuestions = totalQuestionsResult.rows[0]?.total || 0;
    let correctCount = 0;

    // Đếm số câu đúng
    for (const answer of answersResult.rows) {
      console.log(
        `   Q${answer.question_id}: chose answer_id=${answer.answer_id} (${
          answer.chosen_label
        }) - ${answer.is_correct ? "CORRECT" : "WRONG"}`
      );
      if (answer.is_correct) {
        correctCount++;
        console.log(`Correct!`);
      } else {
        console.log(`Wrong`);
      }
    }
    // Tính điểm theo thang 10
    let totalScore;
    if (totalQuestions > 0) {
      totalScore = (correctCount / totalQuestions) * maxScore;
    } else {
      totalScore = 0;
    }
    // Làm tròn đến 1 chữ số thập phân
    totalScore = Math.round(totalScore * 10) / 10;
    return {
      total_score: totalScore,
      correct_count: correctCount,
      total_questions: totalQuestions,
      max_score: maxScore,
    };
  } catch (error) {
    console.error("Lỗi tính điểm:", error.message);
    console.error("Stack trace:", error.stack);
    return {
      total_score: 0,
      correct_count: 0,
      total_questions: 0,
      max_score: 10,
    };
  }
}

async function getAttemptDetails(req, res) {
  const { id } = req.params;
  const studentId = req.user.id;
  try {
    const attempt = await Attempt.getAttemptDetails(id, studentId);
    
    if (!attempt) {
      return res.status(404).json({ message: "Không tìm thấy bài thi" });
    }
    res.json(attempt);
  } catch (err) {
    console.error("Lỗi lấy chi tiết bài thi:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function getAttemptReview(req, res) {
  const { id } = req.params;
  const studentId = req.user.id;

  try {
    const review = await Attempt.getAttemptReview(id, studentId);

    if (!review) {
      return res.status(404).json({ message: "Không tìm thấy bài thi" });
    }

    res.json(review);
  } catch (err) {
    console.error("Lỗi lấy review bài thi:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function getStudentHistory(req, res) {
  const studentId = req.user.id;

  try {
    const history = await Attempt.getStudentHistory(studentId);
    res.json({ attempts: history });
  } catch (err) {
    console.error("Lỗi lấy lịch sử thi:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

module.exports = {
  saveAnswer,
  removeAnswer,
  submitExam,
  getAttemptDetails,
  getAttemptReview,
  getStudentHistory,
};
