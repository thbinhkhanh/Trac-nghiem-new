// ================= REACT =================

import React, {
  useState,
  useEffect,
  useContext,
  useRef,
  useMemo,
  useCallback,
} from "react";

// ================= MUI =================
import {
  Box,
  Paper,
  Stack,
  Typography,
  IconButton,
  Button,
  Chip,
  LinearProgress,
  Snackbar,
  Alert,
} from "@mui/material";

import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import CloseIcon from "@mui/icons-material/Close";
import SettingsRoundedIcon from "@mui/icons-material/SettingsRounded";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";
import TimerIcon from "@mui/icons-material/Timer";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import CancelOutlinedIcon from "@mui/icons-material/CancelOutlined";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import ReplayIcon from "@mui/icons-material/Replay";
import NavigateNextIcon from "@mui/icons-material/NavigateNext";
import DoneAllIcon from "@mui/icons-material/DoneAll";

import confetti from "canvas-confetti";

// ================= FIREBASE =================
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../firebase";

// ================= CONTEXT =================
import { ConfigContext } from "../context/ConfigContext";

// ================= ROUTER =================
import { useLocation, useNavigate } from "react-router-dom";

// ================= UTILS =================
import { exportQuizPDF } from "../utils/exportQuizPDF";
import { handleSubmitQuiz } from "../utils/submitQuiz";
import { autoSubmitQuiz } from "../utils/autoSubmitQuiz";
import { buildRuntimeQuestions } from "../utils/buildRuntimeQuestions";
import { processQuestions } from "../utils/processQuestions";

// ================= COMPONENTS =================
import QuizLoading from "../components/quiz/QuizLoading";
import QuizQuestion from "../Types/questions/options/QuizQuestion";

// ================= DIALOGS =================
import ArenaConfigDialog from "../dialog_Tools/ArenaConfigDialog";
import ImageZoomDialog from "../dialog/ImageZoomDialog";
//import IncompleteAnswersDialog from "../dialog/IncompleteAnswersDialog";
//import ExitConfirmDialog from "../dialog/ExitConfirmDialog";

const TOOL_CONFIG_CACHE_KEY = "dau_truong_tool_config";

const readCachedToolConfig = () => {
  try {
    const raw = localStorage.getItem(TOOL_CONFIG_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
};

const writeCachedToolConfig = (cfg) => {
  try {
    localStorage.setItem(TOOL_CONFIG_CACHE_KEY, JSON.stringify(cfg));
  } catch {
    // Bỏ qua nếu localStorage bị chặn
  }
};

// ================= BỎ THẺ <p> VÀ LÀM SẠCH TEXT =================
export const stripHtml = (val) => {
  if (val === undefined || val === null) return "";

  const str =
    typeof val === "object" ? val.text || val.label || "" : String(val);

  const withoutP = str
    .replace(/<\/?p\b[^>]*>/gi, " ")
    .replace(/<br\s*\/?>/gi, " ");

  if (typeof window !== "undefined" && typeof DOMParser !== "undefined") {
    const docParsed = new DOMParser().parseFromString(withoutP, "text/html");
    return (docParsed.body.textContent || "").replace(/\s+/g, " ").trim();
  }

  return withoutP
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
};

const cleanQuestionHtml = (q) => {
  if (!q || typeof q !== "object") return q;

  const nextQ = { ...q };

  if (typeof nextQ.question === "string") {
    nextQ.question = stripHtml(nextQ.question);
  }

  const cleanList = (arr) => {
    if (!Array.isArray(arr)) return arr;

    return arr.map((item) => {
      if (typeof item === "string") return stripHtml(item);

      if (item && typeof item === "object") {
        return {
          ...item,
          ...(typeof item.text === "string"
            ? { text: stripHtml(item.text) }
            : {}),
          ...(typeof item.label === "string"
            ? { label: stripHtml(item.label) }
            : {}),
        };
      }

      return item;
    });
  };

  if (Array.isArray(nextQ.options)) {
    nextQ.options = cleanList(nextQ.options);
  }

  if (Array.isArray(nextQ.shuffledOptions)) {
    nextQ.shuffledOptions = cleanList(nextQ.shuffledOptions);
  }

  if (Array.isArray(nextQ.correctTexts)) {
    nextQ.correctTexts = cleanList(nextQ.correctTexts);
  }

  return nextQ;
};

// ================= CHẤM ĐIỂM TỪNG CÂU =================
export const checkSingleQuestion = (q, rawAnswer, customPoints = 20) => {
  if (!q) {
    return { isCorrect: false, points: 0 };
  }

  const questionScore =
    typeof customPoints === "number" && customPoints > 0
      ? customPoints
      : q.score ?? 20;

  let isCorrect = false;

  if (q.type === "single") {
    const ua = Number(rawAnswer);

    isCorrect = Array.isArray(q.correct)
      ? q.correct.includes(ua)
      : q.correct === ua;
  } else if (q.type === "multiple" || q.type === "image") {
    const userSet = new Set(Array.isArray(rawAnswer) ? rawAnswer : []);

    const correctSet = new Set(
      Array.isArray(q.correct) ? q.correct : [q.correct]
    );

    isCorrect =
      userSet.size === correctSet.size &&
      [...correctSet].every((x) => userSet.has(x));
  } else if (q.type === "sort") {
    const defaultOrder = Array.isArray(q.options)
      ? q.options.map((_, idx) => idx)
      : [];

    const userOrder =
      Array.isArray(rawAnswer) && rawAnswer.length > 0
        ? rawAnswer
        : defaultOrder;

    const userTexts = userOrder.map((idx) => q.options?.[idx]);
    const correctTexts = Array.isArray(q.correctTexts) ? q.correctTexts : [];

    isCorrect =
      userTexts.length === correctTexts.length &&
      userTexts.every(
        (t, i) => stripHtml(t) === stripHtml(correctTexts[i])
      );
  } else if (q.type === "matching") {
    const correctArray = Array.isArray(q.correct) ? q.correct : [];
    const userArray = Array.isArray(rawAnswer) ? rawAnswer : [];

    isCorrect =
      userArray.length > 0 &&
      userArray.length === correctArray.length &&
      userArray.every((val, i) => val === correctArray[i]);
  } else if (q.type === "truefalse") {
    const userArray = Array.isArray(rawAnswer) ? rawAnswer : [];
    const correctArray = Array.isArray(q.correct) ? q.correct : [];

    isCorrect =
      userArray.length === correctArray.length &&
      userArray.every((val, i) => {
        const originalIdx = Array.isArray(q.initialOrder)
          ? q.initialOrder[i]
          : i;

        return val === correctArray[originalIdx];
      });
  } else if (q.type === "fillblank") {
    const userAnswers = Array.isArray(rawAnswer) ? rawAnswer : [];
    const correctAnswers = Array.isArray(q.options) ? q.options : [];

    isCorrect =
      userAnswers.length === correctAnswers.length &&
      correctAnswers.every((correct, i) => {
        if (
          userAnswers[i] === undefined ||
          userAnswers[i] === null ||
          !correct ||
          typeof correct.text !== "string"
        ) {
          return false;
        }

        return (
          stripHtml(userAnswers[i]).toLowerCase() ===
          stripHtml(correct.text).toLowerCase()
        );
      });
  }

  return {
    isCorrect,
    points: isCorrect ? questionScore : 0,
  };
};

export default function TracNghiem_DauTruong() {
  const cachedCfg = useMemo(() => readCachedToolConfig(), []);

  const initialSec =
    Number(cachedCfg?.duration) > 0 ? Number(cachedCfg.duration) : 30;

  // ================= ROUTER =================
  const location = useLocation();
  const navigate = useNavigate();
  const locationState = location.state || {};

  // ================= CONFIG =================
  const { config, username: contextUsername } = useContext(ConfigContext);

  // Username lấy trực tiếp từ tài khoản đăng nhập trong ConfigContext
  const username = String(contextUsername || "").trim().toLowerCase();

  const [configData, setConfigData] = useState(null);
  const [configOpen, setConfigOpen] = useState(false);

  const [duration, setDuration] = useState(initialSec);

  const [questionLimit, setQuestionLimit] = useState(
    cachedCfg?.questionLimit !== undefined ? cachedCfg.questionLimit : "all"
  );

  const [pointsPerQuestion, setPointsPerQuestion] = useState(
    Number(cachedCfg?.pointsPerQuestion) > 0
      ? Number(cachedCfg.pointsPerQuestion)
      : 20
  );

  const [playMode, setPlayMode] = useState("practice");

  // ================= STUDENT =================
  const [studentId] = useState(locationState.studentId || "");
  const [fullname] = useState(locationState.fullname || "");
  const [lop] = useState(locationState.lop || "");
  const [selectedWeek] = useState(
    locationState.selectedWeek ||
    locationState.week ||
    locationState.tuan ||
    ""
  );
  const [mon] = useState(locationState.mon || "Tin học");

  // Chống lưu trùng kết quả
  const hasSavedGameResultRef = useRef(false);

  const studentInfo = {
    id: studentId,
    name: fullname,
    className: lop,
    selectedWeek,
    mon,
  };

  const studentClass = studentInfo.className;
  const studentName = studentInfo.name;

  // ================= QUIZ STATE =================
  const [rawQuizData, setRawQuizData] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const answersRef = useRef({});

  const [submitted, setSubmitted] = useState(false);
  const [started, setStarted] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [quizClass, setQuizClass] = useState("");
  const [score, setScore] = useState(0);

  const [checkedQuestions, setCheckedQuestions] = useState({});

  // ================= RESULT STATE =================
  const [studentResult, setStudentResult] = useState(null);
  const [choXemDapAn, setChoXemDapAn] = useState(false);

  // ================= QUESTION INFO =================
  const [lessonName, setLessonName] = useState("");
  const [hocKi, setHocKi] = useState("");
  const [monHoc, setMonHoc] = useState("Tin học");

  // ================= TIMER MỖI CÂU (DURATION) =================
  const [questionTimeLeft, setQuestionTimeLeft] = useState(initialSec);

  const startTimeRef = useRef(null);
  const startTime = startTimeRef.current;

  // ================= PHÁO GIẤY REF =================
  const confettiIntervalRef = useRef(null);

  // ================= LOADING =================
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(0);
  const [saving, setSaving] = useState(false);

  // ================= DIALOG STATE =================
  const [openAlertDialog, setOpenAlertDialog] = useState(false);
  const [unansweredQuestions, setUnansweredQuestions] = useState([]);
  const [openExitConfirm, setOpenExitConfirm] = useState(false);
  const [zoomImage, setZoomImage] = useState(null);

  // ================= SNACKBAR =================
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "info",
  });

  const handleCloseSnackbar = (event, reason) => {
    if (reason === "clickaway") return;

    setSnackbar((prev) => ({ ...prev, open: false }));
  };

  const capitalizeName = (name = "") =>
    name
      .toLowerCase()
      .split(" ")
      .filter((word) => word.trim() !== "")
      .map((word) => word[0].toUpperCase() + word.slice(1))
      .join(" ");

  const formatTime = (sec = 0) => {
    const safe = Math.max(0, Math.floor(Number(sec) || 0));
    const mins = Math.floor(safe / 60);
    const rem = safe % 60;

    return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  };

  // =========================================
  // PHÁO GIẤY CHÚC MỪNG
  // =========================================
  const clearConfettiTimer = useCallback(() => {
    if (confettiIntervalRef.current) {
      clearInterval(confettiIntervalRef.current);
      confettiIntervalRef.current = null;
    }
  }, []);

  const launchCelebration = useCallback(() => {
    const durationMs = 3000;
    const animationEnd = Date.now() + durationMs;

    const defaults = {
      startVelocity: 35,
      spread: 360,
      ticks: 60,
      zIndex: 9999,
    };

    const randomInRange = (min, max) =>
      Math.random() * (max - min) + min;

    if (confettiIntervalRef.current) {
      clearInterval(confettiIntervalRef.current);
      confettiIntervalRef.current = null;
    }

    confetti({
      particleCount: 120,
      spread: 100,
      origin: { y: 0.6 },
      zIndex: 9999,
    });

    confettiIntervalRef.current = setInterval(() => {
      const timeLeft = animationEnd - Date.now();

      if (timeLeft <= 0) {
        clearInterval(confettiIntervalRef.current);
        confettiIntervalRef.current = null;
        return;
      }

      const particleCount = 50 * (timeLeft / durationMs);

      confetti({
        ...defaults,
        particleCount,
        origin: {
          x: randomInRange(0.1, 0.3),
          y: Math.random() - 0.2,
        },
      });

      confetti({
        ...defaults,
        particleCount,
        origin: {
          x: randomInRange(0.7, 0.9),
          y: Math.random() - 0.2,
        },
      });
    }, 250);
  }, []);

  useEffect(() => {
    return () => {
      clearConfettiTimer();
    };
  }, [clearConfettiTimer]);

  useEffect(() => {
    if (!studentInfo.id || !studentInfo.name || !studentClass) {
      navigate("/hoc-sinh", { replace: true });
    }
  }, [studentInfo.id, studentInfo.name, studentClass, navigate]);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  function mapHocKyToDocKey() {
    return "DAU_TRUONG_KIEN_THUC";
  }

  const getQuestionMax = (q) => {
    if (typeof pointsPerQuestion === "number" && pointsPerQuestion > 0) {
      return pointsPerQuestion;
    }

    if (typeof q.scoreTotal === "number") return q.scoreTotal;

    return typeof q.score === "number" ? q.score : 20;
  };
 
  // ================= LƯU KẾT QUẢ ĐẤU TRƯỜNG =================
  
  const saveDauTruongResult = async (finalScoreValue = 0) => {
    if (hasSavedGameResultRef.current) return;

    // Chỉ lưu khi chơi ở chế độ đánh giá
   if (
    !studentId ||
    !studentClass ||
    !selectedWeek ||
    !activeQuestions.length
  ) {
    console.error("Thiếu thông tin lưu kết quả:", {
      studentId,
      studentClass,
      selectedWeek,
      questionCount: activeQuestions.length,
      playMode,
    });
    return;
  }

    if (!username) {
      setSnackbar({
        open: true,
        message: "Không xác định được tài khoản đăng nhập!",
        severity: "error",
      });
      return;
    }

    // Kiểm tra tuần học
    const weekMatch = String(selectedWeek).match(/\d+/);
    const weekNumber = Number(weekMatch?.[0]);

    if (!Number.isInteger(weekNumber) || weekNumber <= 0) {
      setSnackbar({
        open: true,
        message: "Không xác định được tuần học!",
        severity: "error",
      });
      return;
    }

    // Khóa tránh lưu trùng
    hasSavedGameResultRef.current = true;
    setSaving(true);

    // 2. Chỉ khóa lưu sau khi tuần học hợp lệ
    hasSavedGameResultRef.current = true;
    setSaving(true);

    try {
      // =========================================
      // 1. XÁC ĐỊNH NĂM HỌC
      // =========================================

      const namHoc = String(
        config?.namHoc ||
        configData?.namHoc ||
        "2026-2027"
      ).replace(/_/g, "-");

      const namHocKey = namHoc.replace(/-/g, "_");

      // =========================================
      // 2. XÁC ĐỊNH LỚP VÀ MÔN HỌC
      // =========================================

      const classKey = String(studentClass)
        .trim()
        .replace(/\./g, "_");

      const subjectName = monHoc || mon || "Tin học";

      const subjectKey =
        subjectName === "Công nghệ"
          ? "CongNghe"
          : "TinHoc";

      // =========================================
      // 3. TÍNH ĐIỂM
      // =========================================

      const maxScore = activeQuestions.reduce(
        (sum, q) => sum + getQuestionMax(q),
        0
      );

      const phanTram =
        maxScore > 0
          ? Math.round((finalScoreValue / maxScore) * 100)
          : 0;

      const diem10 =
        Math.ceil((phanTram / 10) * 2 - 0.5) / 2;

      const resultText =
        phanTram >= 75
          ? "Hoàn thành tốt"
          : phanTram >= 50
            ? "Hoàn thành"
            : "Chưa hoàn thành";

      // =========================================
      // 4. ĐẾM SỐ CÂU ĐÚNG
      // =========================================

      const latestAnswers = answersRef.current || {};

      const correctCount = activeQuestions.reduce((count, q) => {
        const rawAnswer =
          q.type === "fillblank"
            ? q.filled ?? latestAnswers[q.id]
            : latestAnswers[q.id];

        const result = checkSingleQuestion(
          q,
          rawAnswer,
          pointsPerQuestion
        );

        return count + (result.isCorrect ? 1 : 0);
      }, 0);

      // =========================================
      // 5. TÍNH THỜI GIAN
      // =========================================

      const start = startTimeRef.current;

      const durationSec = start
        ? Math.floor((Date.now() - start) / 1000)
        : 0;

      const thoiGianLamBai = formatTime(durationSec);
      const ngayLam = new Date().toLocaleDateString("vi-VN");

      // =========================================
      // 6. ĐƯỜNG DẪN FIRESTORE
      //
      // USERS/{username}/
      // DATA_{namHocKey}/
      // DAU_TRUONG_TRI_THUC/
      // LOP/{classKey}/
      // HOCSINH/{studentId}
      // =========================================

      const hsRef = doc(
        db,
        "USERS",
        username,
        `DATA_${namHocKey}`,
        "DAU_TRUONG_TRI_THUC",
        "LOP",
        classKey,
        "HOCSINH",
        String(studentId)
      );

      // =========================================
      // 7. THÔNG TIN HỌC SINH Ở CẤP GỐC
      // =========================================

      const studentBaseData = {
        hoVaTen: capitalizeName(studentName),
        lop: studentClass,
        mon: subjectName,
      };

      // =========================================
      // 8. KẾT QUẢ ĐẤU TRƯỜNG THEO TUẦN
      // =========================================

      const weekData = {
        diem: diem10,
        ngayLam,
        thoiGianLamBai,
      };

      // =========================================
      // 9. DỮ LIỆU THEO MÔN HỌC
      // =========================================

      const activityData = {
        dauTruong: {
          [`tuan_${weekNumber}`]: weekData,
        },
      };

      // =========================================
      // 10. LƯU FIRESTORE
      // =========================================

      await setDoc(
        hsRef,
        {
          ...studentBaseData,
          [subjectKey]: activityData,
        },
        { merge: true }
      );

      setSnackbar({
        open: true,
        message: "Đã lưu kết quả thành công!",
        severity: "success",
      });

    } catch (error) {
      console.error(
        "Lỗi lưu kết quả Đấu trường tri thức:",
        error
      );

      // Cho phép lưu lại nếu gặp lỗi
      hasSavedGameResultRef.current = false;

      setSnackbar({
        open: true,
        message:
          error.message || "Không lưu được kết quả Đấu trường!",
        severity: "error",
      });

    } finally {
      setSaving(false);
    }
  };



  // ================= TÍNH ĐIỂM BÀI LÀM =================
  const calculateAttemptScore = () => {
    const latestAnswers = answersRef.current || {};

    return activeQuestions.reduce((total, q) => {
      if (!q) return total;

      const rawAnswer =
        q.type === "fillblank"
          ? q.filled ?? latestAnswers[q.id]
          : latestAnswers[q.id];

      // Xác định câu đã trả lời hay chưa
      let hasAnswered = false;

      if (Array.isArray(rawAnswer)) {
        hasAnswered =
          rawAnswer.length > 0 &&
          rawAnswer.some(
            (item) => item !== undefined && item !== null && item !== ""
          );
      } else if (typeof rawAnswer === "number") {
        hasAnswered = Number.isFinite(rawAnswer);
      } else if (typeof rawAnswer === "string") {
        hasAnswered = rawAnswer.trim() !== "";
      } else {
        hasAnswered = rawAnswer !== undefined && rawAnswer !== null;
      }

      // Câu chưa trả lời không được tính điểm
      if (!hasAnswered) return total;

      const result = checkSingleQuestion(
        q,
        rawAnswer,
        pointsPerQuestion
      );

      return total + (Number(result.points) || 0);
    }, 0);
  };

  const normalizeValue = (val) => {
    if (typeof val === "object" && val !== null) {
      if (val.image) return String(val.image).trim();
      if (val.text) return stripHtml(val.text);
    }

    if (typeof val === "string") return stripHtml(val);

    return String(val ?? "").trim();
  };

  const formatCorrectAnswerText = (q) => {
    if (!q) return "";

    const opts = q.shuffledOptions || q.options || [];
    const labels = ["A", "B", "C", "D", "E", "F"];

    const getOptionDisplay = (idx) => {
      const opt = opts[Number(idx)];
      const text = stripHtml(opt);
      const prefix = labels[Number(idx)] ? `${labels[Number(idx)]}. ` : "";

      return text ? `${prefix}${text}` : labels[Number(idx)] || String(idx);
    };

    if (q.type === "multiple" || q.type === "image") {
      const arr = Array.isArray(q.correct) ? q.correct : [q.correct];

      return arr
        .filter((x) => x !== undefined && x !== null)
        .map((idx) => getOptionDisplay(idx))
        .join(", ");
    }

    if (q.type === "single" || (!q.type && typeof q.correct === "number")) {
      return getOptionDisplay(q.correct);
    }

    if (q.type === "sort" && Array.isArray(q.correctTexts)) {
      return q.correctTexts.map((t) => stripHtml(t)).join(" → ");
    }

    if (Array.isArray(q.correct)) {
      return q.correct.map((c) => stripHtml(c)).join(", ");
    }

    return stripHtml(q.correct);
  };

  const activeQuestions = useMemo(() => {
    if (
      questionLimit === "all" ||
      questionLimit === "" ||
      questionLimit == null
    ) {
      return questions;
    }

    const limit = Math.max(1, Math.floor(Number(questionLimit) || 1));

    return questions.slice(0, limit);
  }, [questions, questionLimit]);

  // ================= KHÓA NỘP BÀI =================
  const autoSubmitRef = useRef(null);

  // Ngăn nộp bài thủ công và tự động chạy đồng thời
  const isSubmittingRef = useRef(false);

  // ================= NỘP BÀI =================
  const handleSubmit = () => {
    if (isSubmittingRef.current || saving || submitted) return;

    isSubmittingRef.current = true;

    // Dừng đồng hồ
    setStarted(false);

    // Đồng bộ đáp án mới nhất
    answersRef.current = answers;

    // Tính điểm toàn bài
    const totalScore = calculateAttemptScore();

    setScore(totalScore);

    // Hiển thị kết quả ngay lập tức
    setSubmitted(true);

    // Hiệu ứng chúc mừng nếu có câu trả lời đúng
    if (totalScore > 0) {
      launchCelebration();
    }

    // Lưu Firestore ngầm, không chờ lưu xong
    void saveDauTruongResult(totalScore);
  };

  // ================= TỰ ĐỘNG NỘP BÀI KHI HẾT GIỜ =================
  const autoSubmit = useCallback(() => {
    if (isSubmittingRef.current || submitted) return;

    isSubmittingRef.current = true;

    // Dừng đồng hồ
    setStarted(false);

    // Tính điểm cả bài, câu chưa trả lời được 0 điểm
    const totalScore = calculateAttemptScore();

    setScore(totalScore);

    // Hiển thị kết quả ngay
    setSubmitted(true);

    // Hiệu ứng chúc mừng
    if (totalScore > 0) {
      launchCelebration();
    }

    // Lưu kết quả trong nền
    void saveDauTruongResult(totalScore);
  }, [
    submitted,
    activeQuestions,
    pointsPerQuestion,
    launchCelebration,
    saveDauTruongResult,
  ]);

  useEffect(() => {
    autoSubmitRef.current = autoSubmit;
  }, [autoSubmit]);

  // ================= CẬP NHẬT CẤU HÌNH TỨC THÌ =================
  const handleSetDurationFast = (val) => {
    const next = Math.max(1, Number(val) || duration);

    setDuration(next);
    setQuestionTimeLeft(next);

    writeCachedToolConfig({
      ...readCachedToolConfig(),
      duration: next,
    });
  };

  const handleSetPointsFast = (val) => {
    const next = Math.max(1, Number(val) || 20);

    setPointsPerQuestion(next);

    writeCachedToolConfig({
      ...readCachedToolConfig(),
      pointsPerQuestion: next,
    });
  };

  const handleSetLimitFast = (val) => {
    const next =
      val === "all" || val === "" || val == null
        ? "all"
        : Math.max(1, Math.floor(Number(val) || 1));

    setQuestionLimit(next);

    writeCachedToolConfig({
      ...readCachedToolConfig(),
      questionLimit: next,
    });
  };

  // ================= LOAD SONG SONG =================
  
  useEffect(() => {
    let cancelled = false;

    const fetchQuestions = async () => {
      try {
        setLoading(true);
        setProgress(10);

        if (!username) {
          throw new Error("Không xác định được tài khoản đăng nhập!");
        }

        const className = String(studentInfo.className || "").trim();
        const classNumber = className.match(/\d+/)?.[0];

        if (!classNumber) {
          throw new Error(`Không xác định được lớp: ${className}`);
        }

        const classLabel = `Lớp ${classNumber}`;
        const week = studentInfo.selectedWeek;

        if (!week) {
          throw new Error("Không xác định được tuần học!");
        }

        const subject = mon || "Tin học";

        // Giữ nguyên mã tài liệu đề
        const docId = `quiz_${classLabel}_${subject}_${week}`;

        // Đọc CONFIG và cấu hình Đấu trường
        const [configSnap, arenaToolSnap] = await Promise.all([
          getDoc(doc(db, "USERS", username, "CONFIG", "config")),
          getDoc(doc(db, "USERS", username, "TOOLS", "DAU_TRUONG")),
        ]);

        if (cancelled) return;

        setProgress(35);

        // ================= CONFIG CHUNG =================
        const configDataFirestore = configSnap.exists()
          ? configSnap.data() || {}
          : {};

        setConfigData(configDataFirestore);

        setChoXemDapAn(
          configDataFirestore.choXemDapAn ?? false
        );

        // Collection đề lấy từ cấu hình quản trị
        const collectionName = String(
          configDataFirestore.collection || "DAUTRUONG"
        ).trim();

        if (!collectionName) {
          throw new Error("Không xác định được collection chứa đề!");
        }

        // ================= TẢI ĐỀ =================
        const docSnap = await getDoc(
          doc(
            db,
            "USERS",
            username,
            collectionName,
            docId
          )
        );

        if (cancelled) return;

        setProgress(55);

        // ================= CẤU HÌNH ĐẤU TRƯỜNG =================
        if (arenaToolSnap.exists()) {
          const toolArenaData = arenaToolSnap.data() || {};

          const resolvedDuration =
            Number(toolArenaData.duration) > 0
              ? Number(toolArenaData.duration)
              : initialSec;

          const resolvedPoints =
            Number(toolArenaData.pointsPerQuestion) > 0
              ? Number(toolArenaData.pointsPerQuestion)
              : 20;

          const rawLimit = toolArenaData.questionLimit;

          const resolvedLimit =
            rawLimit === "all" || rawLimit === "" || rawLimit == null
              ? "all"
              : Math.max(1, Math.floor(Number(rawLimit) || 1));

          // Lấy chế độ chơi trực tiếp từ TOOLS/DAU_TRUONG
          setPlayMode(toolArenaData.playMode || "practice");

          setDuration(resolvedDuration);
          setQuestionTimeLeft(resolvedDuration);
          setPointsPerQuestion(resolvedPoints);
          setQuestionLimit(resolvedLimit);

          writeCachedToolConfig({
            duration: resolvedDuration,
            pointsPerQuestion: resolvedPoints,
            questionLimit: resolvedLimit,
          });
        }

        // ================= KIỂM TRA ĐỀ =================
        if (!docSnap.exists()) {
          throw new Error(
            `Không tìm thấy đề: ${collectionName}/${docId}`
          );
        }

        const data = docSnap.data();

        setRawQuizData(data);
        setQuizClass(data.lop || data.class || classLabel);
        setHocKi(data.hocKy || data.semester || "");
        setMonHoc(data.mon || data.subject || subject);

        setLessonName(
          stripHtml(data.lessonName || data.tenBai) ||
            "Thử thách kiến thức"
        );

        window.currentHocKi = data.hocKy || data.semester || "";
        window.currentMonHoc = data.mon || data.subject || subject;

        // ================= XỬ LÝ CÂU HỎI =================
        processQuestions({
          data,
          buildRuntimeQuestions,
          setQuestions,
          setStarted: () => {},
          setProgress,
          setAnswers,
        });

      } catch (err) {
        if (cancelled) return;

        console.error(
          "Lỗi khi tải đề Đấu trường kiến thức:",
          err
        );

        setQuestions([]);

        setSnackbar({
          open: true,
          message: err.message?.startsWith("Không tìm thấy đề:")
            ? `❌ Lỗi không tìm thấy đề: Đấu trường tri thức - ${mon || "Tin học"} - Tuần ${selectedWeek || 1}`
            : err.message || "Không thể tải câu hỏi!",
          severity: "error",
        });

      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchQuestions();

    return () => {
      cancelled = true;
    };
  }, []);


  // ================= BẮT ĐẦU THỬ THÁCH =================
  const handleStartQuiz = () => {
    if (!activeQuestions.length) return;

    const sec = Math.max(1, Number(duration) || 30);

    startTimeRef.current = Date.now();

    setQuestionTimeLeft(sec);
    setCurrentIndex(0);
    setStarted(true);
  };

  // ================= LÀM LẠI THỬ THÁCH =================
  const handleReplay = () => {
    // Mở khóa để có thể nộp bài ở lượt chơi mới
    isSubmittingRef.current = false;
    hasSavedGameResultRef.current = false;

    const sec = Math.max(1, Number(duration) || 30);

    clearConfettiTimer();

    startTimeRef.current = null;

    answersRef.current = {};

    setAnswers({});
    setCheckedQuestions({});
    setStudentResult(null);
    setScore(0);
    setCurrentIndex(0);
    setSubmitted(false);
    setStarted(false);
    setSaving(false);
    setQuestionTimeLeft(sec);

    if (rawQuizData) {
      processQuestions({
        data: rawQuizData,
        buildRuntimeQuestions,
        setQuestions,
        setStarted: () => {},
        setProgress,
        setAnswers,
      });
    }
  };

  const rawCurrentQuestion = activeQuestions[currentIndex] || null;

  const currentQuestion = useMemo(
    () => cleanQuestionHtml(rawCurrentQuestion),
    [rawCurrentQuestion]
  );

  const isEmptyQuestion = currentQuestion?.question === "";

  const totalQuestions = activeQuestions.length;

  const currentCheckState = currentQuestion
    ? checkedQuestions[currentQuestion.id]
    : null;

  const isCurrentChecked = Boolean(currentCheckState?.checked);

  const isLastQuestion =
    totalQuestions > 0 && currentIndex === totalQuestions - 1;

  // ================= KIỂM TRA ĐÁP ÁN TỪNG CÂU =================
  const evaluateQuestion = useCallback(
    (q) => {
      if (!q) return { isCorrect: false, points: 0 };

      const qId = q.id;

      const rawAnswer =
        q.type === "fillblank"
          ? q.filled ?? answersRef.current[qId]
          : answersRef.current[qId];

      const { isCorrect, points } = checkSingleQuestion(
        q,
        rawAnswer,
        pointsPerQuestion
      );

      setCheckedQuestions((prev) => {
        const prevPoints = prev[qId]?.points ?? 0;

        if (points !== prevPoints) {
          setScore((s) => Math.max(0, s - prevPoints + points));
        }

        return {
          ...prev,
          [qId]: {
            checked: true,
            isCorrect,
            points,
          },
        };
      });

      return { isCorrect, points };
    },
    [pointsPerQuestion]
  );

  const handleCheckCurrentAnswer = () => {
    if (!currentQuestion || submitted) return;

    evaluateQuestion(currentQuestion);
  };

  // Reset thời gian mỗi câu khi chuyển câu hoặc đổi duration
  useEffect(() => {
    if (!started || submitted || loading || totalQuestions <= 0) return;

    setQuestionTimeLeft(Math.max(1, Number(duration) || 30));
  }, [currentIndex, duration, started, submitted, loading, totalQuestions]);

  // Đếm lùi thời gian mỗi câu
  useEffect(() => {
    if (
      !started ||
      submitted ||
      loading ||
      totalQuestions <= 0 ||
      !currentQuestion
    ) {
      return;
    }

    if (questionTimeLeft <= 0) {
      evaluateQuestion(currentQuestion);

      if (currentIndex < totalQuestions - 1) {
        setQuestionTimeLeft(Math.max(1, Number(duration) || 30));

        setCurrentIndex((prev) => prev + 1);
      } else {
        autoSubmitRef.current?.();
      }

      return;
    }

    const timerId = setInterval(() => {
      setQuestionTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(timerId);
  }, [
    started,
    submitted,
    loading,
    totalQuestions,
    currentQuestion,
    currentIndex,
    questionTimeLeft,
    evaluateQuestion,
  ]);

  const handleMatchSelect = (questionId, leftIndex, rightIndex) => {
    setAnswers((prev) => {
      const prevAns = prev[questionId] ?? [];
      const newAns = [...prevAns];

      newAns[leftIndex] = rightIndex;

      return { ...prev, [questionId]: newAns };
    });
  };

  const handleNext = () => {
    if (!isCurrentChecked) return;

    if (currentIndex < activeQuestions.length - 1) {
      setQuestionTimeLeft(Math.max(1, Number(duration) || 30));

      setCurrentIndex((prev) => prev + 1);
    }
  };

  function reorder(list, startIndex, endIndex) {
    const result = Array.from(list);
    const [removed] = result.splice(startIndex, 1);

    result.splice(endIndex, 0, removed);

    return result;
  }

  const handleSingleSelect = (questionId, optionIndex) => {
    const idx = Number(optionIndex);

    setAnswers((prev) => ({ ...prev, [questionId]: idx }));
  };

  const handleMultipleSelect = (questionId, optionIndex, checked) => {
    const idx = Number(optionIndex);

    setAnswers((prev) => {
      const current = Array.isArray(prev[questionId]) ? prev[questionId] : [];

      const next = checked
        ? Array.from(new Set([...current, idx]))
        : current.filter((x) => x !== idx);

      return { ...prev, [questionId]: next };
    });
  };

  const handleDragEnd = (result) => {
    const { source, destination, draggableId } = result;

    if (!destination || submitted || !started) return;

    const question = activeQuestions[currentIndex];

    if (!question) return;

    const options = question.shuffledOptions || question.options || [];

    const getWord = (item) =>
      typeof item === "string"
        ? stripHtml(item)
        : stripHtml(item?.text || "");

    setQuestions((prev) => {
      const updated = [...prev];

      const targetIdx = updated.findIndex(
        (item) => item.id === question.id
      );

      if (targetIdx === -1) return prev;

      const q = { ...updated[targetIdx] };
      const filled = [...(q.filled || [])];

      if (
        source.droppableId === "words" &&
        destination.droppableId.startsWith("blank-")
      ) {
        const wordIndex = Number(draggableId.replace("word-", ""));
        const blankIndex = Number(
          destination.droppableId.replace("blank-", "")
        );

        const word = options[wordIndex];
        const text = getWord(word);

        if (!text) return prev;

        if (
          filled.some(
            (item, index) => index !== blankIndex && item === text
          )
        ) {
          return prev;
        }

        filled[blankIndex] = text;
      }

      if (
        source.droppableId.startsWith("blank-") &&
        destination.droppableId === "words"
      ) {
        const blankIndex = Number(
          source.droppableId.replace("blank-", "")
        );

        filled[blankIndex] = "";
      }

      q.filled = filled;
      updated[targetIdx] = q;

      setAnswers((prevAns) => ({
        ...prevAns,
        [q.id]: filled,
      }));

      return updated;
    });
  };

  const ratio = currentQuestion?.columnRatio || {
    left: 1,
    right: 1,
  };

  const handleExit = () => {
    window.close();

    setTimeout(() => {
      if (!window.closed) {
        navigate(-1);
      }
    }, 100);
  };

  const progressPercent =
    totalQuestions > 0
      ? Math.round(
          ((currentIndex + (isCurrentChecked ? 1 : 0.17)) /
            totalQuestions) *
            100
        )
      : 0;

  const clampedProgress = Math.min(100, Math.max(0, progressPercent));

  const bonusPerQuestion = pointsPerQuestion;
  const maxPossibleScore = totalQuestions * pointsPerQuestion;

  const displayTimeValue = started
    ? `${questionTimeLeft}s`
    : `${duration}s`;

  const correctCount = activeQuestions.reduce((count, q) => {
    const rawAnswer =
      q.type === "fillblank" ? q.filled ?? answers[q.id] : answers[q.id];

    return (
      count +
      (checkSingleQuestion(q, rawAnswer, pointsPerQuestion).isCorrect ? 1 : 0)
    );
  }, 0);

  const wrongCount = Math.max(0, totalQuestions - correctCount);

  const finalScore = activeQuestions.reduce((sum, q) => {
    const rawAnswer =
      q.type === "fillblank" ? q.filled ?? answers[q.id] : answers[q.id];

    return (
      sum +
      checkSingleQuestion(q, rawAnswer, pointsPerQuestion).points
    );
  }, 0);

  const correctRate =
    totalQuestions > 0
      ? Math.round((correctCount / totalQuestions) * 100)
      : 0;


  return (
  <Box
    id="quiz-container"
    sx={{
      minHeight: "100vh",
      background:
        "linear-gradient(180deg, #e3f2fd 0%, #eef2ff 55%, #f8fafc 100%)",
      py: { xs: 1.5, sm: 3 },
      px: { xs: 1, sm: 2.5 },
      display: "flex",
      justifyContent: "center",
      alignItems: "flex-start",
      "@keyframes cupBounce": {
        "0%, 100%": {
          transform: "translateY(0) scale(1)",
        },
        "50%": {
          transform: "translateY(-6px) scale(1.07)",
        },
      },
      "@keyframes starPop": {
        "0%, 100%": {
          transform: "scale(0.8) rotate(0deg)",
          opacity: 0.6,
        },
        "50%": {
          transform: "scale(1.25) rotate(25deg)",
          opacity: 1,
        },
      },
    }}
  >
    <Paper
      elevation={4}
      sx={{
        width: "100%",
        maxWidth: 1040,
        borderRadius: 3,
        overflow: "hidden",
        bgcolor: "#f4f6fb",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* TOP BLUE HEADER */}
      <Box
        sx={{
          px: { xs: 2, sm: 3 },
          py: 1.5,
          background: "linear-gradient(90deg, #1565c0 0%, #1976d2 100%)",
          color: "#fff",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Box
            sx={{
              width: 40,
              height: 40,
              borderRadius: 2,
              bgcolor: "rgba(255,255,255,0.16)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <EmojiEventsIcon sx={{ color: "#ffd54f", fontSize: 24 }} />
          </Box>

          <Box>
            <Typography
              sx={{
                fontWeight: 800,
                fontSize: { xs: 15, sm: 18 },
                letterSpacing: 0.4,
                lineHeight: 1.2,
              }}
            >
              ĐẤU TRƯỜNG KIẾN THỨC
            </Typography>

            <Typography
              sx={{
                fontSize: { xs: 12, sm: 13 },
                opacity: 0.92,
                mt: 0.2,
              }}
            >
              {studentInfo.className || quizClass || "Lớp"} · Tuần{" "}
              {selectedWeek} · {lessonName || "Thử thách kiến thức"}
            </Typography>
          </Box>
        </Stack>

        <Stack direction="row" spacing={1} alignItems="center">
          <Chip
            icon={<SettingsRoundedIcon />}
            label="Cấu hình"
            size="small"
            onClick={() => setConfigOpen(true)}
            sx={{
              color: "#fff",
              bgcolor: "rgba(255,255,255,.13)",
              border: "1px solid rgba(255,255,255,.2)",
              fontWeight: 700,
              cursor: "pointer",
              "& .MuiChip-icon": {
                color: "#bfdbfe",
              },
              "&:hover": {
                bgcolor: "rgba(255,255,255,.22)",
              },
            }}
          />

          <IconButton
            onClick={handleExit}
            size="small"
            aria-label="Đóng"
            sx={{
              color: "#fff",
              bgcolor: "rgba(255,255,255,0.12)",
              "&:hover": {
                bgcolor: "rgba(255,255,255,0.24)",
              },
            }}
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        </Stack>
      </Box>

      {/* BODY */}
      <Box sx={{ p: { xs: 2, sm: 3 }, flex: 1 }}>
        <QuizLoading loading={loading} progress={progress} />

        {/* 1. MÀN HÌNH CHỜ */}
        {!loading && !started && !submitted && (
          <Stack spacing={1.5}>
            <Box
              sx={{
                p: { xs: 1.5, sm: 2 },
                borderRadius: 2.5,
                background:
                  "linear-gradient(120deg, #283593 0%, #3949ab 48%, #1e88e5 100%)",
                color: "#fff",
                position: "relative",
                overflow: "hidden",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 1.5,
              }}
            >
              <Box sx={{ maxWidth: 560, zIndex: 1 }}>
                <Box
                  sx={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 0.5,
                    px: 1.1,
                    py: 0.3,
                    borderRadius: 99,
                    bgcolor: "rgba(255,255,255,0.18)",
                    fontSize: 10,
                    fontWeight: 700,
                    letterSpacing: 0.5,
                    mb: 0.75,
                  }}
                >
                  <AutoAwesomeIcon
                    sx={{ fontSize: 12, color: "#ffe082" }}
                  />
                  SÂN CHƠI TRI THỨC
                </Box>

                <Typography
                  sx={{
                    fontWeight: 900,
                    fontSize: { xs: 19, sm: 24 },
                    lineHeight: 1.15,
                    mb: 0.5,
                  }}
                >
                  BẠN ĐÃ SẴN SÀNG?
                </Typography>

                <Typography
                  sx={{
                    fontSize: { xs: 12, sm: 13 },
                    opacity: 0.92,
                    maxWidth: 480,
                    lineHeight: 1.4,
                  }}
                >
                  Vượt qua thử thách, khám phá kiến thức và chinh phục những
                  điểm số thật ấn tượng!
                </Typography>
              </Box>

              {/* CÚP */}
              <Box
                sx={{
                  position: "relative",
                  display: { xs: "none", sm: "flex" },
                  width: 76,
                  height: 76,
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <StarRoundedIcon
                  sx={{
                    position: "absolute",
                    top: 0,
                    left: 2,
                    fontSize: 13,
                    color: "#ffe082",
                    animation: "starPop 1.5s ease-in-out infinite",
                  }}
                />

                <StarRoundedIcon
                  sx={{
                    position: "absolute",
                    top: 2,
                    right: 2,
                    fontSize: 12,
                    color: "#7dd3fc",
                    animation: "starPop 1.7s ease-in-out 0.35s infinite",
                  }}
                />

                <StarRoundedIcon
                  sx={{
                    position: "absolute",
                    bottom: 4,
                    right: 0,
                    fontSize: 11,
                    color: "#fde047",
                    animation: "starPop 1.4s ease-in-out 0.7s infinite",
                  }}
                />

                <Box
                  sx={{
                    width: 58,
                    height: 58,
                    borderRadius: "50%",
                    bgcolor: "rgba(255,255,255,0.15)",
                    border: "2px solid rgba(255,213,79,0.65)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    boxShadow: "0 6px 16px rgba(15, 23, 42, 0.2)",
                    animation: "cupBounce 2s ease-in-out infinite",
                  }}
                >
                  <EmojiEventsIcon
                    sx={{ fontSize: 32, color: "#ffd54f" }}
                  />
                </Box>
              </Box>
            </Box>

            {/* 3 STAT CARDS */}
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: {
                  xs: "1fr",
                  sm: "repeat(3, 1fr)",
                },
                gap: 1.25,
              }}
            >
              <Paper
                elevation={0}
                sx={{
                  py: 1.25,
                  px: 1.5,
                  borderRadius: 2,
                  bgcolor: "#fff",
                  border: "1px solid #e2e8f0",
                  textAlign: "center",
                }}
              >
                <HelpOutlineIcon
                  sx={{ color: "#1976d2", fontSize: 19, mb: 0.25 }}
                />

                <Typography
                  sx={{
                    fontWeight: 800,
                    fontSize: 19,
                    color: "#1565c0",
                    lineHeight: 1.15,
                  }}
                >
                  {totalQuestions}
                </Typography>

                <Typography
                  sx={{
                    fontSize: 10,
                    fontWeight: 700,
                    color: "#64748b",
                    mt: 0.2,
                  }}
                >
                  SỐ CÂU HỎI
                </Typography>

                <Typography
                  sx={{
                    fontSize: 10,
                    color: "#94a3b8",
                    lineHeight: 1.2,
                  }}
                >
                  câu
                </Typography>
              </Paper>

              <Paper
                elevation={0}
                sx={{
                  py: 1.25,
                  px: 1.5,
                  borderRadius: 2,
                  bgcolor: "#fff",
                  border: "1px solid #e2e8f0",
                  textAlign: "center",
                }}
              >
                <TimerIcon
                  sx={{ color: "#ed6c02", fontSize: 19, mb: 0.25 }}
                />

                <Typography
                  sx={{
                    fontWeight: 800,
                    fontSize: 19,
                    color: "#e65100",
                    lineHeight: 1.15,
                  }}
                >
                  {duration}
                </Typography>

                <Typography
                  sx={{
                    fontSize: 10,
                    fontWeight: 700,
                    color: "#64748b",
                    mt: 0.2,
                  }}
                >
                  THỜI GIAN
                </Typography>

                <Typography
                  sx={{
                    fontSize: 10,
                    color: "#94a3b8",
                    lineHeight: 1.2,
                  }}
                >
                  giây/câu
                </Typography>
              </Paper>

              <Paper
                elevation={0}
                sx={{
                  py: 1.25,
                  px: 1.5,
                  borderRadius: 2,
                  bgcolor: "#fff",
                  border: "1px solid #e2e8f0",
                  textAlign: "center",
                }}
              >
                <EmojiEventsIcon
                  sx={{ color: "#2e7d32", fontSize: 19, mb: 0.25 }}
                />

                <Typography
                  sx={{
                    fontWeight: 800,
                    fontSize: 19,
                    color: "#2e7d32",
                    lineHeight: 1.15,
                  }}
                >
                  +{bonusPerQuestion}
                </Typography>

                <Typography
                  sx={{
                    fontSize: 10,
                    fontWeight: 700,
                    color: "#64748b",
                    mt: 0.2,
                  }}
                >
                  ĐIỂM THƯỞNG
                </Typography>

                <Typography
                  sx={{
                    fontSize: 10,
                    color: "#94a3b8",
                    lineHeight: 1.2,
                  }}
                >
                  điểm/câu đúng
                </Typography>
              </Paper>
            </Box>

            {/* LUẬT CHƠI */}
            <Paper
              elevation={0}
              sx={{
                p: { xs: 1.5, sm: 2 },
                borderRadius: 2,
                bgcolor: "#fff",
                border: "1px solid #e2e8f0",
              }}
            >
              <Stack
                direction="row"
                spacing={1}
                alignItems="center"
                sx={{ mb: 1.25 }}
              >
                <AutoAwesomeIcon
                  sx={{ color: "#3949ab", fontSize: 18 }}
                />

                <Box>
                  <Typography
                    sx={{
                      fontWeight: 800,
                      fontSize: 12.5,
                      color: "#1e293b",
                    }}
                  >
                    LUẬT CHƠI THỬ THÁCH
                  </Typography>

                  <Typography sx={{ fontSize: 11, color: "#64748b" }}>
                    Hãy ghi nhớ trước khi bắt đầu nhé!
                  </Typography>
                </Box>
              </Stack>

              <Stack spacing={1}>
                {[
                  {
                    num: "01",
                    color: "#1976d2",
                    bg: "#e3f2fd",
                    title: "Đọc kỹ câu hỏi",
                    desc: "Quan sát và suy nghĩ trước khi chọn đáp án.",
                  },
                  {
                    num: "02",
                    color: "#ed6c02",
                    bg: "#fff3e0",
                    title: "Hoàn thành đúng thời gian",
                    desc: `Mỗi câu hỏi có ${duration} giây trả lời.`,
                  },
                  {
                    num: "03",
                    color: "#2e7d32",
                    bg: "#e8f5e9",
                    title: "Tích lũy điểm thưởng",
                    desc: `Trả lời đúng nhận ngay ${bonusPerQuestion} điểm.`,
                  },
                ].map((rule) => (
                  <Stack
                    key={rule.num}
                    direction="row"
                    spacing={1.2}
                    alignItems="center"
                  >
                    <Box
                      sx={{
                        width: 26,
                        height: 26,
                        borderRadius: 1.2,
                        bgcolor: rule.bg,
                        color: rule.color,
                        fontWeight: 800,
                        fontSize: 11,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      {rule.num}
                    </Box>

                    <Box>
                      <Typography
                        sx={{
                          fontWeight: 700,
                          fontSize: 12,
                          color: "#1e293b",
                          lineHeight: 1.3,
                        }}
                      >
                        {rule.title}
                      </Typography>

                      <Typography
                        sx={{
                          fontSize: 11,
                          color: "#64748b",
                          lineHeight: 1.3,
                        }}
                      >
                        {rule.desc}
                      </Typography>
                    </Box>
                  </Stack>
                ))}
              </Stack>
            </Paper>

            <Typography
              align="center"
              sx={{
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: 0.4,
                color: totalQuestions > 0 ? "#2e7d32" : "#d32f2f",
              }}
            >
              ●{" "}
              {totalQuestions > 0
                ? `ĐÃ SẴN SÀNG ${totalQuestions}/${totalQuestions} CÂU HỎI`
                : "CHƯA CÓ CÂU HỎI"}
            </Typography>
          </Stack>
        )}

        {/* 2. MÀN HÌNH LÀM BÀI */}
        {!loading && started && !submitted && currentQuestion && (
          <Stack spacing={2}>
            {/* 3 TOP METRIC CARDS */}
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: {
                  xs: "1fr",
                  sm: "repeat(3, 1fr)",
                },
                gap: 2,
              }}
            >
              <Paper
                elevation={0}
                sx={{
                  py: 1.5,
                  px: 2,
                  borderRadius: 2.5,
                  bgcolor: "#fff",
                  border: "1px solid #e2e8f0",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 1.5,
                }}
              >
                <Box
                  sx={{
                    width: 34,
                    height: 34,
                    borderRadius: 1.5,
                    bgcolor: "#e3f2fd",
                    color: "#1976d2",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <HelpOutlineIcon fontSize="small" />
                </Box>

                <Box>
                  <Typography
                    sx={{
                      fontSize: 10.5,
                      fontWeight: 700,
                      color: "#64748b",
                    }}
                  >
                    CÂU HỎI
                  </Typography>

                  <Typography
                    sx={{
                      fontSize: 17,
                      fontWeight: 800,
                      color: "#1565c0",
                      lineHeight: 1.1,
                    }}
                  >
                    {currentIndex + 1}/{totalQuestions}
                  </Typography>
                </Box>
              </Paper>

              <Paper
                elevation={0}
                sx={{
                  py: 1.5,
                  px: 2,
                  borderRadius: 2.5,
                  bgcolor: "#fff",
                  border: "1px solid #e2e8f0",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 1.5,
                }}
              >
                <Box
                  sx={{
                    width: 34,
                    height: 34,
                    borderRadius: 1.5,
                    bgcolor: "#fff3e0",
                    color: "#ed6c02",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <TimerIcon fontSize="small" />
                </Box>

                <Box>
                  <Typography
                    sx={{
                      fontSize: 10.5,
                      fontWeight: 700,
                      color: "#64748b",
                    }}
                  >
                    THỜI GIAN
                  </Typography>

                  <Typography
                    sx={{
                      fontSize: 17,
                      fontWeight: 800,
                      color: "#e65100",
                      lineHeight: 1.1,
                    }}
                  >
                    {displayTimeValue}
                  </Typography>
                </Box>
              </Paper>

              <Paper
                elevation={0}
                sx={{
                  py: 1.5,
                  px: 2,
                  borderRadius: 2.5,
                  bgcolor: "#fff",
                  border: "1px solid #e2e8f0",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 1.5,
                }}
              >
                <Box
                  sx={{
                    width: 34,
                    height: 34,
                    borderRadius: 1.5,
                    bgcolor: "#e8f5e9",
                    color: "#2e7d32",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <EmojiEventsIcon fontSize="small" />
                </Box>

                <Box>
                  <Typography
                    sx={{
                      fontSize: 10.5,
                      fontWeight: 700,
                      color: "#64748b",
                    }}
                  >
                    ĐIỂM SỐ
                  </Typography>

                  <Typography
                    sx={{
                      fontSize: 17,
                      fontWeight: 800,
                      color: "#2e7d32",
                      lineHeight: 1.1,
                    }}
                  >
                    {score}
                  </Typography>
                </Box>
              </Paper>
            </Box>

            {/* PROGRESS BAR */}
            <Box>
              <Stack
                direction="row"
                justifyContent="space-between"
                sx={{ mb: 0.6 }}
              >
                <Typography
                  sx={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: "#64748b",
                  }}
                >
                  TIẾN TRÌNH
                </Typography>

                <Typography
                  sx={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: "#1976d2",
                  }}
                >
                  {clampedProgress}%
                </Typography>
              </Stack>

              <LinearProgress
                variant="determinate"
                value={clampedProgress}
                sx={{
                  height: 6,
                  borderRadius: 99,
                  bgcolor: "#dbeafe",
                  "& .MuiLinearProgress-bar": {
                    borderRadius: 99,
                    bgcolor: "#1976d2",
                  },
                }}
              />
            </Box>

            {/* QUESTION CARD */}
            <Paper
              elevation={0}
              sx={{
                p: { xs: 2, sm: 3 },
                borderRadius: 2.5,
                bgcolor: "#fff",
                border: "1px solid #e2e8f0",
              }}
            >
              <QuizQuestion
                currentQuestion={currentQuestion}
                currentIndex={currentIndex}
                answers={answers}
                setAnswers={setAnswers}
                setQuestions={setQuestions}
                submitted={submitted}
                started={started}
                choXemDapAn={choXemDapAn}
                setZoomImage={setZoomImage}
                handleSingleSelect={handleSingleSelect}
                handleMultipleSelect={handleMultipleSelect}
                handleMatchSelect={handleMatchSelect}
                handleDragEnd={handleDragEnd}
                reorder={reorder}
                normalizeValue={normalizeValue}
                ratio={ratio}
              />

              {/* NÚT KIỂM TRA ĐÁP ÁN */}
              {!isEmptyQuestion && (
                <Box sx={{ mt: 2.5 }}>
                  {!currentCheckState?.checked ? (
                    <Button
                      variant="contained"
                      startIcon={<CheckCircleOutlineIcon />}
                      onClick={handleCheckCurrentAnswer}
                      sx={{
                        borderRadius: 2,
                        textTransform: "none",
                        fontWeight: 700,
                        px: 2.2,
                        py: 1,
                        bgcolor: "#1976d2",
                        "&:hover": {
                          bgcolor: "#1565c0",
                        },
                      }}
                    >
                      KIỂM TRA ĐÁP ÁN
                    </Button>
                  ) : currentCheckState.isCorrect ? (
                    <Box
                      sx={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 1,
                        px: 2,
                        py: 1.1,
                        borderRadius: 2,
                        bgcolor: "#ecfdf5",
                        border: "1px solid #86efac",
                        color: "#15803d",
                        fontWeight: 700,
                        fontSize: 13.5,
                      }}
                    >
                      <CheckCircleOutlineIcon sx={{ fontSize: 19 }} />
                      Chính xác! Em trả lời rất tốt.
                    </Box>
                  ) : (
                    <Box
                      sx={{
                        width: "100%",
                        p: 2,
                        borderRadius: 2,
                        bgcolor: "#fffbeb",
                        border: "1px solid #fcd34d",
                      }}
                    >
                      <Stack
                        direction="row"
                        spacing={1}
                        alignItems="center"
                        sx={{
                          color: "#ea580c",
                          fontWeight: 700,
                          fontSize: 13.5,
                        }}
                      >
                        <CancelOutlinedIcon sx={{ fontSize: 19 }} />

                        <span>
                          Chưa chính xác! Em hãy xem đáp án đúng nhé.
                        </span>
                      </Stack>

                      {formatCorrectAnswerText(currentQuestion) && (
                        <Box sx={{ mt: 1.2 }}>
                          <Typography
                            sx={{
                              fontSize: 12.5,
                              fontWeight: 700,
                              color: "#334155",
                              mb: 0.3,
                            }}
                          >
                            Đáp án đúng:
                          </Typography>

                          <Typography
                            sx={{
                              fontSize: 13.5,
                              fontWeight: 600,
                              color: "#0f172a",
                            }}
                          >
                            {formatCorrectAnswerText(currentQuestion)}
                          </Typography>
                        </Box>
                      )}
                    </Box>
                  )}
                </Box>
              )}
            </Paper>
          </Stack>
        )}

        {/* 3. MÀN HÌNH KẾT QUẢ */}
        {!loading && submitted && (
          <Stack spacing={1.25}>
            {/* TIÊU ĐỀ HOÀN THÀNH */}
            <Box
              sx={{
                py: { xs: 1.2, sm: 1.5 },
                px: 1.5,
                borderRadius: 2.5,
                background:
                  "linear-gradient(180deg, rgba(219,234,254,0.65) 0%, rgba(241,245,249,0.2) 100%)",
                textAlign: "center",
              }}
            >
              {/* CÚP VÀ NGÔI SAO */}
              <Box
                sx={{
                  position: "relative",
                  width: 76,
                  height: 58,
                  mx: "auto",
                  mb: 0.5,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <StarRoundedIcon
                  sx={{
                    position: "absolute",
                    top: 0,
                    left: 6,
                    fontSize: 14,
                    color: "#f59e0b",
                    animation: "starPop 1.4s ease-in-out infinite",
                  }}
                />

                <StarRoundedIcon
                  sx={{
                    position: "absolute",
                    top: 2,
                    right: 6,
                    fontSize: 13,
                    color: "#38bdf8",
                    animation: "starPop 1.6s ease-in-out 0.3s infinite",
                  }}
                />

                <StarRoundedIcon
                  sx={{
                    position: "absolute",
                    bottom: 5,
                    left: 2,
                    fontSize: 11,
                    color: "#a855f7",
                    animation: "starPop 1.5s ease-in-out 0.6s infinite",
                  }}
                />

                <StarRoundedIcon
                  sx={{
                    position: "absolute",
                    bottom: 6,
                    right: 2,
                    fontSize: 11,
                    color: "#fbbf24",
                    animation: "starPop 1.3s ease-in-out 0.85s infinite",
                  }}
                />

                <Box
                  sx={{
                    width: 46,
                    height: 46,
                    borderRadius: "50%",
                    bgcolor: "#fef3c7",
                    border: "2px solid #fde68a",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    boxShadow: "0 4px 14px rgba(217, 119, 6, 0.2)",
                    animation: "cupBounce 1.8s ease-in-out infinite",
                  }}
                >
                  <EmojiEventsIcon
                    sx={{ fontSize: 25, color: "#d97706" }}
                  />
                </Box>
              </Box>

              <Typography
                sx={{
                  fontWeight: 900,
                  fontSize: { xs: 18, sm: 22 },
                  color: "#0f172a",
                  letterSpacing: 0.3,
                  lineHeight: 1.2,
                }}
              >
                HOÀN THÀNH CUỘC THI!
              </Typography>

              <Typography
                sx={{
                  fontSize: { xs: 12, sm: 13 },
                  color: "#64748b",
                  mt: 0.35,
                }}
              >
                Bạn đã chinh phục toàn bộ thử thách kiến thức.
              </Typography>
            </Box>

            {/* THÍ SINH + TỔNG ĐIỂM */}
            <Box
              sx={{
                width: "100%",
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <Paper
                elevation={0}
                sx={{
                  width: "100%",
                  maxWidth: 340,
                  mx: "auto",
                  py: 1.4,
                  px: 1.5,
                  borderRadius: 2.5,
                  bgcolor: "#fff",
                  border: "1px solid #e2e8f0",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  textAlign: "center",
                }}
              >
                <Typography
                  sx={{
                    fontSize: 9.5,
                    fontWeight: 800,
                    letterSpacing: 0.8,
                    color: "#64748b",
                    textAlign: "center",
                  }}
                >
                  THÍ SINH DỰ THI
                </Typography>

                <Typography
                  sx={{
                    mt: 0.3,
                    width: "100%",
                    fontSize: { xs: 16, sm: 18 },
                    fontWeight: 900,
                    color: "#1e293b",
                    lineHeight: 1.3,
                    overflowWrap: "anywhere",
                    textAlign: "center",
                  }}
                >
                  {studentName}
                </Typography>

                <Chip
                  label={studentClass}
                  size="medium"
                  sx={{
                    mt: 0.7,
                    height: 30,
                    borderRadius: 1.5,
                    bgcolor: "#dbeafe",
                    color: "#1d4ed8",
                    fontSize: 14,
                    fontWeight: 900,
                    "& .MuiChip-label": {
                      px: 2,
                    },
                  }}
                />

                <Box
                  sx={{
                    width: "42%",
                    height: "1px",
                    bgcolor: "#e2e8f0",
                    my: 1,
                  }}
                />

                <Typography
                  sx={{
                    fontSize: 9.5,
                    fontWeight: 900,
                    letterSpacing: 0.8,
                    color: "#7c3aed",
                    textAlign: "center",
                  }}
                >
                  TỔNG ĐIỂM ĐẠT ĐƯỢC
                </Typography>

                <Typography
                  sx={{
                    fontSize: { xs: 40, sm: 46 },
                    fontWeight: 900,
                    color: "#dc2626",
                    lineHeight: 1.1,
                    my: 0.3,
                    textAlign: "center",
                    textShadow: "0 2px 8px rgba(220, 38, 38, 0.12)",
                  }}
                >
                  {finalScore}
                </Typography>

                <Typography
                  sx={{
                    width: "100%",
                    fontSize: 10.5,
                    fontWeight: 700,
                    color: "#64748b",
                    textAlign: "center",
                  }}
                >
                  {correctCount}/{totalQuestions} câu trả lời đúng ·{" "}
                  {bonusPerQuestion} điểm/câu (tối đa {maxPossibleScore})
                </Typography>
              </Paper>
            </Box>

            {/* THỐNG KÊ CÂU ĐÚNG / CHƯA ĐÚNG */}
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                gap: 1,
              }}
            >
              <Paper
                elevation={0}
                sx={{
                  py: 1.2,
                  px: 1,
                  borderRadius: 2,
                  bgcolor: "#ecfdf5",
                  border: "1px solid #d1fae5",
                  textAlign: "center",
                }}
              >
                <Typography
                  sx={{
                    fontSize: { xs: 20, sm: 22 },
                    fontWeight: 900,
                    color: "#15803d",
                    lineHeight: 1.1,
                  }}
                >
                  {correctCount}
                </Typography>

                <Typography
                  sx={{
                    fontSize: 10,
                    fontWeight: 800,
                    color: "#166534",
                    mt: 0.4,
                    letterSpacing: 0.3,
                  }}
                >
                  CÂU ĐÚNG
                </Typography>
              </Paper>

              <Paper
                elevation={0}
                sx={{
                  py: 1.2,
                  px: 1,
                  borderRadius: 2,
                  bgcolor: "#fef2f2",
                  border: "1px solid #fee2e2",
                  textAlign: "center",
                }}
              >
                <Typography
                  sx={{
                    fontSize: { xs: 20, sm: 22 },
                    fontWeight: 900,
                    color: "#b91c1c",
                    lineHeight: 1.1,
                  }}
                >
                  {wrongCount}
                </Typography>

                <Typography
                  sx={{
                    fontSize: 10,
                    fontWeight: 800,
                    color: "#991b1b",
                    mt: 0.4,
                    letterSpacing: 0.3,
                  }}
                >
                  CÂU CHƯA ĐÚNG
                </Typography>
              </Paper>
            </Box>

            {/* TỈ LỆ TRẢ LỜI ĐÚNG */}
            <Box sx={{ pt: 0.1 }}>
              <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                sx={{ mb: 0.5 }}
              >
                <Typography
                  sx={{
                    fontSize: 10,
                    fontWeight: 800,
                    color: "#64748b",
                    letterSpacing: 0.4,
                  }}
                >
                  TỈ LỆ TRẢ LỜI ĐÚNG
                </Typography>

                <Typography
                  sx={{
                    fontSize: 11,
                    fontWeight: 800,
                    color: "#16a34a",
                  }}
                >
                  {correctRate}%
                </Typography>
              </Stack>

              <LinearProgress
                variant="determinate"
                value={correctRate}
                sx={{
                  height: 6,
                  borderRadius: 99,
                  bgcolor: "#e2e8f0",
                  "& .MuiLinearProgress-bar": {
                    borderRadius: 99,
                    bgcolor: "#16a34a",
                  },
                }}
              />
            </Box>
          </Stack>
        )}
      </Box>

      {/* BOTTOM FOOTER BAR */}
      {!loading && (
        <Box
          sx={{
            px: { xs: 2, sm: 3 },
            py: 1.5,
            bgcolor: "#fff",
            borderTop: "1px solid #e2e8f0",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 2,
            flexWrap: "wrap",
          }}
        >
          {submitted ? (
            <>
              <Button
                variant="outlined"
                onClick={() => navigate(-1)}
                sx={{
                  borderRadius: 2,
                  textTransform: "none",
                  fontWeight: 700,
                  px: 3,
                  py: 1,
                }}
              >
                Quay lại
              </Button>

              {/* CHỈ HIỆN NÚT LÀM LẠI TRONG CHẾ ĐỘ LUYỆN TẬP */}
              {playMode === "practice" && (
                <Button
                  variant="contained"
                  startIcon={<ReplayIcon />}
                  onClick={handleReplay}
                  sx={{
                    borderRadius: 2,
                    textTransform: "none",
                    fontWeight: 700,
                    px: 3,
                    py: 1,
                    bgcolor: "#1976d2",
                    "&:hover": {
                      bgcolor: "#1565c0",
                    },
                  }}
                >
                  Làm lại thử thách
                </Button>
              )}
            </>
          ) : !started ? (
            <Button
              variant="contained"
              size="large"
              startIcon={<PlayArrowIcon />}
              onClick={handleStartQuiz}
              disabled={!totalQuestions}
              sx={{
                px: 4.5,
                py: 1.2,
                borderRadius: 2.5,
                fontWeight: 800,
                fontSize: 14.5,
                textTransform: "none",
                background:
                  "linear-gradient(90deg, #1565c0 0%, #1e88e5 100%)",
                boxShadow: "0 6px 16px rgba(21, 101, 192, 0.28)",
                "&:hover": {
                  background:
                    "linear-gradient(90deg, #0d47a1 0%, #1565c0 100%)",
                },
              }}
            >
              Bắt đầu thử thách
            </Button>
          ) : !isLastQuestion ? (
            <Button
              variant="contained"
              endIcon={<NavigateNextIcon />}
              onClick={handleNext}
              disabled={!isCurrentChecked}
              sx={{
                px: 3.5,
                py: 1,
                borderRadius: 2,
                fontWeight: 700,
                textTransform: "none",
                bgcolor: "#1976d2",
                "&:hover": {
                  bgcolor: "#1565c0",
                },
              }}
            >
              Câu tiếp theo
            </Button>
          ) : (
            <Button
              variant="contained"
              startIcon={<DoneAllIcon />}
              disabled={saving}
              onClick={handleSubmit}
              sx={{
                px: 3.5,
                py: 1,
                borderRadius: 2,
                fontWeight: 700,
                textTransform: "none",
                bgcolor: "#16a34a",
                "&:hover": {
                  bgcolor: "#15803d",
                },
              }}
            >
              {saving ? "Đang nộp bài..." : "Hoàn thành bài thi"}
            </Button>
          )}
        </Box>
      )}
    </Paper>

    {/* DIALOG CẤU HÌNH */}
    <ArenaConfigDialog
      open={configOpen}
      onClose={() => setConfigOpen(false)}
      duration={duration}
      setDuration={handleSetDurationFast}
      questionLimit={questionLimit}
      setQuestionLimit={handleSetLimitFast}
      pointsPerQuestion={pointsPerQuestion}
      setPointsPerQuestion={handleSetPointsFast}
      totalQuestions={questions.length}
    />

    {/* SNACKBAR */}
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
        onClose={handleCloseSnackbar}
        severity={snackbar.severity}
        variant="filled"
        sx={{
          width: "100%",
          minWidth: 300,
          boxShadow: 3,
        }}
      >
        {snackbar.message}
      </Alert>
    </Snackbar>

    {/* DIALOGS */}
    {/*<IncompleteAnswersDialog
      open={openAlertDialog}
      onClose={() => setOpenAlertDialog(false)}
      unansweredQuestions={unansweredQuestions}
    />*/}

    {/*<ExitConfirmDialog
      open={openExitConfirm}
      onClose={() => setOpenExitConfirm(false)}
    />*/}

    <ImageZoomDialog
      open={Boolean(zoomImage)}
      imageSrc={zoomImage}
      onClose={() => setZoomImage(null)}
    />
  </Box>
);
}