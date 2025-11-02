const express = require("express");
const { requireAuth, allowRoles } = require("../middleware/auth");
const examSessionCtrl = require("../controllers/student/examSessionController");
const attemptCtrl = require("../controllers/student/attemptController");
const issueCtrl = require("../controllers/student/issueController");
const notificationCtrl = require("../controllers/student/notificationController");

const router = express.Router();

// Auth guard for all student routes
router.use(requireAuth);

// Nhập mã ca thi để kiểm tra và vào làm bài
router.post(
  "/join-session",
  allowRoles("student"),
  examSessionCtrl.joinExamSession
);

// Lấy thông tin ca thi từ mã access code
router.get(
  "/session/:accessCode",
  allowRoles("student"),
  examSessionCtrl.getSessionByCode
);

// Bắt đầu làm bài thi
router.post("/start", allowRoles("student"), examSessionCtrl.startExam);

// Lưu đáp án của sinh viên
router.post("/answer", allowRoles("student"), attemptCtrl.saveAnswer);

// Bỏ chọn đáp án
router.delete("/answer", allowRoles("student"), attemptCtrl.removeAnswer);

// Nộp bài thi
router.post("/submit", allowRoles("student"), attemptCtrl.submitExam);

// Lấy chi tiết bài thi đã nộp
router.get(
  "/attempt/:id",
  allowRoles("student"),
  attemptCtrl.getAttemptDetails
);

// Xem lại bài thi với đáp án chi tiết
router.get(
  "/attempt/:id/review",
  allowRoles("student"),
  attemptCtrl.getAttemptReview
);

// Lấy lịch sử thi của sinh viên
router.get("/history", allowRoles("student"), attemptCtrl.getStudentHistory);

// Báo cáo lỗi câu hỏi
router.post("/report-issue", allowRoles("student"), issueCtrl.reportIssue);

// Ghi log vi phạm (tự động từ frontend)
router.post("/log-violation", allowRoles("student"), issueCtrl.logViolation);

// Lấy thông báo/cảnh báo cho sinh viên
router.get(
  "/notifications",
  allowRoles("student"),
  notificationCtrl.getNotifications
);

module.exports = router;
