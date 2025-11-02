const Subject = require("../../models/Subject");

async function listSubjects(req, res) {
  try {
    const subjects = await Subject.listSubjectsByTeacher(req.user.id);
    res.status(200).json(subjects);
  } catch (err) {
    console.error("Lỗi lấy môn học:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function createSubject(req, res) {
  const { name } = req.body;
  if (!name) return res.status(400).json({ message: "Thiếu tên môn học" });
  try {
    const exists = await Subject.isSubjectNameExistForTeacher({
      name,
      teacher_id: req.user.id,
    });
    if (exists)
      return res.status(409).json({ message: "Tên môn học đã tồn tại" });
    const subject = await Subject.createSubject({
      name,
      teacher_id: req.user.id,
    });
    res.status(201).json({ subject });
  } catch (err) {
    console.error("Lỗi thêm môn học:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function updateSubjectById(req, res) {
  const { id } = req.params;
  const { name } = req.body;
  if (!name) return res.status(400).json({ message: "Thiếu tên môn học" });
  try {
    const exists = await Subject.isSubjectNameExistForTeacher({
      name,
      teacher_id: req.user.id,
      exclude_id: id,
    });
    if (exists)
      return res.status(409).json({ message: "Tên môn học đã tồn tại" });
    const updated = await Subject.updateSubject({
      id,
      teacher_id: req.user.id,
      name,
    });
    if (!updated)
      return res.status(404).json({ message: "Không tìm thấy môn học" });
    res.status(200).json(updated);
  } catch (err) {
    console.error("Lỗi cập nhật môn học:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function deleteSubjectById(req, res) {
  const { id } = req.params;
  try {
    const deleted = await Subject.deleteSubject({
      id,
      teacher_id: req.user.id,
    });
    if (!deleted)
      return res.status(404).json({ message: "Không tìm thấy môn học" });
    res.status(204).send();
  } catch (err) {
    console.error("Lỗi xóa môn học:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

module.exports = {
  listSubjects,
  createSubject,
  updateSubjectById,
  deleteSubjectById,
};
