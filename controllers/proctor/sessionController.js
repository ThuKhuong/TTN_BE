const ProctorDashboard = require("../../models/ProctorDashboard");

async function updateSessionStatus(req, res) {
  const { sessionId } = req.params;
  const { status } = req.body;
  const proctorId = req.user.id;

  try {
    const result = await ProctorDashboard.updateSessionStatus(
      sessionId,
      proctorId,
      status
    );
    res.json({ message: "Đã cập nhật trạng thái ca thi", result });
  } catch (err) {
    console.error("Lỗi cập nhật trạng thái ca thi:", err.message);
    if (err.message.includes("không có quyền")) {
      return res.status(403).json({ message: err.message });
    }
    res.status(500).json({ message: "Lỗi server" });
  }
}

module.exports = { updateSessionStatus };
