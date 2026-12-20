import React, {
  useState,
  useEffect,
  useContext,
} from "react";

// ================= MUI =================
import {
  Box,
  Typography,
  Card,
  Button,
  Stack,
  Select,
  MenuItem,
  FormControl,
  Divider,
  Checkbox,
  FormControlLabel,
  Snackbar,
  RadioGroup,
  Radio,
  TextField,
  IconButton,
  Alert,
  InputLabel,
} from "@mui/material";

// ================= FIREBASE =================
import {
  doc,
  getDoc,
  getDocs,
  collection,
  query,
  where,
  setDoc,
  serverTimestamp,
} from "firebase/firestore";

import { db } from "../firebase";

// ================= ICONS =================
import CloseIcon from "@mui/icons-material/Close";
import SettingsIcon from "@mui/icons-material/Settings";
import TuneIcon from "@mui/icons-material/Tune";
import VisibilityIcon from "@mui/icons-material/Visibility";
import FactCheckIcon from "@mui/icons-material/FactCheck";
import ExploreIcon from "@mui/icons-material/Explore";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import AssignmentIcon from "@mui/icons-material/Assignment";

// ================= ROUTER =================
import { useNavigate } from "react-router-dom";

// ================= CONTEXT =================
import {
  useConfig,
  ACTIVITY_OPTIONS,
  normalizeActivityCode,
} from "../context/ConfigContext";
import { StudentContext } from "../context/StudentContext";
import { useSelectedClass } from "../context/SelectedClassContext";

// ================= COMPONENTS =================
import CreateDataConfirmDialog from "../dialog/CreateDataConfirmDialog";
import BackupPage from "./BackupPage";
import RestorePage from "./RestorePage";

// ================= MAPPING RADIO <-> MÃ CHUẨN =================
const ACTIVITY_TO_RADIO = {
  kiemtrabaicu: "kiemTraBaiCu",
  phieuhoctap: "phieuHocTap",
  baitap: "baiTapTuan",
  danhgia: "danhGiaTuan",
  kiemtra: "kiemTraDinhKi",
  ontap: "onTap",
  "treasure-map": "diTimKhoBau",
  "knowledge-arena": "dauTruongTriThuc",
};

const LEGACY_ACTIVITY_FIELDS = [
  "kiemTraDinhKi",
  "baiTapTuan",
  "danhGiaTuan",
  "phieuHocTap",
  "kiemTraBaiCu",
  "diTimKhoBau",
  "dauTruongTriThuc",
  "onTap",
  "examType",
];

// ================= COMPONENT =================

export default function QuanTri() {
  // ================= CONFIG CONTEXT =================
  const {
    config = {},
    updateConfig,
    username: contextUsername,
    configLoading = false,
  } = useConfig();

  const username = String(contextUsername || "")
    .trim()
    .toLowerCase();

  // ================= STUDENT CONTEXT =================
  const { classData, setClassData, studentData, setStudentData } =
    useContext(StudentContext);

  // ================= CLASS CONTEXT =================
  const {
    classes = [],
    selectedClass,
    setSelectedClass,
  } = useSelectedClass();

  // ================= ROUTER & DIALOGS =================
  const navigate = useNavigate();
  const [activePage, setActivePage] = useState("admin");

  const [openBackupDialog, setOpenBackupDialog] = useState(false);
  const [openRestoreDialog, setOpenRestoreDialog] = useState(false);
  const [openChangePw, setOpenChangePw] = useState(false);
  const [openCreateDataDialog, setOpenCreateDataDialog] = useState(false);

  // ================= PASSWORD =================
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [pwError, setPwError] = useState("");

  // ================= UI STATE =================
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [progress, setProgress] = useState(0);
  const [success, setSuccess] = useState(false);

  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "success",
  });

  // ================= GIÁ TRỊ TRỰC TIẾP TỪ CONFIG CONTEXT =================
  // Hiển thị ngay lập tức, không chờ useEffect trung gian
  const selectedWeek = Number(config.tuan) || 1;
  const selectedSemester = config.hocKy || "Giữa kỳ I";
  const selectedYear = config.namHoc || "2026-2027";
  const subject = config.mon || "Tin học";

  const selectedActivity =
    normalizeActivityCode(config.loaiKiemTra) || "kiemtra";
  const selectedRadioValue =
    ACTIVITY_TO_RADIO[selectedActivity] || "kiemTraDinhKi";

  const isTreasureMap = selectedActivity === "treasure-map";
  const isKnowledgeArena = selectedActivity === "knowledge-arena";

  // Chỉ giữ state cục bộ cho ô nhập số thời gian để gõ mượt
  const [timeInput, setTimeInput] = useState(config.timeLimit || 1);

  useEffect(() => {
    setTimeInput(config.timeLimit || 1);
  }, [config.timeLimit]);

  // Đồng bộ lớp từ config sang SelectedClassContext chỉ khi cần
  useEffect(() => {
    if (configLoading || !username || classes.length === 0) return;

    const configClass = String(config.lop || "").trim();

    if (
      configClass &&
      classes.includes(configClass) &&
      selectedClass !== configClass
    ) {
      setSelectedClass(configClass);
    } else if (!selectedClass || !classes.includes(selectedClass)) {
      setSelectedClass(classes[0]);
    }
  }, [
    configLoading,
    username,
    classes,
    config.lop,
    selectedClass,
    setSelectedClass,
  ]);

  // ================= FIRESTORE CONFIG REF =================
  const getConfigRef = () => {
    if (!username) {
      throw new Error("Không xác định được tài khoản đăng nhập!");
    }
    return doc(db, "USERS", username, "CONFIG", "config");
  };

  // ================= CẬP NHẬT CONTEXT + FIRESTORE =================
  const updateFirestoreAndContext = async (field, value) => {
  if (!username || configLoading) {
    setSnackbar({
      open: true,
      message: "Đang tải cấu hình tài khoản, vui lòng thử lại!",
      severity: "warning",
    });
    return false;
  }

  let updates = {};

  if (
    field === null &&
    value &&
    typeof value === "object" &&
    !Array.isArray(value)
  ) {
    updates = { ...value };
  } else if (typeof field === "string" && field.trim()) {
    updates = { [field]: value };
  } else {
    return false;
  }

  // Chuẩn hóa loại đề nếu có cập nhật loaiKiemTra hoặc examType
  if (
    Object.prototype.hasOwnProperty.call(updates, "loaiKiemTra") ||
    Object.prototype.hasOwnProperty.call(updates, "examType")
  ) {
    const rawActivity = updates.loaiKiemTra ?? updates.examType;
    const activityCode = normalizeActivityCode(rawActivity);

    if (!activityCode) {
      setSnackbar({
        open: true,
        message: "Loại đề không hợp lệ!",
        severity: "error",
      });
      return false;
    }

    updates.loaiKiemTra = activityCode;
  }

  // Loại bỏ toàn bộ các trường cũ để Firestore chỉ lưu 1 chuẩn duy nhất
  LEGACY_ACTIVITY_FIELDS.forEach((fieldName) => {
    delete updates[fieldName];
  });

  if (Object.keys(updates).length === 0) return false;

  const previousValues = {};
  Object.keys(updates).forEach((key) => {
    previousValues[key] = config[key];
  });

  // 1. Cập nhật ngay lập tức trên Context (UI đổi tức thì, không đợi mạng)
  updateConfig(updates);

  try {
    // 2. Đồng bộ lên Firestore tại USERS/{username}/CONFIG/config
    await setDoc(getConfigRef(), updates, { merge: true });

    setSnackbar({
      open: true,
      message: "Đã lưu cấu hình thành công!",
      severity: "success",
    });

    return true;
  } catch (err) {
    console.error("Lỗi khi cập nhật Firestore:", err);

    // Khôi phục lại giá trị cũ trong Context nếu ghi Firestore thất bại
    updateConfig(previousValues);

    setSnackbar({
      open: true,
      message: err.message || "Không thể lưu cấu hình!",
      severity: "error",
    });

    return false;
  }
};

// ================= CÁC HÀM THAY ĐỔI SELECT =================
const handleSemesterChange = (e) => {
  updateFirestoreAndContext("hocKy", e.target.value);
};

const handleYearChange = (e) => {
  updateFirestoreAndContext("namHoc", e.target.value);
};

const handleSubjectChange = (e) => {
  updateFirestoreAndContext("mon", e.target.value);
};

const handleClassChange = async (e) => {
  const newClass = e.target.value;

  // Chạy song song để cập nhật cả SelectedClassContext và ConfigContext/Firestore cùng lúc
  await Promise.all([
    setSelectedClass(newClass),
    updateFirestoreAndContext("lop", newClass),
  ]);
};

const handleWeekChange = (e) => {
  updateFirestoreAndContext("tuan", Number(e.target.value));
};

const handleTimeLimitChange = async (newValue) => {
  const value = Math.max(1, Number(newValue) || 1);
  setTimeInput(value);
  await updateFirestoreAndContext("timeLimit", value);
};

const handleActivityChange = async (e) => {
  const activityCode = normalizeActivityCode(e.target.value);

  if (!activityCode) {
    setSnackbar({
      open: true,
      message: "Mã loại đề không hợp lệ!",
      severity: "error",
    });
    return;
  }

  await updateFirestoreAndContext("loaiKiemTra", activityCode);
};

  // ================= TẠO MÃ ĐĂNG NHẬP =================
  const [generatedCode, setGeneratedCode] = useState("");
  const [generatingCode, setGeneratingCode] = useState(false);

  const generateThreeLetterCode = () => {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    let result = "";
    for (let i = 0; i < 3; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  };

  useEffect(() => {
    if (!username) {
      setGeneratedCode("");
      return;
    }

    let cancelled = false;

    getDoc(doc(db, "CONFIG", username))
      .then((codeSnap) => {
        if (cancelled) return;
        setGeneratedCode(
          codeSnap.exists() ? codeSnap.data()?.code || "" : ""
        );
      })
      .catch((error) => {
        console.error("Lỗi tải mã tài khoản:", error);
      });

    return () => {
      cancelled = true;
    };
  }, [username]);

  const handleGenerateCode = async () => {
    if (!username || generatingCode) return;

    setGeneratingCode(true);

    try {
      const codeRef = doc(db, "CONFIG", username);
      let newCode = "";
      let isUnique = false;

      for (let i = 0; i < 30; i++) {
        const candidateCode = generateThreeLetterCode();
        const codeQuery = query(
          collection(db, "CONFIG"),
          where("code", "==", candidateCode)
        );
        const codeSnapshot = await getDocs(codeQuery);

        const isUsedByOtherAccount = codeSnapshot.docs.some(
          (item) => item.id !== username
        );

        if (!isUsedByOtherAccount) {
          newCode = candidateCode;
          isUnique = true;
          break;
        }
      }

      if (!isUnique) {
        throw new Error("Không thể tạo mã duy nhất. Vui lòng thử lại!");
      }

      setGeneratedCode(newCode);

      setDoc(
        codeRef,
        {
          username,
          code: newCode,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      )
        .then(() => {
          setSnackbar({
            open: true,
            message: `Đã lưu mã ${newCode} thành công!`,
            severity: "success",
          });
        })
        .catch((error) => {
          console.error("Lỗi ghi mã vào Firestore:", error);
          setSnackbar({
            open: true,
            message: "Mã đã hiển thị nhưng chưa lưu được vào Firestore!",
            severity: "error",
          });
        });
    } catch (error) {
      console.error("Lỗi tạo mã:", error);
      setSnackbar({
        open: true,
        message: error.message || "Không thể tạo mã!",
        severity: "error",
      });
    } finally {
      setGeneratingCode(false);
    }
  };

  // ======================================================
  // RENDER
  // ======================================================

  return (
    <Box
      sx={{
        minHeight: "100vh",
        background:
          "radial-gradient(circle at 8% 4%, rgba(59,130,246,.13), transparent 28%), radial-gradient(circle at 92% 18%, rgba(124,58,237,.10), transparent 25%), linear-gradient(145deg, #eef5ff 0%, #f7f9ff 48%, #edf3fb 100%)",
        px: { xs: 1.2, sm: 2.5, md: 3.5 },
        py: { xs: 1.5, sm: 3, md: 4 },
      }}
    >
      {activePage === "backup" ? (
        <BackupPage
          onClose={() => setActivePage("admin")}
        />
      ) : activePage === "restore" ? (
        <RestorePage
          onClose={() => setActivePage("admin")}
        />
      ) : (
        <Card
          elevation={0}
          sx={{
            width: "100%",
            maxWidth: 1000,
            mx: "auto",
            overflow: "hidden",
            borderRadius: {
              xs: "16px",
              sm: "20px",
            },
            border: "1px solid rgba(203,216,235,.85)",
            boxShadow:
              "0 22px 65px rgba(34,68,116,.12)",
            background: "#fff",
          }}
        >
          {/* ================= HEADER ================= */}

          <Box
            sx={{
              position: "relative",
              overflow: "hidden",
              px: { xs: 2, sm: 3.5 },
              py: { xs: 1.4, sm: 1.8 },
              background:
                "linear-gradient(115deg, #123f82 0%, #1769c2 48%, #438ee8 100%)",
              color: "#fff",
              "&::before": {
                content: '""',
                position: "absolute",
                width: 240,
                height: 240,
                borderRadius: "50%",
                right: 90,
                top: -180,
                background:
                  "rgba(255,255,255,.09)",
              },
              "&::after": {
                content: '""',
                position: "absolute",
                width: 150,
                height: 150,
                borderRadius: "50%",
                right: -45,
                bottom: -110,
                background:
                  "rgba(255,255,255,.08)",
              },
            }}
          >
            <Stack
              direction="row"
              alignItems="center"
              justifyContent="space-between"
              spacing={2}
            >
              <Stack
                direction="row"
                alignItems="center"
                spacing={1.5}
                sx={{
                  position: "relative",
                  zIndex: 1,
                }}
              >
                <Box
                  sx={{
                    width: 42,
                    height: 42,
                    borderRadius: "13px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    bgcolor: "rgba(255,255,255,.16)",
                    border:
                      "1px solid rgba(255,255,255,.25)",
                    flexShrink: 0,
                  }}
                >
                  <SettingsIcon sx={{ fontSize: 23 }} />
                </Box>

                <Box>
                  <Typography
                    sx={{
                      fontSize: {
                        xs: 16,
                        sm: 20,
                      },
                      fontWeight: 900,
                      letterSpacing: ".035em",
                      lineHeight: 1.3,
                      textShadow:
                        "0 2px 8px rgba(0,0,0,.12)",
                    }}
                  >
                    QUẢN TRỊ HỆ THỐNG
                  </Typography>

                  <Typography
                    sx={{
                      mt: 0.35,
                      fontSize: {
                        xs: 10.5,
                        sm: 12,
                      },
                      color:
                        "rgba(255,255,255,.78)",
                      fontWeight: 500,
                    }}
                  >
                    Thiết lập và quản lý hoạt động dạy học
                  </Typography>
                </Box>
              </Stack>

              <IconButton
                onClick={() => window.close()}
                aria-label="Đóng tab trình duyệt"
                title="Đóng tab trình duyệt"
                sx={{
                  position: "relative",
                  zIndex: 1,
                  width: 38,
                  height: 38,
                  color: "#fff",
                  bgcolor: "rgba(255,255,255,.14)",
                  border:
                    "1px solid rgba(255,255,255,.28)",
                  backdropFilter: "blur(8px)",
                  "&:hover": {
                    bgcolor: "#fff",
                    color: "#ef4444",
                  },
                }}
              >
                <CloseIcon />
              </IconButton>
            </Stack>
          </Box>

          {/* ================= MAIN GRID ================= */}

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "1fr",
                md: "minmax(0, 1.08fr) minmax(0, .92fr)",
              },
              gap: {
                xs: 1.8,
                sm: 2.4,
              },
              p: {
                xs: 1.4,
                sm: 2.5,
                md: 3,
              },
              background:
                "linear-gradient(180deg, #fbfdff 0%, #f6f9fe 100%)",
            }}
          >
            {/* ================= LEFT COLUMN ================= */}

            <Box sx={{ minWidth: 0 }}>
              {/* ===== CẤU HÌNH HIỂN THỊ ===== */}

              <Box
                sx={{
                  p: {
                    xs: 1.7,
                    sm: 2.2,
                  },
                  border: "1px solid #e3ebf6",
                  borderRadius: "16px",
                  mb: 2,
                  bgcolor: "#fff",
                  boxShadow:
                    "0 4px 16px rgba(30,64,110,.045)",
                  transition: "box-shadow .2s ease",
                  "&:hover": {
                    boxShadow:
                      "0 8px 24px rgba(30,64,110,.075)",
                  },
                }}
              >
                <Stack
                  direction="row"
                  alignItems="center"
                  spacing={1}
                  sx={{ mb: 2 }}
                >
                  <Box
                    sx={{
                      width: 32,
                      height: 32,
                      borderRadius: "10px",
                      bgcolor: "#eaf3ff",
                      color: "#1976d2",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <TuneIcon sx={{ fontSize: 19 }} />
                  </Box>

                  <Typography
                    fontWeight={800}
                    sx={{
                      color: "#183b65",
                      fontSize: 15.5,
                    }}
                  >
                    Cấu hình hiển thị
                  </Typography>
                </Stack>

                <Stack spacing={1.8}>
                  {/* Học kỳ / Năm học */}

                  <Box
                    sx={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      gap: 1.5,
                    }}
                  >
                    <FormControl
                      size="small"
                      sx={{
                        "& .MuiOutlinedInput-root": {
                          borderRadius: "10px",
                          backgroundColor: "#fbfdff",
                        },
                      }}
                    >
                      <InputLabel>Học kỳ</InputLabel>

                      <Select
                        label="Học kỳ"
                        value={selectedSemester}
                        onChange={handleSemesterChange}
                      >
                        <MenuItem value="Giữa kỳ I">
                          Giữa kỳ I
                        </MenuItem>

                        <MenuItem value="Cuối kỳ I">
                          Cuối kỳ I
                        </MenuItem>

                        <MenuItem value="Giữa kỳ II">
                          Giữa kỳ II
                        </MenuItem>

                        <MenuItem value="Cuối năm">
                          Cuối năm
                        </MenuItem>
                      </Select>
                    </FormControl>

                    <FormControl
                      size="small"
                      sx={{
                        "& .MuiOutlinedInput-root": {
                          borderRadius: "10px",
                          backgroundColor: "#fbfdff",
                        },
                      }}
                    >
                      <InputLabel>Năm học</InputLabel>

                      <Select
                        label="Năm học"
                        value={selectedYear}
                        onChange={handleYearChange}
                      >
                        {Array.from(
                          { length: 5 },
                          (_, i) => {
                            const start = 2025 + i;

                            return `${start}-${start + 1}`;
                          }
                        ).map((year) => (
                          <MenuItem
                            key={year}
                            value={year}
                          >
                            {year}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </Box>

                  {/* Môn học / Lớp */}

                  <Box
                    sx={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      gap: 1.5,
                    }}
                  >
                    <FormControl
                      size="small"
                      sx={{
                        "& .MuiOutlinedInput-root": {
                          borderRadius: "10px",
                          backgroundColor: "#fbfdff",
                        },
                      }}
                    >
                      <InputLabel>Môn học</InputLabel>

                      <Select
                        label="Môn học"
                        value={subject}
                        onChange={handleSubjectChange}
                      >
                        <MenuItem value="Tin học">
                          Tin học
                        </MenuItem>

                        <MenuItem value="Công nghệ">
                          Công nghệ
                        </MenuItem>
                      </Select>
                    </FormControl>

                    <FormControl
                      size="small"
                      sx={{
                        "& .MuiOutlinedInput-root": {
                          borderRadius: "10px",
                          backgroundColor: "#fbfdff",
                        },
                      }}
                    >
                      <InputLabel>Lớp</InputLabel>

                      <Select
                        label="Lớp"
                        value={selectedClass}
                        onChange={handleClassChange}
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
                  </Box>

                  {/* Tuần / Thời gian */}

                  <Box
                    sx={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      gap: 1.5,
                    }}
                  >
                    <FormControl
                      size="small"
                      sx={{
                        "& .MuiOutlinedInput-root": {
                          borderRadius: "10px",
                          backgroundColor: "#fbfdff",
                        },
                      }}
                    >
                      <InputLabel>Tuần</InputLabel>

                      <Select
                        label="Tuần"
                        value={selectedWeek}
                        onChange={handleWeekChange}
                      >
                        {(
                          selectedSemester === "Giữa kỳ I" ||
                          selectedSemester === "Cuối kỳ I"
                            ? Array.from(
                                { length: 18 },
                                (_, i) => i + 1
                              )
                            : Array.from(
                                { length: 17 },
                                (_, i) => i + 19
                              )
                        ).map((week) => (
                          <MenuItem
                            key={week}
                            value={week}
                          >
                            Tuần {week}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>

                    <TextField
                      label="Thời gian (phút)"
                      type="number"
                      size="small"
                      value={timeInput}
                      onChange={(e) =>
                        handleTimeLimitChange(
                          e.target.value
                        )
                      }
                      sx={{
                        "& .MuiOutlinedInput-root": {
                          borderRadius: "10px",
                          backgroundColor: "#fbfdff",
                        },
                      }}
                      inputProps={{
                        min: 1,
                        style: {
                          textAlign: "center",
                        },
                      }}
                    />
                  </Box>
                </Stack>
              </Box>
             
              {/* ===== HỆ THỐNG ===== */}

              <Box
                sx={{
                  p: {
                    xs: 1.7,
                    sm: 2.2,
                  },
                  border: "1px solid #e3ebf6",
                  borderRadius: "16px",
                  mb: 2,
                  bgcolor: "#fff",
                  boxShadow: "0 4px 16px rgba(30,64,110,.045)",
                  transition: "box-shadow .2s ease",
                  "&:hover": {
                    boxShadow: "0 8px 24px rgba(30,64,110,.075)",
                  },
                }}
              >
                <Stack
                  direction="row"
                  alignItems="center"
                  spacing={1}
                  sx={{ mb: 1.2 }}
                >
                  <Box
                    sx={{
                      width: 32,
                      height: 32,
                      borderRadius: "10px",
                      bgcolor: "#eaf8f0",
                      color: "#15945a",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <SettingsIcon sx={{ fontSize: 19 }} />
                  </Box>

                  <Typography
                    fontWeight={800}
                    sx={{
                      color: "#183b65",
                      fontSize: 15.5,
                    }}
                  >
                    Hệ thống
                  </Typography>
                </Stack>

                <Stack
                  spacing={0.3}
                  sx={{
                    "& .MuiFormControlLabel-root": {
                      mx: 0,
                      minHeight: 38,
                      borderRadius: "9px",
                      px: 0.5,
                      transition: "background .18s",
                      "&:hover": {
                        bgcolor: "#f6f9fd",
                      },
                    },
                    "& .MuiCheckbox-root": {
                      color: "#8aa2bf",
                      "&.Mui-checked": {
                        color: "#1976d2",
                      },
                    },
                    "& .MuiFormControlLabel-label": {
                      fontSize: 13.5,
                      color: "#40566f",
                    },
                  }}
                >
                  {/* 1. NHẬP TÊN HỌC SINH */}
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={config?.choNhapTenHocSinh || false}
                        onChange={(e) =>
                          updateFirestoreAndContext(
                            "choNhapTenHocSinh",
                            e.target.checked
                          )
                        }
                      />
                    }
                    label="Nhập tên học sinh"
                  />

                  {/* 2. HIỂN THỊ TÊN GẦN ĐÂY */}
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={config?.hienThiTenGanDay || false}
                        onChange={(e) =>
                          updateFirestoreAndContext(
                            "hienThiTenGanDay",
                            e.target.checked
                          )
                        }
                      />
                    }
                    label="Hiển thị tên gần đây"
                  />

                  {/* 3. GIAO DIỆN KAHOOT */}
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={config?.giaoDien === "kahoot"}
                        onChange={(e) =>
                          updateFirestoreAndContext(
                            "giaoDien",
                            e.target.checked ? "kahoot" : "dang_nhap"
                          )
                        }
                      />
                    }
                    label="Giao diện Kahoot"
                  />
                  {/* 4. KHÓA HỆ THỐNG */}
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={config?.khoaHeThong || false}
                        onChange={(e) =>
                          updateFirestoreAndContext(
                            "khoaHeThong",
                            e.target.checked
                          )
                        }
                        color="error"
                      />
                    }
                    label={
                      <Typography
                        sx={{
                          color: "#d32f2f",
                          fontWeight: 600,
                          fontSize: 13.5,
                        }}
                      >
                        Khóa hệ thống
                      </Typography>
                    }
                  />
                </Stack>
              </Box>


              {/* ===== HIỂN THỊ KẾT QUẢ ===== */}

              <Box
                sx={{
                  p: {
                    xs: 1.7,
                    sm: 2.2,
                  },
                  border: "1px solid #e3ebf6",
                  borderRadius: "16px",
                  bgcolor: "#fff",
                  boxShadow:
                    "0 4px 16px rgba(30,64,110,.045)",
                  transition: "box-shadow .2s ease",
                  "&:hover": {
                    boxShadow:
                      "0 8px 24px rgba(30,64,110,.075)",
                  },
                }}
              >
                <Stack
                  direction="row"
                  alignItems="center"
                  spacing={1}
                  sx={{ mb: 1.2 }}
                >
                  <Box
                    sx={{
                      width: 32,
                      height: 32,
                      borderRadius: "10px",
                      bgcolor: "#fff5e8",
                      color: "#e58a19",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <VisibilityIcon sx={{ fontSize: 19 }} />
                  </Box>

                  <Typography
                    fontWeight={800}
                    sx={{
                      color: "#183b65",
                      fontSize: 15.5,
                    }}
                  >
                    Hiển thị kết quả
                  </Typography>
                </Stack>

                <Stack
                  spacing={0.3}
                  sx={{
                    "& .MuiFormControlLabel-root": {
                      mx: 0,
                      minHeight: 38,
                      borderRadius: "9px",
                      px: 0.5,
                      transition: "background .18s",
                      "&:hover": {
                        bgcolor: "#f6f9fd",
                      },
                    },
                    "& .MuiCheckbox-root": {
                      color: "#8aa2bf",
                      "&.Mui-checked": {
                        color: "#1976d2",
                      },
                    },
                    "& .MuiFormControlLabel-label": {
                      fontSize: 13.5,
                      color: "#40566f",
                    },
                  }}
                >
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={
                          config?.choXemDiem || false
                        }
                        onChange={(e) =>
                          updateFirestoreAndContext(
                            "choXemDiem",
                            e.target.checked
                          )
                        }
                      />
                    }
                    label="Cho xem điểm"
                  />

                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={
                          config?.choXemDapAn || false
                        }
                        onChange={(e) =>
                          updateFirestoreAndContext(
                            "choXemDapAn",
                            e.target.checked
                          )
                        }
                      />
                    }
                    label="Cho xem đáp án"
                  />

                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={
                          config?.xuatFileBaiLam || false
                        }
                        onChange={(e) =>
                          updateFirestoreAndContext(
                            "xuatFileBaiLam",
                            e.target.checked
                          )
                        }
                      />
                    }
                    label="Xuất file bài làm"
                  />
                </Stack>
              </Box>
            </Box>

            {/* ================= RIGHT COLUMN ================= */}

            <Box sx={{ minWidth: 0 }}>
              {/* ===== LOẠI ĐÁNH GIÁ ===== */}

              <Box
                sx={{
                  p: {
                    xs: 1.7,
                    sm: 2.2,
                  },
                  border: "1px solid #e3ebf6",
                  borderRadius: "16px",
                  mb: 2,
                  bgcolor: "#fff",
                  boxShadow:
                    "0 4px 16px rgba(30,64,110,.045)",
                  transition: "box-shadow .2s ease",
                  "&:hover": {
                    boxShadow:
                      "0 8px 24px rgba(30,64,110,.075)",
                  },
                }}
              >
                <Stack
                  direction="row"
                  alignItems="center"
                  spacing={1}
                  sx={{ mb: 1.4 }}
                >
                  <Box
                    sx={{
                      width: 32,
                      height: 32,
                      borderRadius: "10px",
                      bgcolor: "#f0edff",
                      color: "#7954c7",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <FactCheckIcon sx={{ fontSize: 19 }} />
                  </Box>

                  <Box>
                    <Typography
                      fontWeight={800}
                      sx={{
                        color: "#183b65",
                        fontSize: 15.5,
                      }}
                    >
                      Loại đánh giá
                    </Typography>

                    <Typography
                      sx={{
                        fontSize: 11,
                        color: "#8a9bb0",
                        mt: 0.2,
                      }}
                    >
                      Chọn một hoạt động để áp dụng
                    </Typography>
                  </Box>
                </Stack>

                <FormControl
                  component="fieldset"
                  disabled={
                    configLoading || !username
                  }
                  fullWidth
                >
                  <RadioGroup
                    value={selectedActivity}
                    onChange={handleActivityChange}
                    sx={{
                      ml: 0,
                      gap: 0.35,
                      "& .MuiFormControlLabel-root": {
                        mx: 0,
                        minHeight: 37,
                        px: 1,
                        borderRadius: "9px",
                        transition: "background .18s ease",
                        "&:hover": {
                          background: "#f3f7fd",
                        },
                      },
                      "& .MuiRadio-root": {
                        color: "#9aacc0",
                        "&.Mui-checked": {
                          color: "#1976d2",
                        },
                      },
                      "& .MuiFormControlLabel-label": {
                        fontSize: 13.5,
                        color: "#40566f",
                        fontWeight: 500,
                        lineHeight: 1.5,
                      },
                    }}
                  >
                    <FormControlLabel
                      value="kiemtrabaicu"
                      control={<Radio size="small" />}
                      label="Kiểm tra bài cũ"
                    />

                    <FormControlLabel
                      value="baitap"
                      control={<Radio size="small" />}
                      label="Bài tập tuần"
                    />

                    <FormControlLabel
                      value="danhgia"
                      control={<Radio size="small" />}
                      label="Đánh giá tuần"
                    />

                    <Divider
                      sx={{
                        my: 1.2,
                        borderColor: "#e8eef6",
                      }}
                    />

                    <FormControlLabel
                      value="ontap"
                      control={<Radio size="small" />}
                      label="Ôn tập"
                    />

                    <FormControlLabel
                      value="kiemtra"
                      control={<Radio size="small" />}
                      label="Kiểm tra định kì"
                    />

                    <Divider
                      sx={{
                        my: 1.2,
                        borderColor: "#e8eef6",
                      }}
                    />

                    {/* ===== PHIẾU HỌC TẬP ===== */}

                    <Box
                      sx={{
                        p: 1.35,
                        mb: 1,
                        borderRadius: "13px",
                        border: "1px solid",
                        borderColor:
                          selectedActivity === "phieuhoctap"
                            ? "#91c5ff"
                            : "#e1ebf7",
                        background:
                          selectedActivity === "phieuhoctap"
                            ? "linear-gradient(110deg,#eaf4ff,#f5faff)"
                            : "#fbfdff",
                        boxShadow:
                          selectedActivity === "phieuhoctap"
                            ? "0 4px 14px rgba(25,118,210,.10)"
                            : "none",
                        transition: "all .2s ease",
                        "&:hover": {
                          borderColor: "#90bff0",
                          background: "#f1f7ff",
                        },
                      }}
                    >
                      <FormControlLabel
                        value="phieuhoctap"
                        control={
                          <Radio
                            size="small"
                            sx={{
                              color: "#1976d2",
                              "&.Mui-checked": {
                                color: "#1976d2",
                              },
                            }}
                          />
                        }
                        label={
                          <Stack
                            direction="row"
                            alignItems="center"
                            spacing={1.2}
                          >
                            <Box
                              sx={{
                                width: 36,
                                height: 36,
                                borderRadius: "10px",
                                bgcolor: "#dceeff",
                                color: "#1976d2",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                flexShrink: 0,
                              }}
                            >
                              <AssignmentIcon
                                sx={{ fontSize: 21 }}
                              />
                            </Box>

                            <Box>
                              <Typography
                                sx={{
                                  fontSize: 13.5,
                                  fontWeight: 500,
                                  color: "#40566f",
                                  lineHeight: 1.5,
                                }}
                              >
                                Phiếu học tập
                              </Typography>

                              <Typography
                                sx={{
                                  fontSize: 13.5,
                                  fontWeight: 500,
                                  color: "#40566f",
                                  lineHeight: 1.5,
                                  mt: 0.25,
                                }}
                              >
                                Hoạt động luyện tập và củng cố kiến thức
                              </Typography>
                            </Box>
                          </Stack>
                        }
                        sx={{
                          m: 0,
                          width: "100%",
                          "& .MuiFormControlLabel-label": {
                            flex: 1,
                          },
                        }}
                      />
                    </Box>

                    {/* ===== ĐI TÌM KHO BÁU ===== */}

                    <Box
                      sx={{
                        p: 1.35,
                        mb: 1,
                        borderRadius: "13px",
                        border: "1px solid",
                        borderColor: isTreasureMap
                          ? "#91c5ff"
                          : "#e1ebf7",
                        background: isTreasureMap
                          ? "linear-gradient(110deg,#eaf4ff,#f5faff)"
                          : "#fbfdff",
                        boxShadow: isTreasureMap
                          ? "0 4px 14px rgba(25,118,210,.10)"
                          : "none",
                        transition: "all .2s ease",
                        "&:hover": {
                          borderColor: "#90bff0",
                          background: "#f1f7ff",
                        },
                      }}
                    >
                      <FormControlLabel
                        value="treasure-map"
                        control={
                          <Radio
                            size="small"
                            sx={{
                              color: "#1976d2",
                              "&.Mui-checked": {
                                color: "#1976d2",
                              },
                            }}
                          />
                        }
                        label={
                          <Stack
                            direction="row"
                            alignItems="center"
                            spacing={1.2}
                          >
                            <Box
                              sx={{
                                width: 36,
                                height: 36,
                                borderRadius: "10px",
                                bgcolor: "#dceeff",
                                color: "#1976d2",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                flexShrink: 0,
                              }}
                            >
                              <ExploreIcon
                                sx={{ fontSize: 21 }}
                              />
                            </Box>

                            <Box>
                              <Typography
                                sx={{
                                  fontSize: 13.5,
                                  fontWeight: 500,
                                  color: "#40566f",
                                  lineHeight: 1.5,
                                }}
                              >
                                Đi tìm kho báu
                              </Typography>

                              <Typography
                                sx={{
                                  fontSize: 13.5,
                                  fontWeight: 500,
                                  color: "#40566f",
                                  lineHeight: 1.5,
                                  mt: 0.25,
                                }}
                              >
                                Hoạt động khám phá và chinh phục
                              </Typography>
                            </Box>
                          </Stack>
                        }
                        sx={{
                          m: 0,
                          width: "100%",
                          "& .MuiFormControlLabel-label": {
                            flex: 1,
                          },
                        }}
                      />
                    </Box>

                    {/* ===== ĐẤU TRƯỜNG TRI THỨC ===== */}

                    <Box
                      sx={{
                        p: 1.35,
                        borderRadius: "13px",
                        border: "1px solid",
                        borderColor: isKnowledgeArena
                          ? "#c5b4f5"
                          : "#e8e2f7",
                        background: isKnowledgeArena
                          ? "linear-gradient(110deg,#f1edff,#faf8ff)"
                          : "#fdfcff",
                        boxShadow: isKnowledgeArena
                          ? "0 4px 14px rgba(121,84,199,.10)"
                          : "none",
                        transition: "all .2s ease",
                        "&:hover": {
                          borderColor: "#c5b4f5",
                          background: "#f7f4ff",
                        },
                      }}
                    >
                      <FormControlLabel
                        value="knowledge-arena"
                        control={
                          <Radio
                            size="small"
                            sx={{
                              color: "#7954c7",
                              "&.Mui-checked": {
                                color: "#7954c7",
                              },
                            }}
                          />
                        }
                        label={
                          <Stack
                            direction="row"
                            alignItems="center"
                            spacing={1.2}
                          >
                            <Box
                              sx={{
                                width: 36,
                                height: 36,
                                borderRadius: "10px",
                                bgcolor: "#e9e1ff",
                                color: "#7954c7",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                flexShrink: 0,
                              }}
                            >
                              <EmojiEventsIcon
                                sx={{ fontSize: 21 }}
                              />
                            </Box>

                            <Box>
                              <Typography
                                sx={{
                                  fontSize: 13.5,
                                  fontWeight: 500,
                                  color: "#40566f",
                                  lineHeight: 1.5,
                                }}
                              >
                                Đấu trường tri thức
                              </Typography>

                              <Typography
                                sx={{
                                  fontSize: 13.5,
                                  fontWeight: 500,
                                  color: "#40566f",
                                  lineHeight: 1.5,
                                  mt: 0.25,
                                }}
                              >
                                Hoạt động thi đấu và trả lời câu hỏi
                              </Typography>
                            </Box>
                          </Stack>
                        }
                        sx={{
                          m: 0,
                          width: "100%",
                          "& .MuiFormControlLabel-label": {
                            flex: 1,
                          },
                        }}
                      />
                    </Box>
                  </RadioGroup>
                </FormControl>
              </Box>

              {/* ===== QUẢN TRỊ DỮ LIỆU ===== */}

              <Box
                sx={{
                  p: {
                    xs: 1.7,
                    sm: 2.2,
                  },
                  border: "1px solid #e3ebf6",
                  borderRadius: "16px",
                  bgcolor: "#fff",
                  boxShadow:
                    "0 4px 16px rgba(30,64,110,.045)",
                  transition: "box-shadow .2s ease",
                  "&:hover": {
                    boxShadow:
                      "0 8px 24px rgba(30,64,110,.075)",
                  },
                }}
              >
                <Stack spacing={1.5}>
                  {/* TẠO VÀ HIỂN THỊ MÃ */}

                  <Stack
                    direction={{
                      xs: "column",
                      sm: "row",
                    }}
                    spacing={1}
                    alignItems="stretch"
                  >
                    <TextField
                      fullWidth
                      size="small"
                      label="Mã đăng nhập làm bài"
                      value={generatedCode}
                      placeholder="Chưa có mã"
                      InputProps={{
                        readOnly: true,
                        sx: {
                          borderRadius: "11px",
                          fontWeight: 800,
                          letterSpacing: "5px",
                          fontSize: 19,
                          color: "#1766b1",
                          textAlign: "center",
                          "& input": {
                            textAlign: "center",
                          },
                        },
                      }}
                    />

                    <Button
                      variant="contained"
                      onClick={handleGenerateCode}
                      disabled={!username || generatingCode}
                      sx={{
                        minWidth: {
                          xs: "100%",
                          sm: 135,
                        },
                        height: 40,
                        borderRadius: "11px",
                        textTransform: "none",
                        fontWeight: 700,
                        whiteSpace: "nowrap",
                        boxShadow:
                          "0 4px 12px rgba(25,118,210,.18)",
                      }}
                    >
                      Tạo mã
                    </Button>
                  </Stack>
                </Stack>
              </Box>
            </Box>
          </Box>

          {/* ===== SNACKBAR ===== */}

          <Snackbar
            open={snackbar.open}
            autoHideDuration={4000}
            onClose={() =>
              setSnackbar((previous) => ({
                ...previous,
                open: false,
              }))
            }
            anchorOrigin={{
              vertical: "bottom",
              horizontal: "right",
            }}
          >
            <Alert
              severity={snackbar.severity}
              variant="filled"
              onClose={() =>
                setSnackbar((previous) => ({
                  ...previous,
                  open: false,
                }))
              }
            >
              {snackbar.message}
            </Alert>
          </Snackbar>

          {/* ===== CREATE DATA ===== */}

          <CreateDataConfirmDialog
            open={openCreateDataDialog}
            onClose={() =>
              setOpenCreateDataDialog(false)
            }
            configData={config}
          />
        </Card>
      )}
    </Box>
  );
}
