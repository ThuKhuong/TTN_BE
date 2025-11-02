const express = require("express");
const pool = require("../db");
const { requireAuth, allowRoles } = require("../middleware/auth");
const teacherController = require("../controllers/teacherController");
// Domain controllers (refactor in progress)
const subjectCtrl = require("../controllers/teacher/subjectController");
const chapterCtrl = require("../controllers/teacher/chapterController");
const questionCtrl = require("../controllers/teacher/questionController");

const router = express.Router();

// Đăng ký tài khoản giáo viên
router.post("/auth/register", teacherController.registerTeacher);

// Đăng nhập giáo viên
router.post("/auth/login", teacherController.loginTeacher);

// Auth guard for all routes below
router.use(requireAuth);

// SUBJECTS - Môn học
router.post("/subjects", allowRoles("teacher"), subjectCtrl.createSubject);
router.get("/subjects", allowRoles("teacher"), subjectCtrl.listSubjects);
router.put(
  "/subjects/:id",
  allowRoles("teacher"),
  subjectCtrl.updateSubjectById
);
router.delete(
  "/subjects/:id",
  allowRoles("teacher"),
  subjectCtrl.deleteSubjectById
);

// CHAPTERS - Chương
router.get(
  "/subjects/:subjectId/chapters",
  allowRoles("teacher"),
  chapterCtrl.listChaptersBySubjectId
);
router.post(
  "/subjects/:subjectId/chapters",
  allowRoles("teacher"),
  chapterCtrl.createChapterForSubject
);
router.put(
  "/chapters/:id",
  allowRoles("teacher"),
  chapterCtrl.updateChapterById
);
router.delete(
  "/chapters/:id",
  allowRoles("teacher"),
  chapterCtrl.deleteChapterById
);

// QUESTIONS - Câu hỏi
router.post("/questions", allowRoles("teacher"), questionCtrl.createQuestion);
router.get("/questions", allowRoles("teacher"), questionCtrl.listQuestions);
router.get(
  "/questions/:subjectId",
  allowRoles("teacher"),
  questionCtrl.getQuestionsBySubject
);
router.get(
  "/chapters/:chapterId/questions",
  allowRoles("teacher"),
  questionCtrl.getQuestionsByChapterForReplacement
);

// Import questions from Excel
router.post(
  "/questions/import",
  allowRoles("teacher"),
  questionCtrl.upload.single("file"),
  questionCtrl.importQuestionsFromExcel
);
router.put(
  "/questions/:id",
  allowRoles("teacher"),
  questionCtrl.updateQuestion
);
router.delete(
  "/questions/:id",
  allowRoles("teacher"),
  questionCtrl.deleteQuestion
);
router.get(
  "/subjects/:subjectId/question-stats",
  allowRoles("teacher"),
  questionCtrl.getQuestionStats
);

// EXAMS - Đề thi
router.get("/exams", allowRoles("teacher"), teacherController.listExams);
router.post("/exams", allowRoles("teacher"), teacherController.createExam);
router.post(
  "/exams/generate-preview",
  allowRoles("teacher"),
  teacherController.generateExamPreview
);
router.get(
  "/exams/:id",
  allowRoles("teacher", "student"),
  teacherController.getExamById
);
router.put("/exams/:id", allowRoles("teacher"), teacherController.updateExam);
router.delete(
  "/exams/:id",
  allowRoles("teacher"),
  teacherController.deleteExam
);

// Save exam set with questions
router.post(
  "/exams/:examId/save-set",
  allowRoles("teacher"),
  teacherController.saveExamSet
);

// EXAM SETS - Bộ đề thi
router.get(
  "/exams/:examId/sets",
  allowRoles("teacher"),
  teacherController.getExamSets
);
router.post(
  "/exams/:examId/shuffle",
  allowRoles("teacher"),
  teacherController.shuffleExam
);
router.get(
  "/exam-sets/:examSetId/questions",
  allowRoles("teacher"),
  teacherController.getExamSetQuestions
);
router.delete(
  "/exam-sets/:examSetId",
  allowRoles("teacher"),
  teacherController.deleteExamSet
);

// SESSIONS - Ca thi
router.get("/sessions", allowRoles("teacher"), teacherController.listSessions);
router.get(
  "/sessions/:id",
  allowRoles("teacher"),
  teacherController.getSessionById
);
router.get(
  "/sessions/:id/proctor",
  allowRoles("teacher"),
  teacherController.getSessionProctor
);
router.post(
  "/sessions",
  allowRoles("teacher"),
  teacherController.createSession
);
router.put(
  "/sessions/:id",
  allowRoles("teacher"),
  teacherController.updateSession
);
router.delete(
  "/sessions/:id",
  allowRoles("teacher"),
  teacherController.deleteSession
);
router.put(
  "/sessions/:id/cancel",
  allowRoles("teacher"),
  teacherController.cancelSession
);
router.post(
  "/sessions/update-statuses",
  allowRoles("teacher"),
  teacherController.updateSessionStatuses
);

// EXAM-SESSIONS - Alternative endpoints
router.get(
  "/exam-sessions",
  allowRoles("teacher"),
  teacherController.listSessions
);
router.get(
  "/exam-sessions/:id",
  allowRoles("teacher"),
  teacherController.getSessionById
);
router.get(
  "/exam-sessions/:id/proctor",
  allowRoles("teacher"),
  teacherController.getSessionProctor
);
router.post(
  "/exam-sessions",
  allowRoles("teacher"),
  teacherController.createSession
);
router.put(
  "/exam-sessions/:id",
  allowRoles("teacher"),
  teacherController.updateSession
);
router.delete(
  "/exam-sessions/:id",
  allowRoles("teacher"),
  teacherController.deleteSession
);
router.put(
  "/exam-sessions/:id/cancel",
  allowRoles("teacher"),
  teacherController.cancelSession
);

// PROCTORS - Giám thị
router.get(
  "/proctors",
  allowRoles("teacher"),
  teacherController.getAvailableProctors
);
router.post(
  "/sessions/:sessionId/proctors",
  allowRoles("teacher"),
  teacherController.assignProctorsToSession
);
router.post(
  "/proctor-assignments",
  allowRoles("teacher"),
  teacherController.assignSingleProctor
);
router.get(
  "/exam-sessions/:id/results",
  allowRoles("teacher"),
  teacherController.getSessionStats
);

// API lấy tất cả kết quả thi
router.get("/results", allowRoles("teacher"), teacherController.getAllResults);

// API lấy chi tiết bài làm của sinh viên
router.get(
  "/exam-sessions/:sessionId/student/:studentId",
  allowRoles("teacher"),
  teacherController.getStudentExamDetail
);

// Các routes đặc biệt cần logic phức tạp (tạm thời giữ nguyên)
router.post(
  "/exam-sets/:examSetId/chapter-distribution",
  allowRoles("teacher"),
  teacherController.saveExamSetChapterDistribution
);

router.post(
  "/exams/shuffle",
  allowRoles("teacher"),
  teacherController.shuffleExam
);

router.get(
  "/available-proctors",
  allowRoles("teacher"),
  teacherController.listAvailableProctors
);

router.get(
  "/exam-sessions",
  allowRoles("teacher"),
  teacherController.listExamSessions
);

router.get(
  "/debug/attempts",
  allowRoles("teacher"),
  teacherController.listAttemptsDebug
);

router.get(
  "/exam-sessions/:sessionId/student/:studentId",
  allowRoles("teacher"),
  teacherController.getStudentAttemptInSession
);

module.exports = router;
