const Attempt = require("../../models/Attempt");

async function getNotifications(req, res) {
  const studentId = req.user.id;

  try {
    const notifications = await Attempt.getStudentNotifications(studentId);
    res.json({ notifications });
  } catch (err) {
    console.error("Lỗi lấy thông báo:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

module.exports = {
  getNotifications,
};
