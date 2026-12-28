
import React, { useState, useEffect, useContext, useRef } from "react";

import {
  Box,
  Typography,
  MenuItem,
  Select,
  Grid,
  Paper,
  IconButton,
  FormControl,
  InputLabel,
  useTheme,
  useMediaQuery,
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

import { StudentContext } from "../context/StudentContext";
import { ConfigContext } from "../context/ConfigContext";
import { useSelectedClass } from "../context/SelectedClassContext";

import { useNavigate } from "react-router-dom";

import Draggable from "react-draggable";

import CloseIcon from "@mui/icons-material/Close";
import GroupIcon from "@mui/icons-material/Group";
import HistoryIcon from "@mui/icons-material/History";
import GroupsIcon from "@mui/icons-material/Groups";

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

export default function HocSinh() {
  const navigate = useNavigate();

  // ================= STUDENT CONTEXT =================
  const {
    studentData,
    getStudentsForClass,
    setStudentsForClass,
    loadingStudentData,
  } = useContext(StudentContext);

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

  const studentCacheKey = `${username}_${namHoc}`;

  // ================= CẤU HÌNH CHẾ ĐỘ GẦN ĐÂY =================
  const showRecentMode =
    config?.hienThiTenGanDay === true ||
    config?.hienThiTenGanDay === "true" ||
    config?.hienThiTenGanDay === 1;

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

  // ================= COLLECTION ĐIỂM THEO CHẾ ĐỘ =================
  const collectionByMode = {
    btt: "BAI_TAP_TUAN",
    dgt: "DANH_GIA",
    pht: "PHIEU_HOCTAP",
    ktbc: "KIEMTRA_BAICU",
    ontap: "ON_TAP",
    ktdk: "KIEM_TRA_DINH_KI",
    "treasure-map": "BAN_DO_KHO_BAU",
    "knowledge-arena": "DAU_TRUONG_TRI_THUC",
  };

  // ================= ĐƯỜNG DẪN DOCUMENT ĐIỂM =================
  const getScoreStudentRef = (lop, studentId, mode = "") => {
    if (!username || !lop || !studentId) return null;

    const examCollection = collectionByMode[mode];

    if (!examCollection) {
      console.error("Không xác định được collection:", mode);
      return null;
    }

    const classKey = String(lop)
      .trim()
      .replace(/\./g, "_");

    return doc(
      db,
      "USERS",
      username,
      scoreCollection,
      examCollection,
      "LOP",
      classKey,
      "HOCSINH",
      String(studentId)
    );
  };

  // ================= CLASS STATE =================
  const [classes, setClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState("");

  // ================= STUDENT STATE =================
  const [students, setStudents] = useState([]);

  const [expandedStudent, setExpandedStudent] = useState(null);
  const [studentStatus, setStudentStatus] = useState({});
  const [recentStudents, setRecentStudents] = useState([]);

  // ================= WEEK / PROGRESS =================
  const [selectedWeek, setSelectedWeek] = useState(1);

  // ================= SYSTEM STATE =================
  const [openSystemLocked, setOpenSystemLocked] = useState(false);
  const choXemDiem = config?.choXemDiem;

  // ================= UI STATE =================
  const [saving, setSaving] = useState(false);
  const [showAll, setShowAll] = useState(false);

  // ================= DONE DIALOG =================
  const [openDoneDialog, setOpenDoneDialog] = useState(false);
  const [doneMessage, setDoneMessage] = useState("");
  const [doneStudent, setDoneStudent] = useState(null);

  // ================= KEY HỌC SINH GẦN ĐÂY =================
  const recentStorageKey = `recent_${username}_${selectedClass}`;

  // ================= LOẠI KIỂM TRA HIỆN TẠI =================
  const loaiKiemTra = normalizeLoaiKiemTra(
    config?.loaiKiemTra
  );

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

  // ================= MÃ HỌC KỲ =================
  const getHocKyCode = () => {
    const hocKyMap = {
      "Giữa kỳ I": "GKI",
      "Cuối kỳ I": "CKI",
      "Giữa kỳ II": "GKII",
      "Cuối năm": "CN",
      GKI: "GKI",
      CKI: "CKI",
      GKII: "GKII",
      CN: "CN",
    };

    return hocKyMap[String(config?.hocKy || "").trim()] || "";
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


  // ================= LẤY DỮ LIỆU ĐIỂM THEO TỪNG LOẠI =================
  const getExamResultData = (
    data,
    subjectKey,
    mode,
    week = selectedWeek
  ) => {
    const subjectData = data?.[subjectKey] || {};

    // ÔN TẬP
    if (mode === "ontap") {
      const hocKyCode = getHocKyCode();

      if (!hocKyCode) return {};

      return subjectData?.[hocKyCode] || {};
    }

    // KIỂM TRA ĐỊNH KỲ
    // KIỂM TRA ĐỊNH KỲ
if (mode === "ktdk") {
  const hocKyCode = getHocKyCode();

  if (!hocKyCode) return {};

  const result = subjectData?.ktdk?.[hocKyCode] || {};

  return result;
}

    // CÁC LOẠI KIỂM TRA THEO TUẦN
    const weekKey = `tuan_${week}`;

    const dataKeyByMode = {
      "treasure-map": "banDoKhoBau",
      "knowledge-arena": "dauTruong",
      pht: "pht",
      ktbc: "ktbc",
      btt: "dgtx",
      dgt: "dgtx",
    };

    const dataKey = dataKeyByMode[mode];

    if (!dataKey) return {};

    return subjectData?.[dataKey]?.[weekKey] || {};
  };

  // ================= KIỂM TRA ĐÃ CÓ KẾT QUẢ =================
  const hasCompletedExam = (result, mode) => {
    if (!result || typeof result !== "object") {
      return false;
    }

    const fieldsByMode = {
      "treasure-map": [
        "BDKB_diemThang10",
        "BDKB_status",
      ],

      "knowledge-arena": [
        "DT_diem",
        "DT_status",
      ],

      pht: [
        "TN_diem",
        "TN_diemThang10",
        "diem",
        "TN_status",
      ],

      ktbc: [
        "TN_diem",
        "diem",
        "TN_status",
      ],

      btt: [
        "TN_diem",
        "diem",
        "TN_status",
        "status",
      ],

      dgt: [
        "TN_diem",
        "diem",
        "TN_status",
        "status",
      ],

      ontap: [
        "TN_diem",
        "diem",
        "lyThuyet",
        "phanTram",
        "TN_status",
      ],

      ktdk: [
        "lyThuyet",
        "lyThuyetPhanTram",
        "nhanXet",
        "ngayKiemTra",
      ],
    };

    const fields = fieldsByMode[mode] || [];

    return fields.some((field) => {
      const value = result[field];

      return (
        value !== null &&
        value !== undefined &&
        value !== ""
      );
    });
  };

  // ================= LẤY ĐIỂM ĐÃ LƯU =================
  const getCompletedScore = (data, mode) => {
    if (!data) return null;

    switch (mode) {
      // Phiếu học tập: điểm thang 10
      case "pht":
        return (
          data.TN_diemThang10 ??
          data.diem ??
          null
        );

      // Ôn tập: điểm thang 10
      case "ontap":
        return (
          data.diem ??
          data.TN_diemThang10 ??
          null
        );

      // Bài tập tuần: lấy trường diem
      case "btt":
        return data.diem ?? null;

      // Kiểm tra bài cũ
      case "ktbc":
        return data.diem ?? data.TN_diem ?? null;
      
      case "ktdk":
        return data.lyThuyet ?? null;

      // Đấu trường kiến thức
      case "knowledge-arena":
        return data.DT_diem ?? null;

      // Bản đồ kho báu
      case "treasure-map":
        return data.BDKB_diemThang10 ?? null;

      default:
        return (
          data.diem ??
          data.TN_diem ??
          data.DT_diem ??
          data.BDKB_diemThang10 ??
          null
        );
    }
  };

  // ================= LƯU HỌC SINH GẦN ĐÂY =================
  const saveRecentStudent = (student) => {
    if (
      !username ||
      !selectedClass ||
      !student?.maDinhDanh
    ) {
      return;
    }

    const key = `recent_${username}_${selectedClass}`;

    let currentRecent = [];

    try {
      currentRecent = JSON.parse(
        localStorage.getItem(key) || "[]"
      );

      if (!Array.isArray(currentRecent)) {
        currentRecent = [];
      }
    } catch {
      currentRecent = [];
    }

    const updated = [
      student,
      ...currentRecent.filter(
        (s) => s.maDinhDanh !== student.maDinhDanh
      ),
    ].slice(0, 10);

    localStorage.setItem(key, JSON.stringify(updated));

    setRecentStudents(updated);
  };

  // ================= MỞ TRANG TRÒ CHƠI / PHIẾU HỌC TẬP =================
  // Chỉ được gọi sau khi đã kiểm tra Firestore và xác nhận chưa có điểm.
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

  // ================= TẢI DANH SÁCH LỚP =================
  useEffect(() => {
    if (configLoading) return;

    if (!username || !namHocKey) {
      setClasses([]);
      setSelectedClass("");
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

        const configClass = String(config?.lop || "").trim();

        setSelectedClass((currentClass) => {
          if (sortedClasses.includes(configClass)) {
            return configClass;
          }

          if (sortedClasses.includes(currentClass)) {
            return currentClass;
          }

          return sortedClasses[0] || "";
        });
      } catch (error) {
        console.error("Lỗi lấy danh sách lớp:", error);

        if (!cancelled) {
          setClasses([]);
          setSelectedClass("");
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

        // SẮP XẾP TÊN TIẾNG VIỆT: TỪ PHẢI SANG TRÁI
        const collator = new Intl.Collator("vi", {
          sensitivity: "base",
          numeric: true,
        });

        studentList.sort((a, b) => {
          const nameA = String(a.hoVaTen || "")
            .trim()
            .split(/\s+/)
            .filter(Boolean);

          const nameB = String(b.hoVaTen || "")
            .trim()
            .split(/\s+/)
            .filter(Boolean);

          const maxLength = Math.max(nameA.length, nameB.length);

          for (let i = 1; i <= maxLength; i++) {
            const wordA = nameA[nameA.length - i] || "";
            const wordB = nameB[nameB.length - i] || "";

            const result = collator.compare(wordA, wordB);

            if (result !== 0) return result;
          }

          return 0;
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
    setShowAll(false);
    setExpandedStudent(null);
    setStudentStatus({});
  };

  // ================= TẢI HỌC SINH GẦN ĐÂY =================
  useEffect(() => {
    if (!username || !selectedClass) {
      setRecentStudents([]);
      return;
    }

    const key = `recent_${username}_${selectedClass}`;

    let stored = [];

    try {
      stored = JSON.parse(localStorage.getItem(key) || "[]");

      if (!Array.isArray(stored)) {
        stored = [];
      }
    } catch (err) {
      console.error("Lỗi đọc học sinh gần đây:", err);
      stored = [];
    }

    setRecentStudents(stored);
    setShowAll(false);
  }, [username, selectedClass]);

  // ================= TẢI TRẠNG THÁI TUẦN =================
  useEffect(() => {
    const mode = getMode(config || {});

    if (
      configLoading ||
      !username ||
      !selectedClass ||
      !selectedWeek ||
      students.length === 0 ||
      !["dgt", "btt"].includes(mode)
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
              studentId,
              mode
            );

            if (!hsRef) return [studentId, ""];

            const hsSnap = await getDoc(hsRef);

            if (!hsSnap.exists()) {
              return [studentId, ""];
            }

            const data = hsSnap.data();

            const currentWeekData = getExamResultData(
              data,
              subjectKey,
              mode,
              selectedWeek
            );

            return [
              studentId,
              currentWeekData?.status ||
                currentWeekData?.TN_status ||
                "",
            ];
          })
        );

        if (!cancelled) {
          setStudentStatus(Object.fromEntries(entries));
        }
      } catch (err) {
        console.error("Lỗi khi lấy trạng thái học sinh:", err);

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
    config?.loaiKiemTra,
    students,
    scoreCollection,
  ]);

  // ================= CHIA CỘT HỌC SINH =================
  const getColumns = () => {
    const cols = [[], [], [], [], []];

    students.forEach((student, idx) => {
      const colIndex = Math.floor(idx / 7) % 5;
      cols[colIndex].push(student);
    });

    return cols;
  };

  const columns = getColumns();

  // ================= LƯU TRẠNG THÁI ĐÁNH GIÁ HỌC SINH =================
  const saveStudentStatus = async (
    studentId,
    hoVaTen,
    status
  ) => {
    if (!username || !selectedWeek || !selectedClass) {
      return;
    }

    try {
      setSaving(true);

      const subjectKey =
        config?.mon === "Công nghệ"
          ? "CongNghe"
          : "TinHoc";

      const mode = getMode(config || {});

      if (mode !== "dgt") return;

      const hsRef = getScoreStudentRef(
        selectedClass,
        studentId,
        mode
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
      console.error("Lỗi khi lưu trạng thái học sinh:", err);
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
    const currentStatus = studentStatus[maDinhDanh] || "";

    const newStatus = currentStatus === status ? "" : status;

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
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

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

  // ================= ĐIỀU HƯỚNG ĐẾN ĐỀ THI =================
  const navigateToExam = (student, mode) => {
    const commonState = {
      studentId: student.maDinhDanh,
      fullname: student.hoVaTen,
      lop: selectedClass,
      selectedWeek,
      mon: config?.mon || "Tin học",
      loaiKiemTra,
    };

    // Trò chơi và phiếu học tập
    if (
      mode === "treasure-map" ||
      mode === "knowledge-arena" ||
      mode === "pht"
    ) {
      openExamGame(student);
      return;
    }

    // Ôn tập
    if (mode === "ontap") {
      navigate("/tracnghiem", {
        state: {
          ...commonState,
          hocKy: config?.hocKy,
          namHoc: config?.namHoc,
          loaiKiemTra: "ontap",
          autoStart: true,
        },
      });
      return;
    }

    // Các loại kiểm tra còn lại
    navigate("/tracnghiem", {
      state: commonState,
    });
  };

  // ================= XỬ LÝ CLICK HỌC SINH: KIỂM TRA ĐIỂM TRƯỚC =================
  const handleStudentExamClick = async (student) => {
    if (config?.khoaHeThong) {
      setOpenSystemLocked(true);
      return;
    }

    if (
      !username ||
      !selectedClass ||
      !student?.maDinhDanh
    ) {
      return;
    }

    const mode = getMode(config || {});

    if (mode === "normal") {
      console.error(
        "Không xác định được loại kiểm tra:",
        config?.loaiKiemTra
      );
      return;
    }

    // Kiểm tra tuần đối với các loại thi theo tuần
    if (
      [
        "btt",
        "dgt",
        "pht",
        "ktbc",
        "treasure-map",
        "knowledge-arena",
      ].includes(mode) &&
      !selectedWeek
    ) {
      setDoneMessage("Chưa chọn tuần.");
      setDoneStudent(null);
      setOpenDoneDialog(true);
      return;
    }

    // Lưu học sinh gần đây
    saveRecentStudent(student);

    const subjectKey =
      config?.mon === "Công nghệ"
        ? "CongNghe"
        : "TinHoc";

    try {
      // 1. ĐỌC DOCUMENT ĐIỂM TRƯỚC
      const hsRef = getScoreStudentRef(
        selectedClass,
        student.maDinhDanh,
        mode
      );

      if (!hsRef) {
        setDoneMessage("Không xác định được đường dẫn lưu điểm.");
        setDoneStudent(null);
        setOpenDoneDialog(true);
        return;
      }

      const hsSnap = await getDoc(hsRef);

      const data = hsSnap.exists()
        ? hsSnap.data()
        : {};

      // 2. LẤY KẾT QUẢ ĐÚNG VỊ TRÍ
      const resultData = getExamResultData(
        data,
        subjectKey,
        mode,
        selectedWeek
      );

      // 3. ĐÁNH GIÁ TUẦN: HIỂN THỊ TRẠNG THÁI, KHÔNG MỞ ĐỀ
      if (mode === "dgt") {
        const currentStatus =
          resultData?.status ??
          resultData?.TN_status ??
          "";

        setStudentStatus((prev) => ({
          ...prev,
          [student.maDinhDanh]: currentStatus,
        }));

        setExpandedStudent({
          ...student,
          status: currentStatus,
        });

        return;
      }

      // 4. KIỂM TRA ĐÃ CÓ ĐIỂM HAY CHƯA
      const completed = hasCompletedExam(
        resultData,
        mode
      );

      // ÔN TẬP: Cho phép học sinh làm lại dù đã có điểm.
      // Các loại kiểm tra khác vẫn chặn nếu đã có kết quả.
      if (completed && mode !== "ontap") {
        const diem = getCompletedScore(
          resultData,
          mode
        );

        setDoneStudent({
          ...student,
          diemTN: diem,
          status:
            resultData?.TN_status ||
            resultData?.DT_status ||
            resultData?.BDKB_status ||
            resultData?.status ||
            "",
          nhanXet: resultData?.nhanXet || "",
        });

        setDoneMessage("");
        setOpenDoneDialog(true);

        return;
      }

      // Chưa có kết quả hoặc là ÔN TẬP thì đều được mở đề.
      navigateToExam(student, mode);

      // 5. CHỈ KHI CHƯA CÓ KẾT QUẢ MỚI MỞ ĐỀ
      navigateToExam(student, mode);

    } catch (err) {
      console.error(
        "Lỗi khi kiểm tra kết quả học sinh:",
        err
      );

      // Nếu không đọc được Firestore thì không tự ý mở đề.
      setDoneStudent(null);
      setDoneMessage(
        "Không thể kiểm tra kết quả trên hệ thống. Vui lòng thử lại."
      );
      setOpenDoneDialog(true);
    }
  };

  // ================= CLICK HỌC SINH GẦN ĐÂY =================
  const handleRecentStudentClick = async (student) => {
    await handleStudentExamClick(student);
  };

  // ================= CLICK HỌC SINH TOÀN LỚP =================
  const handleClassStudentClick = async (student) => {
    await handleStudentExamClick(student);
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
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        background: "linear-gradient(to bottom, #e3f2fd, #bbdefb)",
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
          maxWidth: 1420,
          bgcolor: "white",
          minHeight: 650,
          position: "relative",
        }}
      >
        <IconButton
          onClick={handleCloseStudentPage}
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
            zIndex: 10,
          }}
        >
          <CloseIcon />
        </IconButton>

        {/* TIÊU ĐỀ */}
        <Box sx={{ textAlign: "center", mb: -1 }}>
          <Typography
            variant="h5"
            fontWeight="bold"
            sx={{
              color: "#1976d2",
              display: "inline-block",
              pb: 1,
            }}
          >
            {getPageTitle()}
          </Typography>
        </Box>

        {/* CHỌN LỚP */}
        <Box
          sx={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "center",
            alignItems: "center",
            gap: 2,
            mt: 2,
            mb: 4,
          }}
        >
          <FormControl size="small" sx={{ minWidth: 100 }}>
            <InputLabel>Lớp</InputLabel>

            <Select
              value={
                classes.includes(selectedClass)
                  ? selectedClass
                  : ""
              }
              onChange={handleClassChange}
              label="Lớp"
            >
              {classes.map((cls) => (
                <MenuItem key={cls} value={cls}>
                  {cls}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Box>

        {/* ================= HỌC SINH GẦN ĐÂY ================= */}
        {config?.hienThiTenGanDay &&
          recentStudents.length > 0 &&
          !showAll && (
            <Box
              sx={{
                width: "100%",
                maxWidth: 1200,
                mx: "auto",
                mb: 4,
              }}
            >
              <Typography
                sx={{
                  fontSize: 24,
                  fontWeight: 600,
                  color: "#0f172a",
                }}
              >
                Học sinh gần đây
              </Typography>

              <Typography
                sx={{
                  fontSize: 14,
                  color: "#64748b",
                  mt: 0.5,
                  mb: 3,
                }}
              >
                Truy cập nhanh học sinh vừa thao tác
              </Typography>

              <Box
                sx={{
                  display: "flex",
                  flexDirection: { xs: "column", sm: "row" },
                  gap: 2.5,
                  overflowX: { xs: "visible", sm: "auto" },
                  overflowY: "visible",
                  pb: 1,
                  scrollSnapType: { xs: "none", sm: "x mandatory" },

                  "&::-webkit-scrollbar": {
                    height: 8,
                  },

                  "&::-webkit-scrollbar-thumb": {
                    background: "#cbd5e1",
                    borderRadius: 999,
                  },
                }}
              >
                {recentStudents.slice(0, 4).map((student, index) => (
                  <Paper
                    key={student.maDinhDanh}
                    onClick={() => handleRecentStudentClick(student)}
                    elevation={0}
                    sx={{
                      flexShrink: 0,
                      width: { xs: "100%", sm: 260 },
                      minWidth: { xs: "100%", sm: 260 },
                      borderRadius: "30px",
                      cursor: "pointer",
                      overflow: "hidden",
                      position: "relative",
                      border: "1px solid rgba(226,232,240,.9)",
                      background: "linear-gradient(180deg,#ffffff,#f8fbff)",
                      boxShadow: "0 8px 28px rgba(15,23,42,.06)",
                      transition: ".25s ease",

                      "&:hover": {
                        boxShadow: "0 18px 40px rgba(37,99,235,.16)",
                        borderColor: "#93c5fd",
                      },

                      "&::before": {
                        content: '""',
                        position: "absolute",
                        top: 0,
                        left: 0,
                        right: 0,
                        height: 6,
                        background:
                          index % 2 === 0
                            ? "linear-gradient(90deg,#2563eb,#60a5fa)"
                            : "linear-gradient(90deg,#7c3aed,#a78bfa)",
                      },
                    }}
                  >
                    <Box sx={{ p: 2.5, textAlign: "center" }}>
                      <Box
                        sx={{
                          width: 72,
                          height: 72,
                          borderRadius: "24px",
                          mx: "auto",
                          mb: 2,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          background:
                            index % 2 === 0
                              ? "linear-gradient(135deg,#2563eb,#60a5fa)"
                              : "linear-gradient(135deg,#7c3aed,#a78bfa)",
                          boxShadow: "0 14px 30px rgba(37,99,235,.22)",
                        }}
                      >
                        <GroupIcon sx={{ color: "#fff", fontSize: 34 }} />
                      </Box>

                      <Typography
                        sx={{
                          fontSize: 18,
                          fontWeight: 700,
                          color: "#0f172a",
                          textTransform: "uppercase",
                          minHeight: 48,
                          display: "-webkit-box",
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: "vertical",
                          overflow: "hidden",
                        }}
                      >
                        {student.hoVaTen}
                      </Typography>

                      <Typography
                        sx={{
                          mt: 1,
                          fontSize: 13,
                          color: "#64748b",
                          fontWeight: 600,
                        }}
                      >
                        Học sinh lớp {selectedClass}
                      </Typography>

                      <Box sx={{ mt: 1.5, textAlign: "center" }}>
                        <Box
                          sx={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            px: 1.2,
                            py: 0.35,
                            borderRadius: "14px",
                            background: "#eff6ff",
                            color: "#2563eb",
                            fontWeight: 700,
                            fontSize: 14,
                            border: "1px solid #dbeafe",
                          }}
                        >
                          STT: {student.stt}
                        </Box>
                      </Box>

                      <Box
                        sx={{
                          mt: 2.5,
                          py: 1.2,
                          borderRadius: "16px",
                          fontWeight: 700,
                          fontSize: 14,
                          color: "#2563eb",
                          background: "#eff6ff",
                          transition: ".2s",
                        }}
                      >
                        Bắt đầu làm bài
                      </Box>
                    </Box>
                  </Paper>
                ))}
              </Box>

              {/* XEM TOÀN BỘ LỚP */}
              <Box
                sx={{
                  display: "flex",
                  justifyContent: "flex-start",
                  mt: 3,
                }}
              >
                <Box
                  onClick={() => {
                    if (!selectedClass) return;
                    setShowAll(true);
                  }}
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1.5,
                    px: 3,
                    py: 1.6,
                    borderRadius: "18px",
                    cursor: "pointer",
                    background: selectedClass
                      ? "linear-gradient(135deg,#eff6ff,#f8fbff)"
                      : "#e5e7eb",
                    border: "1px solid #dbeafe",
                    boxShadow: "0 8px 22px rgba(37,99,235,.12)",
                    opacity: selectedClass ? 1 : 0.5,
                    pointerEvents: selectedClass ? "auto" : "none",
                  }}
                >
                  <GroupsIcon sx={{ color: "#2563eb", fontSize: 28 }} />

                  <Typography
                    sx={{
                      fontSize: 16,
                      fontWeight: 700,
                      color: "#2563eb",
                    }}
                  >
                    Xem toàn bộ lớp
                  </Typography>
                </Box>
              </Box>
            </Box>
          )}

        {/* ================= DANH SÁCH TOÀN LỚP ================= */}
        {(!config?.hienThiTenGanDay ||
          recentStudents.length === 0 ||
          showAll) && (
          <Box
            sx={{
              width: "100%",
              maxWidth: 1300,
              mx: "auto",
              mb: 4,
            }}
          >
            <Grid container spacing={2} justifyContent="center">
              {columns.map((col, colIdx) => (
                <Grid item key={colIdx}>
                  <Box
                    sx={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 2,
                    }}
                  >
                    {col.map((student) => (
                      <Paper
                        key={student.maDinhDanh}
                        elevation={3}
                        sx={{
                          minWidth: 120,
                          width: { xs: "75vw", sm: "auto" },
                          p: 2,
                          borderRadius: 2,
                          cursor: "pointer",
                          textAlign: "left",
                          bgcolor: "#ffffff",
                          transition: "0.2s",

                          "&:hover": {
                            transform: "scale(1.03)",
                            boxShadow: 4,
                            bgcolor: "#f5f5f5",
                          },
                        }}
                        onClick={() => handleClassStudentClick(student)}
                      >
                        <Box
                          sx={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                          }}
                        >
                          <Typography
                            variant="subtitle2"
                            fontWeight="medium"
                          >
                            {student.stt}. {student.hoVaTen}
                          </Typography>
                        </Box>
                      </Paper>
                    ))}
                  </Box>
                </Grid>
              ))}
            </Grid>

            {/* CHUYỂN VỀ GẦN ĐÂY */}
            {config?.hienThiTenGanDay &&
              recentStudents.length > 0 && (
                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "flex-start",
                    mt: 3,
                  }}
                >
                  <Box
                    onClick={() => setShowAll(false)}
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 1.5,
                      px: 3,
                      py: 1.6,
                      borderRadius: "18px",
                      cursor: "pointer",
                      background: "linear-gradient(135deg,#eff6ff,#f8fbff)",
                      border: "1px solid #dbeafe",
                      boxShadow: "0 8px 22px rgba(37,99,235,.12)",
                      transition: ".2s",

                      "&:hover": {
                        boxShadow: "0 12px 30px rgba(37,99,235,.18)",
                      },
                    }}
                  >
                    <HistoryIcon
                      sx={{
                        color: "#2563eb",
                        fontSize: 28,
                      }}
                    />

                    <Typography
                      sx={{
                        fontSize: 16,
                        fontWeight: 700,
                        color: "#2563eb",
                      }}
                    >
                      Chế độ xem: Gần đây
                    </Typography>
                  </Box>
                </Box>
              )}
          </Box>
        )}
      </Paper>

      {/* ================= DIALOG ĐÁNH GIÁ HỌC SINH ================= */}
      <StudentStatusDialog
        expandedStudent={expandedStudent}
        setExpandedStudent={setExpandedStudent}
        studentStatus={studentStatus}
        handleStatusChange={handleStatusChange}
        saving={saving}
        PaperComponent={PaperComponent}
      />

      {/* ================= DIALOG ĐÃ LÀM BÀI ================= */}
      <DoneDialog
        open={openDoneDialog}
        onClose={() => setOpenDoneDialog(false)}
        doneStudent={doneStudent}
        config={config}
        choXemDiem={choXemDiem}
        convertPercentToScore={convertPercentToScore}
      />

      {/* ================= DIALOG KHÓA HỆ THỐNG ================= */}
      <SystemLockedDialog
        open={openSystemLocked}
        onClose={() => setOpenSystemLocked(false)}
      />
    </Box>
  );
}