const ProctorDashboard = require("../../models/ProctorDashboard");

async function reportIncident(req, res) {
  const { session_id, type, description, severity } = req.body;
  const proctorId = req.user.id;

  try {
    const incident = await ProctorDashboard.reportIncident(
      session_id,
      proctorId,
      type,
      description,
      severity
    );
    res.json({ message: "Báo cáo sự cố thành công", incident });
  } catch (err) {
    console.error("Lỗi báo cáo sự cố:", err.message);
    if (err.message === "Bạn không được phân công ca thi này") {
      return res.status(403).json({ message: err.message });
    }
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function getIncidents(req, res) {
  const proctorId = req.user.id;

  try {
    const incidents = await ProctorDashboard.getIncidents(proctorId);
    res.json({ incidents });
  } catch (err) {
    console.error("Lỗi lấy danh sách sự cố:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function getIssueReports(req, res) {
  const proctorId = req.user.id;

  try {
    const reports = await ProctorDashboard.getIssueReports(proctorId);
    res.json({ reports });
  } catch (err) {
    console.error("Lỗi lấy báo cáo lỗi câu hỏi:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function resolveIssueReport(req, res) {
  const { reportId } = req.params;
  const { resolution, action } = req.body;
  const proctorId = req.user.id;

  try {
    const result = await ProctorDashboard.resolveIssueReport(
      reportId,
      proctorId,
      resolution,
      action
    );
    res.json({ message: "Đã xử lý báo cáo lỗi", result });
  } catch (err) {
    console.error("Lỗi xử lý báo cáo lỗi:", err.message);
    if (err.message.includes("không có quyền")) {
      return res.status(403).json({ message: err.message });
    }
    res.status(500).json({ message: "Lỗi server" });
  }
}

module.exports = {
  reportIncident,
  getIncidents,
  getIssueReports,
  resolveIssueReport,
};
