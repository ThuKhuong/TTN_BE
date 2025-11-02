const Auth = require("../models/Auth");
const User = require("../models/User");
const Exam = require("../models/Exam");

function parseUserRoles(role) {
  try {
    // Thử parse role như JSON array
    return JSON.parse(role);
  } catch (e) {
    // Nếu không parse được, role là string
    return [role];
  }
}

// Helper function để format role cho database
function formatRoleForDB(role) {
  if (Array.isArray(role)) {
    return JSON.stringify(role);
  }
  if (typeof role === "string" && role.startsWith("[")) {
    return role; // Đã là JSON string
  }
  if (typeof role === "string") {
    return JSON.stringify([role]); // Đóng gói thành mảng rồi stringify
  }
  return JSON.stringify(["student"]); // mặc định
}

async function createProctor(req, res) {
  const { full_name, email, password } = req.body;

  if (!full_name || !email || !password) {
    return res.status(400).json({ message: "Thiếu thông tin" });
  }

  try {
    const emailExists = await Auth.checkEmailExists(email);
    if (emailExists) {
      return res.status(400).json({ message: "Email đã được sử dụng" });
    }

    const password_hash = await Auth.hashPassword(password);
    const proctor = await Auth.createProctor({
      full_name,
      email,
      password_hash,
    });

    res.status(201).json({
      message: "Tạo tài khoản giám thị thành công",
      proctor: {
        id: proctor.id,
        full_name: proctor.full_name,
        email: proctor.email,
        role: proctor.role,
        status: proctor.status,
      },
    });
  } catch (err) {
    console.error("Lỗi tạo giám thị:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function listProctors(req, res) {
  try {
    const proctors = await User.getAvailableProctors();
    res.json({ proctors });
  } catch (err) {
    console.error("Lỗi lấy danh sách giám thị:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function updateProctorStatus(req, res) {
  const { proctorId } = req.params;
  const { status } = req.body;

  if (status === undefined || (status !== 0 && status !== 1)) {
    return res.status(400).json({ message: "Status phải là 0 hoặc 1" });
  }

  try {
    const proctor = await Auth.updateUserStatus(proctorId, status);
    if (!proctor) {
      return res.status(404).json({ message: "Không tìm thấy giám thị" });
    }

    res.json({
      message: `Cập nhật trạng thái giám thị thành công`,
      proctor,
    });
  } catch (err) {
    console.error("Lỗi cập nhật trạng thái giám thị:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function changeProctorRole(req, res) {
  const { proctorId } = req.params;
  const { role } = req.body;

  if (!role || !["proctor", "teacher", "student"].includes(role)) {
    return res.status(400).json({ message: "Role không hợp lệ" });
  }

  try {
    const user = await Auth.changeUserRole(proctorId, role);
    if (!user) {
      return res.status(404).json({ message: "Không tìm thấy người dùng" });
    }

    res.json({
      message: `Thay đổi role thành công`,
      user,
    });
  } catch (err) {
    console.error("Lỗi thay đổi role:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function getProctorDetails(req, res) {
  const { proctorId } = req.params;

  try {
    const proctor = await Auth.getUserById(proctorId);
    if (!proctor) {
      return res.status(404).json({ message: "Không tìm thấy giám thị" });
    }

    if (!["proctor", "teacher"].includes(proctor.role)) {
      return res
        .status(400)
        .json({ message: "Người dùng này không phải là giám thị" });
    }

    res.json({ proctor });
  } catch (err) {
    console.error("Lỗi lấy thông tin giám thị:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function listUsers(req, res) {
  try {
    const users = await User.getAllUsers();

    const formattedUsers = users.map((user) => ({
      ...user,
      role: parseUserRoles(user.role),
    }));

    res.json({ users: formattedUsers });
  } catch (err) {
    console.error("Lỗi lấy danh sách người dùng:", err.message);
    console.error("Full error:", err);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function listPendingTeachers(req, res) {
  try {
    const pendingTeachers = await User.getPendingTeachers();
    res.json({ pendingTeachers });
  } catch (err) {
    console.error("Lỗi lấy danh sách giáo viên chờ duyệt:", err.message);
    console.error("Full error:", err);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function approveTeacher(req, res) {
  const { id } = req.params;

  try {
    const teacher = await Auth.approveTeacher(id);
    if (!teacher) {
      return res.status(404).json({ message: "Không tìm thấy giáo viên" });
    }
    res.json({
      message: "Duyệt giáo viên thành công",
      teacher,
    });
  } catch (err) {
    console.error("Lỗi duyệt giáo viên:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function updateUserRole(req, res) {
  const { id } = req.params;
  const { role } = req.body;

  if (!role || !["admin", "teacher", "student"].includes(role)) {
    return res.status(400).json({ message: "Role không hợp lệ" });
  }

  try {
    const user = await Auth.changeUserRole(id, role);
    if (!user) {
      return res.status(404).json({ message: "Không tìm thấy người dùng" });
    }

    res.json({
      message: "Cập nhật role thành công",
      user,
    });
  } catch (err) {
    console.error("Lỗi cập nhật role:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function updateUserStatus(req, res) {
  const { id } = req.params;
  const { status } = req.body;

  if (status === undefined || (status !== 0 && status !== 1)) {
    return res.status(400).json({ message: "Status phải là 0 hoặc 1" });
  }

  try {
    const user = await Auth.updateUserStatus(id, status);
    if (!user) {
      return res.status(404).json({ message: "Không tìm thấy người dùng" });
    }

    res.json({
      message: "Cập nhật trạng thái thành công",
      user,
    });
  } catch (err) {
    console.error("Lỗi cập nhật trạng thái:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function dashboard(req, res) {
  try {
    const stats = await User.getDashboardStats();
    res.json({ stats });
  } catch (err) {
    console.error("Lỗi lấy thống kê dashboard:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function listExams(req, res) {
  try {
    const exams = await Exam.getAllExams();
    res.json(exams);
  } catch (err) {
    console.error("Lỗi lấy danh sách bài thi:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function createUser(req, res) {
  const { full_name, email, password, role, status = 1 } = req.body;

  if (!full_name || !email || !password) {
    return res.status(400).json({ message: "Thiếu thông tin bắt buộc" });
  }

  try {
    const emailExists = await Auth.checkEmailExists(email);
    if (emailExists) {
      return res.status(400).json({ message: "Email đã được sử dụng" });
    }

    const password_hash = await Auth.hashPassword(password);

    // Xử lý multi-role
    const formattedRole = formatRoleForDB(role);
    const rolesArray = parseUserRoles(formattedRole);

    // Tạo user dựa trên role chính (role đầu tiên trong array)
    const primaryRole = rolesArray[0] || "student";
    let user;

    if (primaryRole === "teacher") {
      user = await Auth.createTeacherPending({
        full_name,
        email,
        password_hash,
      });
      if (status === 1) {
        user = await Auth.updateUserStatus(user.id, 1);
      }
    } else if (primaryRole === "proctor") {
      user = await Auth.createProctor({ full_name, email, password_hash });
    } else {
      user = await Auth.createStudent({ full_name, email, password_hash });
    }

    // Cập nhật với multi-role nếu cần
    if (rolesArray.length > 1 || rolesArray[0] !== primaryRole) {
      user = await Auth.changeUserRole(user.id, formattedRole);
    }

    res.status(201).json({
      message: "Tạo user thành công",
      user: {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        role: parseUserRoles(user.role), // Trả về array format như authController
        status: user.status,
      },
    });
  } catch (err) {
    console.error("Lỗi tạo user:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function updateUser(req, res) {
  const { id } = req.params;
  const { full_name, email, password, role, status } = req.body;

  try {
    const updates = {};

    if (full_name !== undefined) updates.full_name = full_name;
    if (email !== undefined) updates.email = email;
    if (password !== undefined)
      updates.password_hash = await Auth.hashPassword(password);

    // Xử lý multi-role giống authController
    if (role !== undefined) {
      console.log("Processing role:", role, "Type:", typeof role);
      updates.role = formatRoleForDB(role);
      console.log("Formatted role for DB:", updates.role);
    }

    if (status !== undefined) updates.status = status; // Kiểm tra email trùng lặp nếu có cập nhật email
    if (email) {
      const existingUser = await Auth.findByEmail(email);
      if (existingUser && existingUser.id !== parseInt(id)) {
        return res
          .status(400)
          .json({ message: "Email đã được sử dụng bởi user khác" });
      }
    }

    const user = await Auth.updateUser(id, updates);
    if (!user) {
      return res.status(404).json({ message: "Không tìm thấy user" });
    }

    res.json({
      message: "Cập nhật user thành công",
      user: {
        ...user,
        role: parseUserRoles(user.role), // Trả về array format như authController
      },
    });
  } catch (err) {
    console.error("Lỗi cập nhật user:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function deleteUser(req, res) {
  const { id } = req.params;

  try {
    // Kiểm tra user có tồn tại không
    const existingUser = await Auth.getUserById(id);
    if (!existingUser) {
      return res.status(404).json({ message: "Không tìm thấy user" });
    }

    // Không cho phép xóa admin
    if (existingUser.role.includes("admin")) {
      return res.status(400).json({ message: "Không thể xóa tài khoản admin" });
    }

    const user = await Auth.deleteUser(id);

    res.json({
      message: "Xóa user thành công",
      user,
    });
  } catch (err) {
    console.error("Lỗi xóa user:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

async function getUserById(req, res) {
  const { id } = req.params;

  try {
    const user = await Auth.getUserById(id);
    if (!user) {
      return res.status(404).json({ message: "Không tìm thấy user" });
    }

    res.json({
      user: {
        ...user,
        role: parseUserRoles(user.role), // Format role như authController
      },
    });
  } catch (err) {
    console.error("Lỗi lấy thông tin user:", err.message);
    res.status(500).json({ message: "Lỗi server" });
  }
}

module.exports = {
  createProctor,
  listProctors,
  updateProctorStatus,
  changeProctorRole,
  getProctorDetails,
  listUsers,
  listPendingTeachers,
  approveTeacher,
  updateUserRole,
  updateUserStatus,
  dashboard,
  listExams,
  createUser,
  updateUser,
  deleteUser,
  getUserById,
};
