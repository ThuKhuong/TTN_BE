const Attempt = require("../../models/Attempt");

async function reportIssue(req, res) {
  const { attempt_id, question_id, issue_type, note } = req.body;
  const studentId = req.user.id;

  try {
    const issue = await Attempt.reportIssue({
      attempt_id,
      question_id,
      issue_type,
      note,
      student_id: studentId,
    });

    res.json({
      message: "Báo cáo lỗi đã được gửi thành công",
      issue_id: issue.id,
    });
  } catch (err) {
    console.error("Lỗi báo cáo sự cố:", err.message);
    if (err.message.includes("không có quyền")) {
      return res.status(403).json({ message: err.message });
    }
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function logViolation(req, res) {
  const { attempt_id, type, description } = req.body;
  const studentId = req.user.id;

  try {
    const violation = await Attempt.logViolation({
      attempt_id,
      type,
      description,
      student_id: studentId,
    });

    res.json({
      message: "Vi phạm đã được ghi nhận",
      violation_id: violation.id,
    });
  } catch (err) {
    console.error("Lỗi ghi nhận vi phạm:", err.message);
    if (err.message.includes("không có quyền")) {
      return res.status(403).json({ message: err.message });
    }
    res.status(500).json({ message: "Lỗi server" });
  }
}

module.exports = {
  reportIssue,
  logViolation,
};
