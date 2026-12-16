
import React, {
  useEffect,
  useState,
  useContext,
  useCallback,
} from "react";

import {
  Box,
  Paper,
  Typography,
  CircularProgress,
  TextField,
  MenuItem,
} from "@mui/material";

import { useNavigate } from "react-router-dom";

import { db } from "../firebase";
import { collection, getDocs } from "firebase/firestore";

import { useConfig } from "../context/ConfigContext";
import { StudentContext } from "../context/StudentContext";

import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import SchoolRoundedIcon from "@mui/icons-material/SchoolRounded";
import TimerRoundedIcon from "@mui/icons-material/TimerRounded";
import GroupsRoundedIcon from "@mui/icons-material/GroupsRounded";
import RotateRightRoundedIcon from "@mui/icons-material/RotateRightRounded";
import QuizRoundedIcon from "@mui/icons-material/QuizRounded";
import CasinoRoundedIcon from "@mui/icons-material/CasinoRounded";
import HourglassEmptyRoundedIcon from "@mui/icons-material/HourglassEmptyRounded";
import EmojiEventsRoundedIcon from "@mui/icons-material/EmojiEventsRounded";
import FactCheckRoundedIcon from "@mui/icons-material/FactCheckRounded";

// Các Dialog công cụ
import CountdownTimerDialog from "../dialog_Tools/CountdownTimerDialog";
import RandomStudentDialog from "../dialog_Tools/RandomStudentDialog";
import LuckyWheelDialog from "../dialog_Tools/LuckyWheelDialog";
import StopwatchDialog from "../dialog_Tools/StopwatchDialog";
import GroupStudentsDialog from "../dialog_Tools/GroupStudentsDialog";
import DiceDialog from "../dialog_Tools/DiceDialog";
import QuestionDrawDialog from "../dialog_Tools/QuestionDrawDialog";
import QuickQuestionDialog from "../dialog_Tools/QuickQuestionDialog";
import LearningLeaderboardDialog from "../dialog_Tools/LearningLeaderboardDialog";

import PhieuHocTap from "./PhieuHocTap";

/* =====================================================
   DANH SÁCH MÔN HỌC
===================================================== */

const SUBJECT_OPTIONS = [
  "Tin học",
  "Toán",
  "Tiếng Việt",
  "Đạo đức",
  "Tự nhiên và Xã hội",
  "Khoa học",
  "Lịch sử và Địa lí",
  "Công nghệ",
  "Mĩ thuật",
  "Âm nhạc",
  "Giáo dục thể chất",
  "Hoạt động trải nghiệm",
];

const GAME_PAGE_ROUTES = {
  "treasure-map": "/tracnghiem-game",
  "knowledge-arena": "/tracnghiem-dau-truong",
};

// Cache riêng theo tài khoản
const STUDENT_CACHE_STORAGE_KEY = "tools_students_by_class";

const readClassStudentCache = () => {
  try {
    const raw = localStorage.getItem(STUDENT_CACHE_STORAGE_KEY);
    if (!raw) return {};

    const parsed = JSON.parse(raw);

    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
};

const writeClassStudentCache = (cacheKey, list) => {
  if (!cacheKey || !Array.isArray(list) || list.length === 0) return;

  try {
    const current = readClassStudentCache();

    localStorage.setItem(
      STUDENT_CACHE_STORAGE_KEY,
      JSON.stringify({
        ...current,
        [cacheKey]: list,
      })
    );
  } catch (err) {
    console.error("Lỗi lưu cache danh sách học sinh:", err);
  }
};

const pickStudentListFromObject = (obj, keys) => {
  if (!obj || typeof obj !== "object") return null;

  for (const k of keys) {
    if (!k) continue;

    const direct = obj[k];

    if (Array.isArray(direct) && direct.length > 0) {
      return direct;
    }

    if (direct && typeof direct === "object") {
      const nestedArr = Object.values(direct).find(
        (val) => Array.isArray(val) && val.length > 0
      );

      if (nestedArr) return nestedArr;
    }
  }

  for (const val of Object.values(obj)) {
    if (val && typeof val === "object" && !Array.isArray(val)) {
      for (const k of keys) {
        if (k && Array.isArray(val[k]) && val[k].length > 0) {
          return val[k];
        }
      }
    }
  }

  return null;
};

export default function Tools() {
  const navigate = useNavigate();

  // ================= CONTEXT =================
  // Lấy username trực tiếp từ ConfigContext
  const { config, setConfig, username: contextUsername } = useConfig();

  const username = String(contextUsername || "")
    .trim()
    .toLowerCase();

  const namHocKey = (config?.namHoc || "2026-2027").replace(/-/g, "_");

  /* =====================================================
     FIRESTORE PATH THEO TÀI KHOẢN
  ===================================================== */

  const getStudentCollection = useCallback(
    (classKey) => {
      if (!username || !classKey) return null;

      return collection(
        db,
        "USERS",
        username,
        `DATA_${namHocKey}`,
        classKey,
        "HOCSINH"
      );
    },
    [username, namHocKey]
  );

  /* =====================================================
     LẤY TUẦN, LỚP, MÔN HỌC TỪ CONFIG CONTEXT
  ===================================================== */

  const week = config?.tuan ?? "";
  const selectedClass = String(config?.lop ?? "").trim();
  const selectedSubject = config?.mon ?? "Tin học";

  /* =====================================================
     LẤY DANH SÁCH HỌC SINH TỪ STUDENT CONTEXT
  ===================================================== */

  const {
    studentData: contextStudentData,
    setStudentData: setContextStudentData,
    uploadedStudents: contextUploadedStudents,
    getStudentsForClass,
    setStudentsForClass,
  } = useContext(StudentContext) || {};

  // Khóa học kỳ và khóa lớp
  const termDoc = config?.hocKy || "";
  const classKey = selectedClass.replace(/\./g, "_");

  // Khóa cache có cả username để tránh lẫn dữ liệu tài khoản
  const cacheKey = `${username}_${namHocKey}_${classKey}`;

  // Chọn tuần
  const handleWeekChange = (event) => {
    const value = Number(event.target.value);

    if (!Number.isInteger(value) || value < 1 || value > 35) {
      return;
    }

    setConfig({ tuan: value });
  };

  // Chọn lớp
  const handleClassChange = (event) => {
    setConfig({ lop: event.target.value });
  };

  // Chọn môn học
  const handleSubjectChange = (event) => {
    setConfig({ mon: event.target.value });
  };

  /* =====================================================
     DANH SÁCH HỌC SINH
     CONTEXT / STORAGE / FIRESTORE
  ===================================================== */

  const [students, setStudents] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const loadStudentsForClass = async () => {
      if (!username || !selectedClass || !classKey) {
        setStudents([]);
        setLoadingStudents(false);
        return;
      }

      const candidateKeys = [
        cacheKey,
        selectedClass,
        classKey,
        `${username}_${classKey}`,
      ].filter(Boolean);

      // 1. Dò trong StudentContext
      const uploadedMatch = pickStudentListFromObject(
        contextUploadedStudents,
        candidateKeys
      );

      const contextMatch =
        uploadedMatch ||
        pickStudentListFromObject(contextStudentData, candidateKeys) ||
        (typeof getStudentsForClass === "function"
          ? [termDoc, "default", ""]
              .map((t) => getStudentsForClass(t, classKey))
              .find((arr) => Array.isArray(arr) && arr.length > 0)
          : null);

      if (Array.isArray(contextMatch) && contextMatch.length > 0) {
        if (!cancelled) {
          setStudents(contextMatch);
          setLoadingStudents(false);
        }

        return;
      }

      // 2. Dò trong localStorage
      // Cache đã được phân tách theo username
      const storageCache = readClassStudentCache();

      const storageMatch = pickStudentListFromObject(
        storageCache,
        [cacheKey]
      );

      if (Array.isArray(storageMatch) && storageMatch.length > 0) {
        if (!cancelled) {
          setStudents(storageMatch);

          if (typeof setContextStudentData === "function") {
            setContextStudentData((prev) => ({
              ...(prev || {}),
              [cacheKey]: storageMatch,
              [selectedClass]: storageMatch,
            }));
          }

          if (typeof setStudentsForClass === "function") {
            setStudentsForClass(
              termDoc || "default",
              classKey,
              storageMatch
            );
          }

          setLoadingStudents(false);
        }

        return;
      }

      // 3. Không có dữ liệu trong Context / Storage
      // Tải từ Firestore theo tài khoản đang đăng nhập
      try {
        setLoadingStudents(true);

        const studentCollection = getStudentCollection(classKey);

        if (!studentCollection) {
          setStudents([]);
          setLoadingStudents(false);
          return;
        }

        const snapshot = await getDocs(studentCollection);

        let studentList = snapshot.docs.map((docSnap) => ({
          maDinhDanh: docSnap.id,
          hoVaTen: docSnap.data().hoVaTen || "",
        }));

        // Sắp xếp theo tên tiếng Việt
        studentList.sort((a, b) => {
          const nameA = a.hoVaTen
            .trim()
            .split(" ")
            .slice(-1)[0]
            .toLowerCase();

          const nameB = b.hoVaTen
            .trim()
            .split(" ")
            .slice(-1)[0]
            .toLowerCase();

          return nameA.localeCompare(nameB, "vi");
        });

        studentList = studentList.map((student, index) => ({
          ...student,
          stt: index + 1,
        }));

        if (cancelled) return;

        setStudents(studentList);

        if (typeof setContextStudentData === "function") {
          setContextStudentData((prev) => ({
            ...(prev || {}),
            [cacheKey]: studentList,
            [selectedClass]: studentList,
          }));
        }

        if (typeof setStudentsForClass === "function") {
          setStudentsForClass(
            termDoc || "default",
            classKey,
            studentList
          );
        }

        if (studentList.length > 0) {
          writeClassStudentCache(cacheKey, studentList);
        }
      } catch (error) {
        console.error(
          `Lỗi tải học sinh lớp ${selectedClass}:`,
          error
        );

        if (!cancelled) {
          setStudents([]);
        }
      } finally {
        if (!cancelled) {
          setLoadingStudents(false);
        }
      }
    };

    loadStudentsForClass();

    return () => {
      cancelled = true;
    };
  }, [
    username,
    selectedClass,
    classKey,
    cacheKey,
    namHocKey,
    termDoc,
    contextUploadedStudents,
    contextStudentData,
    setContextStudentData,
    getStudentsForClass,
    setStudentsForClass,
    getStudentCollection,
  ]);

  /* =====================================================
     QUAY VỀ DANH SÁCH CÔNG CỤ
  ===================================================== */

  const goBackToTools = useCallback(() => {
    const url = new URL(window.location.href);

    url.searchParams.delete("tool");

    window.location.href = url.pathname + url.search + url.hash;
  }, []);

  /* =====================================================
     MỞ TRANG TRÒ CHƠI
  ===================================================== */

  const openGamePage = useCallback(
    (toolId) => {
      const targetPath = GAME_PAGE_ROUTES[toolId];

      if (!targetPath) {
        console.warn(
          "[DEBUG Tools] Không tìm thấy route cho toolId:",
          toolId
        );

        return;
      }

      const firstStudent =
        Array.isArray(students) && students.length > 0
          ? students[0]
          : null;

      const fullname = String(
        firstStudent?.hoVaTen ||
          firstStudent?.fullname ||
          firstStudent?.name ||
          firstStudent?.maDinhDanh ||
          "Học sinh"
      ).trim();

      const studentId = String(
        firstStudent?.maDinhDanh ||
          firstStudent?.id ||
          firstStudent?.stt ||
          ""
      ).trim();

      const payloadState = {
        username,
        studentId,
        fullname,
        lop: selectedClass || "",
        selectedWeek: week || config?.tuan || 1,
        mon: selectedSubject || config?.mon || "Tin học",
        examType: toolId,
        loaiKiemTra: toolId,
      };

      navigate(targetPath, { state: payloadState });
    },
    [
      navigate,
      username,
      students,
      selectedClass,
      week,
      config?.tuan,
      config?.mon,
      selectedSubject,
    ]
  );

  /* =====================================================
     XÁC ĐỊNH CÔNG CỤ ĐANG MỞ
  ===================================================== */

  const searchParams = new URLSearchParams(window.location.search);
  const activeToolId = searchParams.get("tool");

  /* =====================================================
     DANH SÁCH CÁC NHÓM CÔNG CỤ
  ===================================================== */

  const toolGroups = [
    {
      title: "TỔ CHỨC LỚP HỌC",
      color: "#1976d2",
      tools: [
        {
          id: "random-student",
          title: "Gọi tên ngẫu nhiên",
          description: "Chọn ngẫu nhiên một học sinh trong lớp",
          icon: <SchoolRoundedIcon />,
          iconColor: "#2563EB",
          iconBg: "#DBEAFE",
          needStudents: true,
        },
        {
          id: "lucky-wheel",
          title: "Vòng quay may mắn",
          description: "Quay vòng tròn để chọn học sinh",
          icon: <RotateRightRoundedIcon />,
          iconColor: "#D97706",
          iconBg: "#FEF3C7",
          needStudents: true,
        },
      ],
    },

    {
      title: "TRÒ CHƠI VÀ THI ĐUA",
      color: "#7C3AED",
      tools: [
        {
          id: "treasure-map",
          title: "Đi tìm kho báu",
          description: "Khám phá và chinh phục kho báu kiến thức",
          icon: <AutoAwesomeIcon />,
          iconColor: "#7C3AED",
          iconBg: "#EDE9FE",
        },
        {
          id: "knowledge-arena",
          title: "Đấu trường kiến thức",
          description: "Thi đấu kiến thức, tính điểm và xếp hạng",
          icon: <SchoolRoundedIcon />,
          iconColor: "#7C3AED",
          iconBg: "#EDE9FE",
        },
        {
          id: "leaderboard",
          title: "Bảng thi đua học tập",
          description: "Cộng điểm, trừ điểm và xếp hạng học sinh",
          icon: <EmojiEventsRoundedIcon />,
          iconColor: "#D97706",
          iconBg: "#FEF3C7",
          needStudents: true,
        },
        {
          id: "dice",
          title: "Xúc xắc ngẫu nhiên",
          description: "Tung xúc xắc để chọn số ngẫu nhiên",
          icon: <CasinoRoundedIcon />,
          iconColor: "#4F46E5",
          iconBg: "#E0E7FF",
        },
      ],
    },

    {
      title: "HỌC TẬP VÀ KIỂM TRA",
      color: "#0284C7",
      tools: [
        {
          id: "phieu-hoc-tap",
          title: "Phiếu học tập",
          description: "Giao bài, tổ chức làm bài và lưu kết quả",
          icon: <FactCheckRoundedIcon />,
          iconColor: "#0284C7",
          iconBg: "#E0F2FE",
        },
        {
          id: "question-draw",
          title: "Bốc thăm câu hỏi",
          description: "Chọn câu hỏi để kiểm tra và củng cố kiến thức",
          icon: <QuizRoundedIcon />,
          iconColor: "#0284C7",
          iconBg: "#E0F2FE",
        },
        {
          id: "group-students",
          title: "Chia nhóm học sinh",
          description: "Tự động chia học sinh thành các nhóm",
          icon: <GroupsRoundedIcon />,
          iconColor: "#0891B2",
          iconBg: "#CFFAFE",
          needStudents: true,
        },
      ],
    },

    {
      title: "CÔNG CỤ HỖ TRỢ",
      color: "#00897b",
      tools: [
        {
          id: "countdown",
          title: "Đồng hồ đếm ngược",
          description: "Thiết lập thời gian cho hoạt động",
          icon: <HourglassEmptyRoundedIcon />,
          iconColor: "#EA580C",
          iconBg: "#FFEDD5",
        },
        {
          id: "stopwatch",
          title: "Bấm giờ hoạt động",
          description: "Theo dõi thời gian thực hiện nhiệm vụ",
          icon: <TimerRoundedIcon />,
          iconColor: "#0D9488",
          iconBg: "#CCFBF1",
        },
      ],
    },
  ];

  /* =====================================================
     TÌM TÊN CÔNG CỤ
  ===================================================== */

  const allTools = toolGroups.flatMap((group) => group.tools);

  const activeTool = allTools.find(
    (tool) => tool.id === activeToolId
  );

  /* =====================================================
     ĐẶT TÊN TAB TRÌNH DUYỆT
  ===================================================== */

  useEffect(() => {
    document.title = activeToolId
      ? activeTool?.title || "Công cụ giảng dạy"
      : "Công cụ hỗ trợ giảng dạy";
  }, [activeToolId, activeTool]);

  /* =====================================================
     MỞ CÔNG CỤ TRONG TAB MỚI / TRANG GAME
  ===================================================== */

  const openToolInNewTab = (toolId) => {

    if (GAME_PAGE_ROUTES[toolId]) {
      openGamePage(toolId);
      return;
    }

    const url = new URL(window.location.href);

    url.searchParams.set("tool", toolId);

    window.open(url.toString(), "_blank", "noopener,noreferrer");
  };

  /* =====================================================
     ĐÓNG CÔNG CỤ
  ===================================================== */

  const handleToolClose = () => {
    window.close();

    setTimeout(() => {
      if (!window.closed) {
        goBackToTools();
      }
    }, 100);
  };

  /* =====================================================
     HIỂN THỊ CÔNG CỤ
  ===================================================== */

  const renderTool = (toolId) => {
    switch (toolId) {
      case "countdown":
        return (
          <CountdownTimerDialog
            open={true}
            onClose={handleToolClose}
          />
        );

      case "random-student":
        return (
          <RandomStudentDialog
            open={true}
            onClose={handleToolClose}
            username={username}
            className={selectedClass}
            students={students}
          />
        );

      case "group-students":
        return (
          <GroupStudentsDialog
            open={true}
            onClose={handleToolClose}
            username={username}
            className={selectedClass}
            students={students}
          />
        );

      case "dice":
        return (
          <DiceDialog
            open={true}
            onClose={handleToolClose}
          />
        );

      case "lucky-wheel":
        return (
          <LuckyWheelDialog
            open={true}
            onClose={handleToolClose}
            username={username}
            students={students}
            className={selectedClass}
          />
        );

      case "question-draw":
        return (
          <QuestionDrawDialog
            open={true}
            onClose={handleToolClose}
            selectedClass={selectedClass}
            week={week}
          />
        );

      case "stopwatch":
        return (
          <StopwatchDialog
            open={true}
            onClose={handleToolClose}
          />
        );

      case "quick-question":
        return (
          <QuickQuestionDialog
            open={true}
            onClose={handleToolClose}
          />
        );

      case "leaderboard":
        return (
          <LearningLeaderboardDialog
            open={true}
            onClose={handleToolClose}
            username={username}
            className={selectedClass}
            students={students}
          />
        );

      case "phieu-hoc-tap":
        return (
          <PhieuHocTap
            selectedClass={selectedClass}
            week={week}
            students={students}
          />
        );

      default:
        return null;
    }
  };

  /* =====================================================
     NẾU ĐANG MỞ MỘT CÔNG CỤ
  ===================================================== */

  if (activeToolId) {
    if (!activeTool) {
      return (
        <Box
          sx={{
            minHeight: "100vh",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            flexDirection: "column",
            gap: 2,
          }}
        >
          <Typography fontWeight={700}>
            Không tìm thấy công cụ
          </Typography>

          <Typography color="text.secondary">
            Công cụ này không tồn tại hoặc đã được thay đổi.
          </Typography>

          <Box
            component="button"
            onClick={handleToolClose}
            sx={{
              border: 0,
              borderRadius: 2,
              px: 2.5,
              py: 1,
              color: "#fff",
              background: "#1976d2",
              cursor: "pointer",
            }}
          >
            Quay lại
          </Box>
        </Box>
      );
    }

    return (
      <Box
        sx={{
          width: "100%",
          minHeight: "calc(100vh - 48px)",
          height: "auto",
          overflow: "visible",
          position: "relative",
          background: "#fff",
          boxSizing: "border-box",
        }}
      >
        {renderTool(activeToolId)}
      </Box>
    );
  }

  /* =====================================================
     GIAO DIỆN DANH SÁCH CÔNG CỤ
  ===================================================== */

  const totalTools = toolGroups.reduce(
    (total, group) => total + group.tools.length,
    0
  );

  const availableTools = allTools.filter(
    (tool) =>
      !tool.needStudents ||
      (selectedClass && students.length > 0 && !loadingStudents)
  ).length;

  return (
    <Box
      sx={{
        minHeight: "100vh",
        width: "100%",
        boxSizing: "border-box",
        overflowX: "hidden",
        p: { xs: 1, sm: 2.5, md: 3 },
        background:
          "radial-gradient(circle at 5% 0%, #dbeafe 0, transparent 28%), radial-gradient(circle at 95% 15%, #ede9fe 0, transparent 25%), #f4f7fc",
      }}
    >
      <Box
        sx={{
          maxWidth: { xs: "100%", sm: 760, md: 820, lg: 860 },
          mx: "auto",
        }}
      >
        <Paper
          elevation={0}
          sx={{
            p: { xs: 1, sm: 2.5, md: 3 },
            borderRadius: { xs: 3, sm: 4 },
            background: "#fff",
            border: "1px solid #e2e8f0",
            boxShadow: "0 12px 35px rgba(30,64,110,0.08)",
            overflow: "hidden",
          }}
        >
          {/* ================= HEADER ================= */}

          <Box
            sx={{
              position: "relative",
              overflow: "hidden",
              borderRadius: 3,
              color: "#fff",
              background:
                "linear-gradient(120deg, #102b57 0%, #1555a5 52%, #287de0 100%)",
            }}
          >
            <Box
              sx={{
                position: "absolute",
                width: 260,
                height: 260,
                borderRadius: "50%",
                right: -75,
                top: -145,
                background: "rgba(255,255,255,0.09)",
              }}
            />

            <Box
              sx={{
                position: "absolute",
                width: 190,
                height: 190,
                borderRadius: "50%",
                right: 100,
                bottom: -145,
                background: "rgba(255,255,255,0.07)",
              }}
            />

            {/* TIÊU ĐỀ */}

            <Box
              sx={{
                position: "relative",
                zIndex: 1,
                px: { xs: 1.5, sm: 3.5, md: 4 },
                py: { xs: 1.5, sm: 3.5 },
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 2,
              }}
            >
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: { xs: 1.2, sm: 2.2 },
                  minWidth: 0,
                }}
              >
                <Box
                  sx={{
                    width: { xs: 42, sm: 62 },
                    height: { xs: 42, sm: 62 },
                    flexShrink: 0,
                    borderRadius: 3,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: "rgba(255,255,255,0.16)",
                    border: "1px solid rgba(255,255,255,0.25)",
                    boxShadow: "0 5px 18px rgba(0,0,0,0.12)",
                    "& svg": {
                      fontSize: { xs: 25, sm: 36 },
                    },
                  }}
                >
                  <AutoAwesomeIcon />
                </Box>

                <Box sx={{ minWidth: 0 }}>
                  <Typography
                    sx={{
                      fontSize: { xs: 15, sm: 23, md: 26 },
                      fontWeight: 900,
                      letterSpacing: { xs: 0, sm: 0.4 },
                      lineHeight: 1.3,
                    }}
                  >
                    CÔNG CỤ HỖ TRỢ GIẢNG DẠY
                  </Typography>

                  <Typography
                    sx={{
                      mt: { xs: 0.3, sm: 0.7 },
                      fontSize: { xs: 10.5, sm: 13 },
                      color: "rgba(255,255,255,0.82)",
                      lineHeight: 1.5,
                    }}
                  >
                    Trợ thủ thông minh cho các hoạt động dạy và học
                  </Typography>
                </Box>
              </Box>
            </Box>

            {/* ================= ĐIỀU KHIỂN DESKTOP ================= */}

            <Box
              sx={{
                position: "relative",
                zIndex: 1,
                px: { xs: 2, sm: 3.5, md: 4 },
                pb: { xs: 2, sm: 3 },
                display: { xs: "none", sm: "flex" },
                alignItems: "center",
                gap: 1,
                flexWrap: "wrap",
              }}
            >
              {/* CHỌN TUẦN */}

              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1,
                  px: 1.5,
                  height: 56,
                  boxSizing: "border-box",
                  borderRadius: 2.5,
                  background: "rgba(255,255,255,0.13)",
                  border: "1px solid rgba(255,255,255,0.13)",
                }}
              >
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#bfdbfe",
                    "& svg": { fontSize: 19 },
                  }}
                >
                  <TimerRoundedIcon />
                </Box>

                <Box
                  sx={{
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "center",
                  }}
                >
                  <TextField
                    select
                    variant="standard"
                    value={week}
                    onChange={handleWeekChange}
                    SelectProps={{ displayEmpty: true }}
                    InputProps={{ disableUnderline: true }}
                    sx={{
                      minWidth: 85,
                      "& .MuiInputBase-root": {
                        color: "#fff",
                        fontSize: 14,
                        fontWeight: 900,
                        lineHeight: 1.2,
                      },
                      "& .MuiSelect-select": {
                        py: 0,
                        pr: "20px !important",
                      },
                      "& .MuiSelect-icon": {
                        color: "#bfdbfe",
                        fontSize: 18,
                      },
                    }}
                  >
                    <MenuItem value="">
                      <em>Chọn tuần</em>
                    </MenuItem>

                    {Array.from({ length: 35 }, (_, index) => index + 1).map(
                      (item) => (
                        <MenuItem key={item} value={item}>
                          Tuần {item}
                        </MenuItem>
                      )
                    )}
                  </TextField>

                  <Typography
                    sx={{
                      fontSize: 10,
                      color: "rgba(255,255,255,0.72)",
                      lineHeight: 1.2,
                    }}
                  >
                    Tuần học
                  </Typography>
                </Box>
              </Box>

              {/* CHỌN LỚP */}

              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1,
                  px: 1.5,
                  height: 56,
                  boxSizing: "border-box",
                  borderRadius: 2.5,
                  background: "rgba(255,255,255,0.13)",
                  border: "1px solid rgba(255,255,255,0.13)",
                }}
              >
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#bfdbfe",
                    "& svg": { fontSize: 19 },
                  }}
                >
                  <SchoolRoundedIcon />
                </Box>

                <Box
                  sx={{
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "center",
                  }}
                >
                  <TextField
                    select
                    variant="standard"
                    value={selectedClass}
                    onChange={handleClassChange}
                    SelectProps={{ displayEmpty: true }}
                    InputProps={{ disableUnderline: true }}
                    sx={{
                      minWidth: 75,
                      "& .MuiInputBase-root": {
                        color: "#fff",
                        fontSize: 14,
                        fontWeight: 900,
                        lineHeight: 1.2,
                      },
                      "& .MuiSelect-select": {
                        py: 0,
                        pr: "20px !important",
                      },
                      "& .MuiSelect-icon": {
                        color: "#bfdbfe",
                        fontSize: 18,
                      },
                    }}
                  >
                    {selectedClass ? (
                      <MenuItem value={selectedClass}>
                        Lớp {selectedClass}
                      </MenuItem>
                    ) : (
                      <MenuItem value="">
                        <em>Chọn lớp</em>
                      </MenuItem>
                    )}
                  </TextField>

                  <Typography
                    sx={{
                      fontSize: 10,
                      color: "rgba(255,255,255,0.72)",
                      lineHeight: 1.2,
                    }}
                  >
                    Lớp học
                  </Typography>
                </Box>
              </Box>

              {/* CHỌN MÔN HỌC */}

              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 0.75,
                  px: 1,
                  height: 56,
                  boxSizing: "border-box",
                  borderRadius: 2.5,
                  background: "rgba(255,255,255,0.13)",
                  border: "1px solid rgba(255,255,255,0.13)",
                }}
              >
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#bfdbfe",
                    flexShrink: 0,
                    "& svg": { fontSize: 19 },
                  }}
                >
                  <SchoolRoundedIcon />
                </Box>

                <Box
                  sx={{
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "center",
                    minWidth: 0,
                  }}
                >
                  <TextField
                    select
                    variant="standard"
                    value={selectedSubject}
                    onChange={handleSubjectChange}
                    SelectProps={{ displayEmpty: true }}
                    InputProps={{ disableUnderline: true }}
                    sx={{
                      width: "max-content",
                      minWidth: 60,
                      maxWidth: 190,
                      "& .MuiInputBase-root": {
                        color: "#fff",
                        fontSize: 13,
                        fontWeight: 900,
                        lineHeight: 1.2,
                      },
                      "& .MuiSelect-select": {
                        py: 0,
                        pr: "24px !important",
                        whiteSpace: "nowrap",
                      },
                      "& .MuiSelect-icon": {
                        color: "#bfdbfe",
                        fontSize: 18,
                      },
                    }}
                  >
                    <MenuItem value="">
                      <em>Chọn môn học</em>
                    </MenuItem>

                    {SUBJECT_OPTIONS.map((item) => (
                      <MenuItem key={item} value={item}>
                        {item}
                      </MenuItem>
                    ))}
                  </TextField>

                  <Typography
                    sx={{
                      fontSize: 10,
                      color: "rgba(255,255,255,0.72)",
                      lineHeight: 1.2,
                    }}
                  >
                    Môn học
                  </Typography>
                </Box>
              </Box>
            </Box>

            {/* ================= ĐIỀU KHIỂN MOBILE ================= */}

            <Box
              sx={{
                display: { xs: "flex", sm: "none" },
                position: "relative",
                zIndex: 1,
                alignItems: "center",
                gap: 0.7,
                px: 1.2,
                pb: 1.3,
              }}
            >
              <TextField
                select
                size="small"
                value={week}
                onChange={handleWeekChange}
                sx={{
                  flex: 1,
                  minWidth: 0,
                  "& .MuiOutlinedInput-root": {
                    height: 36,
                    color: "#fff",
                    fontSize: 12,
                    fontWeight: 700,
                    bgcolor: "rgba(255,255,255,0.14)",
                    borderRadius: 2,
                    "& fieldset": {
                      borderColor: "rgba(255,255,255,0.2)",
                    },
                  },
                  "& .MuiSelect-icon": { color: "#fff" },
                }}
              >
                <MenuItem value="">Tuần</MenuItem>

                {Array.from({ length: 35 }, (_, i) => i + 1).map((item) => (
                  <MenuItem key={item} value={item}>
                    Tuần {item}
                  </MenuItem>
                ))}
              </TextField>

              <TextField
                select
                size="small"
                value={selectedClass}
                onChange={handleClassChange}
                sx={{
                  flex: 1,
                  minWidth: 0,
                  "& .MuiOutlinedInput-root": {
                    height: 36,
                    color: "#fff",
                    fontSize: 12,
                    fontWeight: 700,
                    bgcolor: "rgba(255,255,255,0.14)",
                    borderRadius: 2,
                    "& fieldset": {
                      borderColor: "rgba(255,255,255,0.2)",
                    },
                  },
                  "& .MuiSelect-icon": { color: "#fff" },
                }}
              >
                {selectedClass ? (
                  <MenuItem value={selectedClass}>
                    Lớp {selectedClass}
                  </MenuItem>
                ) : (
                  <MenuItem value="">
                    Chọn lớp
                  </MenuItem>
                )}
              </TextField>

              <Box
                sx={{
                  height: 36,
                  px: 0.8,
                  flexShrink: 0,
                  display: "flex",
                  alignItems: "center",
                  gap: 0.4,
                  borderRadius: 2,
                  bgcolor: "rgba(255,255,255,0.14)",
                  color: "#fff",
                }}
              >
                <GroupsRoundedIcon sx={{ fontSize: 16 }} />

                <Typography fontSize={12} fontWeight={800}>
                  {students.length}
                </Typography>
              </Box>
            </Box>
          </Box>

          {/* ================= TRẠNG THÁI DỮ LIỆU ================= */}

          {loadingStudents && (
            <Box
              sx={{
                mt: 2,
                p: 2,
                borderRadius: 2.5,
                background: "#eff6ff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 1.5,
              }}
            >
              <CircularProgress size={21} />

              <Typography
                sx={{
                  fontSize: 13,
                  color: "#2563eb",
                  fontWeight: 700,
                }}
              >
                Đang tải danh sách học sinh...
              </Typography>
            </Box>
          )}

          {!selectedClass && !loadingStudents && (
            <Box
              sx={{
                mt: 2,
                p: 3,
                textAlign: "center",
                borderRadius: 2.5,
                border: "1px dashed #cbd5e1",
                background: "#f8fafc",
              }}
            >
              <SchoolRoundedIcon
                sx={{ fontSize: 42, color: "#94a3b8", mb: 0.7 }}
              />

              <Typography
                sx={{
                  fontSize: 14,
                  fontWeight: 800,
                  color: "#475569",
                }}
              >
                Chưa có lớp được chọn
              </Typography>

              <Typography
                sx={{ fontSize: 12, color: "#94a3b8", mt: 0.5 }}
              >
                Hãy chọn lớp trong phần cấu hình để bắt đầu sử dụng
                các công cụ.
              </Typography>
            </Box>
          )}

          {/* ================= DANH SÁCH CÔNG CỤ ================= */}

          {!loadingStudents && (
            <Box sx={{ mt: 2.5 }}>
              <Box
                sx={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 1,
                  mb: 2,
                }}
              >
                <Box>
                  <Typography
                    sx={{
                      fontSize: { xs: 16, sm: 18 },
                      fontWeight: 900,
                      color: "#172b4d",
                    }}
                  >
                    Khám phá công cụ
                  </Typography>

                  <Typography
                    sx={{
                      fontSize: 12,
                      color: "#8492a6",
                      mt: 0.3,
                    }}
                  >
                    Chọn tiện ích phù hợp với hoạt động trên lớp
                  </Typography>
                </Box>

                <Box
                  sx={{
                    px: 1.2,
                    py: 0.65,
                    borderRadius: 2,
                    background: "#eef2ff",
                    color: "#4f46e5",
                    fontSize: 11,
                    fontWeight: 800,
                    whiteSpace: "nowrap",
                  }}
                >
                  {availableTools}/{totalTools} sẵn sàng
                </Box>
              </Box>

              {toolGroups.map((group, groupIndex) => (
                <Box key={group.title} sx={{ mb: 3.2 }}>
                  <Box
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 1.2,
                      mb: 1.5,
                    }}
                  >
                    <Box
                      sx={{
                        width: 34,
                        height: 34,
                        borderRadius: 2,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: group.color,
                        background: `${group.color}13`,
                        fontSize: 16,
                        fontWeight: 900,
                      }}
                    >
                      {String(groupIndex + 1).padStart(2, "0")}
                    </Box>

                    <Box sx={{ flex: 1 }}>
                      <Typography
                        sx={{
                          fontSize: 13,
                          fontWeight: 900,
                          color: "#334155",
                          letterSpacing: 0.35,
                        }}
                      >
                        {group.title}
                      </Typography>

                      <Box
                        sx={{
                          mt: 0.45,
                          height: 2,
                          width: 42,
                          borderRadius: 5,
                          background: group.color,
                        }}
                      />
                    </Box>

                    <Typography
                      sx={{
                        fontSize: 11,
                        color: "#94a3b8",
                        fontWeight: 700,
                      }}
                    >
                      {group.tools.length} công cụ
                    </Typography>
                  </Box>

                  <Box
                    sx={{
                      display: "grid",
                      gridTemplateColumns: {
                        xs: "1fr",
                        sm: "repeat(2, minmax(0, 1fr))",
                      },
                      gap: { xs: 1.2, sm: 1.5 },
                      alignItems: "stretch",
                    }}
                  >
                    {group.tools.map((tool) => {
                      const disabled =
                        tool.needStudents &&
                        (!selectedClass ||
                          !students.length ||
                          loadingStudents);

                      return (
                        <Paper
                          key={tool.id}
                          elevation={0}
                          onClick={() => {
                            if (!disabled) {
                              openToolInNewTab(tool.id);
                            }
                          }}
                          sx={{
                            position: "relative",
                            minWidth: 0,
                            minHeight: 112,
                            boxSizing: "border-box",
                            p: { xs: 1.6, sm: 1.9 },
                            display: "flex",
                            alignItems: "center",
                            gap: 1.6,
                            overflow: "hidden",
                            borderRadius: 3,
                            border: "1px solid",
                            borderColor: disabled
                              ? "#e2e8f0"
                              : "#e5eaf2",
                            background: disabled ? "#f8fafc" : "#fff",
                            cursor: disabled ? "not-allowed" : "pointer",
                            opacity: disabled ? 0.55 : 1,
                            transition: "all .22s ease",
                            boxShadow: disabled
                              ? "none"
                              : "0 3px 12px rgba(30,64,110,0.045)",

                            "&::before": {
                              content: '""',
                              position: "absolute",
                              left: 0,
                              top: 0,
                              bottom: 0,
                              width: 3,
                              background: disabled
                                ? "#cbd5e1"
                                : group.color,
                              opacity: disabled ? 0.5 : 0.9,
                            },

                            "&:hover": disabled
                              ? {}
                              : {
                                  transform: "translateY(-3px)",
                                  borderColor: `${group.color}85`,
                                  boxShadow: `0 9px 24px ${group.color}20`,
                                  background: `linear-gradient(115deg, #fff, ${group.color}08)`,
                                  "& .tool-icon": {
                                    transform: "scale(1.08) rotate(-4deg)",
                                  },
                                  "& .tool-arrow": {
                                    transform: "translateX(3px)",
                                    opacity: 1,
                                  },
                                },

                            "&:active": disabled
                              ? {}
                              : { transform: "scale(0.985)" },
                          }}
                        >
                          <Box
                            className="tool-icon"
                            sx={{
                              width: { xs: 50, sm: 56 },
                              height: { xs: 50, sm: 56 },
                              flexShrink: 0,
                              borderRadius: 2.7,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              color: tool.iconColor,
                              background: tool.iconBg,
                              border: `1px solid ${tool.iconColor}20`,
                              transition: "all .22s ease",
                              "& svg": {
                                fontSize: { xs: 27, sm: 30 },
                              },
                            }}
                          >
                            {tool.icon}
                          </Box>

                          <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Typography
                              sx={{
                                fontSize: { xs: 13.5, sm: 14 },
                                fontWeight: 900,
                                color: disabled ? "#94a3b8" : "#1e293b",
                                lineHeight: 1.4,
                              }}
                            >
                              {tool.title}
                            </Typography>

                            <Typography
                              sx={{
                                fontSize: 11.5,
                                color: disabled ? "#a8b1bf" : "#8492a6",
                                mt: 0.55,
                                lineHeight: 1.5,
                              }}
                            >
                              {tool.description}
                            </Typography>

                            {disabled && (
                              <Typography
                                sx={{
                                  fontSize: 10,
                                  fontWeight: 700,
                                  color: "#b45309",
                                  mt: 0.6,
                                }}
                              >
                                Cần chọn lớp có danh sách học sinh
                              </Typography>
                            )}
                          </Box>

                          {!disabled && (
                            <Box
                              className="tool-arrow"
                              sx={{
                                width: 27,
                                height: 27,
                                flexShrink: 0,
                                borderRadius: "50%",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                color: group.color,
                                background: `${group.color}12`,
                                fontSize: 21,
                                lineHeight: 1,
                                opacity: 0.75,
                                transition: "all .2s ease",
                              }}
                            >
                              ›
                            </Box>
                          )}
                        </Paper>
                      );
                    })}
                  </Box>
                </Box>
              ))}
            </Box>
          )}

          {/* FOOTER */}

          <Box
            sx={{
              mt: 1,
              pt: 2,
              textAlign: "center",
              borderTop: "1px solid #e2e8f0",
            }}
          >
            <Typography
              sx={{
                fontSize: 11,
                color: "#64748b",
                fontWeight: 600,
              }}
            >
              CÔNG CỤ HỖ TRỢ GIẢNG DẠY · DẠY HỌC SÁNG TẠO VÀ HIỆU QUẢ
            </Typography>

            <Typography
              sx={{
                mt: 0.7,
                fontSize: 11,
                color: "#94a3b8",
              }}
            >
              © 2026 · Bản quyền thuộc về tác giả
            </Typography>

            <Typography
              component="a"
              href="mailto:thbinhkhanh@gmail.com"
              sx={{
                display: "inline-block",
                mt: 0.4,
                fontSize: 11,
                color: "#2563eb",
                textDecoration: "none",
                fontWeight: 600,
                "&:hover": {
                  textDecoration: "underline",
                },
              }}
            >
              Liên hệ: thbinhkhanh@gmail.com
            </Typography>
          </Box>
        </Paper>
      </Box>
    </Box>
  );
}
