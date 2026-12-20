import React, { useState, useEffect, useContext } from "react";

import {
  Box,
  Typography,
  MenuItem,
  Select,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Button,
  IconButton,
  Tooltip,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Checkbox,
  FormControlLabel,
  Divider,
  FormControl,
  InputLabel,
  LinearProgress,
} from "@mui/material";

import { db } from "../firebase";

import { StudentContext } from "../context/StudentContext";
import { ConfigContext } from "../context/ConfigContext";
import { useSelectedClass } from "../context/SelectedClassContext";

import {
  doc,
  getDoc,
  getDocs,
  collection,
  setDoc,
  onSnapshot,
  updateDoc,
  deleteDoc,
} from "firebase/firestore";

import { uploadStudents } from "../utils/uploadStudents";

import EditStudentDialog from "../dialog/EditStudentDialog";
import CreateDataConfirmDialog from "../dialog/CreateDataConfirmDialog";

import FileUploadIcon from "@mui/icons-material/FileUpload";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import CloseIcon from "@mui/icons-material/Close";
import FolderOpenIcon from "@mui/icons-material/FolderOpen";
import AddIcon from "@mui/icons-material/Add";

export default function DanhSachHS() {
  // =========================================================
  // STUDENT CONTEXT
  // =========================================================
  const {
    studentData,
    setStudentData,
    setStudentsForClass,
  } = useContext(StudentContext);

  // =========================================================
  // CONFIG CONTEXT
  // =========================================================
  const {
    config,
    setConfig,
    username,
  } = useContext(ConfigContext);

  // Giữ định dạng năm học: 2026-2027
  const namHocKey = String(
    config?.namHoc || "2026-2027"
  ).replace(/_/g, "-");

  // Collection hồ sơ học sinh theo năm học
  const studentCollection = `HOSO_HOCSINH_${namHocKey}`;

  // =========================================================
  // SELECTED CLASS CONTEXT
  // =========================================================
  const {
    classes,
    selectedClass,
    setSelectedClass,
    updateClasses,
  } = useSelectedClass();

  const [students, setStudents] = useState([]);

  const fileInputRef = React.useRef(null);
  const folderInputRef = React.useRef(null);

  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploading, setUploading] = useState(false);

  const [hoveredHS, setHoveredHS] = useState(null);
  const [selectedHS, setSelectedHS] = useState(null);

  const [editingStudent, setEditingStudent] = useState(null);
  const [newName, setNewName] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [newMaDinhDanh, setNewMaDinhDanh] = useState("");
  const [newGhiChu, setNewGhiChu] = useState("");

  const [studentToDelete, setStudentToDelete] = useState(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const [createDataDialogOpen, setCreateDataDialogOpen] =
    useState(false);

  const [addingClass, setAddingClass] = useState(false);
  const [newClass, setNewClass] = useState("");

  const [deleteClassDialogOpen, setDeleteClassDialogOpen] =
    useState(false);

  const [
    selectedClassesToDelete,
    setSelectedClassesToDelete,
  ] = useState([]);

  // =========================================================
  // CHUẨN HÓA KEY LỚP
  // =========================================================
  const normalizeClassKey = (cls) =>
    String(cls || "").replace(/\./g, "_");

  // =========================================================
  // ĐỌC CONFIG REALTIME THEO TÀI KHOẢN
  // =========================================================
  useEffect(() => {
    if (!username) return;

    const configRef = doc(
      db,
      "USERS",
      username,
      "CONFIG",
      "config"
    );

    const unsubscribe = onSnapshot(
      configRef,
      (docSnap) => {
        if (!docSnap.exists()) return;

        const data = docSnap.data();

        const namHoc = data.namHoc || "2026-2027";
        const lop = data.lop || "";

        setConfig((prev) => ({
          ...prev,
          ...data,
          namHoc,
          lop,
        }));
      },
      (error) => {
        console.error("Lỗi đọc CONFIG:", error);
      }
    );

    return () => unsubscribe();
  }, [username, setConfig]);

  // =========================================================
  // SO SÁNH TÊN HỌC SINH TỪ PHẢI SANG TRÁI
  // =========================================================
  const compareFullNamesRightToLeft = (a, b) => {
    const partsA = String(a.hoVaTen || "")
      .replace(/\\/g, " ")
      .trim()
      .split(/\s+/);

    const partsB = String(b.hoVaTen || "")
      .replace(/\\/g, " ")
      .trim()
      .split(/\s+/);

    const len = Math.max(
      partsA.length,
      partsB.length
    );

    for (let i = 1; i <= len; i++) {
      const wordA = partsA[partsA.length - i] || "";
      const wordB = partsB[partsB.length - i] || "";

      const cmp = wordA.localeCompare(
        wordB,
        "vi",
        { sensitivity: "base" }
      );

      if (cmp !== 0) return cmp;
    }

    return 0;
  };

  // =========================================================
  // LẤY DANH SÁCH HỌC SINH THEO TÀI KHOẢN
  // =========================================================
  useEffect(() => {
    if (!username || !selectedClass) {
      setStudents([]);
      return;
    }

    const classKey = normalizeClassKey(selectedClass);

    const cached =
      studentData?.[studentCollection]?.[classKey] ??
      studentData?.[selectedClass];

    if (Array.isArray(cached) && cached.length > 0) {
      const sorted = [...cached]
        .sort(compareFullNamesRightToLeft)
        .map((stu, idx) => ({
          ...stu,
          stt: idx + 1,
        }));

      setStudents(sorted);
      return;
    }

    const fetchStudents = async () => {
      try {
        const classRef = collection(
          db,
          "USERS",
          username,
          studentCollection,
          classKey,
          "HOCSINH"
        );

        const snapshot = await getDocs(classRef);

        const studentList = snapshot.docs.map(
          (docSnap) => {
            const data = docSnap.data();

            return {
              ...data,
              maDinhDanh: docSnap.id,
              hoVaTen: data.hoVaTen || "",
              ghiChu: data.ghiChu || "",
            };
          }
        );

        studentList.sort(compareFullNamesRightToLeft);

        const sortedList = studentList.map(
          (student, idx) => ({
            ...student,
            stt: idx + 1,
          })
        );

        setStudents(sortedList);

        if (typeof setStudentsForClass === "function") {
          setStudentsForClass(
            studentCollection,
            classKey,
            sortedList
          );
        } else {
          setStudentData((prev) => ({
            ...prev,
            [studentCollection]: {
              ...(prev?.[studentCollection] || {}),
              [classKey]: sortedList,
            },
          }));
        }
      } catch (err) {
        console.error("Lỗi load students:", err);
        setStudents([]);
      }
    };

    fetchStudents();
  }, [
    username,
    selectedClass,
    studentCollection,
    studentData,
    setStudentData,
    setStudentsForClass,
  ]);

  // =========================================================
  // ĐỔI LỚP
  // =========================================================
  const handleClassChange = (e) => {
    setSelectedClass(e.target.value);
  };

  // =========================================================
  // MỞ FILE EXCEL
  // =========================================================
  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  // =========================================================
  // IMPORT DANH SÁCH HỌC SINH & ĐỒNG BỘ LÊN CONTEXT
  // =========================================================
  const handleFileChange = async (e) => {
    const files = Array.from(e.target.files || []);

    if (!files.length) return;

    if (!username) {
      alert("Không xác định được tài khoản đăng nhập!");
      e.target.value = null;
      return;
    }

    setUploading(true);
    setUploadProgress(0);

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];

        // Lấy lớp từ tên file Excel
        const fileClass = file.name
          .replace(/\.[^/.]+$/, "")
          .trim();

        const classKey = normalizeClassKey(fileClass);

        await uploadStudents({
          file,
          db,
          username,
          selectedClass: fileClass,
          namHocKey,

          onProgress: (p) => {
            const global = Math.round(
              ((i + p / 100) / files.length) * 100
            );

            setUploadProgress(global);
          },
        });

        // Đọc lại đúng lớp vừa tải lên
        const classRef = collection(
          db,
          "USERS",
          username,
          studentCollection,
          classKey,
          "HOCSINH"
        );

        const snapshot = await getDocs(classRef);

        const studentList = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();

          return {
            ...data,
            maDinhDanh: docSnap.id,
            hoVaTen: data.hoVaTen || "",
            ghiChu: data.ghiChu || "",
          };
        });

        studentList.sort(compareFullNamesRightToLeft);

        const sortedList = studentList.map(
          (student, idx) => ({
            ...student,
            stt: idx + 1,
          })
        );

        // Cập nhật context theo từng lớp
        if (typeof setStudentsForClass === "function") {
          setStudentsForClass(
            studentCollection,
            classKey,
            sortedList
          );
        } else {
          setStudentData((prev) => ({
            ...prev,
            [studentCollection]: {
              ...(prev?.[studentCollection] || {}),
              [classKey]: sortedList,
            },
          }));
        }

        // Hiển thị lớp vừa tải lên
        setStudents(sortedList);
        setSelectedClass(fileClass);
      }

      setUploadProgress(100);

    } catch (err) {
      console.error("Lỗi import danh sách học sinh:", err);
      alert("Không thể nhập danh sách học sinh.");
    } finally {
      setTimeout(() => {
        setUploading(false);
        setUploadProgress(0);
      }, 500);

      e.target.value = null;
    }
  };

  // =========================================================
  // SỬA HỌC SINH
  // =========================================================
  const handleEditStudent = (student) => {
    setEditingStudent(student);

    setNewMaDinhDanh(student.maDinhDanh || "");
    setNewName(student.hoVaTen || "");
    setNewGhiChu(student.ghiChu || "");
  };

  // =========================================================
  // THÊM HỌC SINH
  // =========================================================
  const handleAddStudent = async () => {
    if (!isAdding) {
      console.warn(
        "handleAddStudent bị gọi khi không ở chế độ Thêm."
      );
      return;
    }

    if (!username) {
      alert("Không xác định được tài khoản đăng nhập!");
      return;
    }

    const ma = newMaDinhDanh?.trim();
    const ten = newName?.trim().toUpperCase();

    if (!ma || !ten || !selectedClass) return;

    const classKey = normalizeClassKey(selectedClass);
    const lop = selectedClass;

    const studentRef = doc(
      db,
      "USERS",
      username,
      studentCollection,
      classKey,
      "HOCSINH",
      ma
    );

    try {
      const existingSnap = await getDoc(studentRef);

      if (existingSnap.exists()) {
        alert(
          `Mã định danh ${ma} đã tồn tại trong lớp ${lop}.`
        );
        return;
      }

      const sttMoi = students.length + 1;

      const studentDataNew = {
        hoVaTen: ten,
        ghiChu: newGhiChu.trim(),
        lop,
        stt: sttMoi,

        TinHoc: {
          dgtx: {},
          ktdk: {
            CN: {},
            CKI: {},
            GKI: {},
            GKII: {},
          },
          ontap: {
            CN: {},
            CKI: {},
            GKI: {},
            GKII: {},
          },
        },

        CongNghe: {
          dgtx: {},
          ktdk: {
            CN: {},
            CKI: {},
            GKI: {},
            GKII: {},
          },
          ontap: {
            CN: {},
            CKI: {},
            GKI: {},
            GKII: {},
          },
        },
      };

      await setDoc(studentRef, studentDataNew);

      const newStudent = {
        maDinhDanh: ma,
        ...studentDataNew,
      };

      const updatedStudents = [
        ...students,
        newStudent,
      ]
        .sort(compareFullNamesRightToLeft)
        .map((student, idx) => ({
          ...student,
          stt: idx + 1,
        }));

      setStudents(updatedStudents);

      if (typeof setStudentsForClass === "function") {
        setStudentsForClass(
          studentCollection,
          classKey,
          updatedStudents
        );
      }

      setIsAdding(false);
      setEditingStudent(null);
      setNewMaDinhDanh("");
      setNewName("");
      setNewGhiChu("");
    } catch (err) {
      console.error("Lỗi khi thêm học sinh:", err);
      alert("Không thể thêm học sinh.");
    }
  };

  // =========================================================
  // LƯU CHỈNH SỬA HỌC SINH
  // =========================================================
  const handleSaveStudent = async () => {
    if (
      !username ||
      !editingStudent ||
      !newName.trim() ||
      !newMaDinhDanh.trim() ||
      !selectedClass
    ) {
      return;
    }

    const maCu = editingStudent.maDinhDanh;
    const maMoi = newMaDinhDanh.trim();
    const ten = newName.trim();

    const classKey = normalizeClassKey(selectedClass);

    const oldStudents = students;

    const updatedList = students.map((s) =>
      s.maDinhDanh === maCu
        ? {
            ...s,
            maDinhDanh: maMoi,
            hoVaTen: ten,
            ghiChu: newGhiChu.trim(),
          }
        : s
    );

    setStudents(updatedList);

    if (typeof setStudentsForClass === "function") {
      setStudentsForClass(
        studentCollection,
        classKey,
        updatedList
      );
    }

    setIsAdding(false);
    setEditingStudent(null);

    try {
      const oldRef = doc(
        db,
        "USERS",
        username,
        studentCollection,
        classKey,
        "HOCSINH",
        maCu
      );

      if (maCu === maMoi) {
        await updateDoc(oldRef, {
          hoVaTen: ten,
          ghiChu: newGhiChu.trim(),
        });

        return;
      }

      const newRef = doc(
        db,
        "USERS",
        username,
        studentCollection,
        classKey,
        "HOCSINH",
        maMoi
      );

      const newSnap = await getDoc(newRef);

      if (newSnap.exists()) {
        alert(`Mã định danh "${maMoi}" đã tồn tại.`);

        setStudents(oldStudents);

        if (typeof setStudentsForClass === "function") {
          setStudentsForClass(
            studentCollection,
            classKey,
            oldStudents
          );
        }

        return;
      }

      const oldSnap = await getDoc(oldRef);

      if (!oldSnap.exists()) {
        throw new Error(
          "Không tìm thấy học sinh với mã định danh cũ."
        );
      }

      const oldData = oldSnap.data();

      await setDoc(newRef, {
        ...oldData,
        maDinhDanh: maMoi,
        hoVaTen: ten,
        ghiChu: newGhiChu.trim(),
      });

      await deleteDoc(oldRef);
    } catch (err) {
      console.error("Lỗi update Firestore:", err);

      setStudents(oldStudents);

      if (typeof setStudentsForClass === "function") {
        setStudentsForClass(
          studentCollection,
          classKey,
          oldStudents
        );
      }

      alert("Không thể lưu thông tin học sinh.");
    }
  };

  // =========================================================
  // XÓA HỌC SINH
  // =========================================================
  const handleDeleteStudent = async (student) => {
    if (!student || !username || !selectedClass) return;

    const ma = student.maDinhDanh;
    const classKey = normalizeClassKey(selectedClass);

    setIsAdding(false);
    setEditingStudent(null);

    const oldStudents = students;

    const updatedStudents = students
      .filter((s) => s.maDinhDanh !== ma)
      .map((s, i) => ({
        ...s,
        stt: i + 1,
      }));

    setStudents(updatedStudents);

    if (typeof setStudentsForClass === "function") {
      setStudentsForClass(
        studentCollection,
        classKey,
        updatedStudents
      );
    }

    try {
      await deleteDoc(
        doc(
          db,
          "USERS",
          username,
          studentCollection,
          classKey,
          "HOCSINH",
          ma
        )
      );
    } catch (err) {
      console.error("Lỗi khi xóa học sinh:", err);

      setStudents(oldStudents);

      if (typeof setStudentsForClass === "function") {
        setStudentsForClass(
          studentCollection,
          classKey,
          oldStudents
        );
      }
    }

    setHoveredHS(null);
  };

  // =========================================================
  // THÊM LỚP
  // =========================================================
  const handleAddClass = async () => {
    if (!newClass.trim()) return;

    const input = newClass
      .toUpperCase()
      .replace(/\s+/g, "");

    let generatedClasses = [];

    const parts = input.split(",");

    for (let part of parts) {
      const matchLetter = part.match(
        /^(\d+)([A-Z])->(\d+)?([A-Z])$/
      );

      if (matchLetter) {
        const grade = matchLetter[1];

        const start = matchLetter[2].charCodeAt(0);
        const end = matchLetter[4].charCodeAt(0);

        if (start > end) continue;

        for (let c = start; c <= end; c++) {
          generatedClasses.push(
            `${grade}${String.fromCharCode(c)}`
          );
        }

        continue;
      }

      const matchNumber = part.match(
        /^(\d+)\.(\d+)->(\d+)\.(\d+)$/
      );

      if (matchNumber) {
        const grade = matchNumber[1];

        const start = Number(matchNumber[2]);
        const end = Number(matchNumber[4]);

        if (start > end) continue;

        for (let i = start; i <= end; i++) {
          generatedClasses.push(`${grade}.${i}`);
        }

        continue;
      }

      if (/^\d+(\.\d+|[A-Z])$/.test(part)) {
        generatedClasses.push(part);
      }
    }

    if (generatedClasses.length === 0) {
      alert("Định dạng không hợp lệ!");
      return;
    }

    const currentClasses = Array.isArray(classes)
      ? classes
      : [];

    const uniqueNew = generatedClasses.filter(
      (cls) => !currentClasses.includes(cls)
    );

    if (uniqueNew.length === 0) {
      alert("Các lớp đã tồn tại!");
      return;
    }

    const updated = [
      ...currentClasses,
      ...uniqueNew,
    ].sort();

    try {
      await updateClasses(updated);
      await setSelectedClass(uniqueNew[0]);

      setAddingClass(false);
      setNewClass("");
    } catch (err) {
      console.error("Lỗi khi thêm lớp:", err);
      alert("Không thể thêm lớp.");
    }
  };

  // =========================================================
  // MỞ GIAO DIỆN CHỌN LỚP ĐỂ XÓA
  // =========================================================
  const handleOpenDeleteClassDialog = () => {
    setSelectedClassesToDelete([]);
    setDeleteClassDialogOpen(true);
  };

  // =========================================================
  // CHỌN / BỎ CHỌN MỘT LỚP
  // =========================================================
  const handleToggleDeleteClass = (className) => {
    setSelectedClassesToDelete((prev) =>
      prev.includes(className)
        ? prev.filter((cls) => cls !== className)
        : [...prev, className]
    );
  };

  // =========================================================
  // CHỌN / BỎ CHỌN TẤT CẢ
  // =========================================================
  const handleToggleAllDeleteClasses = () => {
    if (
      selectedClassesToDelete.length === classes.length
    ) {
      setSelectedClassesToDelete([]);
    } else {
      setSelectedClassesToDelete([...classes]);
    }
  };

  // =========================================================
  // XÓA CÁC LỚP ĐÃ CHỌN
  // =========================================================
  const handleDeleteClass = async () => {
    if (selectedClassesToDelete.length === 0) {
      alert("Vui lòng chọn ít nhất một lớp để xóa.");
      return;
    }

    const currentClasses = Array.isArray(classes)
      ? classes
      : [];

    const updated = currentClasses
      .filter(
        (cls) => !selectedClassesToDelete.includes(cls)
      )
      .sort();

    let nextClass = selectedClass;

    if (selectedClassesToDelete.includes(selectedClass)) {
      nextClass = updated[0] || "";
    }

    try {
      await updateClasses(updated);
      await setSelectedClass(nextClass);

      setSelectedClassesToDelete([]);
      setDeleteClassDialogOpen(false);
    } catch (err) {
      console.error("Lỗi khi xóa lớp:", err);
      alert("Không thể xóa lớp.");
    }
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        background:
          "linear-gradient(to bottom, #e3f2fd, #bbdefb)",
        pt: 3,
        px: 3,
      }}
    >
      <Paper
        elevation={6}
        sx={{
          p: 4,
          borderRadius: 3,
          width: "100%",
          maxWidth: 800,
          bgcolor: "white",
          position: "relative",
        }}
      >
        {/* =================================================
            NÚT ĐÓNG
        ================================================= */}
        <IconButton
          onClick={() => window.close()}
          sx={{
            position: "absolute",
            top: 12,
            right: 12,
            color: "#64748b",
            backgroundColor: "#f1f5f9",
            "&:hover": {
              backgroundColor: "#e2e8f0",
              color: "#ef4444",
            },
            boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
          }}
        >
          <CloseIcon />
        </IconButton>

        {/* =================================================
            ICON CÔNG CỤ
        ================================================= */}
        <Box
          sx={{
            position: "absolute",
            top: 12,
            left: 12,
            display: "flex",
            gap: 1,
            zIndex: 1000,
          }}
        >
          {/* IMPORT EXCEL */}
          <Tooltip title="Tải danh sách học sinh từ Excel">
            <IconButton
              onClick={handleUploadClick}
              sx={{
                color: "#1976d2",
                bgcolor: "rgba(25,118,210,0.1)",
                "&:hover": {
                  bgcolor: "rgba(25,118,210,0.2)",
                },
              }}
            >
              <FileUploadIcon />
            </IconButton>
          </Tooltip>

          {/* IMPORT THƯ MỤC */}
          {/*<Tooltip title="Tải thư mục danh sách học sinh từ C1">
            <IconButton
              onClick={() =>
                folderInputRef.current?.click()
              }
              sx={{
                color: "#2e7d32",
                bgcolor: "rgba(46,125,50,0.1)",
                "&:hover": {
                  bgcolor: "rgba(46,125,50,0.2)",
                },
              }}
            >
              <FolderOpenIcon />
            </IconButton>
          </Tooltip>*/}
        </Box>

        {/* =================================================
            TIÊU ĐỀ
        ================================================= */}
        <Box
          sx={{
            textAlign: "center",
            mt: {
              xs: 4,
              sm: 0,
            },
            mb: 3,
          }}
        >
          <Typography
            variant="h5"
            fontWeight="bold"
            sx={{
              color: "#1976d2",
            }}
          >
            DANH SÁCH HỌC SINH
          </Typography>
        </Box>

        {/* =================================================
            CHỌN LỚP & QUẢN LÝ LỚP
        ================================================= */}
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 1.5,
            mb: 2.5,
            width: "100%",
          }}
        >
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 1.5,
              flexWrap: "wrap",
            }}
          >
            <FormControl
              size="small"
              sx={{
                width: 110,
                flexShrink: 0,
              }}
            >
              <InputLabel>Lớp</InputLabel>

              <Select
                value={selectedClass}
                onChange={handleClassChange}
                label="Lớp"
                sx={{
                  height: 42,
                  backgroundColor: "#fff",
                  borderRadius: 1.5,
                  fontSize: 14,
                  fontWeight: 500,
                }}
              >
                {classes.map((cls) => (
                  <MenuItem
                    key={cls}
                    value={cls}
                  >
                    {cls}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            {/* THÊM LỚP */}
            <Tooltip title="Thêm lớp">
              <IconButton
                onClick={() => setAddingClass(true)}
                sx={{
                  color: "#fff",
                  bgcolor: "#22c55e",
                  width: 34,
                  height: 34,
                  flexShrink: 0,
                  "&:hover": {
                    bgcolor: "#16a34a",
                  },
                }}
              >
                <AddIcon />
              </IconButton>
            </Tooltip>

            {/* XÓA LỚP */}
            <Tooltip title="Xóa lớp">
              <IconButton
                onClick={handleOpenDeleteClassDialog}
                sx={{
                  color: "#fff",
                  bgcolor: "#ef4444",
                  width: 34,
                  height: 34,
                  flexShrink: 0,
                  "&:hover": {
                    bgcolor: "#dc2626",
                  },
                }}
              >
                <DeleteIcon />
              </IconButton>
            </Tooltip>
          </Box>

          {/* HÀNG THÊM LỚP */}
          {addingClass && (
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 1,
                flexWrap: "wrap",
              }}
            >
              <TextField
                size="small"
                label="Tên lớp"
                placeholder="VD: 4.1->4.6"
                value={newClass}
                onChange={(e) =>
                  setNewClass(e.target.value)
                }
                sx={{
                  width: 240,
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    handleAddClass();
                  }
                }}
              />

              <Button
                variant="contained"
                color="success"
                onClick={handleAddClass}
                sx={{
                  textTransform: "none",
                  fontWeight: 700,
                  borderRadius: "8px",
                  px: 2,
                }}
              >
                Thêm
              </Button>

              <Button
                variant="outlined"
                onClick={() => {
                  setAddingClass(false);
                  setNewClass("");
                }}
                sx={{
                  textTransform: "none",
                  borderRadius: "8px",
                  px: 2,
                }}
              >
                Hủy
              </Button>
            </Box>
          )}
        </Box>

        {/* =================================================
            TIẾN TRÌNH UPLOAD
        ================================================= */}
        {uploading && (
          <Box
            sx={{
              mt: 2,
              mb: 2,
              display: "flex",
              justifyContent: "center",
            }}
          >
            <Box
              sx={{
                width: "25%",
                minWidth: 220,
              }}
            >
              <LinearProgress
                variant="determinate"
                value={uploadProgress}
                sx={{
                  height: 3,
                  borderRadius: 5,
                  bgcolor: "rgba(25,118,210,0.15)",
                  "& .MuiLinearProgress-bar": {
                    borderRadius: 5,
                  },
                  mb: 1,
                }}
              />

              <Typography
                fontSize={14}
                mb={0.5}
                textAlign="center"
              >
                Đang tải dữ liệu: {uploadProgress}%
              </Typography>
            </Box>
          </Box>
        )}

        {/* =================================================
            BẢNG DANH SÁCH HỌC SINH
        ================================================= */}
        <TableContainer
          component={Paper}
          sx={{
            boxShadow: "none",
            border: "1px solid rgba(0,0,0,0.12)",
            overflowX: "auto",
          }}
        >
          <Table
            size="small"
            sx={{
              tableLayout: "fixed",
              minWidth: 520,
              borderCollapse: "separate",
              borderSpacing: 0,
            }}
          >
            <TableHead>
              <TableRow>
                {/* STT */}
                <TableCell
                  align="center"
                  sx={{
                    width: 55,
                    minWidth: 55,
                    maxWidth: 55,
                    bgcolor: "#1976d2",
                    color: "#fff",
                    border: "1px solid rgba(255,255,255,0.4)",
                    fontWeight: 700,
                  }}
                >
                  STT
                </TableCell>

                {/* MÃ ĐỊNH DANH */}
                <TableCell
                  align="center"
                  sx={{
                    width: 135,
                    minWidth: 135,
                    maxWidth: 135,
                    bgcolor: "#1976d2",
                    color: "#fff",
                    border: "1px solid rgba(255,255,255,0.4)",
                    fontWeight: 700,
                  }}
                >
                  MÃ ĐỊNH DANH
                </TableCell>

                {/* HỌ VÀ TÊN */}
                <TableCell
                  align="center"
                  sx={{
                    width: 210,
                    minWidth: 210,
                    maxWidth: 210,
                    bgcolor: "#1976d2",
                    color: "#fff",
                    border: "1px solid rgba(255,255,255,0.4)",
                    fontWeight: 700,
                  }}
                >
                  HỌ VÀ TÊN
                </TableCell>

                {/* ĐIỀU CHỈNH */}
                <TableCell
                  align="center"
                  sx={{
                    width: 120,
                    minWidth: 120,
                    maxWidth: 120,
                    bgcolor: "#1976d2",
                    color: "#fff",
                    border: "1px solid rgba(255,255,255,0.4)",
                    fontWeight: 700,
                  }}
                >
                  ĐIỀU CHỈNH
                </TableCell>
              </TableRow>
            </TableHead>

            <TableBody>
              {students.map((s) => {
                const isSpecialStudent = [
                  "khuyết tật",
                  "chuyển trường",
                  "bỏ học",
                ].includes(
                  String(s.ghiChu || "")
                    .trim()
                    .toLowerCase()
                );

                return (
                  <TableRow
                    key={s.maDinhDanh}
                    onMouseEnter={() =>
                      setHoveredHS(s.maDinhDanh)
                    }
                    onMouseLeave={() =>
                      setHoveredHS(null)
                    }
                    sx={{
                      backgroundColor: isSpecialStudent
                        ? "#f3f3f3"
                        : "inherit",
                      color: isSpecialStudent
                        ? "red"
                        : "inherit",
                      "& td": {
                        color: isSpecialStudent
                          ? "red"
                          : "inherit",
                      },
                      "&:hover": {
                        backgroundColor: isSpecialStudent
                          ? "#d6d6d6"
                          : "rgba(25,118,210,0.05)",
                      },
                    }}
                  >
                    {/* STT */}
                    <TableCell
                      align="center"
                      sx={{
                        width: 55,
                        border: "1px solid rgba(0,0,0,0.12)",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {s.stt}
                    </TableCell>

                    {/* MÃ */}
                    <TableCell
                      align="center"
                      sx={{
                        width: 135,
                        border: "1px solid rgba(0,0,0,0.12)",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {s.maDinhDanh}
                    </TableCell>

                    {/* HỌ TÊN */}
                    <TableCell
                      onClick={() => {
                        setSelectedHS((prev) =>
                          prev === s.maDinhDanh
                            ? null
                            : s.maDinhDanh
                        );
                      }}
                      sx={{
                        width: 210,
                        border: "1px solid rgba(0,0,0,0.12)",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        cursor: {
                          xs: "pointer",
                          sm: "default",
                        },
                        userSelect: "none",
                        WebkitTapHighlightColor:
                          "transparent",
                      }}
                    >
                      {s.hoVaTen}
                    </TableCell>

                    {/* ĐIỀU CHỈNH */}
                    <TableCell
                      align="center"
                      sx={{
                        width: 120,
                        minWidth: 120,
                        border: "1px solid rgba(0,0,0,0.12)",
                        height: 30,
                      }}
                    >
                      <Box
                        sx={{
                          display: "flex",
                          justifyContent: "center",
                          gap: 0.5,
                          visibility: {
                            xs:
                              selectedHS ===
                              s.maDinhDanh
                                ? "visible"
                                : "hidden",
                            sm:
                              hoveredHS ===
                              s.maDinhDanh
                                ? "visible"
                                : "hidden",
                          },
                        }}
                      >
                        {/* THÊM */}
                        <IconButton
                          size="small"
                          color="success"
                          onClick={() => {
                            setIsAdding(true);
                            setEditingStudent(null);
                            setNewName("");
                            setNewMaDinhDanh("");
                            setNewGhiChu("");
                          }}
                        >
                          <PersonAddIcon fontSize="small" />
                        </IconButton>

                        {/* SỬA */}
                        <IconButton
                          size="small"
                          color="primary"
                          onClick={() =>
                            handleEditStudent(s)
                          }
                        >
                          <EditIcon fontSize="small" />
                        </IconButton>

                        {/* XÓA */}
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => {
                            setStudentToDelete(s);
                            setDeleteDialogOpen(true);
                          }}
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Box>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* ===================================================
          FILE EXCEL
      =================================================== */}
      <input
        ref={fileInputRef}
        type="file"
        hidden
        accept=".xlsx"
        multiple
        onChange={handleFileChange}
      />

      {/* ===================================================
          THƯ MỤC HỌC SINH
      =================================================== */}
      <input
        ref={folderInputRef}
        type="file"
        hidden
        multiple
        webkitdirectory=""
        onChange={handleFileChange}
      />

      {/* ===================================================
          DIALOG THÊM / SỬA / XÓA
      =================================================== */}
      <EditStudentDialog
        open={
          isAdding ||
          !!editingStudent ||
          deleteDialogOpen
        }
        onClose={() => {
          setIsAdding(false);
          setEditingStudent(null);
          setDeleteDialogOpen(false);
          setStudentToDelete(null);
        }}
        student={editingStudent || studentToDelete}
        newName={newName}
        setNewName={setNewName}
        newMaDinhDanh={newMaDinhDanh}
        setNewMaDinhDanh={setNewMaDinhDanh}
        newGhiChu={newGhiChu}
        setNewGhiChu={setNewGhiChu}
        isAdding={isAdding}
        onSave={
          isAdding
            ? handleAddStudent
            : handleSaveStudent
        }
        isConfirm={deleteDialogOpen}
        onConfirm={async () => {
          if (studentToDelete) {
            await handleDeleteStudent(
              studentToDelete
            );
            setDeleteDialogOpen(false);
            setStudentToDelete(null);
          }
        }}
      />

      {/* ===================================================
          DIALOG KHỞI TẠO DATA
      =================================================== */}
      <CreateDataConfirmDialog
        open={createDataDialogOpen}
        onClose={() =>
          setCreateDataDialogOpen(false)
        }
        configData={config}
      />

      {/* ===================================================
          DIALOG CHỌN LỚP ĐỂ XÓA
      =================================================== */}
      <Dialog
        open={deleteClassDialogOpen}
        onClose={() => {
          setDeleteClassDialogOpen(false);
          setSelectedClassesToDelete([]);
        }}
        fullWidth
        maxWidth={false}
        PaperProps={{
          sx: {
            width: "320px",
            maxWidth: "calc(100% - 32px)",
            borderRadius: 3,
          },
        }}
      >
        <DialogTitle
          sx={{
            fontWeight: "bold",
            color: "#1976d2",
            textAlign: "center",
            pb: 1,
          }}
        >
          XÓA LỚP
        </DialogTitle>

        <DialogContent>
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              px: 1,
              py: 0.5,
            }}
          >
            <FormControlLabel
              control={
                <Checkbox
                  checked={
                    classes.length > 0 &&
                    selectedClassesToDelete.length ===
                      classes.length
                  }
                  indeterminate={
                    selectedClassesToDelete.length > 0 &&
                    selectedClassesToDelete.length <
                      classes.length
                  }
                  onChange={handleToggleAllDeleteClasses}
                  color="error"
                  disabled={classes.length === 0}
                />
              }
              label={
                <Typography fontWeight={600}>
                  Chọn tất cả
                </Typography>
              }
            />

            <Typography
              variant="body2"
              sx={{
                color: "#64748b",
                fontWeight: 500,
              }}
            >
              Đã chọn: {selectedClassesToDelete.length}/
              {classes.length}
            </Typography>
          </Box>

          <Divider />

          <Box
            sx={{
              mt: 1.5,
              maxHeight: 380,
              overflowY: "auto",
            }}
          >
            {classes.length === 0 ? (
              <Typography
                sx={{
                  textAlign: "center",
                  py: 4,
                  color: "#64748b",
                }}
              >
                Chưa có lớp nào.
              </Typography>
            ) : (
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: {
                    xs: "repeat(2, minmax(120px, 1fr))",
                    sm: "repeat(3, minmax(130px, 1fr))",
                    md: "repeat(5, minmax(120px, 1fr))",
                  },
                  gap: 1,
                  alignItems: "start",
                }}
              >
                {Object.entries(
                  classes.reduce((groups, cls) => {
                    const grade = String(cls).split(".")[0];

                    if (!groups[grade]) {
                      groups[grade] = [];
                    }

                    groups[grade].push(cls);

                    return groups;
                  }, {})
                )
                  .sort(([a], [b]) => Number(a) - Number(b))
                  .map(([grade, gradeClasses]) => (
                    <Paper
                      key={grade}
                      elevation={0}
                      sx={{
                        border: "1px solid #e2e8f0",
                        borderRadius: 2,
                        overflow: "hidden",
                        backgroundColor: "#fff",
                      }}
                    >
                      <Box
                        sx={{
                          py: 0.8,
                          textAlign: "center",
                          backgroundColor: "#f1f5f9",
                          borderBottom:
                            "1px solid #e2e8f0",
                        }}
                      >
                        <Typography
                          sx={{
                            fontWeight: 700,
                            color: "#1976d2",
                            fontSize: "0.9rem",
                          }}
                        >
                          KHỐI {grade}
                        </Typography>
                      </Box>

                      <Box sx={{ p: 0.5 }}>
                        {gradeClasses
                          .sort((a, b) => {
                            const na = Number(
                              String(a).split(".")[1]
                            );

                            const nb = Number(
                              String(b).split(".")[1]
                            );

                            return na - nb;
                          })
                          .map((cls) => {
                            const checked =
                              selectedClassesToDelete.includes(
                                cls
                              );

                            return (
                              <Box
                                key={cls}
                                sx={{
                                  width: "100%",
                                  borderRadius: 1,
                                  backgroundColor: checked
                                    ? "rgba(239, 68, 68, 0.08)"
                                    : "transparent",
                                  transition:
                                    "background-color 0.15s",
                                  "&:hover": {
                                    backgroundColor: checked
                                      ? "rgba(239, 68, 68, 0.12)"
                                      : "#f8fafc",
                                  },
                                }}
                              >
                                <FormControlLabel
                                  sx={{
                                    width: "100%",
                                    margin: 0,
                                    px: 0.5,
                                    py: 0.15,
                                  }}
                                  control={
                                    <Checkbox
                                      checked={checked}
                                      onChange={() =>
                                        handleToggleDeleteClass(
                                          cls
                                        )
                                      }
                                      color="error"
                                      size="small"
                                    />
                                  }
                                  label={
                                    <Typography
                                      sx={{
                                        fontWeight: 600,
                                        fontSize: "0.9rem",
                                        color: checked
                                          ? "#dc2626"
                                          : "#1e293b",
                                      }}
                                    >
                                      {cls}
                                    </Typography>
                                  }
                                />
                              </Box>
                            );
                          })}
                      </Box>
                    </Paper>
                  ))}
              </Box>
            )}
          </Box>
        </DialogContent>

        <DialogActions
          sx={{
            px: 3,
            pb: 2,
            pt: 1,
            gap: 1,
            justifyContent: "center",
          }}
        >
          <Button
            variant="outlined"
            onClick={() => {
              setDeleteClassDialogOpen(false);
              setSelectedClassesToDelete([]);
            }}
            sx={{
              textTransform: "none",
              borderRadius: "8px",
              minWidth: 100,
            }}
          >
            Hủy
          </Button>

          <Button
            variant="contained"
            color="error"
            disabled={
              selectedClassesToDelete.length === 0
            }
            onClick={handleDeleteClass}
            sx={{
              textTransform: "none",
              borderRadius: "8px",
              minWidth: 100,
              fontWeight: 700,
            }}
          >
            Xóa
            {selectedClassesToDelete.length > 0
              ? ` (${selectedClassesToDelete.length})`
              : ""}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}