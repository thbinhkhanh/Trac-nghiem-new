
import React, {
  useState,
  useEffect,
  useContext,
  useMemo,
} from "react";

// ===== MUI =====
import {
  Box,
  Typography,
  Paper,
  Button,
  Stack,
  LinearProgress,
  IconButton,
  Tooltip,
  Snackbar,
  Alert,
  Divider,
  FormControl,
  Select,
  MenuItem,
  InputLabel,
  Card,
} from "@mui/material";

import { useTheme, useMediaQuery } from "@mui/material";

// ===== Firebase =====
import {
  doc,
  getDoc,
  getDocs,
  setDoc,
  collection,
} from "firebase/firestore";

import { db } from "../firebase";

// ===== Context =====
import { ConfigContext } from "../context/ConfigContext";

// ===== Utils =====
import { exportQuizPDF } from "../utils/exportQuizPDF";
import { buildRuntimeQuestions } from "../utils/buildRuntimeQuestions";
import { handleSubmitQuiz } from "../utils/submitQuiz";
import { autoSubmitQuiz } from "../utils/autoSubmitQuiz";
import { getQuestionStatus } from "../utils/questionStatus";
import { processQuestions } from "../utils/processQuestions";
import { getQuizDocId } from "../utils/getQuizDocId";
import { useQuizTimer } from "../utils/useQuizTimer";

// ===== Icons =====
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";

// ===== Dialogs =====
import ExitConfirmDialog from "../dialog/ExitConfirmDialog";
import ImageZoomDialog from "../dialog/ImageZoomDialog";
import IncompleteAnswersDialog from "../dialog/IncompleteAnswersDialog";
import TestResultDialog from "../dialog/TestResultDialog";

// ===== Components =====
import QuizQuestion from "../Types/questions/options/QuizQuestion";
import QuizHeader from "../components/quiz/QuizHeader";
import QuizSidebar from "../components/quiz/QuizSidebar";
import QuizNavigation from "../components/quiz/QuizNavigation";
import QuizLoading from "../components/quiz/QuizLoading";
import QuizDialogs from "../components/quiz/QuizDialogs";

// ===== Router =====
import { useLocation, useNavigate } from "react-router-dom";

export default function TracNghiem_Test() {
  // ================= USER / CONFIG =================

  const {
    config,
    username: contextUsername,
    configLoading,
  } = useContext(ConfigContext);

  // Username lấy từ tài khoản đăng nhập
  const username = String(contextUsername || "")
    .trim()
    .toLowerCase();

  const [configData, setConfigData] = useState(null);

  // ================= QUIZ DATA =================

  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [quizClass, setQuizClass] = useState("");
  const [score, setScore] = useState(0);

  // ================= LOADING / PROGRESS =================

  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(0);
  const [saving, setSaving] = useState(false);

  // ================= ALERT / VALIDATION =================

  const [openAlertDialog, setOpenAlertDialog] = useState(false);
  const [unansweredQuestions, setUnansweredQuestions] = useState([]);

  // ================= SNACKBAR =================

  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "info",
  });

  const handleCloseSnackbar = (event, reason) => {
    if (reason === "clickaway") return;

    setSnackbar((prev) => ({
      ...prev,
      open: false,
    }));
  };

  // ================= CONFIG =================

  const [selectedYear, setSelectedYear] = useState(
    config?.namHoc || "2026-2027"
  );

  const [hocKi, setHocKi] = useState(
    config?.hocKy || "Cuối kỳ I"
  );

  const [monHoc, setMonHoc] = useState("");

  const xuatFileBaiLam = configData?.xuatFileBaiLam ??
    config?.xuatFileBaiLam ??
    true;

  // ================= EXAM DATA =================

  const [examList, setExamList] = useState([]);
  const [selectedExam, setSelectedExam] = useState("");
  const [complete, setComplete] = useState(false);
  const [examType, setExamType] = useState("kt");
  const [allExamList, setAllExamList] = useState([]);

  // ================= RESULT =================

  const [openResultDialog, setOpenResultDialog] = useState(false);
  const [studentResult, setStudentResult] = useState(null);
  const [fillBlankStatus, setFillBlankStatus] = useState({});

  // ================= UI STATE =================

  const [openExitConfirm, setOpenExitConfirm] = useState(false);
  const [zoomImage, setZoomImage] = useState(null);
  const [started, setStarted] = useState(false);
  const [showSidebar, setShowSidebar] = useState(true);

  // ================= ROUTER =================

  const location = useLocation();
  const navigate = useNavigate();

  // ================= QUIZ SETTINGS =================

  const [timeLimitMinutes, setTimeLimitMinutes] = useState(0);
  const [choXemDiem, setChoXemDiem] = useState(false);
  const [choXemDapAn, setChoXemDapAn] = useState(false);

  // ================= THEME / RESPONSIVE =================

  const theme = useTheme();
  const isBelow1024 = useMediaQuery("(max-width:1023px)");

  // ================= USER INFORMATION =================

  const account = localStorage.getItem("account") || "";

  const school =
    account === "TH Lâm Văn Bền"
      ? account
      : "TH Bình Khánh";

  // Lấy lớp từ tên đề
  const detectedClass =
    selectedExam?.match(/Lớp\s*(\d+)/)?.[1] || "Test";

  const [selectedClass, setSelectedClass] = useState("4");

  // Thông tin học sinh mặc định
  const studentInfo = {
    name: "Nguyễn Văn A",
    class: detectedClass,
    school,
  };

  const studentName = studentInfo.name;

  const studentClass =
    quizClass ?? detectedClass ?? studentInfo?.class ?? "Test";

  // ================= CAPITALIZE NAME =================

  const capitalizeName = (name = "") =>
    name
      .toLowerCase()
      .split(" ")
      .filter((word) => word.trim() !== "")
      .map(
        (word) => word[0].toUpperCase() + word.slice(1)
      )
      .join(" ");

  const hoVaTen = capitalizeName(studentName);

  // ================= QUESTION SELECTION =================

  const handleMatchSelect = (
    questionId,
    leftIndex,
    rightIndex
  ) => {
    setAnswers((prev) => {
      const prevAns = prev[questionId] ?? [];
      const newAns = [...prevAns];

      newAns[leftIndex] = rightIndex;

      return {
        ...prev,
        [questionId]: newAns,
      };
    });
  };

  // ================= QUIZ TIMER =================

  const {
    timeLeft,
    setTimeLeft,
    startTime,
    formatTime,
  } = useQuizTimer({
    started,
    submitted,
    initialTime: timeLimitMinutes * 60,

    onTimeUp: () => {
      autoSubmitQuiz({
        studentName,
        studentClass: detectedClass,
        studentId: null,

        studentInfo: {
          ...studentInfo,
          className: detectedClass,
        },

        studentResult,
        setStudentResult,
        setSnackbar,
        setSaving,
        setSubmitted,
        setOpenAlertDialog,
        setUnansweredQuestions,
        setOpenResultDialog,

        questions,
        answers,
        startTime,

        db: null,

        config,
        configData: configData || config,
        username,

        selectedWeek: null,

        getQuestionMax: (q) => q.score ?? 1,

        capitalizeName,
        mapHocKyToDocKey: () => "",

        formatTime,
        exportQuizPDF,
      });
    },
  });

  // ================= FORMAT QUIZ TITLE =================

  const formatQuizTitle = (examName = "") => {
    if (!examName) return "";

    // Bỏ prefix quiz_
    let name = examName.startsWith("quiz_")
      ? examName.slice(5)
      : examName;

    const parts = name.split("_");

    // ===== LỚP =====

    const classPart =
      parts.find((p) =>
        p.toLowerCase().includes("lớp")
      ) || "";

    const classNumber =
      classPart.match(/\d+/)?.[0] || "";

    // ===== MÔN =====

    let subjectPart = "";

    for (
      let i = parts.indexOf(classPart) + 1;
      i < parts.length;
      i++
    ) {
      const p = parts[i];

      if (
        !p.toLowerCase().includes("cki") &&
        !p.toLowerCase().includes("cn") &&
        !/\d{2}-\d{2}/.test(p)
      ) {
        subjectPart = p;
        break;
      }
    }

    // ===== PHÂN BIỆT BT / KT =====

    const lastPart = parts[parts.length - 1];

    // BÀI TẬP TUẦN
    if (/^\d+$/.test(lastPart)) {
      return `${subjectPart} ${classNumber} – Tuần ${lastPart}`.trim();
    }

    // KIỂM TRA ĐỊNH KỲ
    let extraPart = "";

    for (
      let i = parts.indexOf(classPart) + 1;
      i < parts.length;
      i++
    ) {
      const p = parts[i];

      if (
        p.toLowerCase().includes("cki") ||
        p.toLowerCase() === "cn"
      ) {
        extraPart = p.toUpperCase();
        break;
      }
    }

    const match = examName.match(/\(([^)]+)\)/);
    const examLetter = match ? match[1] : "";

    return `${subjectPart} ${classNumber}${
      extraPart ? ` - ${extraPart}` : ""
    }${examLetter ? ` (${examLetter})` : ""}`.trim();
  };

  // ================= FETCH EXAM LIST =================

  const fetchQuizList = async (type) => {
    if (!username) {
      setExamList([]);
      setAllExamList([]);
      setSelectedExam("");
      return;
    }

    try {
      const colName =
        type === "bt"
          ? "BAITAP_TUAN"
          : "NGANHANG_DE";

      // Đường dẫn collection theo tài khoản
      const colRef = collection(
        db,
        "USERS",
        username,
        colName
      );

      const snap = await getDocs(colRef);

      const exams = snap.docs
        .map((d) => d.id)
        .sort((a, b) => {
          // Tách tuần
          const getWeek = (str) => {
            const match = str.match(/_(\d+)$/);

            return match
              ? Number(match[1])
              : 999;
          };

          const titleA = formatQuizTitle(a);
          const titleB = formatQuizTitle(b);

          // Bỏ phần tuần để so sánh tên
          const baseA = titleA
            .replace(/– Tuần \d+/i, "")
            .trim();

          const baseB = titleB
            .replace(/– Tuần \d+/i, "")
            .trim();

          // Sắp xếp theo tên
          if (baseA !== baseB) {
            return baseA.localeCompare(baseB, "vi");
          }

          // Sắp xếp theo tuần
          return getWeek(a) - getWeek(b);
        });

      setAllExamList(exams);

      if (type === "bt") {
        // Bài tập tuần: chờ chọn lớp
        setExamList([]);
        setSelectedExam("");
      } else {
        // Kiểm tra định kỳ: hiện tất cả đề
        setExamList(exams);
        setSelectedExam(exams[0] || "");
      }
    } catch (err) {
      console.error("Lỗi khi lấy danh sách đề:", err);

      setExamList([]);
      setAllExamList([]);
      setSelectedExam("");

      setSnackbar({
        open: true,
        message: "❌ Không thể tải danh sách đề!",
        severity: "error",
      });
    }
  };

  // ================= LOAD EXAM LIST =================

  useEffect(() => {
    if (configLoading) return;

    if (!username) {
      setExamList([]);
      setAllExamList([]);
      setSelectedExam("");
      setLoading(false);

      setSnackbar({
        open: true,
        message: "❌ Không xác định được tài khoản đăng nhập!",
        severity: "error",
      });

      return;
    }

    fetchQuizList(examType);
  }, [username, configLoading, examType]);

  // ================= FILTER WEEKLY EXAMS BY CLASS =================

  useEffect(() => {
    if (examType !== "bt") return;

    if (!selectedClass) {
      setExamList([]);
      setSelectedExam("");
      return;
    }

    const filtered = allExamList.filter((examId) =>
      examId.includes(`Lớp ${selectedClass}`)
    );

    setExamList(filtered);
    setSelectedExam(filtered[0] || "");
  }, [selectedClass, examType, allExamList]);

  // ================= CHANGE EXAM TYPE =================

  const handleExamTypeChange = (type) => {
    setExamType(type);

    if (type === "bt") {
      setSelectedClass("4");
    } else {
      setSelectedClass("");
    }

    setExamList([]);
    setAllExamList([]);
    setSelectedExam("");
  };

  // ================= RESET AFTER SELECTING NEW EXAM =================

  useEffect(() => {
    if (!selectedExam) return;

    setAnswers({});
    setCurrentIndex(0);
    setComplete(false);
    setSubmitted(false);
    setStarted(false);
    setScore(0);
    setTimeLeft(0);
    setQuestions([]);
    setProgress(0);
    setLoading(true);
    setOpenResultDialog(false);
    setStudentResult(null);
    setFillBlankStatus({});
  }, [selectedExam]);

  // ================= FETCH QUESTIONS =================

  useEffect(() => {
    if (!selectedExam || !username || configLoading) {
      return;
    }

    let isMounted = true;

    const fetchQuestions = async () => {
      try {
        setLoading(true);
        setProgress(0);

        let prog = 0;

        const collectionName =
          examType === "kt"
            ? "NGANHANG_DE"
            : "BAITAP_TUAN";

        // ===== LOAD CONFIG THEO TÀI KHOẢN =====

        const configRef = doc(
          db,
          "USERS",
          username,
          "CONFIG",
          "config"
        );

        const configSnap = await getDoc(configRef);

        if (!isMounted) return;

        if (!configSnap.exists()) {
          setConfigData(null);

          setSnackbar({
            open: true,
            message: "❌ Không tìm thấy cấu hình tài khoản!",
            severity: "error",
          });

          return;
        }

        prog += 30;
        setProgress(prog);

        const loadedConfig = configSnap.data();

        setConfigData(loadedConfig);

        const hocKiFromConfig =
          loadedConfig.hocKy || "";

        const monHocFromConfig =
          loadedConfig.mon || "";

        const loadedTimeLimit =
          loadedConfig.timeLimit ?? 0;

        setTimeLimitMinutes(loadedTimeLimit);

        setChoXemDiem(
          loadedConfig.choXemDiem ?? false
        );

        setChoXemDapAn(
          loadedConfig.choXemDapAn ?? false
        );

        setSelectedYear(
          loadedConfig.namHoc || "2026-2027"
        );

        // ===== DOC ID =====

        const docId = selectedExam;

        // ===== TIME =====

        setTimeLeft(loadedTimeLimit * 60);

        // ===== LOAD ĐỀ THEO TÀI KHOẢN =====

        const examRef = doc(
          db,
          "USERS",
          username,
          collectionName,
          docId
        );

        const docSnap = await getDoc(examRef);

        if (!isMounted) return;

        if (!docSnap.exists()) {
          setSnackbar({
            open: true,
            message: "❌ Không tìm thấy đề!",
            severity: "error",
          });

          setQuestions([]);
          return;
        }

        prog += 30;
        setProgress(prog);

        const data = docSnap.data();

        // ===== META =====

        setQuizClass(data.class || "");

        const hocKiFromDoc =
          data.semester || hocKiFromConfig;

        const monHocFromDoc =
          data.subject || monHocFromConfig;

        setHocKi(hocKiFromDoc);
        setMonHoc(monHocFromDoc);

        window.currentHocKi = hocKiFromDoc;
        window.currentMonHoc = monHocFromDoc;

        // ===== XỬ LÝ CÂU HỎI =====

        processQuestions({
          data,
          buildRuntimeQuestions,
          setQuestions,
          setStarted,
          setProgress,
          setAnswers,
        });
      } catch (err) {
        console.error(
          "❌ Lỗi khi load câu hỏi:",
          err
        );

        if (isMounted) {
          setQuestions([]);

          setSnackbar({
            open: true,
            message: "❌ Lỗi khi tải câu hỏi!",
            severity: "error",
          });
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchQuestions();

    return () => {
      isMounted = false;
    };
  }, [
    selectedExam,
    examType,
    username,
    configLoading,
    setTimeLeft,
  ]);

  // ================= SUBMIT QUIZ =================

  const handleSubmit = () =>
    handleSubmitQuiz({
      studentName,
      studentClass: detectedClass,
      studentId: null,

      studentInfo: {
        ...studentInfo,
        className: detectedClass,
      },

      studentResult,
      setStudentResult,
      setSnackbar,
      setSaving,
      setSubmitted,
      setOpenAlertDialog,
      setUnansweredQuestions,
      setOpenResultDialog,

      questions,
      answers,
      startTime,

      db,

      config,
      configData: configData || config,
      username,

      selectedWeek: null,

      getQuestionMax: (q) => q.score ?? 1,

      capitalizeName,
      mapHocKyToDocKey: () => "",

      formatTime,
      exportQuizPDF,
      xuatFileBaiLam,
      quizClass: detectedClass,
    });

  // ================= AUTO SUBMIT =================

  const autoSubmit = () => {
    autoSubmitQuiz({
      studentName,
      studentClass: detectedClass,
      studentId: null,

      studentInfo: {
        ...studentInfo,
        className: detectedClass,
      },

      studentResult,
      setStudentResult,
      setSnackbar,
      setSaving,
      setSubmitted,
      setOpenAlertDialog,
      setUnansweredQuestions,
      setOpenResultDialog,

      questions,
      answers,
      startTime,

      db: null,

      config,
      configData: configData || config,
      username,

      selectedWeek: null,

      getQuestionMax: (q) => q.score ?? 1,

      capitalizeName,
      mapHocKyToDocKey: () => "",

      formatTime,
      exportQuizPDF,
    });
  };

  // ================= NAVIGATION =================

  const handleNext = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(currentIndex + 1);
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  // ================= CONVERT SCORE =================

  const convertPercentToScore = (percent) => {
    if (percent === undefined || percent === null) {
      return "?";
    }

    const raw = percent / 10;
    const decimal = raw % 1;

    if (decimal < 0.25) {
      return Math.floor(raw);
    }

    if (decimal < 0.75) {
      return Math.floor(raw) + 0.5;
    }

    return Math.ceil(raw);
  };

  // ================= REORDER =================

  function reorder(list, startIndex, endIndex) {
    const result = Array.from(list);

    const [removed] = result.splice(startIndex, 1);

    result.splice(endIndex, 0, removed);

    return result;
  }

  // ================= SINGLE SELECT =================

  const handleSingleSelect = (
    questionId,
    optionIndex
  ) => {
    const idx = Number(optionIndex);

    setAnswers((prev) => ({
      ...prev,
      [questionId]: idx,
    }));
  };

  // ================= MULTIPLE SELECT =================

  const handleMultipleSelect = (
    questionId,
    optionIndex,
    checked
  ) => {
    const idx = Number(optionIndex);

    setAnswers((prev) => {
      const current = Array.isArray(prev[questionId])
        ? prev[questionId]
        : [];

      const next = checked
        ? Array.from(new Set([...current, idx]))
        : current.filter((x) => x !== idx);

      return {
        ...prev,
        [questionId]: next,
      };
    });
  };

  // ================= DRAG AND DROP =================

  const handleDragEnd = (result) => {
    const {
      source,
      destination,
      draggableId,
    } = result;

    if (!destination) return;

    setQuestions((prev) => {
      const updated = [...prev];
      const q = updated[currentIndex];

      if (!q) return prev;

      let filled = q.filled
        ? [...q.filled]
        : [];

      // Kéo từ words vào blank
      if (
        destination.droppableId.startsWith("blank-") &&
        source.droppableId === "words"
      ) {
        const blankIndex = Number(
          destination.droppableId.split("-")[1]
        );

        const word = draggableId.replace(
          "word-",
          ""
        );

        while (filled.length <= blankIndex) {
          filled.push("");
        }

        filled[blankIndex] = word;
      }

      // Kéo từ blank ra words
      if (
        destination.droppableId === "words" &&
        source.droppableId.startsWith("blank-")
      ) {
        const blankIndex = Number(
          source.droppableId.split("-")[1]
        );

        filled[blankIndex] = "";
      }

      updated[currentIndex] = {
        ...q,
        filled,
      };

      // Cập nhật answers để chấm điểm
      setAnswers((prevAns) => ({
        ...prevAns,
        [q.id]: filled,
      }));

      return updated;
    });
  };

  // ================= NORMALIZE VALUE =================

  const normalizeValue = (val) => {
    if (
      val !== null &&
      typeof val === "object"
    ) {
      if (val.image) {
        return String(val.image).trim();
      }

      if (val.text) {
        return String(val.text).trim();
      }
    }

    if (typeof val === "string") {
      return val.trim();
    }

    return String(val ?? "").trim();
  };

  // ================= QUESTION CIRCLE STYLE =================

  const questionCircleStyle = {
    width: {
      xs: 34,
      sm: 38,
    },

    height: {
      xs: 34,
      sm: 38,
    },

    borderRadius: "50%",
    minWidth: 0,
    fontSize: "0.85rem",
    fontWeight: 600,
    boxShadow: "0 2px 6px rgba(0,0,0,0.15)",
    transition: "all 0.2s ease",
  };

  const currentQuestion =
    questions[currentIndex] || null;

  const isEmptyQuestion =
    currentQuestion?.question === "";

  const ratio =
    currentQuestion?.columnRatio || {
      left: 1,
      right: 1,
    };

  // ================= SIDEBAR CONFIG =================

  const sidebarConfig = useMemo(() => {
    // Dưới 1024px: ẩn sidebar
    if (isBelow1024) return null;

    // Từ 1024px: sidebar 5 ô số
    return {
      width: 260,
      cols: 5,
    };
  }, [isBelow1024]);

  const hasSidebar =
    sidebarConfig && questions.length > 0;

  const isSidebarVisible =
    hasSidebar && showSidebar;

  // ================= RESET QUIZ =================

  const resetQuiz = () => {
    setAnswers({});
    setCurrentIndex(0);
    setComplete(false);
    setSubmitted(false);
    setStarted(false);
    setScore(0);

    setTimeLeft(timeLimitMinutes * 60);

    setProgress(0);
    setOpenResultDialog(false);
    setStudentResult(null);
    setFillBlankStatus({});
    setOpenExitConfirm(false);

    setQuestions([]);
    setLoading(true);
  };

  // ================= RETURN =================

  return (
    <Box
      id="quiz-container"
      sx={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        background:
          "linear-gradient(to bottom, #e3f2fd, #bbdefb)",
        pt: {
          xs: 2,
          sm: 3,
        },
        px: {
          xs: 1,
          sm: 2,
        },
      }}
    >
      {/* Wrapper */}
      <Box
        sx={{
          display: "flex",
          width: "100%",
          maxWidth: isSidebarVisible ? 1300 : 1000,
          justifyContent: "center",
          alignItems: "flex-start",
          gap: 2,
        }}
      >
        {/* =================== MAIN PAPER =================== */}

        <Paper
          sx={{
            p: 0,
            borderRadius: 3,
            width: "100%",
            maxWidth: 1000,
            minHeight: {
              xs: "auto",
              sm: 650,
            },
            display: "flex",
            flexDirection: "column",
            position: "relative",
            overflow: "hidden",
            flexGrow: 1,
          }}
        >
          {/* ================= HEADER XANH ================= */}

          <Box
            sx={{
              px: 3,
              py: 1.5,
              background: "#1976d2",
              color: "#fff",
            }}
          >
            <Stack
              direction={{
                xs: "column",
                sm: "row",
              }}
              spacing={2}
              alignItems="center"
              justifyContent="space-between"
            >
              {/* LEFT TITLE */}

              <Box sx={{ minWidth: 180 }}>
                <Typography
                  sx={{
                    fontSize: 18,
                    fontWeight: 700,
                  }}
                >
                  TEST ĐỀ KIỂM TRA
                </Typography>
              </Box>

              {/* CENTER: SELECT */}

              <Stack
                direction="row"
                spacing={1.5}
                alignItems="center"
              >
                {/* LOẠI ĐỀ */}

                <FormControl
                  size="small"
                  sx={{
                    minWidth: 140,
                    bgcolor: "#fff",
                    borderRadius: 1,
                  }}
                >
                  <Select
                    value={examType}
                    onChange={(e) =>
                      handleExamTypeChange(
                        e.target.value
                      )
                    }
                  >
                    <MenuItem value="kt">
                      Đề KTĐK
                    </MenuItem>

                    <MenuItem value="bt">
                      Bài tập tuần
                    </MenuItem>
                  </Select>
                </FormControl>

                {/* CHỌN LỚP */}

                {examType === "bt" && (
                  <FormControl
                    size="small"
                    sx={{
                      minWidth: 110,
                      bgcolor: "#fff",
                      borderRadius: 1,
                    }}
                  >
                    <Select
                      value={selectedClass}
                      onChange={(e) =>
                        setSelectedClass(
                          e.target.value
                        )
                      }
                    >
                      <MenuItem value="3">
                        Lớp 3
                      </MenuItem>

                      <MenuItem value="4">
                        Lớp 4
                      </MenuItem>

                      <MenuItem value="5">
                        Lớp 5
                      </MenuItem>
                    </Select>
                  </FormControl>
                )}

                {/* CHỌN ĐỀ */}

                <FormControl
                  size="small"
                  sx={{
                    minWidth: 200,
                    bgcolor: "#fff",
                    borderRadius: 1,
                  }}
                >
                  <Select
                    value={selectedExam}
                    onChange={(e) =>
                      setSelectedExam(
                        e.target.value
                      )
                    }
                  >
                    {examList.map((exam) => (
                      <MenuItem
                        key={exam}
                        value={exam}
                      >
                        {formatQuizTitle(exam)}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Stack>

              {/* RIGHT: SIDEBAR TOGGLE */}

              {hasSidebar && (
                <IconButton
                  onClick={() =>
                    setShowSidebar((p) => !p)
                  }
                  sx={{
                    color: "#fff",
                    bgcolor:
                      "rgba(255,255,255,0.15)",

                    "&:hover": {
                      bgcolor:
                        "rgba(255,255,255,0.25)",
                    },
                  }}
                >
                  {showSidebar ? (
                    <ChevronLeftIcon />
                  ) : (
                    <ChevronRightIcon />
                  )}
                </IconButton>
              )}
            </Stack>
          </Box>

          {/* ================= CONTENT ================= */}

          <Box
            sx={{
              p: {
                xs: 2,
                sm: 3,
              },
              display: "flex",
              flexDirection: "column",
              flex: 1,
            }}
          >
            {/* Loading */}

            <QuizLoading
              loading={loading}
              progress={progress}
            />

            {/* Question */}

            {!loading && currentQuestion && (
              <QuizQuestion
                currentQuestion={currentQuestion}
                currentIndex={currentIndex}
                answers={answers}
                setAnswers={setAnswers}
                submitted={submitted}
                started={started}
                choXemDapAn={choXemDapAn}
                setZoomImage={setZoomImage}
                handleSingleSelect={
                  handleSingleSelect
                }
                handleMultipleSelect={
                  handleMultipleSelect
                }
                handleDragEnd={handleDragEnd}
                reorder={reorder}
                normalizeValue={normalizeValue}
                ratio={ratio}
              />
            )}

            <Box sx={{ flexGrow: 1 }} />

            {/* NAV */}

            {started && !loading && (
              <QuizNavigation
                started={started}
                loading={loading}
                currentIndex={currentIndex}
                questionsLength={questions.length}
                handlePrev={handlePrev}
                handleNext={handleNext}
                handleSubmit={handleSubmit}
                submitted={submitted}
                isEmptyQuestion={isEmptyQuestion}
                isSidebarVisible={
                  isSidebarVisible
                }
              />
            )}
          </Box>
        </Paper>

        {/* ================= SIDEBAR ================= */}

        {isSidebarVisible && (
          <QuizSidebar
            sidebarConfig={sidebarConfig}
            questions={questions}
            answers={answers}
            currentIndex={currentIndex}
            setCurrentIndex={setCurrentIndex}
            submitted={submitted}
            handleSubmit={handleSubmit}
            navigate={navigate}
            setOpenExitConfirm={
              setOpenExitConfirm
            }
            choXemDiem={choXemDiem}
            choXemDapAn={choXemDapAn}
          />
        )}
      </Box>

      {/* ================= DIALOGS ================= */}

      <IncompleteAnswersDialog
        open={openAlertDialog}
        onClose={() =>
          setOpenAlertDialog(false)
        }
        unansweredQuestions={unansweredQuestions}
      />

      <ExitConfirmDialog
        open={openExitConfirm}
        onClose={() =>
          setOpenExitConfirm(false)
        }
      />

      <TestResultDialog
        open={openResultDialog}
        onClose={() =>
          setOpenResultDialog(false)
        }
        studentResult={studentResult}
        choXemDiem={choXemDiem}
      />

      <ImageZoomDialog
        open={Boolean(zoomImage)}
        imageSrc={zoomImage}
        onClose={() =>
          setZoomImage(null)
        }
      />

      {/* ================= SNACKBAR ================= */}

      <Snackbar
        open={snackbar.open}
        autoHideDuration={3000}
        onClose={handleCloseSnackbar}
        anchorOrigin={{
          vertical: "bottom",
          horizontal: "right",
        }}
      >
        <Alert
          severity={snackbar.severity}
          onClose={handleCloseSnackbar}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}
