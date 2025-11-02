const ProctorDashboard = require("../../models/ProctorDashboard");

async function getStudentMonitor(req, res) {
  const { studentId } = req.params;
  const proctorId = req.user.id;

  try {
    const data = await ProctorDashboard.getStudentMonitor(studentId, proctorId);
    res.json(data);
  } catch (err) {
    console.error("Lỗi lấy thông tin giám sát sinh viên:", err.message);
    if (
      err.message ===
      "Không tìm thấy sinh viên hoặc bạn không được phân công giám sát"
    ) {
      return res.status(404).json({ message: err.message });
    }
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function getSessionStudents(req, res) {
  const { sessionId } = req.params;
  const proctorId = req.user.id;

  try {
    const students = await ProctorDashboard.getSessionStudents(
      sessionId,
      proctorId
    );
    res.json({ students });
  } catch (err) {
    console.error("Lỗi lấy danh sách sinh viên:", err.message);
    if (err.message.includes("không được phân công")) {
      return res.status(403).json({ message: err.message });
    }
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function getRealtimeSessionData(req, res) {
  const { sessionId } = req.params;
  const proctorId = req.user.id;

  try {
    const data = await ProctorDashboard.getRealtimeSessionData(
      sessionId,
      proctorId
    );
    res.json(data);
  } catch (err) {
    console.error("Lỗi lấy dữ liệu thời gian thực:", err.message);
    if (err.message.includes("không được phân công")) {
      return res.status(403).json({ message: err.message });
    }
    res.status(500).json({ message: "Lỗi server" });
  }
}

module.exports = {
  getStudentMonitor,
  getSessionStudents,
  getRealtimeSessionData,
};
