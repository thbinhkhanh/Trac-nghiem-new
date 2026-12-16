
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
  FormControl,
  InputLabel,
  IconButton,
  Switch,
  FormControlLabel,
} from "@mui/material";

import CloseIcon from "@mui/icons-material/Close";
import DeleteIcon from "@mui/icons-material/Delete";

import { db } from "../firebase";

import { StudentContext } from "../context/StudentContext";
import { ConfigContext } from "../context/ConfigContext";
import { useSelectedClass } from "../context/SelectedClassContext";

import {
  doc,
  getDocs,
  collection,
  setDoc,
  updateDoc,
  deleteField,
  onSnapshot,
} from "firebase/firestore";

import Draggable from "react-draggable";
import { useTheme, useMediaQuery } from "@mui/material";

import DanhGiaGVDialog from "../dialog/DanhGiaGVDialog";
import StatusResultDialogGV from "../dialog/StatusResultDialogGV";
import ConfirmDeleteCoreDialog from "../dialog/ConfirmDeleteCoreDialog";

import BangXepHang from "./BangXepHang";
import DanhSachHS_ShowFull from "./DanhSachHS_ShowFull";
import ThongKe_XepHang from "./ThongKe_XepHang";

// =====================================================
// CẤU HÌNH CÁC DẠNG KIỂM TRA
// =====================================================

const EXAM_TYPES = {
  dau_truong: {
    collection: "DAU_TRUONG_TRI_THUC",
    dataKey: "dautruongtrithuc",
    hasWeek: false,
    nestedBySubject: true,
  },

  ban_do: {
    collection: "DI_TIM_KHO_BAU",
    dataKey: "ditimkhobau",
    hasWeek: false,
    nestedBySubject: true,
  },

  pht: {
    collection: "PHIEU_HOCTAP",
    dataKey: "pht",
    hasWeek: true,
    nestedBySubject: true,
  },

  kiemtrabaicu: {
    collection: "KIEMTRA_BAICU",
    dataKey: "ktbc",
    hasWeek: true,
    nestedBySubject: true,
  },

  btt: {
    collection: "BAI_TAP_TUAN",
    dataKey: "dgtx",
    hasWeek: true,
    nestedBySubject: true,
  },

  tudanhgia: {
    collection: "DANH_GIA",
    dataKey: "dgtx",
    hasWeek: true,
    nestedBySubject: true,
  },

  // ÔN TẬP
  ontap: {
    collection: "ON_TAP",
    dataKey: "ontap",
    hasWeek: false,
    nestedBySubject: true,
  },

  ktdk: {
    collection: "KIEM_TRA_DINH_KI",
    dataKey: "ktdk",
    hasWeek: false,
    nestedBySubject: true,
  },
};

// =====================================================
// HÀM HỖ TRỢ
// =====================================================

const getSubjectKey = (mon) => {
  if (mon === "Công nghệ") return "CongNghe";
  if (mon === "Tin học") return "TinHoc";

  return mon || "TinHoc";
};

const getHocKyCode = (hocKy) => {
  const map = {
    "Giữa kỳ I": "GKI",
    "Cuối kỳ I": "CKI",
    "Giữa kỳ II": "GKII",
    "Cuối năm": "CN",

    GKI: "GKI",
    CKI: "CKI",
    GKII: "GKII",
    CN: "CN",
  };

  return map[String(hocKy || "").trim()] || "";
};

const getWeekKey = (tuan) => `tuan_${tuan}`;

// Chuẩn hóa loaiKiemTra để nhận được các cách viết khác nhau
const normalizeExamType = (value) => {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[\s_-]/g, "");
};

// =====================================================
// COMPONENT
// =====================================================

export default function GiaoVien_Kahoot() {
  // =====================================================
  // CONTEXT
  // =====================================================

  const { setStudentData } = useContext(StudentContext);

  const {
    config,
    setConfig,
    username,
    configLoading,
  } = useContext(ConfigContext);

  const { classes = [] } = useSelectedClass();

  // =====================================================
  // NĂM HỌC
  // =====================================================

  const namHoc = String(
    config?.namHoc || "2026-2027"
  ).replace(/_/g, "-");

  const namHocKey = namHoc.replace(/-/g, "_");

  const studentCollection = `HOSO_HOCSINH_${namHoc}`;

  const scoreCollection = `DATA_${namHocKey}`;

  // =====================================================
  // FIRESTORE PATH
  // =====================================================

  const getStudentClassRef = (lop) => {
    const classKey = String(lop || "").replace(/\./g, "_");

    return collection(
      db,
      "USERS",
      username,
      studentCollection,
      classKey,
      "HOCSINH"
    );
  };

  const getScoreClassRef = (lop, mode) => {
    const exam = EXAM_TYPES[mode];

    if (!exam) return null;

    const classKey = String(lop || "").replace(/\./g, "_");

    return collection(
      db,
      "USERS",
      username,
      scoreCollection,
      exam.collection,
      "LOP",
      classKey,
      "HOCSINH"
    );
  };

  const getScoreStudentRef = (lop, studentId, mode) => {
    const exam = EXAM_TYPES[mode];

    if (!exam) return null;

    const classKey = String(lop || "").replace(/\./g, "_");

    return doc(
      db,
      "USERS",
      username,
      scoreCollection,
      exam.collection,
      "LOP",
      classKey,
      "HOCSINH",
      String(studentId)
    );
  };

  // =====================================================
  // XÁC ĐỊNH CHẾ ĐỘ DUY NHẤT BẰNG loaiKiemTra
  // KHÔNG SỬ DỤNG examType HOẶC CÁC CỜ KHÁC
  // =====================================================

  const getMode = (cfg = {}) => {
    const loaiKiemTra = normalizeExamType(
      cfg.loaiKiemTra
    );

    const modeMap = {
      // Bài tập tuần
      baitap: "btt",
      baitaptuan: "btt",
      btt: "btt",

      // Kiểm tra định kỳ
      kiemtra: "ktdk",
      kiemtradinhki: "ktdk",
      kiemtradinhky: "ktdk",
      ktdk: "ktdk",

      // Đánh giá thường xuyên
      danhgia: "tudanhgia",
      danhgiathuongxuyen: "tudanhgia",
      dgt: "tudanhgia",
      tudanhgia: "tudanhgia",

      // Kiểm tra bài cũ
      kiemtrabaicu: "kiemtrabaicu",
      ktbc: "kiemtrabaicu",

      // Phiếu học tập
      phieuhoc: "pht",
      phieuhoctap: "pht",
      pht: "pht",

      // ĐẤU TRƯỜNG TRI THỨC
      dautruong: "dau_truong",
      dautruongtrithuc: "dau_truong",
      knowledgearena: "dau_truong",

      // Bản đồ kho báu
      bando: "ban_do",
      bandokhobau: "ban_do",
      treasuremap: "ban_do",

      // Ôn tập
      ontap: "ontap",
    };

    return modeMap[loaiKiemTra] || "normal";
  };

  // Đánh giá thường xuyên dùng chung collection BAI_TAP_TUAN
  const getCollectionMode = (mode) => {
    return mode;
  };

  // =====================================================
  // LOCAL STATE
  // =====================================================

  const [students, setStudents] = useState([]);

  const [studentStatus, setStudentStatus] = useState({});
  const [studentScores, setStudentScores] = useState({});

  const [studentForDanhGia, setStudentForDanhGia] = useState(null);
  const [studentForTracNghiem, setStudentForTracNghiem] = useState(null);

  const [saving, setSaving] = useState(false);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmData, setConfirmData] = useState(null);

  const dialogNodeRef = useRef(null);

  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

  const [recentStudents, setRecentStudents] = useState([]);

  const [showRanking, setShowRanking] = useState(true);

  // =====================================================
  // DRAGGABLE PAPER
  // =====================================================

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

  // =====================================================
  // UPDATE CONFIG
  // =====================================================

  const updateConfig = async (field, value) => {
    if (!username) return;

    const newConfig = {
      ...config,
      [field]: value,
    };

    setConfig(newConfig);

    try {
      await setDoc(
        doc(db, "USERS", username, "CONFIG", "config"),
        {
          [field]: value,
        },
        {
          merge: true,
        }
      );
    } catch (err) {
      console.error(`❌ Lỗi cập nhật ${field}:`, err);
    }
  };

  // =====================================================
  // HỌC SINH GẦN ĐÂY
  // =====================================================

  useEffect(() => {
    if (!username || !config?.lop) {
      setRecentStudents([]);
      return;
    }

    const key = `recentGV_${username}_${config.lop}`;

    try {
      const stored = JSON.parse(
        localStorage.getItem(key) || "[]"
      );

      setRecentStudents(stored);
    } catch {
      setRecentStudents([]);
    }
  }, [username, config?.lop]);

  const saveRecentStudent = (student) => {
    if (!username || !config?.lop) return;

    const key = `recentGV_${username}_${config.lop}`;

    setRecentStudents((prev) => {
      const updated = [
        student,
        ...prev.filter(
          (s) => s.maDinhDanh !== student.maDinhDanh
        ),
      ].slice(0, 10);

      localStorage.setItem(key, JSON.stringify(updated));

      return updated;
    });
  };

  // =====================================================
  // LẤY DANH SÁCH HỌC SINH
  // =====================================================

  useEffect(() => {
    if (
      configLoading ||
      !username ||
      !config?.lop
    ) {
      setStudents([]);
      return;
    }

    let cancelled = false;

    const fetchStudents = async () => {
      try {
        const snapshot = await getDocs(
          getStudentClassRef(config.lop)
        );

        if (cancelled) return;

        const list = snapshot.docs
          .map((docSnap) => {
            const data = docSnap.data();

            return {
              maDinhDanh: docSnap.id,
              hoVaTen: data.hoVaTen || "",
              ghiChu: data.ghiChu || "",
            };
          })
          .sort((a, b) =>
            a.hoVaTen
              .split(" ")
              .slice(-1)[0]
              .localeCompare(
                b.hoVaTen.split(" ").slice(-1)[0],
                "vi"
              )
          )
          .map((student, index) => ({
            ...student,
            stt: index + 1,
          }));

        setStudents(list);

        setStudentData((prev) => ({
          ...prev,
          [config.lop]: list,
        }));
      } catch (err) {
        console.error("❌ Lỗi lấy học sinh:", err);

        if (!cancelled) setStudents([]);
      }
    };

    fetchStudents();

    return () => {
      cancelled = true;
    };
  }, [
    username,
    configLoading,
    config?.lop,
    studentCollection,
  ]);

  // =====================================================
  // ĐỌC DỮ LIỆU THEO DẠNG KIỂM TRA
  // =====================================================

  const getStudentActivity = (
    studentInfo,
    mode,
    subjectKey,
    tuan
  ) => {
    const actualMode = getCollectionMode(mode);
    const exam = EXAM_TYPES[actualMode];

    if (!exam) return {};

    // KIỂM TRA ĐỊNH KỲ
    if (actualMode === "ktdk") {
      const hocKyCode = getHocKyCode(config?.hocKy);

      if (!hocKyCode) return {};

      return studentInfo?.[subjectKey]?.ktdk?.[hocKyCode] || {};
    }

    // ÔN TẬP
    if (actualMode === "ontap") {
      const hocKyCode = getHocKyCode(config?.hocKy);

      if (!hocKyCode) return {};

      return studentInfo?.[subjectKey]?.[hocKyCode] || {};
    }

    // ĐẤU TRƯỜNG TRI THỨC
    if (actualMode === "dau_truong") {
      return (
        studentInfo?.[subjectKey]?.dautruongtrithuc?.ketQua || {}
      );
    }

    // ĐI TÌM KHO BÁU
    if (actualMode === "ban_do") {
      return (
        studentInfo?.[subjectKey]?.ditimkhobau?.ketQua || {}
      );
    }

    // CÁC HOẠT ĐỘNG THEO TUẦN KHÁC
    const weekKey = getWeekKey(tuan);

    if (exam.nestedBySubject) {
      return (
        studentInfo?.[subjectKey]?.[exam.dataKey]?.[weekKey] || {}
      );
    }

    return studentInfo?.[exam.dataKey]?.[weekKey] || {};
  };

  // =====================================================
  // LẮNG NGHE ĐIỂM REALTIME
  // =====================================================

  useEffect(() => {
    if (
      configLoading ||
      !username ||
      !config?.lop ||
      !config?.mon
    ) {
      setStudentStatus({});
      setStudentScores({});
      return;
    }

    const mode = getMode(config);
    const actualMode = getCollectionMode(mode);
    const exam = EXAM_TYPES[actualMode];

    if (!exam) {
      setStudentStatus({});
      setStudentScores({});
      return;
    }

    if (exam.hasWeek && !config?.tuan) {
      setStudentStatus({});
      setStudentScores({});
      return;
    }

    if (
      actualMode === "ktdk" &&
      !getHocKyCode(config?.hocKy)
    ) {
      setStudentStatus({});
      setStudentScores({});
      return;
    }

    const subjectKey = getSubjectKey(config.mon);

    const classRef = getScoreClassRef(
      config.lop,
      actualMode
    );

    if (!classRef) return;

    const unsubscribe = onSnapshot(
      classRef,
      (snapshot) => {
        const updatedStatus = {};
        const scores = {};

        try {
          snapshot.docs.forEach((docSnap) => {
            const studentId = docSnap.id;
            const studentInfo = docSnap.data();

            const activity = getStudentActivity(
              studentInfo,
              actualMode,
              subjectKey,
              config.tuan
            );

            let status = "";
            let scoreData = {};

            if (actualMode === "dau_truong") {
              scoreData = {
                diem: activity.diem ?? null,
                soCau: activity.soCau ?? null,
                soCauDung: activity.soCauDung ?? null,
                ngayLam: activity.ngayLam || "",
                thoiGianLamBai: activity.thoiGianLamBai ?? null,
              };
            } else if (actualMode === "ban_do") {
              scoreData = {
                diem: activity.diem ?? null,
                ngayLam: activity.ngayLam || "",
                thoiGianLamBai: activity.thoiGianLamBai ?? null,
              };
            } else if (actualMode === "pht") {
              scoreData = {
                diem: activity.diem ?? null,
                thoiGianLamBai: activity.thoiGianLamBai ?? null,
                ngayLam: activity.ngayLam || "",
              };
            } else if (actualMode === "btt") {
              scoreData = {
                diem: activity.diem ?? null,
                status: activity.status || "",
                thoiGianLamBai: activity.thoiGianLamBai ?? null,
                ngayLam: activity.ngayLam || "",
              };

              status = activity.status || "";
            } else if (actualMode === "tudanhgia") {
              status = activity.status || activity.TN_status || "";

              scoreData = {
                status,
              };
            } else if (actualMode === "kiemtrabaicu") {
              scoreData = {
                diem: activity.diem ?? null,
                thoiGianLamBai: activity.thoiGianLamBai ?? null,
                ngayLam: activity.ngayLam || "",
              };
            } else if (actualMode === "ktdk") {
              scoreData = {
                lyThuyet: activity.lyThuyet ?? null,
                nhanXet: activity.nhanXet || "",
                ngayKiemTra: activity.ngayKiemTra || "",
                thoiGianLamBai: activity.thoiGianLamBai ?? null,
              };
            } else if (actualMode === "ontap") {
              scoreData = {
                diem: activity.diem ?? null,
                ngayLam: activity.ngayLam || "",
                soLanLam: activity.soLanLam ?? null,
                thoiGianLamBai: activity.thoiGianLamBai ?? null,
              };
            }

            updatedStatus[studentId] = status;
            scores[studentId] = scoreData;
          });

          // QUAN TRỌNG: CẬP NHẬT STATE SAU KHI ĐỌC FIRESTORE
          setStudentStatus(updatedStatus);
          setStudentScores(scores);

        } catch (err) {
          console.error("❌ Lỗi đọc dữ liệu điểm:", err);
        }
      },
      (err) => {
        console.error("❌ Lỗi lắng nghe điểm:", err);

        setStudentStatus({});
        setStudentScores({});
      }
    );

    return () => unsubscribe();
  }, [
    username,
    configLoading,
    config?.lop,
    config?.tuan,
    config?.mon,
    config?.hocKy,
    config?.loaiKiemTra,
    config?.deTracNghiem,
    config?.deTuan,
    config?.deTuan1,
    scoreCollection,
  ]);

  // =====================================================
  // LƯU TRẠNG THÁI HỌC SINH
  // =====================================================

  const saveStudentStatus = async (studentId, status) => {
    const { lop, tuan, mon } = config || {};

    if (!username || !lop || !tuan || !mon) return;

    const mode = getMode(config);
    const actualMode = getCollectionMode(mode);

    if (
      actualMode !== "btt" &&
      actualMode !== "tudanhgia"
    ) return;

    try {
      const subjectKey = getSubjectKey(mon);

      const hsRef = getScoreStudentRef(
        lop,
        studentId,
        actualMode
      );

      if (!hsRef) return;

      const statusField =
        `${subjectKey}.dgtx.tuan_${tuan}.status`;

      await updateDoc(hsRef, {
        [statusField]: status,
      });
    } catch (err) {
      console.error(
        "❌ Lỗi lưu trạng thái học sinh:",
        err
      );
    }
  };

  // =====================================================
  // THAY ĐỔI TRẠNG THÁI
  // =====================================================

  const handleStatusChange = (maDinhDanh, status) => {
    if (
      !username ||
      !config?.lop ||
      !config?.tuan
    ) {
      return;
    }

    setStudentStatus((prev) => {
      const newStatus =
        prev[maDinhDanh] === status ? "" : status;

      saveStudentStatus(maDinhDanh, newStatus);

      return {
        ...prev,
        [maDinhDanh]: newStatus,
      };
    });
  };

  // =====================================================
  // ĐỔI LỚP / TUẦN / MÔN
  // =====================================================

  const handleClassChange = (e) =>
    updateConfig("lop", e.target.value);

  const handleWeekChange = (e) =>
    updateConfig("tuan", Number(e.target.value));

  const handleMonChange = (e) =>
    updateConfig(
      "mon",
      e.target.value === "congnghe"
        ? "Công nghệ"
        : "Tin học"
    );

  // =====================================================
  // XẾP HẠNG KAHOOT
  // =====================================================

  const rankingMode = getCollectionMode(getMode(config));
  const isKTDK = rankingMode === "ktdk";

  // =========================================
  // XÁC ĐỊNH HỌC KỲ
  // =========================================

  const hocKy = String(config?.hocKy || "").trim();

  const hocKiMap = {
    "Giữa kỳ I": "GKI",
    "Cuối kỳ I": "CKI",
    "Giữa kỳ II": "GKII",
    "Cuối năm": "CN",
    GKI: "GKI",
    CKI: "CKI",
    GKII: "GKII",
    CN: "CN",
  };

  const hocKiKey = hocKiMap[hocKy];

  // =========================================
  // XÁC ĐỊNH MÔN HỌC
  // =========================================

  const subjectKey =
    config?.mon === "Công nghệ"
      ? "CongNghe"
      : "TinHoc";

  // =========================================
  // XẾP HẠNG HỌC SINH
  // =========================================
  
  const rankedStudents = [...students]
    .map((student) => {
      const scoreInfo =
        studentScores[String(student.maDinhDanh)] || {};

      let finalScore = null;

      // TẤT CẢ NHÁNH ĐIỂM ĐỀU LẤY TRỰC TIẾP FIELD diem
      if (
        [
          "ontap",
          "dau_truong",
          "ban_do",
          "pht",
          "kiemtrabaicu",
          "btt",
        ].includes(rankingMode)
      ) {
        finalScore = scoreInfo.diem;
      }

      // KTĐK GIỮ NGUYÊN FIELD lyThuyet
      else if (rankingMode === "ktdk") {
        finalScore = scoreInfo.lyThuyet;
      }

      return {
        ...student,

        // Điểm gốc, không chuyển đổi
        score: finalScore ?? null,

        diem: scoreInfo.diem ?? null,

        lyThuyet: scoreInfo.lyThuyet ?? null,

        status: scoreInfo.status ?? null,

        soCau: scoreInfo.soCau ?? null,

        soCauDung: scoreInfo.soCauDung ?? null,

        soLanLam: scoreInfo.soLanLam ?? null,

        thoiGianLamBai:
          scoreInfo.thoiGianLamBai ?? null,

        ngayLam: scoreInfo.ngayLam ?? "",
      };
    })

    .filter((student) => {
      return (
        student.score !== null &&
        student.score !== undefined &&
        student.score !== "" &&
        Number.isFinite(Number(student.score))
      );
    })

    .sort((a, b) => {
      const scoreDiff =
        Number(b.score) - Number(a.score);

      if (scoreDiff !== 0) return scoreDiff;

      const toSeconds = (value) => {
        if (!value) return Infinity;

        if (!String(value).includes(":")) {
          return Number(value);
        }

        const [minutes, seconds] = String(value)
          .split(":")
          .map(Number);

        return minutes * 60 + seconds;
      };

      return (
        toSeconds(a.thoiGianLamBai) -
        toSeconds(b.thoiGianLamBai)
      );
    })

    .map((student, index) => ({
      ...student,
      rank: index + 1,
    }));



  // =====================================================
  // XÓA ĐIỂM MỘT HỌC SINH
  // =====================================================

  const deleteStudentScore = async (studentId) => {
    const { lop, tuan, mon, hocKy } = config || {};

    if (!username || !lop || !mon) return;

    const mode = getMode(config);
    const actualMode = getCollectionMode(mode);
    const exam = EXAM_TYPES[actualMode];

    if (!exam) return;

    if (exam.hasWeek && !tuan) return;

    const studentRef = getScoreStudentRef(
      lop,
      studentId,
      actualMode
    );

    if (!studentRef) return;

    try {
      let fieldPath;

      if (actualMode === "ktdk") {
        const hocKyCode = getHocKyCode(hocKy);

        if (!hocKyCode) return;

        fieldPath = `${getSubjectKey(mon)}.ktdk.${hocKyCode}`;
      } else {
        const activityPath = exam.nestedBySubject
          ? `${getSubjectKey(mon)}.${exam.dataKey}`
          : exam.dataKey;

        fieldPath = `${activityPath}.${getWeekKey(tuan)}`;
      }

      await updateDoc(studentRef, {
        [fieldPath]: deleteField(),
      });
    } catch (err) {
      console.error("❌ Lỗi xóa dữ liệu điểm:", err);
    }
  };

  // =====================================================
  // THÔNG BÁO XÓA
  // =====================================================

  const getDeleteMessage = (cfg, type, hoVaTen = "") => {
    const mode = getMode(cfg);
    const { lop, tuan, hocKy } = cfg || {};

    const modeMessages = {
      dau_truong: `kết quả Đấu trường tri thức tuần ${tuan || ""}`,
      ban_do: `kết quả Bản đồ kho báu tuần ${tuan || ""}`,
      pht: `phiếu học tập tuần ${tuan || ""}`,
      btt: `bài tập tuần ${tuan || ""}`,
      dgt: `đánh giá thường xuyên tuần ${tuan || ""}`,
      ktdk: `điểm kiểm tra định kỳ ${hocKy || ""}`,
      ontap: `kết quả ôn tập ${hocKy || ""}`,
      kiemtrabaicu: `kết quả kiểm tra bài cũ tuần ${tuan || ""}`,
    };

    const content = modeMessages[mode] || "dữ liệu";

    if (type === "student") {
      return `Bạn có chắc muốn xóa ${content} của ${hoVaTen}?`;
    }

    return `Bạn có chắc muốn xóa ${content} của lớp ${lop}?`;
  };

  // =====================================================
  // XÓA ĐIỂM CẢ LỚP
  // =====================================================

  const deleteClassScores = async (cfg) => {
    if (!username) return;

    const { lop, tuan, mon, hocKy } = cfg || {};

    const mode = getMode(cfg);
    const actualMode = getCollectionMode(mode);
    const exam = EXAM_TYPES[actualMode];

    if (!lop || !mon || !exam) return;

    if (exam.hasWeek && !tuan) return;

    try {
      const hsRef = getScoreClassRef(lop, actualMode);

      const snapshot = await getDocs(hsRef);

      const deletePromises = snapshot.docs.map(
        async (docSnap) => {
          const studentInfo = docSnap.data();

          let fieldPath;

          if (actualMode === "ktdk") {
            const hocKyCode = getHocKyCode(hocKy);

            if (!hocKyCode) return;

            fieldPath = `${getSubjectKey(mon)}.ktdk.${hocKyCode}`;
          } else {
            const activityPath = exam.nestedBySubject
              ? `${getSubjectKey(mon)}.${exam.dataKey}`
              : exam.dataKey;

            fieldPath = `${activityPath}.${getWeekKey(tuan)}`;
          }

          const pathParts = fieldPath.split(".");
          let node = studentInfo;

          for (const part of pathParts) {
            node = node?.[part];
          }

          if (node === undefined) return;

          await updateDoc(docSnap.ref, {
            [fieldPath]: deleteField(),
          });
        }
      );

      await Promise.all(deletePromises);
    } catch (err) {
      console.error("❌ Lỗi xóa dữ liệu cả lớp:", err);
    }
  };

  // =====================================================
  // RESET KHI ĐỔI LOẠI KIỂM TRA
  // =====================================================

  useEffect(() => {
    setStudentForDanhGia(null);
    setStudentForTracNghiem(null);

    setStudentStatus({});
    setStudentScores({});
  }, [
    config?.loaiKiemTra,
  ]);

  // =====================================================
  // DIALOG XÓA
  // =====================================================

  const openDeleteStudentDialog = (studentId, hoVaTen) => {
    setConfirmData({
      type: "student",
      studentId,
      hoVaTen,
      config: { ...config },
    });

    setConfirmOpen(true);
  };

  const openDeleteClassDialog = (cfg) => {
    setConfirmData({
      type: "class",
      config: { ...cfg },
      mode: getMode(cfg),
    });

    setConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!confirmData) return;

    setConfirmOpen(false);
    setSaving(true);

    try {
      if (confirmData.type === "student") {
        await deleteStudentScore(
          confirmData.studentId,
          confirmData.hoVaTen
        );
      }

      if (confirmData.type === "class") {
        await deleteClassScores(confirmData.config);
      }
    } finally {
      setSaving(false);
      setConfirmData(null);
    }
  };

  const handleCloseConfirm = () => {
    setConfirmOpen(false);
    setConfirmData(null);
  };

  // =====================================================
  // ĐỒNG BỘ HỌC SINH GẦN ĐÂY
  // =====================================================

  useEffect(() => {
    if (!username || !config?.lop) return;

    const key = `recentGV_${username}_${config.lop}`;

    const sync = () => {
      try {
        const stored = JSON.parse(
          localStorage.getItem(key) || "[]"
        );

        setRecentStudents(stored);
      } catch {
        setRecentStudents([]);
      }
    };

    window.addEventListener("storage", sync);

    return () =>
      window.removeEventListener("storage", sync);
  }, [username, config?.lop]);

  // =====================================================
  // MODE HIỆN TẠI
  // =====================================================

  const mode = getMode(config);

  const modeTitle = {
    dau_truong: `ĐẤU TRƯỜNG TRI THỨC - TUẦN ${config?.tuan || ""}`,
    ban_do: `BẢN ĐỒ KHO BÁU - TUẦN ${config?.tuan || ""}`,
    pht: `PHIẾU HỌC TẬP - TUẦN ${config?.tuan || ""}`,
    kiemtrabaicu: `KIỂM TRA BÀI CŨ - TUẦN ${config?.tuan || ""}`,
    btt: `BÀI TẬP - TUẦN ${config?.tuan || ""}`,
    dgt: `TỰ ĐÁNH GIÁ - TUẦN ${config?.tuan || ""}`,
    ontap: `ÔN TẬP - ${config?.hocKy?.toUpperCase() || ""}`,
    ktdk: `KẾT QUẢ KTĐK - ${(config?.hocKy || "").toUpperCase()}`,
    normal: "KẾT QUẢ HỌC TẬP",
  };

  // =====================================================
  // RENDER
  // =====================================================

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
          position: "relative",
          minHeight: 650,
        }}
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
            zIndex: 10,
          }}
        >
          <CloseIcon />
        </IconButton>

        {/* XÓA CẢ LỚP */}
        <IconButton
          size="small"
          color="error"
          onClick={() => openDeleteClassDialog(config)}
          sx={{
            position: "absolute",
            top: 8,
            left: 8,
            bgcolor: "rgba(255,255,255,0.8)",
            "&:hover": {
              bgcolor: "rgba(255,0,0,0.1)",
            },
          }}
        >
          <DeleteIcon />
        </IconButton>

        {/* TIÊU ĐỀ */}
        <Box sx={{ textAlign: "center", mb: 1 }}>
          <Typography
            variant="h5"
            fontWeight="bold"
            sx={{
              color: "#1976d2",
              pb: 1,
            }}
          >
            {modeTitle[mode]}
          </Typography>
        </Box>

        {/* BỘ CHỌN LỚP / MÔN / TUẦN */}
        <Box
          sx={{
            display: "flex",
            justifyContent: {
              xs: "flex-start",
              sm: "center",
            },
            alignItems: "center",
            gap: 1.5,
            mb: 4,
            width: "100%",
            overflowX: "auto",
            overflowY: "hidden",
            px: 1,
            pt: 1,
            pb: 0.5,
            boxSizing: "border-box",
            "&::-webkit-scrollbar": {
              display: "none",
            },
            scrollbarWidth: "none",
          }}
        >
          {/* LỚP */}
          <FormControl
            size="small"
            sx={{
              minWidth: 80,
              flexShrink: 0,
            }}
          >
            <InputLabel>Lớp</InputLabel>

            <Select
              value={config?.lop || ""}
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

          {/* MÔN */}
          <FormControl
            size="small"
            sx={{
              minWidth: 120,
              bgcolor: "white",
              flexShrink: 0,
            }}
          >
            <InputLabel id="mon-label">Môn</InputLabel>

            <Select
              labelId="mon-label"
              value={
                config?.mon === "Công nghệ"
                  ? "congnghe"
                  : "tinhoc"
              }
              onChange={handleMonChange}
              label="Môn"
            >
              <MenuItem value="tinhoc">Tin học</MenuItem>
              <MenuItem value="congnghe">Công nghệ</MenuItem>
            </Select>
          </FormControl>

          {/* TUẦN */}
          {mode !== "ktdk" && mode !== "ontap" && (
            <FormControl
              size="small"
              sx={{
                minWidth: 120,
                flexShrink: 0,
              }}
            >
              <InputLabel>Tuần</InputLabel>

              <Select
                value={config?.tuan || 1}
                onChange={handleWeekChange}
                label="Tuần"
              >
                {[...Array(35)].map((_, i) => (
                  <MenuItem key={i + 1} value={i + 1}>
                    Tuần {i + 1}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          )}

          {/* XẾP HẠNG */}
          <FormControlLabel
            sx={{
              ml: 0,
              mr: 0,
              flexShrink: 0,
              whiteSpace: "nowrap",
            }}
            control={
              <Switch
                checked={showRanking}
                onChange={(e) =>
                  setShowRanking(e.target.checked)
                }
                color="primary"
              />
            }
            label={
              <Typography
                sx={{
                  fontSize: 14,
                  fontWeight: 700,
                  color: "#2563eb",
                }}
              >
                {showRanking
                  ? mode === "dgt"
                    ? "Thống kê"
                    : "Xếp hạng"
                  : "Danh sách"}
              </Typography>
            }
          />
        </Box>

        {/* DANH SÁCH HỌC SINH */}
        {!showRanking && (
          <DanhSachHS_ShowFull
            students={students}
            config={config}
            studentScores={studentScores}
            studentStatus={studentStatus}
            getMode={getMode}
            saveRecentStudent={saveRecentStudent}
            setStudentForTracNghiem={setStudentForTracNghiem}
            setStudentForDanhGia={setStudentForDanhGia}
          />
        )}

        {/* THỐNG KÊ */}
        {showRanking && (
          <Box
            sx={{
              width: "100%",
              mt: 4,
              mb: 2,
              display: "grid",
              gridTemplateColumns: {
                xs: "1fr",
                md:
                  mode === "dgt"
                    ? "1fr 1.3fr 1fr"
                    : "minmax(0, 1fr) 700px minmax(260px, 360px)",
              },
              columnGap: {
                xs: 2,
                md: 3,
              },
              alignItems: "start",
            }}
          >
            {/* CỘT TRÁI */}
            <Box
              sx={{
                display: {
                  xs: "none",
                  md: "block",
                },
              }}
            />

            {/* BẢNG XẾP HẠNG */}
            <BangXepHang
              config={config}
              students={students}
              studentStatus={studentStatus}
              rankedStudents={rankedStudents}
              saveRecentStudent={saveRecentStudent}
              setStudentForDanhGia={setStudentForDanhGia}
              setStudentForTracNghiem={setStudentForTracNghiem}
            />

            {/* THỐNG KÊ KẾT QUẢ */}
            <Box
              sx={{
                width: "100%",
                maxWidth: 360,
                mx: "auto",
                pr: 0,
                mt: 8.5,
              }}
            >
              <ThongKe_XepHang
                config={config}
                students={students}
                studentStatus={studentStatus}
                studentScores={studentScores}
              />
            </Box>
          </Box>
        )}
      </Paper>

      {/* DIALOG ĐÁNH GIÁ */}
      <DanhGiaGVDialog
        studentForDanhGia={studentForDanhGia}
        setStudentForDanhGia={setStudentForDanhGia}
        studentStatus={studentStatus}
        handleStatusChange={handleStatusChange}
        PaperComponent={PaperComponent}
      />

      {/* DIALOG ĐIỂM TRẮC NGHIỆM */}
      <StatusResultDialogGV
        studentForTracNghiem={studentForTracNghiem}
        setStudentForTracNghiem={setStudentForTracNghiem}
        studentScores={studentScores}
        config={config}
        deleteStudentScore={deleteStudentScore}
        onDeleteRequest={openDeleteStudentDialog}
      />

      {/* XÁC NHẬN XÓA */}
      <ConfirmDeleteCoreDialog
        open={confirmOpen}
        onClose={handleCloseConfirm}
        onConfirm={handleConfirmDelete}
        message={
          confirmData
            ? getDeleteMessage(
                confirmData.config,
                confirmData.type,
                confirmData.hoVaTen
              )
            : ""
        }
      />
    </Box>
  );
}
