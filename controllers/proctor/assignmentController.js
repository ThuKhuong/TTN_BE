const ProctorAssignment = require("../../models/ProctorAssignment");
const User = require("../../models/User");

async function getAssignedSessions(req, res) {
  const proctorId = req.user.id;

  try {
    const sessions = await ProctorAssignment.getAssignedSessions(proctorId);
    res.json({ sessions });
  } catch (err) {
    console.error("Lỗi lấy ca thi được phân công:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function getSessionDetails(req, res) {
  const { sessionId } = req.params;
  const proctorId = req.user.id;

  try {
    const data = await ProctorAssignment.getSessionDetails(
      sessionId,
      proctorId
    );
    res.json(data);
  } catch (err) {
    console.error("Lỗi lấy chi tiết ca thi:", err.message);
    if (err.message === "Bạn không được phân công ca thi này") {
      return res.status(403).json({ message: err.message });
    }
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function getAvailableProctors(req, res) {
  try {
    const proctors = await User.getAvailableProctors();
    res.json(proctors);
  } catch (err) {
    console.error("Lỗi lấy danh sách giám thị có sẵn:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

module.exports = {
  getAssignedSessions,
  getSessionDetails,
  getAvailableProctors,
};
