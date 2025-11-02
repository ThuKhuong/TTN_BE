/*
const Attempt = require("../models/Attempt");
const Session = require("../models/Session");

async function joinExamSession(req, res) {
  const { access_code } = req.body;
  const studentId = req.user.id;

  try {
    // Validate input
    if (!access_code) {
      return res.status(400).json({ message: "Vui lòng nhập mã ca thi" });
    }

    // Tìm session
    const session = await Session.getSessionByAccessCode(access_code);
    if (!session) {
      return res.status(404).json({
        message: "Mã ca thi không tồn tại hoặc không hợp lệ",
      });
    }

    // Kiểm tra trạng thái ca thi
    if (session.status === "scheduled") {
      return res.status(403).json({
        message: "Ca thi chưa được mở. Vui lòng đợi giám thị mở ca thi.",
      });
    }

    if (session.status === "closed") {
      return res.status(403).json({
        message: "Ca thi đã đóng. Không thể vào làm bài.",
      });
    }

    // Kiểm tra thời gian thi
    const now = new Date();
    const startAt = new Date(session.start_at);
    const endAt = new Date(session.end_at);

    if (now < startAt) {
      const timeToStart = Math.ceil((startAt - now) / 1000 / 60); // phút
      return res.status(403).json({
        message: `Ca thi chưa bắt đầu. Còn ${timeToStart} phút nữa.`,
        time_to_start: timeToStart,
      });
    }

    if (now > endAt) {
      return res.status(403).json({
        message: "Ca thi đã kết thúc. Không thể vào làm bài.",
      });
    // Aggregator: re-export functions from split student controllers
*/
const examSessionCtrl = require("./student/examSessionController");
const attemptCtrl = require("./student/attemptController");
const issueCtrl = require("./student/issueController");
const notificationCtrl = require("./student/notificationController");

module.exports = {
  // Exam session
  joinExamSession: examSessionCtrl.joinExamSession,
  getSessionByCode: examSessionCtrl.getSessionByCode,
  startExam: examSessionCtrl.startExam,

  // Attempts
  saveAnswer: attemptCtrl.saveAnswer,
  removeAnswer: attemptCtrl.removeAnswer,
  submitExam: attemptCtrl.submitExam,
  getAttemptDetails: attemptCtrl.getAttemptDetails,
  getAttemptReview: attemptCtrl.getAttemptReview,
  getStudentHistory: attemptCtrl.getStudentHistory,

  // Issues & violations
  reportIssue: issueCtrl.reportIssue,
  logViolation: issueCtrl.logViolation,

  // Notifications
  getNotifications: notificationCtrl.getNotifications,
};
