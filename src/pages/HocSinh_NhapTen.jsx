
import React, {
  useState,
  useEffect,
  useContext,
  useRef,
} from "react";

import {
  Box,
  Typography,
  MenuItem,
  Select,
  Paper,
  IconButton,
  FormControl,
  InputLabel,
  useTheme,
  useMediaQuery,
  Autocomplete,
  TextField,
  Button,
  Card,
  Stack,
} from "@mui/material";

import { db } from "../firebase";

import {
  doc,
  getDoc,
  getDocs,
  collection,
  updateDoc,
  setDoc,
} from "firebase/firestore";

import { ConfigContext } from "../context/ConfigContext";
import { useSelectedClass } from "../context/SelectedClassContext";

import { useNavigate } from "react-router-dom";

import Draggable from "react-draggable";

import CloseIcon from "@mui/icons-material/Close";

import DoneDialog from "../dialog/StatusResultDialogHS";
import StudentStatusDialog from "../dialog/StudentStatusDialog";
import SystemLockedDialog from "../dialog/SystemLockedDialog";

// ================= CHUẨN HÓA LOẠI KIỂM TRA =================
const normalizeLoaiKiemTra = (value = "") => {
  const type = String(value)
    .trim()
    .toLowerCase()
    .replace(/_/g, "-")
    .replace(/\s+/g, "");

  const aliases = {
    "treasure-map": "treasure-map",
    ditimkhobau: "treasure-map",

    "knowledge-arena": "knowledge-arena",
    dautruongtrithuc: "knowledge-arena",

    phieuhoc: "phieuhoc",
    phieuhoctap: "phieuhoc",
    "phieu-hoc-tap": "phieuhoc",

    baitap: "baitap",
    "bai-tap": "baitap",
    baitaptuan: "baitap",
    "bai-tap-tuan": "baitap",

    danhgia: "danhgia",
    "danh-gia": "danhgia",
    danhgiatuan: "danhgia",
    "danh-gia-tuan": "danhgia",

    kiemtrabaicu: "kiemtrabaicu",
    "kiem-tra-bai-cu": "kiemtrabaicu",
    ktbc: "kiemtrabaicu",

    ontap: "ontap",
    "on-tap": "ontap",

    kiemtra: "kiemtra",
    kiemtradinhki: "kiemtra",
    "kiem-tra-dinh-ki": "kiemtra",
    ktdk: "kiemtra",
  };

  return aliases[type] || type;
};

export default function HocSinh_NhapTen() {
  const navigate = useNavigate();

  // ================= CONFIG CONTEXT =================
  const {
    config,
    username,
    configLoading,
  } = useContext(ConfigContext);

  // ================= NĂM HỌC =================
  const namHoc = String(config?.namHoc || "2026-2027")
    .replace(/_/g, "-");

  const namHocKey = namHoc.replace(/-/g, "_");

  const studentCollection = `HOSO_HOCSINH_${namHoc}`;
  const scoreCollection = `DATA_${namHocKey}`;

  // ================= FIRESTORE REFERENCES =================
  const getStudentClassRef = (lop) => {
    if (!username || !lop) return null;

    const classKey = String(lop)
      .trim()
      .replace(/\./g, "_");

    return collection(
      db,
      "USERS",
      username,
      studentCollection,
      classKey,
      "HOCSINH"
    );
  };

  const getScoreStudentRef = (lop, studentId) => {
    if (!username || !lop || !studentId) return null;

    const classKey = String(lop)
      .trim()
      .replace(/\./g, "_");

    return doc(
      db,
      "USERS",
      username,
      scoreCollection,
      classKey,
      "HOCSINH",
      String(studentId)
    );
  };

  // ================= CLASS STATE =================
  const {
    classes,
    selectedClass,
    setSelectedClass,
    setClasses,
  } = useSelectedClass();

  const selectedClassRef = useRef(selectedClass);
  selectedClassRef.current = selectedClass;

  const setSelectedClassRef = useRef(setSelectedClass);
  setSelectedClassRef.current = setSelectedClass;

  // ================= STUDENT STATE =================
  const [students, setStudents] = useState([]);

  // Tên học sinh được chọn hoặc nhập trực tiếp
  const [selectedStudentName, setSelectedStudentName] = useState("");

  const [expandedStudent, setExpandedStudent] = useState(null);
  const [studentStatus, setStudentStatus] = useState({});

  // ================= WEEK / PROGRESS =================
  const [selectedWeek, setSelectedWeek] = useState(1);

  // ================= SYSTEM STATE =================
  const [openSystemLocked, setOpenSystemLocked] = useState(false);
  const choXemDiem = config?.choXemDiem;

  // ================= UI STATE =================
  const [saving, setSaving] = useState(false);

  // ================= DONE DIALOG =================
  const [openDoneDialog, setOpenDoneDialog] = useState(false);
  const [doneMessage, setDoneMessage] = useState("");
  const [doneStudent, setDoneStudent] = useState(null);

  // ================= LOẠI KIỂM TRA HIỆN TẠI =================
  const loaiKiemTra = normalizeLoaiKiemTra(
    config?.loaiKiemTra
  );

  // ================= TẢI DANH SÁCH LỚP =================
  useEffect(() => {
    if (configLoading) return;

    if (!username || !namHocKey) {
      setClasses([]);
      setSelectedClassRef.current("");
      return;
    }

    let cancelled = false;

    const fetchClasses = async () => {
      try {
        const classRef = doc(
          db,
          "USERS",
          username,
          "DANHSACH_LOP",
          namHocKey
        );

        const snapshot = await getDoc(classRef);

        if (cancelled) return;

        const classList = snapshot.exists()
          ? snapshot.data()?.list || []
          : [];

        const sortedClasses = [...classList].sort(
          (a, b) =>
            String(a).localeCompare(String(b), "vi", {
              numeric: true,
            })
        );

        setClasses(sortedClasses);

        const currentClass = selectedClassRef.current;
        const configClass = String(config?.lop || "").trim();

        let nextClass = "";

        if (sortedClasses.includes(currentClass)) {
          nextClass = currentClass;
        } else if (sortedClasses.includes(configClass)) {
          nextClass = configClass;
        } else {
          nextClass = sortedClasses[0] || "";
        }

        if (nextClass !== currentClass) {
          setSelectedClassRef.current(nextClass);
        }
      } catch (error) {
        console.error("Lỗi lấy danh sách lớp:", error);

        if (!cancelled) {
          setClasses([]);
          setSelectedClassRef.current("");
        }
      }
    };

    fetchClasses();

    return () => {
      cancelled = true;
    };
  }, [
    username,
    namHocKey,
    configLoading,
    config?.lop,
    setClasses,
  ]);

  // ================= TẢI DANH SÁCH HỌC SINH =================
  useEffect(() => {
    if (!username || !selectedClass || configLoading) {
      setStudents([]);
      setStudentStatus({});
      return;
    }

    let cancelled = false;

    const fetchStudents = async () => {
      try {
        const studentsRef = getStudentClassRef(selectedClass);

        if (!studentsRef) {
          setStudents([]);
          return;
        }

        const snapshot = await getDocs(studentsRef);

        if (cancelled) return;

        let studentList = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();

          return {
            ...data,
            id: docSnap.id,
            maDinhDanh: docSnap.id,
            hoVaTen:
              data.hoVaTen ||
              data.hoTen ||
              data.fullName ||
              data.name ||
              "",
          };
        });

        studentList.sort((a, b) => {
          const sttA = Number(a.stt);
          const sttB = Number(b.stt);

          if (
            Number.isFinite(sttA) &&
            Number.isFinite(sttB) &&
            sttA !== sttB
          ) {
            return sttA - sttB;
          }

          return String(a.hoVaTen).localeCompare(
            String(b.hoVaTen),
            "vi"
          );
        });

        studentList = studentList.map((student, index) => ({
          ...student,
          stt: student.stt ?? index + 1,
        }));

        if (!cancelled) {
          setStudents(studentList);
        }
      } catch (error) {
        console.error("Lỗi tải danh sách học sinh:", error);

        if (!cancelled) {
          setStudents([]);
        }
      }
    };

    fetchStudents();

    return () => {
      cancelled = true;
    };
  }, [
    username,
    selectedClass,
    studentCollection,
    configLoading,
  ]);

  // ================= ĐỒNG BỘ TUẦN =================
  useEffect(() => {
    if (config?.tuan) {
      setSelectedWeek(config.tuan);
    }
  }, [config?.tuan]);

  // ================= CHỌN LỚP =================
  const handleClassChange = (e) => {
    const newClass = e.target.value;

    setSelectedClass(newClass);
    setSelectedStudentName("");
    setExpandedStudent(null);
    setStudentStatus({});
  };

  // ================= TẢI TRẠNG THÁI TUẦN =================
  useEffect(() => {
    if (
      configLoading ||
      !username ||
      !selectedClass ||
      !selectedWeek ||
      students.length === 0
    ) {
      setStudentStatus({});
      return;
    }

    let cancelled = false;

    const fetchWeekStatus = async () => {
      try {
        const subjectKey =
          config?.mon === "Công nghệ"
            ? "CongNghe"
            : "TinHoc";

        const entries = await Promise.all(
          students.map(async (student) => {
            const studentId = student.maDinhDanh;

            const hsRef = getScoreStudentRef(
              selectedClass,
              studentId
            );

            if (!hsRef) {
              return [studentId, ""];
            }

            const hsSnap = await getDoc(hsRef);

            if (!hsSnap.exists()) {
              return [studentId, ""];
            }

            const data = hsSnap.data();

            const currentWeekData =
              data?.[subjectKey]?.dgtx?.[
                `tuan_${selectedWeek}`
              ] || {};

            return [
              studentId,
              currentWeekData.status || "",
            ];
          })
        );

        if (!cancelled) {
          setStudentStatus(
            Object.fromEntries(entries)
          );
        }
      } catch (err) {
        console.error(
          "Lỗi khi lấy trạng thái học sinh:",
          err
        );

        if (!cancelled) {
          setStudentStatus({});
        }
      }
    };

    fetchWeekStatus();

    return () => {
      cancelled = true;
    };
  }, [
    username,
    configLoading,
    selectedClass,
    selectedWeek,
    config?.mon,
    students,
    scoreCollection,
  ]);

  // ================= LƯU TRẠNG THÁI HỌC SINH =================
  const saveStudentStatus = async (
    studentId,
    hoVaTen,
    status
  ) => {
    if (
      !username ||
      !selectedWeek ||
      !selectedClass
    ) {
      return;
    }

    try {
      setSaving(true);

      const subjectKey =
        config?.mon === "Công nghệ"
          ? "CongNghe"
          : "TinHoc";

      const hsRef = getScoreStudentRef(
        selectedClass,
        studentId
      );

      if (!hsRef) return;

      const tuanField =
        `${subjectKey}.dgtx.tuan_${selectedWeek}.status`;

      await updateDoc(hsRef, {
        [tuanField]: status,
      }).catch(async (err) => {
        if (err.code === "not-found") {
          await setDoc(
            hsRef,
            {
              [subjectKey]: {
                dgtx: {
                  [`tuan_${selectedWeek}`]: {
                    status,
                  },
                },
              },
            },
            { merge: true }
          );
        } else {
          throw err;
        }
      });
    } catch (err) {
      console.error(
        "Lỗi khi lưu trạng thái học sinh:",
        err
      );
    } finally {
      setSaving(false);
    }
  };

  // ================= THAY ĐỔI TRẠNG THÁI =================
  const handleStatusChange = (
    maDinhDanh,
    hoVaTen,
    status
  ) => {
    const currentStatus =
      studentStatus[maDinhDanh] || "";

    const newStatus =
      currentStatus === status ? "" : status;

    setStudentStatus((prev) => ({
      ...prev,
      [maDinhDanh]: newStatus,
    }));

    saveStudentStatus(
      maDinhDanh,
      hoVaTen,
      newStatus
    );

    setExpandedStudent((prev) =>
      prev?.maDinhDanh === maDinhDanh
        ? { ...prev, status: newStatus }
        : prev
    );
  };

  // ================= DRAGGABLE DIALOG =================
  const dialogNodeRef = useRef(null);

  const theme = useTheme();

  const isMobile = useMediaQuery(
    theme.breakpoints.down("sm")
  );

  function PaperComponent(props) {
    if (isMobile) {
      return <Paper {...props} />;
    }

    return (
      <Draggable
        nodeRef={dialogNodeRef}
        handle="#draggable-dialog-title"
        cancel={'[class*="MuiDialogContent-root"]'}
      >
        <Paper ref={dialogNodeRef} {...props} />
      </Draggable>
    );
  }

  // ================= CHUYỂN ĐIỂM =================
  const convertPercentToScore = (percent) => {
    if (percent === undefined || percent === null) {
      return "?";
    }

    const raw = percent / 10;
    const decimal = raw % 1;

    let rounded;

    if (decimal < 0.25) {
      rounded = Math.floor(raw);
    } else if (decimal < 0.75) {
      rounded = Math.floor(raw) + 0.5;
    } else {
      rounded = Math.ceil(raw);
    }

    return rounded;
  };

  // ================= XÁC ĐỊNH CHẾ ĐỘ =================
  const getMode = (cfg = {}) => {
    const normalizedType = normalizeLoaiKiemTra(
      cfg.loaiKiemTra
    );

    switch (normalizedType) {
      case "treasure-map":
        return "treasure-map";

      case "knowledge-arena":
        return "knowledge-arena";

      case "baitap":
        return "btt";

      case "danhgia":
        return "dgt";

      case "phieuhoc":
        return "pht";

      case "kiemtrabaicu":
        return "ktbc";

      case "ontap":
        return "ontap";

      case "kiemtra":
        return "ktdk";

      default:
        break;
    }

    if (cfg.diTimKhoBau) return "treasure-map";
    if (cfg.dauTruongTriThuc) return "knowledge-arena";
    if (cfg.kiemTraDinhKi) return "ktdk";
    if (cfg.baiTapTuan) return "btt";
    if (cfg.danhGiaTuan) return "dgt";
    if (cfg.phieuHocTap) return "pht";
    if (cfg.kiemTraBaiCu) return "ktbc";
    if (cfg.onTap) return "ontap";

    return "normal";
  };

  // ================= TIÊU ĐỀ TRANG =================
  const getPageTitle = () => {
    const cfg = config || {};

    const mode = getMode(cfg);

    if (mode === "treasure-map") {
      return cfg.tuan
        ? `ĐI TÌM KHO BÁU - TUẦN ${cfg.tuan}`
        : "ĐI TÌM KHO BÁU";
    }

    if (mode === "knowledge-arena") {
      return cfg.tuan
        ? `ĐẤU TRƯỜNG KIẾN THỨC - TUẦN ${cfg.tuan}`
        : "ĐẤU TRƯỜNG KIẾN THỨC";
    }

    switch (mode) {
      case "btt":
        return `BÀI TẬP - TUẦN ${cfg.tuan || ""}`;

      case "dgt":
        return `TỰ ĐÁNH GIÁ - TUẦN ${cfg.tuan || ""}`;

      case "pht":
        return `PHIẾU HỌC TẬP - TUẦN ${cfg.tuan || ""}`;

      case "ktbc":
        return `KIỂM TRA BÀI CŨ - TUẦN ${cfg.tuan || ""}`;

      case "ontap":
        return `ÔN TẬP - ${(cfg.hocKy || "").toUpperCase()}`;

      case "ktdk":
        return `KTĐK - ${(cfg.hocKy || "").toUpperCase()}`;

      default:
        return "ĐÁNH GIÁ HỌC SINH";
    }
  };

  // ================= MỞ TRANG THEO LOẠI KIỂM TRA =================
  const openExamGame = (student) => {
    const type = normalizeLoaiKiemTra(
      config?.loaiKiemTra
    );

    let targetPath = null;

    switch (type) {
      case "treasure-map":
        targetPath = "/tracnghiem-game";
        break;

      case "knowledge-arena":
        targetPath = "/tracnghiem-dau-truong";
        break;

      case "phieuhoc":
        targetPath = "/phieuhoc";
        break;

      default:
        return false;
    }

    navigate(targetPath, {
      state: {
        studentId:
          student?.maDinhDanh ||
          student?.id ||
          student?.studentId,

        fullname:
          student?.hoVaTen ||
          student?.hoTen ||
          student?.fullName ||
          "",

        lop: selectedClass,
        selectedWeek,
        mon: config?.mon || "Tin học",
        loaiKiemTra: type,
      },
    });

    return true;
  };

  // ================= XỬ LÝ CLICK HỌC SINH =================
  const handleClassStudentClick = async (student) => {
    if (config?.khoaHeThong) {
      setOpenSystemLocked(true);
      return;
    }

    if (
      !username ||
      !selectedClass ||
      !student.maDinhDanh
    ) {
      return;
    }

    if (openExamGame(student)) return;

    try {
      const mode = getMode(config || {});

      const subjectKey =
        config?.mon === "Công nghệ"
          ? "CongNghe"
          : "TinHoc";

      // ================= BÀI TẬP TUẦN =================
      if (mode === "btt") {
        if (!selectedWeek) {
          setDoneMessage("⚠️ Chưa chọn tuần.");
          setOpenDoneDialog(true);
          return;
        }

        const hsRef = getScoreStudentRef(
          selectedClass,
          student.maDinhDanh
        );

        const hsSnap = await getDoc(hsRef);

        const data = hsSnap.exists()
          ? hsSnap.data()
          : {};

        const dgtxData =
          data?.[subjectKey]?.dgtx || {};

        const weekInfo =
          dgtxData[`tuan_${selectedWeek}`] || {};

        const daLamBai =
          weekInfo?.TN_diem !== undefined &&
          weekInfo?.TN_diem !== null;

        if (daLamBai) {
          setDoneStudent({
            hoVaTen: student.hoVaTen,
            diemTN:
              weekInfo?.TN_diem ?? weekInfo?.TN_status,
          });

          setOpenDoneDialog(true);
        } else {
          navigate("/tracnghiem", {
            state: {
              studentId: student.maDinhDanh,
              fullname: student.hoVaTen,
              lop: selectedClass,
              selectedWeek,
              mon: config?.mon || "Tin học",
              loaiKiemTra,
            },
          });
        }

        return;
      }

      // ================= KIỂM TRA ĐỊNH KỲ =================
      if (mode === "ktdk") {
        const hocKyMap = {
          "Giữa kỳ I": "GKI",
          "Cuối kỳ I": "CKI",
          "Giữa kỳ II": "GKII",
          "Cuối năm": "CN",
        };

        const hocKyCode = hocKyMap[config?.hocKy];

        if (!hocKyCode) {
          setDoneMessage("⚠️ Cấu hình học kỳ không hợp lệ.");
          setOpenDoneDialog(true);
          return;
        }

        const hsRef = getScoreStudentRef(
          selectedClass,
          student.maDinhDanh
        );

        const hsSnap = await getDoc(hsRef);

        const data = hsSnap.exists()
          ? hsSnap.data()
          : {};

        const ktdkData =
          data?.[subjectKey]?.ktdk?.[hocKyCode] || {};

        const lyThuyet =
          ktdkData?.lyThuyet ??
          ktdkData?.LyThuyet ??
          null;

        if (lyThuyet != null) {
          setDoneStudent({
            hoVaTen:
              ktdkData?.hoVaTen ?? student.hoVaTen,
            diemTN: lyThuyet,
            nhanXet: ktdkData?.nhanXet || "",
          });

          setOpenDoneDialog(true);
        } else {
          navigate("/tracnghiem", {
            state: {
              studentId: student.maDinhDanh,
              fullname: student.hoVaTen,
              lop: selectedClass,
              selectedWeek,
              mon: config?.mon || "Tin học",
              loaiKiemTra: loaiKiemTra,
            },
          });
        }

        return;
      }

      // ================= ÔN TẬP =================
      if (mode === "ontap") {
        navigate("/tracnghiem", {
          state: {
            studentId: student.maDinhDanh,
            fullname: student.hoVaTen,
            lop: selectedClass,
            selectedWeek,
            mon: config?.mon || "Tin học",
            hocKy: config?.hocKy,
            namHoc: config?.namHoc,
            loaiKiemTra: "ontap",
            autoStart: true,
          },
        });

        return;
      }

      // ================= ĐÁNH GIÁ TUẦN =================
      if (mode === "dgt") {
        if (!selectedWeek) {
          setDoneMessage("⚠️ Chưa chọn tuần.");
          setOpenDoneDialog(true);
          return;
        }

        const hsRef = getScoreStudentRef(
          selectedClass,
          student.maDinhDanh
        );

        const hsSnap = await getDoc(hsRef);

        const data = hsSnap.exists()
          ? hsSnap.data()
          : {};

        const dgtxData =
          data?.[subjectKey]?.dgtx || {};

        const weekInfo =
          dgtxData[`tuan_${selectedWeek}`] || {};

        const currentStatus =
          weekInfo?.status ??
          weekInfo?.TN_status ??
          "";

        setExpandedStudent({
          ...student,
          status: currentStatus,
        });

        setStudentStatus((prev) => ({
          ...prev,
          [student.maDinhDanh]: currentStatus,
        }));

        return;
      }

      // ================= FALLBACK =================
      navigate("/tracnghiem", {
        state: {
          studentId: student.maDinhDanh,
          fullname: student.hoVaTen,
          lop: selectedClass,
          selectedWeek,
          mon: config?.mon || "Tin học",
          loaiKiemTra,
        },
      });
    } catch (err) {
      console.error("Lỗi khi click học sinh:", err);

      setDoneMessage("⚠️ Có lỗi khi kiểm tra trạng thái bài.");
      setOpenDoneDialog(true);
    }
  };

  // ================= BẮT ĐẦU VỚI HỌC SINH =================
  const handleStartStudent = () => {
    const fullName = String(selectedStudentName || "").trim();

    if (!selectedClass) {
      setDoneMessage("⚠️ Vui lòng chọn lớp trước.");
      setOpenDoneDialog(true);
      return;
    }

    if (!fullName) {
      setDoneMessage("⚠️ Vui lòng chọn hoặc nhập tên học sinh.");
      setOpenDoneDialog(true);
      return;
    }

    // Tìm học sinh trong danh sách theo tên
    const existingStudent = students.find(
      (student) =>
        String(student.hoVaTen || "").trim().toLowerCase() ===
        fullName.toLowerCase()
    );

    if (existingStudent) {
      handleClassStudentClick(existingStudent);
      return;
    }

    // Tạo mã tạm cho học sinh nhập trực tiếp
    const studentId =
      "NHAP_" +
      fullName
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/Đ/g, "D")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "");

    const manualStudent = {
      id: studentId,
      maDinhDanh: studentId,
      hoVaTen: fullName,
      stt: "",
    };

    handleClassStudentClick(manualStudent);
  };

  // ================= ĐÓNG TRANG HỌC SINH =================
  const handleCloseStudentPage = () => {
    const account = JSON.parse(
      localStorage.getItem("account") || "{}"
    );

    const loginType = account?.loginType || "teacher";

    if (
      localStorage.getItem("loggedIn") === "true" &&
      loginType === "teacher"
    ) {
      window.close();
      return;
    }

    localStorage.removeItem("loggedIn");
    localStorage.removeItem("account");

    window.dispatchEvent(new Event("accountChanged"));

    navigate("/login", { replace: true });
  };

  // ================= GIAO DIỆN =================

  return (
  <Box
    sx={{
      minHeight: "calc(100vh - 44px)",
      width: "100%",
      boxSizing: "border-box",
      background: "#f1f5f9",
      py: 3,
      px: 2,
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      fontFamily: '"Roboto","Inter","Arial",sans-serif',
    }}
  >
    <Box sx={{ width: "100%", maxWidth: 420 }}>
      <Card
        elevation={0}
        sx={{
          borderRadius: "14px",
          overflow: "hidden",
          background: "#f8fafc",
          border: "1px solid #e2e8f0",
          boxShadow: "0 10px 35px rgba(0,0,0,0.12)",
          position: "relative",
        }}
      >
        {/* HEADER */}
        <Box
          sx={{
            px: 3,
            py: 1.5,
            background: "#1976d2",
            color: "#fff",
          }}
        >
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
          >
            <Typography
              sx={{
                fontSize: 17,
                fontWeight: 700,
              }}
            >
              Thông tin học sinh
            </Typography>

            <IconButton
              onClick={handleCloseStudentPage}
              aria-label="Đóng trang"
              sx={{
                color: "#fff",
                bgcolor: "rgba(255,255,255,0.12)",
                "&:hover": {
                  bgcolor: "rgba(255,255,255,0.22)",
                },
              }}
            >
              <CloseIcon />
            </IconButton>
          </Stack>
        </Box>

        {/* CONTENT */}
        <Box sx={{ px: 3, py: 3 }}>
          <Stack spacing={2.5} alignItems="center">

            {/* ICON */}
            <Box
              sx={{
                width: 82,
                height: 82,
                borderRadius: "50%",
                bgcolor: "#e3f2fd",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 38,
                border: "4px solid #fff",
                boxShadow: "0 4px 15px rgba(25,118,210,0.15)",
              }}
            >
              🌟
            </Box>

            {/* TITLE */}
            <Box textAlign="center">
              <Typography
                sx={{
                  fontSize: 24,
                  fontWeight: 700,
                  color: "#1e293b",
                }}
              >
                Cùng bắt đầu nhé!
              </Typography>

              <Typography
                sx={{
                  fontSize: 14,
                  color: "#64748b",
                  mt: 0.5,
                  lineHeight: 1.6,
                }}
              >
                Hãy chọn lớp và tên để tiếp tục tham gia bài học.
              </Typography>
            </Box>

            {/* CHỌN LỚP */}
            <Box sx={{ width: "100%" }}>
              <FormControl fullWidth size="small">
                <InputLabel>Chọn lớp</InputLabel>

                <Select
                  value={
                    classes.includes(selectedClass)
                      ? selectedClass
                      : ""
                  }
                  onChange={handleClassChange}
                  label="Chọn lớp"
                  sx={{
                    bgcolor: "#fff",
                    borderRadius: "5px",
                    "& .MuiOutlinedInput-notchedOutline": {
                      borderColor: "#dbe2ea",
                    },
                    "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
                      borderColor: "#1976d2",
                      borderWidth: 2,
                    },
                  }}
                >
                  {classes.map((cls) => (
                    <MenuItem key={cls} value={cls}>
                      {cls}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Box>

            {/* CHỌN / NHẬP TÊN HỌC SINH */}
            <Box sx={{ width: "100%" }}>
              <Autocomplete
                freeSolo
                fullWidth
                options={students}
                value={null}
                inputValue={selectedStudentName}
                filterOptions={(options, state) =>
                  options.filter((student) =>
                    student.hoVaTen
                      ?.toLowerCase()
                      .includes(state.inputValue.toLowerCase())
                  )
                }
                getOptionLabel={(option) =>
                  typeof option === "string"
                    ? option
                    : option?.hoVaTen || ""
                }
                isOptionEqualToValue={(option, value) =>
                  typeof value !== "string" &&
                  option.maDinhDanh === value?.maDinhDanh
                }
                onInputChange={(event, newValue, reason) => {
                  if (
                    reason === "input" ||
                    reason === "clear"
                  ) {
                    setSelectedStudentName(newValue);
                  }
                }}
                onChange={(event, newValue) => {
                  setSelectedStudentName(
                    typeof newValue === "string"
                      ? newValue
                      : newValue?.hoVaTen || ""
                  );
                }}
                noOptionsText="Không tìm thấy học sinh. Em có thể nhập tên mới."
                clearOnBlur={false}
                selectOnFocus
                handleHomeEndKeys
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label="Tên học sinh"
                    placeholder="Chọn hoặc nhập tên của em..."
                    helperText={
                      selectedStudentName.trim() &&
                      !students.some(
                        (s) =>
                          s.hoVaTen?.trim().toLowerCase() ===
                          selectedStudentName.trim().toLowerCase()
                      )
                        ? "Tên chưa có trong danh sách. Em có thể sử dụng tên này."
                        : students.length > 0
                          ? `${students.length} học sinh trong danh sách`
                          : "Chưa có danh sách. Em hãy nhập tên của mình."
                    }
                    size="small"
                    sx={{
                      "& .MuiOutlinedInput-root": {
                        borderRadius: "5px",
                        bgcolor: "#fff",
                        minHeight: 40,
                        "& fieldset": {
                          borderColor: "#dbe2ea",
                        },
                        "&.Mui-focused fieldset": {
                          borderColor: "#1976d2",
                          borderWidth: 2,
                        },
                      },
                      "& .MuiFormHelperText-root": {
                        mx: 0.5,
                        mt: 0.7,
                        fontSize: 11,
                        color: "#64748b",
                      },
                    }}
                  />
                )}
                renderOption={(props, student) => {
                  const { key, ...optionProps } = props;

                  return (
                    <Box
                      component="li"
                      key={student.maDinhDanh}
                      {...optionProps}
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        gap: 1.5,
                        py: 1.2,
                        px: 2,
                        borderBottom: "1px solid #f1f5f9",
                      }}
                    >
                      <Box
                        sx={{
                          width: 32,
                          height: 32,
                          flexShrink: 0,
                          borderRadius: "50%",
                          bgcolor: "#eff6ff",
                          color: "#2563eb",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 13,
                          fontWeight: 700,
                        }}
                      >
                        {student.stt}
                      </Box>

                      <Typography
                        sx={{
                          fontSize: 14,
                          fontWeight: 600,
                          color: "#334155",
                        }}
                      >
                        {student.hoVaTen}
                      </Typography>
                    </Box>
                  );
                }}
              />
            </Box>

            {/* NÚT BẮT ĐẦU */}
            <Button
              fullWidth
              variant="contained"
              onClick={handleStartStudent}
              disabled={
                !selectedClass ||
                !selectedStudentName.trim()
              }
              sx={{
                textTransform: "none",
                borderRadius: "12px",
                py: 1.2,
                fontWeight: 700,
                fontSize: 15,
                boxShadow: "none",
                "&:hover": {
                  boxShadow: "none",
                },
                "&.Mui-disabled": {
                  background: "#cbd5e1",
                  color: "#ffffff",
                },
              }}
            >
              BẮT ĐẦU LÀM BÀI
            </Button>

            {/* GHI CHÚ */}
            <Typography
              sx={{
                fontSize: 12,
                color: "#94a3b8",
                textAlign: "center",
              }}
            >
              🎯 Kiểm tra thông tin trước khi bắt đầu nhé!
            </Typography>

          </Stack>
        </Box>
      </Card>
    </Box>

    {/* DIALOG ĐÁNH GIÁ HỌC SINH */}
    <StudentStatusDialog
      expandedStudent={expandedStudent}
      setExpandedStudent={setExpandedStudent}
      studentStatus={studentStatus}
      handleStatusChange={handleStatusChange}
      saving={saving}
      PaperComponent={PaperComponent}
    />

    {/* DIALOG ĐÃ LÀM BÀI */}
    <DoneDialog
      open={openDoneDialog}
      onClose={() => setOpenDoneDialog(false)}
      doneStudent={doneStudent}
      config={config}
      choXemDiem={choXemDiem}
      convertPercentToScore={convertPercentToScore}
    />

    {/* DIALOG KHÓA HỆ THỐNG */}
    <SystemLockedDialog
      open={openSystemLocked}
      onClose={() => setOpenSystemLocked(false)}
    />
  </Box>
);
}
