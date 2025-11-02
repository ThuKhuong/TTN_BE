const multer = require("multer");

// Multer upload (memory)
const upload = multer({ storage: multer.memoryStorage() });

// Helper: parse truthy strings like "true", "1", "x", "đúng"
function parseBool(v) {
  if (typeof v === "boolean") return v;
  if (v == null) return false;
  const s = String(v).trim().toLowerCase();
  return ["true", "1", "x", "yes", "y", "đúng", "dung"].includes(s);
}

module.exports = { upload, parseBool };
