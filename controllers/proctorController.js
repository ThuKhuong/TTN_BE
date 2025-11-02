proctor
/*
const pool = require("../db");
const Session = require("../models/Session");
const User = require("../models/User");
const ProctorAssignment = require("../models/ProctorAssignment");
const ProctorDashboard = require("../models/ProctorDashboard");

async function getDashboard(req, res) {
  try {
    const data = await ProctorDashboard.getDashboardData();
    res.json(data);
  } catch (err) {
    console.error("Lỗi lấy dashboard:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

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

async function getAvailableProctors(req, res) {
  try {
    const proctors = await User.getAvailableProctors();
    res.json(proctors);
  } catch (err) {
    console.error("Lỗi lấy danh sách giám thị có sẵn:", err.message);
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

module.exports = {
  getDashboard,
  getAssignedSessions,
  getSessionDetails,
  recordViolation,
  reportIncident,
  getStudentMonitor,
  getAvailableProctors,
  getSessionStudents,
  lockStudentAttempt,
  getSessionViolations,
  getIncidents,
  getIssueReports,
  resolveIssueReport,
  getRealtimeSessionData,
  sendWarningToStudent,
  updateSessionStatus,
};
*/

// Aggregator: re-export from split proctor controllers
const dashboardCtrl = require("./proctor/dashboardController");
const assignmentCtrl = require("./proctor/assignmentController");
const monitoringCtrl = require("./proctor/monitoringController");
const violationCtrl = require("./proctor/violationController");
const incidentCtrl = require("./proctor/incidentController");
const communicationCtrl = require("./proctor/communicationController");
const sessionCtrl = require("./proctor/sessionController");

module.exports = {
  getDashboard: dashboardCtrl.getDashboard,
  getAssignedSessions: assignmentCtrl.getAssignedSessions,
  getSessionDetails: assignmentCtrl.getSessionDetails,
  recordViolation: violationCtrl.recordViolation,
  reportIncident: incidentCtrl.reportIncident,
  getStudentMonitor: monitoringCtrl.getStudentMonitor,
  getAvailableProctors: assignmentCtrl.getAvailableProctors,
  getSessionStudents: monitoringCtrl.getSessionStudents,
  lockStudentAttempt: violationCtrl.lockStudentAttempt,
  getSessionViolations: violationCtrl.getSessionViolations,
  getIncidents: incidentCtrl.getIncidents,
  getIssueReports: incidentCtrl.getIssueReports,
  resolveIssueReport: incidentCtrl.resolveIssueReport,
  getRealtimeSessionData: monitoringCtrl.getRealtimeSessionData,
  sendWarningToStudent: communicationCtrl.sendWarningToStudent,
  updateSessionStatus: sessionCtrl.updateSessionStatus,
};
