const express = require("express");
const { requireAuth, allowRoles, checkRole } = require("../middleware/auth");
const dashboardCtrl = require("../controllers/proctor/dashboardController");
const assignmentCtrl = require("../controllers/proctor/assignmentController");
const monitoringCtrl = require("../controllers/proctor/monitoringController");
const violationCtrl = require("../controllers/proctor/violationController");
const incidentCtrl = require("../controllers/proctor/incidentController");
const communicationCtrl = require("../controllers/proctor/communicationController");
const sessionCtrl = require("../controllers/proctor/sessionController");

const router = express.Router();

// Auth guard for all proctor routes
router.use(requireAuth);

// Dashboard - chỉ giám thị hoặc giáo viên có thể xem
router.get(
  "/dashboard",
  allowRoles("proctor", "teacher"),
  dashboardCtrl.getDashboard
);

// Ca thi được phân công - chỉ giám thị
router.get(
  "/assigned-sessions",
  allowRoles("proctor"),
  assignmentCtrl.getAssignedSessions
);

// Chi tiết ca thi - chỉ giám thị
router.get(
  "/sessions/:sessionId/details",
  allowRoles("proctor"),
  assignmentCtrl.getSessionDetails
);

// Lấy tất cả vi phạm - chỉ giám thị
router.get(
  "/violations",
  allowRoles("proctor"),
  violationCtrl.getAllViolations
);

// Ghi nhận vi phạm - chỉ giám thị
router.post("/violations", checkRole("proctor"), violationCtrl.recordViolation);

// Báo cáo sự cố - chỉ giám thị
router.post("/incidents", checkRole("proctor"), incidentCtrl.reportIncident);

// Giám sát sinh viên - chỉ giám thị
router.get(
  "/students/:studentId/monitor",
  checkRole("proctor"),
  monitoringCtrl.getStudentMonitor
);

// Lấy danh sách sinh viên trong ca thi - giám sát thời gian thực
router.get(
  "/sessions/:sessionId/students",
  allowRoles("proctor"),
  monitoringCtrl.getSessionStudents
);

// Khóa bài thi của sinh viên vi phạm
router.put(
  "/attempts/:attemptId/lock",
  allowRoles("proctor"),
  violationCtrl.lockStudentAttempt
);

// Ghi nhận vi phạm mới
router.post(
  "/sessions/:sessionId/violations",
  allowRoles("proctor"),
  violationCtrl.recordViolation
);

// Lấy danh sách vi phạm trong ca thi
router.get(
  "/sessions/:sessionId/violations",
  allowRoles("proctor"),
  violationCtrl.getSessionViolations
);

// Báo cáo sự cố trong ca thi
router.post(
  "/sessions/:sessionId/incidents",
  allowRoles("proctor"),
  incidentCtrl.reportIncident
);

// Lấy danh sách sự cố
router.get("/incidents", allowRoles("proctor"), incidentCtrl.getIncidents);

// Xử lý báo cáo lỗi câu hỏi
router.get(
  "/issue-reports",
  allowRoles("proctor"),
  incidentCtrl.getIssueReports
);

router.put(
  "/issue-reports/:reportId/resolve",
  allowRoles("proctor"),
  incidentCtrl.resolveIssueReport
);

// API thời gian thực cho giám sát
router.get(
  "/sessions/:sessionId/realtime",
  allowRoles("proctor"),
  monitoringCtrl.getRealtimeSessionData
);

// Gửi cảnh báo cho sinh viên
router.post(
  "/sessions/:sessionId/warnings",
  allowRoles("proctor"),
  communicationCtrl.sendWarningToStudent
);

// Cập nhật trạng thái ca thi
router.put(
  "/sessions/:sessionId/status",
  allowRoles("proctor"),
  sessionCtrl.updateSessionStatus
);

// Lấy danh sách giám thị có sẵn - teacher và admin
router.get(
  "/available",
  allowRoles("teacher", "admin"),
  assignmentCtrl.getAvailableProctors
);

module.exports = router;
