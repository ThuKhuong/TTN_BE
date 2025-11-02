const Subject = require("../../models/Subject");

async function listChaptersBySubjectId(req, res) {
  const { subjectId } = req.params;
  try {
    const chapters = await Subject.listChapters(subjectId, req.user.id);
    res.status(200).json(chapters);
  } catch (err) {
    console.error("Lỗi lấy chương:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function createChapterForSubject(req, res) {
  const { subjectId } = req.params;
  const { name, chapter_number } = req.body;
  try {
    const created = await Subject.createChapter(subjectId, req.user.id, {
      name,
      chapter_number,
    });
    if (!created)
      return res.status(404).json({ message: "Không tìm thấy môn học" });
    res.status(201).json(created);
  } catch (err) {
    console.error("Lỗi tạo chương:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function updateChapterById(req, res) {
  const { id } = req.params;
  const { name, chapter_number } = req.body;
  try {
    const updated = await Subject.updateChapter(id, req.user.id, {
      name,
      chapter_number,
    });
    if (!updated)
      return res.status(404).json({ message: "Không tìm thấy chương" });
    res.status(200).json(updated);
  } catch (err) {
    console.error("Lỗi cập nhật chương:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function deleteChapterById(req, res) {
  const { id } = req.params;
  try {
    const deleted = await Subject.deleteChapter(id, req.user.id);
    if (!deleted)
      return res.status(404).json({ message: "Không tìm thấy chương" });
    res.status(204).send();
  } catch (err) {
    console.error("Lỗi xóa chương:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

module.exports = {
  listChaptersBySubjectId,
  createChapterForSubject,
  updateChapterById,
  deleteChapterById,
};
