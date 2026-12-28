
import React, { useState, useEffect, useContext } from "react";

// ================= MUI =================
import {
  Box,
  Paper,
  Typography,
  TextField,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  CircularProgress,
  IconButton,
  Stack,
  Tooltip,
  Snackbar,
  Alert,
} from "@mui/material";

// ================= ICONS =================
import { Delete, FileDownload } from "@mui/icons-material";
import CloseIcon from "@mui/icons-material/Close";

// ================= DIALOG =================
import DeleteDataClassesDialog from "../dialog/DeleteDataClassesDialog";
import DeleteStudentConfirmDialog from "../dialog/DeleteStudentConfirmDialog";
import ConfirmExportExcelDialog from "../dialog/ConfirmExportExcelDialog";

// ================= FIREBASE =================
import { db } from "../firebase";
import {
  collection,
  getDocs,
  doc,
  updateDoc,
  deleteField,
  writeBatch,
} from "firebase/firestore";

// ================= CONTEXT =================
import { ConfigContext } from "../context/ConfigContext";
import { useSelectedClass } from "../context/SelectedClassContext";

// ================= UTILS =================
import { exportKetQuaExcel } from "../utils/exportKetQuaExcel";

// =====================================================
// CẤU HÌNH CÁC LOẠI KIỂM TRA
// =====================================================

const EXAM_TYPES = {
  
  ktbc: {
    label: "Kiểm tra bài cũ",
    collection: "KIEMTRA_BAICU",
    dataKey: "ktbc",
    scoreField: "diem",
    dateField: "ngayLam",
    durationField: "thoiGianLamBai",
    hasWeek: true,
    nestedBySubject: true,
  },

  phieu_hoc_tap: {
    label: "Phiếu học tập",
    collection: "PHIEU_HOCTAP",
    dataKey: "pht",
    scoreField: "diem",
    dateField: "ngayLam",
    durationField: "thoiGianLamBai",
    hasWeek: true,
    nestedBySubject: false,
  },

  bai_tap_tuan: {
    label: "Bài tập tuần",
    collection: "BAI_TAP_TUAN",
    dataKey: "dgtx",
    scoreField: "diem",
    dateField: "ngayLam",
    durationField: "thoiGianLamBai",
    hasWeek: true,
    nestedBySubject: true,
  },

  ontap: {
    label: "Ôn tập",
    collection: "ON_TAP",
    dataKey: "ontap",
    scoreField: "diem",
    dateField: "ngayLam",
    durationField: "thoiGianLamBai",
    hasWeek: false,
    nestedBySubject: true,
  },

  ktdk: {
    label: "Kiểm tra định kỳ",
    collection: "KIEM_TRA_DINH_KI",
    dataKey: "ktdk",
    scoreField: "lyThuyet",
    dateField: "ngayKiemTra",
    durationField: "thoiGianLamBai",
    hasWeek: false,
    nestedBySubject: true,
  },

  ban_do: {
    label: "Bản đồ kho báu",
    collection: "BAN_DO_KHO_BAU",
    dataKey: "banDoKhoBau",
    scoreField: "BDKB_diem",
    dateField: "ngayLam",
    durationField: "thoiGianLamBai",
    hasWeek: true,
    nestedBySubject: false,
  },

  dau_truong: {
    label: "Đấu trường tri thức",
    collection: "DAU_TRUONG_TRI_THUC",
    dataKey: "dauTruongTriThuc",
    scoreField: "DT_diem",
    dateField: "ngayLam",
    durationField: "thoiGianLamBai",
    hasWeek: true,
    nestedBySubject: false,
  },
};

// =====================================================
// HÀM HỖ TRỢ
// =====================================================

const normalizeText = (value = "") =>
  String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .trim()
    .toLowerCase();

const compareVietnameseName = (a, b) => {
  const nameA = (a || "").trim().split(/\s+/).reverse();
  const nameB = (b || "").trim().split(/\s+/).reverse();

  const len = Math.max(nameA.length, nameB.length);

  for (let i = 0; i < len; i++) {
    const result = (nameA[i] || "").localeCompare(
      nameB[i] || "",
      "vi"
    );

    if (result !== 0) return result;
  }

  return 0;
};

const hasScore = (value) =>
  value !== "" && value !== null && value !== undefined;

const getWeekKey = (week) => `tuan_${week}`;

// Chuyển tên môn thành tên trường trong Firestore
const getSubjectKey = (subject) => {
  const map = {
    "Tin học": "TinHoc",
    "Công nghệ": "CongNghe",
  };

  return map[subject] || subject;
};

// =====================================================
// COMPONENT
// =====================================================

export default function TongHopKQ() {
  // ================= CONTEXT =================

  const { config, username } = useContext(ConfigContext);

  const {
    classes: classesList = [],
    selectedClass: selectedLop,
    setSelectedClass: setSelectedLop,
  } = useSelectedClass();

  const namHocKey = (
    config?.namHoc || "2026-2027"
  ).replace(/-/g, "_");

  // ================= BỘ LỌC =================

  const [selectedMon, setSelectedMon] = useState("Tin học");

  const [ExamType, setExamType] = useState("ktdk");

  const [selectedWeek, setSelectedWeek] = useState("all");

  // ================= DATA =================

  const [results, setResults] = useState([]);

  const [loading, setLoading] = useState(false);

  // ================= SNACKBAR =================

  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState("");
  const [snackbarSeverity, setSnackbarSeverity] = useState("success");

  // ================= DIALOG =================

  const [openExportDialog, setOpenExportDialog] = useState(false);

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const [hoverRow, setHoverRow] = useState(null);

  const [deleteItem, setDeleteItem] = useState(null);

  const [openDeleteRow, setOpenDeleteRow] = useState(false);

  // ================= HỌC KỲ =================

  const hocKyMap = {
    "Giữa kỳ I": "GKI",
    "Cuối kỳ I": "CKI",
    "Giữa kỳ II": "GKII",
    "Cuối năm": "CN",
  };

  const hocKyCode = hocKyMap[config?.hocKy];

  const currentExam = EXAM_TYPES[ExamType];

  // ================= STYLE =================

  const circleIconStyle = {
    bgcolor: "white",
    boxShadow: 1,
    p: 0.5,
    width: 35,
    height: 35,
    "& svg": {
      fontSize: 20,
    },
    "&:hover": {
      bgcolor: "primary.light",
      color: "white",
    },
  };

  const snackbarStyleMap = {
    success: {
      backgroundColor: "#2e7d32",
      color: "#fff",
      fontWeight: "bold",
    },
    error: {
      backgroundColor: "#d32f2f",
      color: "#fff",
      fontWeight: "bold",
    },
    warning: {
      backgroundColor: "#ed6c02",
      color: "#fff",
      fontWeight: "bold",
    },
    info: {
      backgroundColor: "#0288d1",
      color: "#fff",
      fontWeight: "bold",
    },
  };

  // =====================================================
  // FIRESTORE REFERENCE
  // =====================================================

  const getStudentCollection = (classKey, examType) => {
    const exam = EXAM_TYPES[examType];

    return collection(
      db,
      "USERS",
      username,
      `DATA_${namHocKey}`,
      exam.collection,
      "LOP",
      classKey,
      "HOCSINH"
    );
  };

  const getStudentDoc = (
    classKey,
    studentId,
    examType
  ) => {
    const exam = EXAM_TYPES[examType];

    return doc(
      db,
      "USERS",
      username,
      `DATA_${namHocKey}`,
      exam.collection,
      "LOP",
      classKey,
      "HOCSINH",
      String(studentId)
    );
  };

  // =====================================================
  // LẤY NHÁNH DỮ LIỆU HOẠT ĐỘNG
  // =====================================================

  const getActivityData = (d, examType) => {
    const exam = EXAM_TYPES[examType];

    if (!exam) return {};

    // Các loại có cấu trúc:
    // TinHoc -> ktbc -> tuan_1
    // TinHoc -> dgtx -> tuan_1
    if (exam.nestedBySubject) {
      const subjectKey = getSubjectKey(selectedMon);

      return (
        d?.[subjectKey]?.[exam.dataKey] || {}
      );
    }

    // Các loại có cấu trúc trực tiếp
    return d?.[exam.dataKey] || {};
  };

  // =====================================================
  // LẤY ĐƯỜNG DẪN FIRESTORE CỦA HOẠT ĐỘNG
  // =====================================================

  const getActivityPath = (examType) => {
    const exam = EXAM_TYPES[examType];

    if (!exam) return "";

    if (exam.nestedBySubject) {
      const subjectKey = getSubjectKey(selectedMon);

      return `${subjectKey}.${exam.dataKey}`;
    }

    return exam.dataKey;
  };

  // =====================================================
  // ĐỌC KẾT QUẢ CỦA MỘT HỌC SINH
  // =====================================================

  const getStudentResults = (docSnap, examType) => {
    const d = docSnap.data();

    const exam = EXAM_TYPES[examType];

    // Lọc môn học
    if (
      normalizeText(d.mon) !== normalizeText(selectedMon)
    ) {
      return [];
    }

    // =========================================
    // KTĐK: KHÔNG CÓ TUẦN
    // =========================================
    if (examType === "ktdk") {
      if (!hocKyCode) return [];

      const subjectKey = getSubjectKey(selectedMon);
      const node = d?.[subjectKey]?.ktdk?.[hocKyCode] || {};

      if (!hasScore(node.lyThuyet)) return [];

      return [
        {
          docId: docSnap.id,
          hoVaTen: d.hoVaTen || "",
          diem: node.lyThuyet,
          ngayHienThi: node.ngayKiemTra || "",
          thoiGianLamBai: node.thoiGianLamBai || "",
          week: "",
          weekKey: "",
          examType,
          collectionName: exam.collection,
          dataKey: exam.dataKey,
          resultPath: `${subjectKey}.ktdk.${hocKyCode}`,
        },
      ];
    }

        // =========================================
    // ÔN TẬP: ĐỌC THEO HỌC KỲ, KHÔNG CÓ TUẦN
    // =========================================
    if (examType === "ontap") {
      if (!hocKyCode) return [];

      const subjectKey = getSubjectKey(selectedMon);

      const node = d?.[subjectKey]?.[hocKyCode] || {};

      const score = node.diem ?? node.TN_diem;

      if (!hasScore(score)) return [];

      return [
        {
          docId: docSnap.id,
          hoVaTen: d.hoVaTen || "",
          diem: score,
          ngayHienThi: node.ngayLam || "",
          thoiGianLamBai: node.thoiGianLamBai || "",
          soLanLam: node.soLanLam ?? 0,
          week: "",
          weekKey: "",
          examType,
          collectionName: exam.collection,
          dataKey: exam.dataKey,
          resultPath: `${subjectKey}.${hocKyCode}`,
        },
      ];
    }

    // =========================================
    // CÁC LOẠI KIỂM TRA THEO TUẦN
    // =========================================

    const activityData = getActivityData(d, examType);

    const allWeeks = Object.keys(activityData)
      .filter((key) => /^tuan_\d+$/i.test(key))
      .sort((a, b) => {
        const weekA = Number(a.replace("tuan_", ""));
        const weekB = Number(b.replace("tuan_", ""));
        return weekA - weekB;
      });

    const selectedWeeks =
      selectedWeek === "all"
        ? allWeeks
        : allWeeks.filter(
            (key) => key === getWeekKey(selectedWeek)
          );

    const activityPath = getActivityPath(examType);

    return selectedWeeks
      .map((weekKey) => {
        const node = activityData[weekKey] || {};

        const score = node[exam.scoreField];

        if (!hasScore(score)) return null;

        return {
          docId: docSnap.id,
          hoVaTen: d.hoVaTen || "",
          diem: score,
          ngayHienThi: node[exam.dateField] || "",
          thoiGianLamBai: node[exam.durationField] || "",
          week: weekKey.replace("tuan_", ""),
          weekKey,
          examType,
          collectionName: exam.collection,
          dataKey: exam.dataKey,
          resultPath: `${activityPath}.${weekKey}`,
        };
      })
      .filter(Boolean);
  };

  // =====================================================
  // LOAD KẾT QUẢ
  // =====================================================

  const loadResults = async () => {
    if (
      !username ||
      !selectedLop ||
      !selectedMon ||
      !currentExam
    ) {
      setResults([]);
      return;
    }

    if (
      ["ktdk", "ontap"].includes(ExamType) &&
      !hocKyCode
    ) {
      setResults([]);
      return;
    }

    setLoading(true);

    try {
      const classKey = selectedLop.replace(/\./g, "_");

      const colRef = getStudentCollection(
        classKey,
        ExamType
      );

      const snapshot = await getDocs(colRef);

      if (snapshot.empty) {
        setResults([]);
        return;
      }

      let data = [];

      snapshot.docs.forEach((docSnap) => {
        const studentResults = getStudentResults(
          docSnap,
          ExamType
        );

        data.push(...studentResults);
      });

      data.sort((a, b) =>
        compareVietnameseName(a.hoVaTen, b.hoVaTen)
      );

      setResults(
        data.map((item, index) => ({
          ...item,
          stt: index + 1,
        }))
      );
    } catch (err) {
      console.error("Lỗi khi load kết quả:", err);

      setResults([]);

      setSnackbarSeverity("error");
      setSnackbarMessage("Lỗi khi tải kết quả kiểm tra!");
      setSnackbarOpen(true);
    } finally {
      setLoading(false);
    }
  };

  // =====================================================
  // EFFECT
  // =====================================================

  useEffect(() => {
    if (!username || !selectedLop || !selectedMon) {
      setResults([]);
      return;
    }

    loadResults();

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    username,
    namHocKey,
    selectedLop,
    selectedMon,
    ExamType,
    selectedWeek,
    config?.hocKy,
  ]);

  // =====================================================
  // ĐỔI LOẠI KIỂM TRA
  // =====================================================

  const handleChangeExamType = (value) => {
    setExamType(value);
    setSelectedWeek("all");
    setResults([]);
  };

  // =====================================================
  // XÓA MỘT KẾT QUẢ
  // =====================================================

  const handleResetStudent = async (student) => {
    if (!student || !username || !selectedLop) return;

    try {
      const classKey = selectedLop.replace(/\./g, "_");

      const docRef = getStudentDoc(
        classKey,
        student.docId,
        student.examType
      );

      // Xóa đúng tuần hoặc học kỳ được chọn
      await updateDoc(docRef, {
        [student.resultPath]: deleteField(),
      });

      setResults((prev) =>
        prev.filter(
          (item) =>
            !(
              item.docId === student.docId &&
              item.weekKey === student.weekKey &&
              item.examType === student.examType
            )
        )
      );

      setSnackbarSeverity("success");
      setSnackbarMessage("Đã xóa kết quả kiểm tra!");
      setSnackbarOpen(true);
    } catch (err) {
      console.error("Lỗi xóa kết quả:", err);

      setSnackbarSeverity("error");
      setSnackbarMessage("Xóa kết quả thất bại!");
      setSnackbarOpen(true);
    } finally {
      setOpenDeleteRow(false);
      setDeleteItem(null);
    }
  };

  // =====================================================
  // XÓA NHIỀU LỚP
  // =====================================================

  const handleResetMultipleClasses = async (
    selectedClasses
  ) => {
    if (!username || !selectedClasses?.length) return;

    if (
      ["ktdk", "ontap"].includes(ExamType) &&
      !hocKyCode
    ) return;

    try {
      setResults([]);

      setSnackbarSeverity("info");
      setSnackbarMessage("Đang xóa dữ liệu...");
      setSnackbarOpen(true);

      const exam = EXAM_TYPES[ExamType];

      const tasks = [];

      for (const lop of selectedClasses) {
        const classKey = lop.replace(/\./g, "_");

        const snapshot = await getDocs(
          getStudentCollection(classKey, ExamType)
        );

        snapshot.docs.forEach((docSnap) => {
          const d = docSnap.data();

          // Chỉ xóa kết quả của môn đang chọn
          if (
            normalizeText(d.mon) !== normalizeText(selectedMon)
          ) {
            return;
          }

          const docRef = getStudentDoc(
            classKey,
            docSnap.id,
            ExamType
          );

          let fieldPath;

          if (ExamType === "ktdk") {
            const subjectKey = getSubjectKey(selectedMon);
            fieldPath = `${subjectKey}.ktdk.${hocKyCode}`;

          } else if (ExamType === "ontap") {
            const subjectKey = getSubjectKey(selectedMon);
            fieldPath = `${subjectKey}.${hocKyCode}`;

          } else {
            const activityPath = getActivityPath(ExamType);

            if (selectedWeek === "all") {
              fieldPath = activityPath;
            } else {
              fieldPath = `${activityPath}.${getWeekKey(
                selectedWeek
              )}`;
            }
          }

          tasks.push({
            docRef,
            fieldPath,
          });
        });
      }

      const CHUNK_SIZE = 450;

      for (let i = 0; i < tasks.length; i += CHUNK_SIZE) {
        const batch = writeBatch(db);

        tasks
          .slice(i, i + CHUNK_SIZE)
          .forEach(({ docRef, fieldPath }) => {
            batch.update(docRef, {
              [fieldPath]: deleteField(),
            });
          });

        await batch.commit();
      }

      setSnackbarSeverity("success");
      setSnackbarMessage("Xóa dữ liệu hoàn tất!");
      setSnackbarOpen(true);

      await loadResults();
    } catch (err) {
      console.error("Xóa nhiều lớp thất bại:", err);

      setSnackbarSeverity("error");
      setSnackbarMessage("Xóa dữ liệu thất bại!");
      setSnackbarOpen(true);
    }
  };

  // =====================================================
  // XUẤT EXCEL
  // =====================================================

  const handleExportExcel = () => {
    setOpenExportDialog(true);
  };

  const handleConfirmExport = () => {
    setOpenExportDialog(false);

    if (!results.length) {
      setSnackbarSeverity("warning");
      setSnackbarMessage("Không có dữ liệu để xuất Excel!");
      setSnackbarOpen(true);
      return;
    }

    try {
      exportKetQuaExcel(
        results,
        selectedLop,
        selectedMon,
        config?.hocKy
      );

      setSnackbarSeverity("success");
      setSnackbarMessage("Xuất file Excel thành công!");
      setSnackbarOpen(true);
    } catch (err) {
      console.error("Lỗi xuất Excel:", err);

      setSnackbarSeverity("error");
      setSnackbarMessage("Xuất file Excel thất bại!");
      setSnackbarOpen(true);
    }
  };

  // =====================================================
  // DỮ LIỆU HIỂN THỊ
  // =====================================================

  const displayData =
    results.length > 0
      ? results
      : Array.from({ length: 5 }, (_, index) => ({
          stt: index + 1,
          docId: `empty-${index}`,
          hoVaTen: "",
          diem: "",
          ngayHienThi: "",
          thoiGianLamBai: "",
        }));

  // =====================================================
  // RENDER
  // =====================================================

  return (
    <Box
      sx={{
        minHeight: "100vh",
        background: "linear-gradient(to bottom, #e3f2fd, #bbdefb)",
        pt: 3,
        px: 2,
        display: "flex",
        justifyContent: "center",
      }}
    >
      <Paper
        sx={{
          p: { xs: 2, sm: 4 },
          borderRadius: 3,
          width: "100%",
          maxWidth: 850,
          bgcolor: "white",
          position: "relative",
          height: "fit-content",
        }}
        elevation={6}
      >
        {/* ĐÓNG */}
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

        {/* TIÊU ĐỀ VÀ CHỨC NĂNG */}
        <Box sx={{ position: "relative", mb: 2 }}>
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              mt: -2,
              ml: -2,
            }}
          >
            <Stack direction="row" spacing={1}>
              <Tooltip title="Xuất Excel">
                <IconButton
                  onClick={handleExportExcel}
                  sx={{
                    ...circleIconStyle,
                    color: "primary.main",
                  }}
                >
                  <FileDownload />
                </IconButton>
              </Tooltip>

              <Tooltip title="Xóa dữ liệu nhiều lớp">
                <IconButton
                  onClick={() => setDeleteDialogOpen(true)}
                  sx={{
                    ...circleIconStyle,
                    color: "error.main",
                    "&:hover": {
                      bgcolor: "error.main",
                      color: "white",
                    },
                  }}
                >
                  <Delete />
                </IconButton>
              </Tooltip>
            </Stack>
          </Box>

          <Box
            sx={{
              display: "flex",
              justifyContent: "center",
              mb: 1,
            }}
          >
            <Typography
              variant="h5"
              fontWeight="bold"
              sx={{
                color: "#1976d2",
                mt: 1,
                textAlign: "center",
              }}
            >
              KẾT QUẢ KIỂM TRA
            </Typography>
          </Box>
        </Box>

        {/* BỘ LỌC */}
        <Box
          sx={{
            display: "flex",
            gap: 1,
            mb: 3,
            justifyContent: "center",
            flexWrap: "wrap",
            pt: 1,
          }}
        >
          {/* LỚP */}
          <TextField
            select
            label="Lớp"
            value={selectedLop || ""}
            onChange={(e) => setSelectedLop(e.target.value)}
            size="small"
            sx={{
              width: { xs: "calc(50% - 8px)", sm: 90 },
              flexShrink: 0,
            }}
          >
            {classesList.map((lop) => (
              <MenuItem key={lop} value={lop}>
                {lop}
              </MenuItem>
            ))}
          </TextField>

          {/* MÔN */}
          <TextField
            select
            label="Môn"
            value={selectedMon}
            onChange={(e) => setSelectedMon(e.target.value)}
            size="small"
            sx={{
              width: { xs: "calc(50% - 8px)", sm: 130 },
              flexShrink: 0,
            }}
          >
            {["Tin học", "Công nghệ"].map((mon) => (
              <MenuItem key={mon} value={mon}>
                {mon}
              </MenuItem>
            ))}
          </TextField>

          {/* LOẠI KIỂM TRA */}
          <TextField
            select
            label="Loại kiểm tra"
            value={ExamType}
            onChange={(e) =>
              handleChangeExamType(e.target.value)
            }
            size="small"
            sx={{
              width: { xs: "calc(65% - 8px)", sm: 190 },
              flexShrink: 0,
            }}
          >
            {Object.entries(EXAM_TYPES).map(
              ([key, exam]) => (
                <MenuItem key={key} value={key}>
                  {exam.label}
                </MenuItem>
              )
            )}
          </TextField>

          {/* TUẦN */}
          {currentExam?.hasWeek && (
            <TextField
              select
              label="Tuần"
              value={selectedWeek}
              onChange={(e) =>
                setSelectedWeek(e.target.value)
              }
              size="small"
              sx={{
                width: { xs: "calc(35% - 8px)", sm: 110 },
                flexShrink: 0,
              }}
            >
              <MenuItem value="all">Tất cả</MenuItem>

              {Array.from({ length: 35 }, (_, index) => (
                <MenuItem
                  key={index + 1}
                  value={String(index + 1)}
                >
                  Tuần {index + 1}
                </MenuItem>
              ))}
            </TextField>
          )}
        </Box>

        {/* BẢNG KẾT QUẢ */}
        {loading ? (
          <Box
            sx={{
              display: "flex",
              justifyContent: "center",
              py: 5,
            }}
          >
            <CircularProgress />
          </Box>
        ) : (
          <Box sx={{ width: "100%", overflowX: "auto" }}>
            <TableContainer
              component={Paper}
              sx={{
                boxShadow: "none",
                minWidth: 645,
              }}
            >
              <Table size="small">
                <TableHead>
                  <TableRow>
                    {[
                      { label: "STT", width: 50 },
                      { label: "Học sinh", width: 200 },
                      { label: "Tổng điểm", width: 90 },
                      ...(ExamType === "ontap"
                        ? [{ label: "Số lần", width: 85 }]
                        : []),
                      { label: "Thời gian", width: 100 },
                      { label: "Ngày", width: 110 },
                      { label: "Xóa", width: 45 },
                    ].map((column) => (
                      <TableCell
                        key={column.label}
                        sx={{
                          bgcolor: "#1976d2",
                          color: "#fff",
                          textAlign: "center",
                          width: column.width,
                          fontWeight: "bold",
                          whiteSpace: "nowrap",
                          px: 1,
                        }}
                      >
                        {column.label}
                      </TableCell>
                    ))}
                  </TableRow>
                </TableHead>

                <TableBody>
                  {displayData.map((r, index) => {
                    const hasData = hasScore(r.diem);

                    return (
                      <TableRow
                        key={`${r.docId}-${r.weekKey || ""}`}
                        onMouseEnter={() =>
                          hasData &&
                          setHoverRow(`${r.docId}-${r.weekKey}`)
                        }
                        onMouseLeave={() => setHoverRow(null)}
                        sx={{
                          backgroundColor:
                            hasData &&
                            hoverRow ===
                              `${r.docId}-${r.weekKey}`
                              ? "rgba(0,0,0,0.04)"
                              : "transparent",
                        }}
                      >
                        <TableCell
                          sx={{
                            px: 1,
                            textAlign: "center",
                            border: "1px solid rgba(0,0,0,0.12)",
                          }}
                        >
                          {index + 1}
                        </TableCell>

                        <TableCell
                          sx={{
                            px: 1,
                            textAlign: "left",
                            border: "1px solid rgba(0,0,0,0.12)",
                          }}
                        >
                          {r.hoVaTen?.toUpperCase()}
                        </TableCell>

                        <TableCell
                          sx={{
                            px: 1,
                            textAlign: "center",
                            border: "1px solid rgba(0,0,0,0.12)",
                            fontWeight: "bold",
                            color: hasData ? "#1976d2" : "inherit",
                          }}
                        >
                          {r.diem}
                        </TableCell>

                        {ExamType === "ontap" && (
                          <TableCell
                            sx={{
                              px: 1,
                              textAlign: "center",
                              border: "1px solid rgba(0,0,0,0.12)",
                              fontWeight: "bold",
                            }}
                          >
                            {r.soLanLam ?? ""}
                          </TableCell>
                        )}

                        <TableCell
                          sx={{
                            px: 1,
                            textAlign: "center",
                            border: "1px solid rgba(0,0,0,0.12)",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {r.thoiGianLamBai}
                        </TableCell>

                        <TableCell
                          sx={{
                            px: 1,
                            textAlign: "center",
                            border: "1px solid rgba(0,0,0,0.12)",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {r.ngayHienThi}
                        </TableCell>

                        <TableCell
                          sx={{
                            width: 45,
                            textAlign: "center",
                            border: "1px solid rgba(0,0,0,0.12)",
                            px: 0,
                          }}
                        >
                          {hasData && (
                            <IconButton
                              size="small"
                              onClick={() => {
                                setDeleteItem(r);
                                setOpenDeleteRow(true);
                              }}
                              sx={{
                                opacity:
                                  hoverRow ===
                                  `${r.docId}-${r.weekKey}`
                                    ? 1
                                    : { xs: 1, sm: 0 },
                                transition: "0.2s",
                                color: "error.main",
                              }}
                            >
                              <Delete fontSize="small" />
                            </IconButton>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          </Box>
        )}

        {/* SNACKBAR */}
        <Snackbar
          open={snackbarOpen}
          autoHideDuration={3000}
          onClose={() => setSnackbarOpen(false)}
          anchorOrigin={{
            vertical: "bottom",
            horizontal: "right",
          }}
        >
          <Alert
            onClose={() => setSnackbarOpen(false)}
            severity={snackbarSeverity}
            sx={{
              width: "100%",
              ...snackbarStyleMap[snackbarSeverity],
              "& .MuiAlert-icon": {
                color: "#fff",
              },
            }}
          >
            {snackbarMessage}
          </Alert>
        </Snackbar>

        {/* XÁC NHẬN XUẤT EXCEL */}
        <ConfirmExportExcelDialog
          open={openExportDialog}
          title="Xuất Excel"
          content={`Bạn có muốn xuất kết quả lớp ${selectedLop} ra file Excel không?`}
          onClose={() => setOpenExportDialog(false)}
          onConfirm={handleConfirmExport}
        />

        {/* XÓA DỮ LIỆU NHIỀU LỚP */}
        <DeleteDataClassesDialog
          open={deleteDialogOpen}
          onClose={() => setDeleteDialogOpen(false)}
          classesList={classesList}
          selectedLop={selectedLop}
          hocKi={config?.hocKy}
          setHocKi={() => {}}
          examType={ExamType}
          onConfirmDelete={async (selectedClasses) => {
            setDeleteDialogOpen(false);

            if (!selectedClasses?.length) return;

            await handleResetMultipleClasses(selectedClasses);
          }}
        />

        {/* XÓA MỘT KẾT QUẢ */}
        <DeleteStudentConfirmDialog
          open={openDeleteRow}
          student={deleteItem}
          onClose={() => {
            setOpenDeleteRow(false);
            setDeleteItem(null);
          }}
          onConfirm={handleResetStudent}
        />
      </Paper>
    </Box>
  );
}
