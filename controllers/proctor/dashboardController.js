const ProctorDashboard = require("../../models/ProctorDashboard");

async function getDashboard(req, res) {
  try {
    const data = await ProctorDashboard.getDashboardData();
    res.json(data);
  } catch (err) {
    console.error("Lỗi lấy dashboard:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

module.exports = { getDashboard };
