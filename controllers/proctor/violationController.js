const ProctorDashboard = require("../../models/ProctorDashboard");

async function recordViolation(req, res) {
  const { attempt_id, type, description } = req.body;
  const proctorId = req.user.id;

  try {
    const violation = await ProctorDashboard.recordViolation(
      attempt_id,
      proctorId,
      type,
      description
    );
    res.json({ message: "Ghi nhận vi phạm thành công", violation });
  } catch (err) {
    console.error("Lỗi ghi nhận vi phạm:", err.message);
    if (
      err.message === "Bạn không có quyền ghi nhận vi phạm cho sinh viên này"
    ) {
      return res.status(403).json({ message: err.message });
    }
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function getSessionViolations(req, res) {
  const { sessionId } = req.params;
  const proctorId = req.user.id;

  try {
    const violations = await ProctorDashboard.getSessionViolations(
      sessionId,
      proctorId
    );
    res.json({ violations });
  } catch (err) {
    console.error("Lỗi lấy danh sách vi phạm:", err.message);
    if (err.message.includes("không được phân công")) {
      return res.status(403).json({ message: err.message });
    }
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function lockStudentAttempt(req, res) {
  const { attemptId } = req.params;
  const { reason } = req.body;
  const proctorId = req.user.id;

  try {
    const result = await ProctorDashboard.lockStudentAttempt(
      attemptId,
      proctorId,
      reason
    );
    res.json({ message: "Đã khóa bài thi của sinh viên", result });
  } catch (err) {
    console.error("Lỗi khóa bài thi:", err.message);
    if (err.message.includes("không có quyền")) {
      return res.status(403).json({ message: err.message });
    }
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function getAllViolations(req, res) {
  const proctorId = req.user.id;

  try {
    const violations = await ProctorDashboard.getAllViolations(proctorId);
    res.json({ violations });
  } catch (err) {
    console.error("Lỗi lấy tất cả vi phạm:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

module.exports = {
  getAllViolations,
  recordViolation,
  getSessionViolations,
  lockStudentAttempt,
};
