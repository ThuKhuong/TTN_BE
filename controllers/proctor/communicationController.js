const ProctorDashboard = require("../../models/ProctorDashboard");

async function sendWarningToStudent(req, res) {
  const { sessionId } = req.params;
  const { studentId, message } = req.body;
  const proctorId = req.user.id;

  try {
    const result = await ProctorDashboard.sendWarningToStudent(
      sessionId,
      studentId,
      proctorId,
      message
    );
    res.json({ message: "Đã gửi cảnh báo", result });
  } catch (err) {
    console.error("Lỗi gửi cảnh báo:", err.message);
    if (err.message.includes("không có quyền")) {
      return res.status(403).json({ message: err.message });
    }
    res.status(500).json({ message: "Lỗi server" });
  }
}

module.exports = { sendWarningToStudent };
