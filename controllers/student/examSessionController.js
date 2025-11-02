const Attempt = require("../../models/Attempt");
const Session = require("../../models/Session");

async function joinExamSession(req, res) {
  const { access_code } = req.body;
  const studentId = req.user.id;

  try {
    if (!access_code) {
      return res.status(400).json({ message: "Vui lòng nhập mã ca thi" });
    }

    // Tìm session
    const session = await Session.getSessionByAccessCode(access_code);
    if (!session) {
      return res.status(404).json({
        message: "Mã ca thi không tồn tại hoặc không hợp lệ",
      });
    }

    // Kiểm tra trạng thái ca thi
    if (session.status === "scheduled") {
      return res.status(403).json({
        message: "Ca thi chưa được mở. Vui lòng đợi giám thị mở ca thi.",
      });
    }

    if (session.status === "closed") {
      return res.status(403).json({
        message: "Ca thi đã đóng. Không thể vào làm bài.",
      });
    }

    // Kiểm tra thời gian thi: thời gian làm bài phụ thuộc vào end_at (hard deadline)
    const now = new Date();
    const startAt = new Date(session.start_at);
    const endAt = new Date(session.end_at);

    if (now < startAt) {
      const timeToStart = Math.ceil((startAt - now) / 1000 / 60); // phút
      return res.status(403).json({
        message: `Ca thi chưa bắt đầu. Còn ${timeToStart} phút nữa.`,
        time_to_start: timeToStart,
      });
    }

    if (now > endAt) {
      return res.status(403).json({
        message: "Ca thi đã kết thúc. Không thể vào làm bài.",
      });
    }

    // Kiểm tra xem sinh viên đã có attempt chưa
    const existingAttempt = await Attempt.getAttemptBySessionAndStudent(
      session.id,
      studentId
    );

    if (existingAttempt) {
      // Comment để test nhiều lần
      /*if (existingAttempt.status === "submitted") {
        return res.status(403).json({
          message: "Bạn đã nộp bài cho ca thi này.",
        });
      }*/

      if (existingAttempt.status === "locked") {
        return res.status(403).json({
          message: "Bài thi của bạn đã bị khóa do vi phạm.",
        });
      }

      // Sinh viên có thể tiếp tục làm bài; thời gian còn lại = end_at - now (giây)
      const timeRemaining = Math.max(0, Math.floor((endAt - now) / 1000));

      return res.json({
        message: "Tiếp tục làm bài thi",
        can_continue: true,
        session: {
          id: session.id,
          exam_title: session.exam_title,
          subject_name: session.subject_name,
          // duration chỉ để hiển thị, không chi phối thời gian thực tế
          duration: session.duration,
          time_remaining: timeRemaining,
          start_at: session.start_at,
          end_at: session.end_at,
        },
        attempt: {
          id: existingAttempt.id,
          status: existingAttempt.status,
          started_at: existingAttempt.started_at,
        },
      });
    }

    // Sinh viên chưa có attempt, có thể bắt đầu làm bài (thời gian còn lại đến end_at)
    const timeRemaining = Math.max(0, Math.ceil((endAt - now) / 1000));

    res.json({
      message: "Có thể vào làm bài thi",
      can_start: true,
      session: {
        id: session.id,
        exam_title: session.exam_title,
        subject_name: session.subject_name,
        // duration chỉ để hiển thị, không chi phối thời gian thực tế
        duration: session.duration,
        time_remaining: timeRemaining,
        start_at: session.start_at,
        end_at: session.end_at,
        total_questions: session.total_questions || 0,
      },
    });
  } catch (err) {
    console.error("Lỗi kiểm tra mã ca thi:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function getSessionByCode(req, res) {
  const { accessCode } = req.params;

  try {
    const session = await Session.getSessionByAccessCode(accessCode);
    if (!session) {
      return res.status(404).json({
        message: "Không tìm thấy ca thi với mã này",
      });
    }

    // Chỉ trả về thông tin cơ bản, không sensitive data
    res.json({
      session: {
        exam_title: session.exam_title,
        subject_name: session.subject_name,
        duration: session.duration,
        start_at: session.start_at,
        end_at: session.end_at,
        status: session.status,
      },
    });
  } catch (err) {
    console.error("Lỗi lấy thông tin ca thi:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function startExam(req, res) {
  const { access_code } = req.body;
  const studentId = req.user.id;

  try {
    // Tìm session
    const session = await Session.getSessionByAccessCode(access_code);
    if (!session) {
      return res.status(404).json({ message: "Không tìm thấy ca thi" });
    }
    // Kiểm tra thời gian thi
    const now = new Date();
    const startAt = new Date(session.start_at);
    const endAt = new Date(session.end_at);

    if (now < startAt) {
      return res.status(403).json({ message: "Chưa đến giờ làm bài" });
    }
    if (now > endAt) {
      return res.status(403).json({ message: "Ca thi đã kết thúc" });
    }

    // Kiểm tra xem sinh viên đã có attempt chưa
    let attempt = await Attempt.getAttemptBySessionAndStudent(
      session.id,
      studentId
    );

    if (!attempt) {
      // Tạo attempt mới
      attempt = await Attempt.createAttempt({
        session_id: session.id,
        student_id: studentId,
      });
    }
    // Nhớ gỡ comment
    /*else if (attempt.submitted_at) {
      return res
        .status(403)
        .json({ message: "Bạn đã nộp bài, không thể vào lại ca thi này." });
    }*/

    // Lấy questions cho exam
    const questions = await Session.getQuestionsByExamId(session.exam_id);

    // Thời gian còn lại đến end_at (giây). Đây là giới hạn cứng, không phụ thuộc thời điểm bắt đầu hay duration.
    const timeRemaining = Math.max(0, Math.ceil((endAt - now) / 1000));

    res.json({
      message: "Bắt đầu làm bài thành công",
      attempt: {
        id: attempt.id,
        status: attempt.status,
        started_at: attempt.started_at,
        session: {
          id: session.id,
          exam_title: session.exam_title,
          // duration chỉ để hiển thị, không chi phối thời gian thực tế
          duration: session.duration,
          end_at: session.end_at,
          time_remaining: timeRemaining,
        },
      },
      exam: {
        id: session.exam_id,
        title: session.exam_title,
        duration: session.duration,
        questions: questions || [],
      },
    });
  } catch (err) {
    console.error("Lỗi bắt đầu làm bài:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

module.exports = {
  joinExamSession,
  getSessionByCode,
  startExam,
};
