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
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Snackbar,
  Alert,
} from "@mui/material";

import ExploreIcon from "@mui/icons-material/Explore";
import CloseIcon from "@mui/icons-material/Close";
import SettingsIcon from "@mui/icons-material/Settings";
import EditIcon from "@mui/icons-material/Edit";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import CancelOutlinedIcon from "@mui/icons-material/CancelOutlined";
import ReplayIcon from "@mui/icons-material/Replay";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import PlaceIcon from "@mui/icons-material/Place";
import CardGiftcardIcon from "@mui/icons-material/CardGiftcard";
import TimerIcon from "@mui/icons-material/Timer";
import Radio from "@mui/material/Radio";
import Checkbox from "@mui/material/Checkbox";
import LinkIcon from "@mui/icons-material/Link";

import confetti from "canvas-confetti";

// ================= FIREBASE =================
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase";

// ================= ASSETS BẢN ĐỒ =================
import tropicalMap from "../assets/maps/tropical-map.png";
import arcticMap from "../assets/maps/arctic-map.png";
import desertMap from "../assets/maps/desert-map.png";
import volcanoMap from "../assets/maps/volcano-map.png";

// ================= CONTEXT =================
import { ConfigContext } from "../context/ConfigContext";

// ================= ROUTER =================
import { useLocation, useNavigate } from "react-router-dom";

// ================= UTILS =================
import { exportQuizPDF } from "../utils/exportQuizPDF";
import { buildRuntimeQuestions } from "../utils/buildRuntimeQuestions";
import { processQuestions } from "../utils/processQuestions";

// ================= COMPONENTS =================
import QuizLoading from "../components/quiz/QuizLoading";
import QuizQuestion from "../Types/questions/options/QuizQuestion";

// ================= DIALOGS =================
import TreasureMapConfigDialog from "../dialog_Tools/TreasureMapConfigDialog";
import ImageZoomDialog from "../dialog/ImageZoomDialog";
import IncompleteAnswersDialog from "../dialog/IncompleteAnswersDialog";
import ExitConfirmDialog from "../dialog/ExitConfirmDialog";

// ================= DANH SÁCH BẢN ĐỒ =================
export const MAP_THEMES = {
  tropical: {
    name: "Đảo Nhiệt Đới",
    emoji: "🏝️",
    description: "Khám phá hòn đảo xanh",
    color: "#0ea5e9",
    light: "#e0f2fe",
    image: tropicalMap,
  },
  arctic: {
    name: "Vương Quốc Băng Giá",
    emoji: "❄️",
    description: "Chinh phục miền băng tuyết",
    color: "#6366f1",
    light: "#eef2ff",
    image: arcticMap,
  },
  desert: {
    name: "Sa Mạc Kim Tự Tháp",
    emoji: "🏜️",
    description: "Tìm kho báu giữa sa mạc",
    color: "#d97706",
    light: "#fef3c7",
    image: desertMap,
  },
  volcano: {
    name: "Đảo Núi Lửa Thần",
    emoji: "🌋",
    description: "Vượt thử thách núi lửa",
    color: "#e11d48",
    light: "#ffe4e6",
    image: volcanoMap,
  },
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
    const docParsed = new DOMParser().parseFromString(
      withoutP,
      "text/html"
    );

    return (docParsed.body.textContent || "")
      .replace(/\s+/g, " ")
      .trim();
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
export const checkSingleQuestion = (q, rawAnswer) => {
  if (!q) {
    return { isCorrect: false, points: 0 };
  }

  const questionScore = q.score ?? 1;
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
    const correctTexts = Array.isArray(q.correctTexts)
      ? q.correctTexts
      : [];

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

// ================= DANH SÁCH CHẶNG & PHẦN THƯỞNG MẶC ĐỊNH =================
const DEFAULT_STAGES = [
  { title: "Cửa Rừng Bí Mật", reward: "La bàn đồng" },
  { title: "Cầu Tre Qua Suối", reward: "Bản đồ cổ" },
  { title: "Hang Đá Pha Lê", reward: "Chìa khóa vàng" },
  { title: "Đỉnh Núi Lửa", reward: "Vương miện biển" },
  { title: "Bãi San Hô Ngầm", reward: "Ngọc trai xanh" },
  { title: "Hầm Kho Báu Cổ", reward: "Kính viễn vọng" },
  { title: "Thác Ánh Sáng", reward: "Hộp nhạc cổ" },
  { title: "Đền Kho Báu", reward: "Rương báu vật" },
];

const STAGE_COORDS = [
  { x: 18, y: 74 },
  { x: 29, y: 60 },
  { x: 40, y: 48 },
  { x: 52, y: 40 },
  { x: 64, y: 35 },
  { x: 75, y: 31 },
  { x: 84, y: 28 },
  { x: 91, y: 25 },
];

export default function TracNghiem_Game() {
  // ================= ROUTER =================
  const location = useLocation();
  const navigate = useNavigate();
  const locationState = location.state || {};

  // ================= CONFIG / TÀI KHOẢN =================
  const {
    config,
    username: contextUsername,
    configLoading,
  } = useContext(ConfigContext);

  // Username lấy trực tiếp từ ConfigContext
  const username = String(contextUsername || "")
    .trim()
    .toLowerCase();

  const [configData, setConfigData] = useState(null);

  const [themeId, setThemeId] = useState("tropical");
  const [configuredStageCount, setConfiguredStageCount] = useState(4);
  const [gameMode, setGameMode] = useState("quiz");

  // practice: luyện tập (được làm lại)
  // assessment: kiểm tra (mỗi câu chỉ chấm một lần)
  const [playMode, setPlayMode] = useState("practice");

  const [configOpen, setConfigOpen] = useState(false);
  const [compactMap, setCompactMap] = useState(false);

  // ================= CHẾ ĐỘ GV: TÊN HOẠT ĐỘNG =================
  const [teacherActivities, setTeacherActivities] = useState({});
  const [editActivityOpen, setEditActivityOpen] = useState(false);
  const [activityDraft, setActivityDraft] = useState("");

  // ================= STUDENT =================
  const [studentId] = useState(locationState.studentId || "");
  const [fullname] = useState(locationState.fullname || "");
  const [lop] = useState(locationState.lop || "");
  const [selectedWeek] = useState(locationState.selectedWeek || "");
  const [mon] = useState(locationState.mon || "Tin học");

  // Chống lưu trùng khi hoàn thành chặng cuối và hết giờ cùng lúc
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
  const [timeExpired, setTimeExpired] = useState(false);
  const [started, setStarted] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [quizClass, setQuizClass] = useState("");
  const [score, setScore] = useState(0);

  // { [qId]: { checked, isCorrect, points } }
  const [checkedQuestions, setCheckedQuestions] = useState({});
  const [earnedRewards, setEarnedRewards] = useState([]);

  // ================= RESULT STATE =================
  const [studentResult, setStudentResult] = useState(null);
  const [choXemDiem, setChoXemDiem] = useState(false);
  const [choXemDapAn, setChoXemDapAn] = useState(false);

  // ================= QUESTION INFO =================
  const [lessonName, setLessonName] = useState("");
  const [hocKi, setHocKi] = useState("");
  const [monHoc, setMonHoc] = useState("Tin học");

  // ================= ĐỒNG HỒ ĐẾM NGƯỢC =================
  const [timeLimitMinutes, setTimeLimitMinutes] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);

  const startTimeRef = useRef(null);
  const startTime = startTimeRef.current;
  const timeUpHandledRef = useRef(false);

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

  const formatTime = (sec = 0) => {
    const safe = Math.max(0, Math.floor(Number(sec) || 0));
    const mins = Math.floor(safe / 60);
    const rem = safe % 60;

    return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  };

  // ================= PHÁO GIẤY CHÚC MỪNG =================
  const clearConfettiTimer = useCallback(() => {
    if (confettiIntervalRef.current) {
      clearInterval(confettiIntervalRef.current);
      confettiIntervalRef.current = null;
    }
  }, []);

  const launchCelebration = useCallback(() => {
    const duration = 3000;
    const animationEnd = Date.now() + duration;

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
      const timeLeftMs = animationEnd - Date.now();

      if (timeLeftMs <= 0) {
        clearInterval(confettiIntervalRef.current);
        confettiIntervalRef.current = null;
        return;
      }

      const particleCount = 50 * (timeLeftMs / duration);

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

  // ================= CAPITALIZE NAME =================
  const capitalizeName = (name = "") =>
    name
      .toLowerCase()
      .split(" ")
      .filter((word) => word.trim() !== "")
      .map((word) => word[0].toUpperCase() + word.slice(1))
      .join(" ");

  // ================= STUDENT VALIDATION =================
  useEffect(() => {
    if (!studentInfo.id || !studentInfo.name || !studentClass) {
      console.warn("❌ Thiếu dữ liệu học sinh, quay lại danh sách");
      navigate("/hoc-sinh", { replace: true });
    }
  }, [studentInfo.id, studentInfo.name, studentClass, navigate]);

  // ================= ANSWERS REF =================
  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  // ================= SEMESTER KEY =================
  function mapHocKyToDocKey() {
    return "GAME";
  }

  // ================= QUESTION SCORE =================
  const getQuestionMax = (q) => {
    if (typeof q.scoreTotal === "number") return q.scoreTotal;

    if (typeof q.perItemScore === "number") {
      const subCount =
        q.type === "truefalse"
          ? Array.isArray(q.correct)
            ? q.correct.length
            : 0
          : q.type === "fillblank"
          ? Array.isArray(q.options)
            ? q.options.length
            : 0
          : q.type === "matching"
          ? Array.isArray(q.correct)
            ? q.correct.length
            : 0
          : q.type === "sort"
          ? Array.isArray(q.correctTexts)
            ? q.correctTexts.length
            : 0
          : 1;

      return q.perItemScore * subCount;
    }

    return typeof q.score === "number" ? q.score : 1;
  };

  // ================= SUBMIT & AUTO SUBMIT =================
  const autoSubmitRef = useRef(null);

  const handleSubmit = () => {
    if (timeExpired) return;

    launchCelebration();

    return handleSubmitQuiz({
      studentName,
      studentClass,
      studentId,
      studentInfo,
      studentResult,
      setStudentResult,
      setSnackbar,
      setSaving,
      setSubmitted,
      setOpenAlertDialog,
      setUnansweredQuestions,
      setOpenResultDialog: () => {},
      questions,
      answers,
      startTime,
      db,
      config,
      configData,
      selectedWeek,
      getQuestionMax,
      capitalizeName,
      mapHocKyToDocKey,
      formatTime,
      exportQuizPDF,
    });
  };

  const autoSubmit = useCallback(() => {
    autoSubmitQuiz({
      studentName,
      studentClass,
      studentId,
      studentInfo,
      studentResult,
      setStudentResult,
      setSnackbar,
      setSaving,
      setSubmitted,
      setOpenAlertDialog,
      setUnansweredQuestions,
      setOpenResultDialog: () => {},
      questions,
      answers: answersRef.current,
      startTime: startTimeRef.current,
      db,
      config,
      configData,
      selectedWeek,
      getQuestionMax,
      capitalizeName,
      mapHocKyToDocKey,
      formatTime,
      exportQuizPDF,
    });
  }, [
    studentName,
    studentClass,
    studentId,
    studentInfo,
    studentResult,
    questions,
    config,
    configData,
    selectedWeek,
  ]);

  useEffect(() => {
    autoSubmitRef.current = autoSubmit;
  }, [autoSubmit]);

  // ================= KIỂM TRA CÂU ĐÃ THỰC SỰ ĐƯỢC TRẢ LỜI =================
  const hasAnsweredQuestion = (q, rawAnswer) => {
    if (!q || rawAnswer === undefined || rawAnswer === null) {
      return false;
    }

    switch (q.type) {
      case "single":
        return (
          rawAnswer !== "" &&
          Number.isInteger(Number(rawAnswer)) &&
          Number(rawAnswer) >= 0
        );

      case "multiple":
      case "image":
        return Array.isArray(rawAnswer) && rawAnswer.length > 0;

      case "truefalse":
        return (
          Array.isArray(rawAnswer) &&
          rawAnswer.some((value) => typeof value === "boolean")
        );

      case "matching":
        return (
          Array.isArray(rawAnswer) &&
          rawAnswer.some(
            (value) =>
              value !== undefined &&
              value !== null &&
              value !== ""
          )
        );

      case "fillblank":
        return (
          Array.isArray(rawAnswer) &&
          rawAnswer.some(
            (value) =>
              value !== undefined &&
              value !== null &&
              String(value).trim() !== ""
          )
        );

      case "sort":
        return Array.isArray(rawAnswer) && rawAnswer.length > 0;

      default:
        return rawAnswer !== "";
    }
  };

  // ================= LƯU KẾT QUẢ BẢN ĐỒ KHO BÁU =================
  
const saveTreasureMapResult = async (finalScore = score) => {
  if (hasSavedGameResultRef.current) return;

  // Chỉ lưu kết quả học sinh ở chế độ kiểm tra
  if (
    isTeacherMode ||
    !studentId ||
    !studentClass ||
    !selectedWeek ||
    !questions.length
  ) {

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

  // Xử lý tuần học, kể cả trường hợp selectedWeek = "Tuần 1"
  const weekMatch = String(selectedWeek).match(/\d+/);
  const weekNumber = weekMatch ? Number(weekMatch[0]) : 0;

  if (!Number.isInteger(weekNumber) || weekNumber <= 0) {
    setSnackbar({
      open: true,
      message: "Không xác định được tuần học!",
      severity: "error",
    });
    return;
  }

  // Chuẩn hóa năm học: 2026-2027 => 2026_2027
  const namHocKey = String(
    config?.namHoc ||
    configData?.namHoc ||
    "2026-2027"
  )
    .trim()
    .replace(/-/g, "_");

  const classKey = String(studentClass)
    .trim()
    .replace(/\./g, "_");

  const subjectName = monHoc || mon || "Tin học";

  const subjectKey =
    subjectName.trim() === "Công nghệ"
      ? "CongNghe"
      : "TinHoc";

  hasSavedGameResultRef.current = true;
  setSaving(true);

  try {
    // Tổng điểm tối đa
    const maxScore = activeQuestions.reduce(
      (sum, q) => sum + getQuestionMax(q),
      0
    );

    // Điểm phần trăm
    const phanTram =
      maxScore > 0
        ? Math.round((finalScore / maxScore) * 100)
        : 0;

    // Điểm thang 10, làm tròn đến 0.5
    const diem10 =
      Math.ceil((phanTram / 10) * 2 - 0.5) / 2;

    const resultText =
      phanTram >= 75
        ? "Hoàn thành tốt"
        : phanTram >= 50
          ? "Hoàn thành"
          : "Chưa hoàn thành";

    // Đếm số câu trả lời đúng
    const latestAnswers = answersRef.current || {};

    const correctCount = activeQuestions.reduce(
      (count, q) => {
        const rawAnswer =
          q.type === "fillblank"
            ? q.filled ?? latestAnswers[q.id]
            : latestAnswers[q.id];

        const result = checkSingleQuestion(q, rawAnswer);

        return count + (result.isCorrect ? 1 : 0);
      },
      0
    );

    // Thời gian làm bài
    const start = startTimeRef.current;

    const durationSec = start
      ? Math.floor((Date.now() - start) / 1000)
      : 0;

    const thoiGianLamBai = formatTime(durationSec);

    const ngayLam = new Date().toLocaleDateString("vi-VN");

    // Đường dẫn Firestore
    const hsRef = doc(
      db,
      "USERS",
      username,
      `DATA_${namHocKey}`,
      "BAN_DO_KHO_BAU",
      "LOP",
      classKey,
      "HOCSINH",
      String(studentId)
    );

    // Kết quả tuần học
    const weekData = {
      diem: diem10,
      ngayLam,
      thoiGianLamBai,
    };

    // Thông tin chung học sinh
    const studentBaseData = {
      hoVaTen: capitalizeName(studentName),
      lop: studentClass,
      mon: subjectName,
    };

    // Nhánh kết quả Bản đồ kho báu
    const activityData = {
      banDoKhoBau: {
        [`tuan_${weekNumber}`]: weekData,
      },
    };

    // Ghi dữ liệu lên Firestore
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
    console.error("LỖI LƯU KẾT QUẢ BẢN ĐỒ KHO BÁU:", error);
    console.error("Mã lỗi:", error.code);
    console.error("Thông báo:", error.message);

    // Cho phép lưu lại nếu lần lưu trước thất bại
    hasSavedGameResultRef.current = false;

    setSnackbar({
      open: true,
      message: error.message || "Không lưu được kết quả Bản đồ kho báu!",
      severity: "error",
    });

  } finally {
    setSaving(false);
  }
};



  // ================= CHẤM ĐIỂM KHI HẾT THỜI GIAN =================
  const handleTimeExpired = useCallback(() => {
    if (timeUpHandledRef.current || submitted || timeExpired) return;

    timeUpHandledRef.current = true;
    clearConfettiTimer();

    const nextChecked = { ...checkedQuestions };
    const nextRewards = [];

    questions.forEach((q, idx) => {
      if (!q) return;

      const rawAnswer =
        q.type === "fillblank"
          ? q.filled ?? answersRef.current[q.id]
          : answersRef.current[q.id];

      // Không đánh dấu hoàn thành nếu học sinh chưa trả lời
      if (!hasAnsweredQuestion(q, rawAnswer)) return;

      const { isCorrect, points } = checkSingleQuestion(q, rawAnswer);

      nextChecked[q.id] = {
        checked: true,
        isCorrect,
        points,
      };

      if (isCorrect) {
        const base = DEFAULT_STAGES[idx % DEFAULT_STAGES.length];

        const rewardLabel =
          stripHtml(q?.reward || base.reward) || base.reward;

        if (
          rewardLabel &&
          !nextRewards.some((item) => item.label === rewardLabel)
        ) {
          nextRewards.push({
            stage: idx + 1,
            label: rewardLabel,
          });
        }
      }
    });

    // Tổng điểm chỉ tính những câu đã được chấm
    const totalGradedScore = Object.values(nextChecked).reduce(
      (total, item) =>
        item?.checked ? total + (Number(item.points) || 0) : total,
      0
    );

    // Cập nhật giao diện ngay lập tức
    setCheckedQuestions(nextChecked);
    setEarnedRewards(nextRewards);
    setScore(totalGradedScore);
    setTimeLeft(0);
    setTimeExpired(true);
    setSubmitted(true);

    setSnackbar({
      open: true,
      message: `Đã hết thời gian! Đã chấm điểm (${totalGradedScore}) và dừng hành trình.`,
      severity: "warning",
    });

    // Lưu kết quả ở chế độ nền
    void saveTreasureMapResult(totalGradedScore);
  }, [
    questions,
    checkedQuestions,
    submitted,
    timeExpired,
    clearConfettiTimer,
    saveTreasureMapResult,
  ]);

  // ================= ĐẾM NGƯỢC THEO CONFIG/TIMELIMIT =================
  useEffect(() => {
    if (
      loading ||
      !started ||
      submitted ||
      timeExpired ||
      Number(timeLimitMinutes) <= 0
    ) {
      return;
    }

    if (!startTimeRef.current) {
      startTimeRef.current = Date.now();
    }

    if (timeLeft <= 0) {
      handleTimeExpired();
      return;
    }

    const intervalId = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(intervalId);
          return 0;
        }

        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(intervalId);
  }, [
    loading,
    started,
    submitted,
    timeExpired,
    timeLimitMinutes,
    timeLeft,
    handleTimeExpired,
  ]);

  // ================= LOAD TREASURE MAP QUIZ & BẢN ĐỒ =================
  useEffect(() => {
    // Chờ ConfigContext tải xong tài khoản
    if (configLoading) return;

    let cancelled = false;

    const fetchQuestions = async () => {
      try {
        setLoading(true);
        setProgress(0);

        setQuestions([]);
        setAnswers({});
        setCheckedQuestions({});
        setEarnedRewards([]);

        setStarted(false);
        setSubmitted(false);
        setTimeExpired(false);

        timeUpHandledRef.current = false;
        hasSavedGameResultRef.current = false;
        startTimeRef.current = null;

        setCurrentIndex(0);
        setScore(0);

        if (!username) {
          throw new Error("Không xác định được tài khoản đăng nhập!");
        }

        // Đọc cấu hình riêng của tài khoản
        const [configSnap, mapConfigSnap, userSnap] =
          await Promise.all([
            getDoc(
              doc(db, "USERS", username, "CONFIG", "config")
            ),

            getDoc(
              doc(db, "USERS", username, "TOOLS", "BANDO_KHOBAU")
            ),

            getDoc(
              doc(db, "USERS", username)
            ),
          ]);

        if (!configSnap.exists()) {
          throw new Error(
            `Không tìm thấy cấu hình USERS/${username}/CONFIG/config!`
          );
        }

        const configDataFirestore = configSnap.data();

        const mapConfigFirestore = mapConfigSnap?.exists()
          ? mapConfigSnap.data()
          : {};

        const userSavedConfig = userSnap?.exists()
          ? userSnap.data()?.treasureMapConfig || {}
          : {};

        if (cancelled) return;

        setConfigData(configDataFirestore);

        // ================= THEME =================
        const resolvedThemeId =
          userSavedConfig.themeId &&
          MAP_THEMES[userSavedConfig.themeId]
            ? userSavedConfig.themeId
            : mapConfigFirestore.themeId &&
              MAP_THEMES[mapConfigFirestore.themeId]
            ? mapConfigFirestore.themeId
            : "tropical";

        // ================= STAGE COUNT =================
        const resolvedStageCount = Math.min(
          8,
          Math.max(
            3,
            Number(
              userSavedConfig.stageCount ??
                mapConfigFirestore.stageCount ??
                4
            ) || 4
          )
        );

        // ================= GAME MODE =================
        const resolvedMode = ["teacher", "quiz"].includes(
          userSavedConfig.mode
        )
          ? userSavedConfig.mode
          : ["teacher", "quiz"].includes(mapConfigFirestore.mode)
          ? mapConfigFirestore.mode
          : "quiz";

        // ================= PLAY MODE =================
        const resolvedPlayMode = [
          "practice",
          "assessment",
        ].includes(userSavedConfig.playMode)
          ? userSavedConfig.playMode
          : ["practice", "assessment"].includes(
              mapConfigFirestore.playMode
            )
          ? mapConfigFirestore.playMode
          : "practice";

        setThemeId(resolvedThemeId);
        setConfiguredStageCount(resolvedStageCount);
        setGameMode(resolvedMode);
        setPlayMode(resolvedPlayMode);

        // ================= TEACHER ACTIVITIES =================
        if (
          userSavedConfig.teacherActivities &&
          typeof userSavedConfig.teacherActivities === "object"
        ) {
          setTeacherActivities(userSavedConfig.teacherActivities);
        } else if (
          mapConfigFirestore.teacherActivities &&
          typeof mapConfigFirestore.teacherActivities === "object"
        ) {
          setTeacherActivities(mapConfigFirestore.teacherActivities);
        } else {
          setTeacherActivities({});
        }

        // ================= TIME LIMIT =================
        const timeLimit = Math.max(
          0,
          Number(configDataFirestore.timeLimit ?? 0) || 0
        );

        const subject = mon || "Tin học";

        setTimeLimitMinutes(timeLimit);
        setTimeLeft(timeLimit * 60);

        setChoXemDiem(
          configDataFirestore.choXemDiem ?? false
        );

        setChoXemDapAn(
          configDataFirestore.choXemDapAn ?? false
        );

        setProgress(20);

        // ================= CLASS =================
        const className = String(
          studentInfo.className || ""
        ).trim();

        const classNumber = className.match(/\d+/)?.[0];

        if (!classNumber) {
          throw new Error(
            `Không xác định được lớp: ${className}`
          );
        }

        const classLabel = `Lớp ${classNumber}`;

        // ================= WEEK =================
        const week = studentInfo.selectedWeek;

        if (!week) {
          throw new Error("Không xác định được tuần học!");
        }

        // ================= QUIZ DOCUMENT =================
        const docId = `quiz_${classLabel}_${subject}_${week}`;

        // Collection đề thi theo năm học
        // Ví dụ: GAME_2026-2027
        const schoolYear = String(
          configDataFirestore.namHoc || "2026-2027"
        ).trim();

        if (!schoolYear) {
          throw new Error("Không xác định được năm học!");
        }

        const collectionName = `GAME_${schoolYear}`;

        setProgress(35);

        // Đọc đề thi trong tài khoản hiện tại
        // USERS/{username}/GAME_2026-2027/{docId}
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

        if (!docSnap.exists()) {
          throw new Error(
            `Không tìm thấy đề tại USERS/${username}/${collectionName}/${docId}`
          );
        }

        setProgress(60);

        const data = docSnap.data();

        setRawQuizData(data);

        // ================= THEME FROM QUIZ =================
        if (
          !userSavedConfig.themeId &&
          !mapConfigFirestore.themeId &&
          data?.themeId &&
          MAP_THEMES[data.themeId]
        ) {
          setThemeId(data.themeId);
        }

        // ================= QUIZ INFORMATION =================
        setQuizClass(data.class || classLabel);
        setHocKi(data.semester || "");
        setMonHoc(data.subject || subject);
        setLessonName(stripHtml(data.lessonName || ""));

        window.currentHocKi = data.semester || "";
        window.currentMonHoc = data.subject || subject;

        // ================= PROCESS QUESTIONS =================
        processQuestions({
          data,
          buildRuntimeQuestions,
          setQuestions,

          setStarted: () => {
            startTimeRef.current = Date.now();
            setStarted(true);
          },

          setProgress,
          setAnswers,
        });
      } catch (err) {
        if (cancelled) return;

        setQuestions([]);

        setSnackbar({
          open: true,
          message: err.message?.startsWith("Không tìm thấy đề")
            ? `❌ Lỗi không tìm thấy đề: Đi tìm kho báu - ${mon || "Tin học"} - Tuần ${selectedWeek || 1}`
            : err.message || "Không thể tải đề Đấu trường tri thức!",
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
  }, [username, configLoading]);

  // ================= ÁP DỤNG CẤU HÌNH TỪ DIALOG =================
  const handleApplyConfig = async ({
    themeId: nextThemeId,
    stageCount: nextStageCount,
    mode: nextMode,
    playMode: nextPlayMode,
  }) => {
    const validTheme = MAP_THEMES[nextThemeId]
      ? nextThemeId
      : themeId;

    const validCount = Math.min(
      8,
      Math.max(
        3,
        Number(nextStageCount) || configuredStageCount || 4
      )
    );

    const validMode = ["teacher", "quiz"].includes(nextMode)
      ? nextMode
      : gameMode;

    let validPlayMode = [
      "practice",
      "assessment",
    ].includes(nextPlayMode)
      ? nextPlayMode
      : playMode;

    const mapConfigChanged =
      validTheme !== themeId ||
      validCount !== configuredStageCount;

    const hasStartedJourney =
      submitted ||
      timeExpired ||
      currentIndex > 0 ||
      Object.values(checkedQuestions).some(
        (item) => item?.checked
      );

    // Không đổi luật chơi giữa hành trình đang diễn ra.
    if (
      validPlayMode !== playMode &&
      hasStartedJourney &&
      !mapConfigChanged
    ) {
      validPlayMode = playMode;

      setSnackbar({
        open: true,
        message:
          "Chỉ có thể đổi hình thức làm bài trước khi bắt đầu hành trình.",
        severity: "info",
      });
    }

    const changed =
      mapConfigChanged ||
      validPlayMode !== playMode;

    setThemeId(validTheme);
    setConfiguredStageCount(validCount);
    setGameMode(validMode);
    setPlayMode(validPlayMode);

    if (changed) {
      clearConfettiTimer();

      setCurrentIndex(0);
      setSubmitted(false);
      setTimeExpired(false);

      timeUpHandledRef.current = false;
      hasSavedGameResultRef.current = false;

      setAnswers({});
      setCheckedQuestions({});
      setEarnedRewards([]);
      setScore(0);
    }

    try {
      if (!username) {
        throw new Error(
          "Không xác định được tài khoản đăng nhập!"
        );
      }

      const payload = {
        themeId: validTheme,
        stageCount: validCount,
        mode: validMode,
        playMode: validPlayMode,
        teacherActivities,
        updatedAt: serverTimestamp(),
      };

      // Lưu cấu hình bản đồ theo tài khoản
      await setDoc(
        doc(
          db,
          "USERS",
          username,
          "TOOLS",
          "BANDO_KHOBAU"
        ),
        payload,
        { merge: true }
      );

      // Lưu cấu hình riêng người dùng
      await setDoc(
        doc(db, "USERS", username),
        {
          treasureMapConfig: payload,
        },
        { merge: true }
      );
    } catch (error) {
      console.error(
        "Lỗi đồng bộ cấu hình bản đồ:",
        error
      );

      setSnackbar({
        open: true,
        message:
          error.message || "Không thể lưu cấu hình bản đồ!",
        severity: "error",
      });
    }
  };

  // ================= THEME, QUESTION & STAGE HELPERS =================
  const activeTheme =
    MAP_THEMES[themeId] || MAP_THEMES.tropical;

  const mapTitle = activeTheme.name;
  const mapImageSrc = activeTheme.image;

  const isTeacherMode = gameMode === "teacher";
  const isLargeMap = isTeacherMode || submitted;

  const activeQuestions = useMemo(() => {
    if (
      typeof configuredStageCount === "number" &&
      configuredStageCount > 0 &&
      questions.length > configuredStageCount
    ) {
      return questions.slice(0, configuredStageCount);
    }

    return questions;
  }, [questions, configuredStageCount]);

  const totalStages = isTeacherMode
    ? configuredStageCount || 6
    : activeQuestions.length;

  const rawCurrentQuestion =
    activeQuestions[currentIndex] || null;

  const currentQuestion = useMemo(
    () => cleanQuestionHtml(rawCurrentQuestion),
    [rawCurrentQuestion]
  );

  const isEmptyQuestion =
    currentQuestion?.question === "";

  const stageList = useMemo(() => {
    const count =
      totalStages > 0
        ? totalStages
        : configuredStageCount || 6;

    return Array.from({ length: count }, (_, i) => {
      const base = DEFAULT_STAGES[
        i % DEFAULT_STAGES.length
      ];

      const q = activeQuestions[i];
      const customActivity = teacherActivities[i];

      const stageTitle =
        stripHtml(
          q?.stageTitle || q?.title || base.title
        ) || base.title;

      const activityName =
        stripHtml(customActivity) ||
        `Khám phá ${stageTitle}`;

      return {
        index: i,
        number: i + 1,
        title: stageTitle,
        activityName,
        reward:
          stripHtml(q?.reward || base.reward) ||
          base.reward,

        coord:
          STAGE_COORDS[i] || {
            x: 18 + ((i * 11) % 74),
            y: 72 - ((i * 7) % 48),
          },
      };
    });
  }, [
    totalStages,
    configuredStageCount,
    activeQuestions,
    teacherActivities,
  ]);

  const currentStage = stageList[currentIndex] || {
    index: currentIndex,
    number: currentIndex + 1,
    title: DEFAULT_STAGES[0].title,
    activityName: `Khám phá ${DEFAULT_STAGES[0].title}`,
    reward: DEFAULT_STAGES[0].reward,
  };

  const rewardSummaryList = useMemo(() => {
    return stageList
      .filter((stage, idx) => {
        const question = activeQuestions[idx];

        if (!question?.id) return false;

        const result = checkedQuestions[question.id];

        // Chỉ nhận quà khi đã kiểm tra và trả lời đúng
        return (
          result?.checked === true &&
          result?.isCorrect === true
        );
      })
      .map((stage) => stage.reward);
  }, [
    stageList,
    activeQuestions,
    checkedQuestions,
  ]);

  const currentCheckState = currentQuestion
    ? checkedQuestions[currentQuestion.id]
    : null;

  const isCurrentChecked = Boolean(
    currentCheckState?.checked
  );

  const isCurrentCorrect = Boolean(
    currentCheckState?.isCorrect
  );

  const actualTotalStages = activeQuestions.length;

  const isLastStage =
    totalStages > 0 &&
    currentIndex === totalStages - 1;

  // ================= LƯU TÊN HOẠT ĐỘNG (CHẾ ĐỘ GV) =================
  const handleOpenEditActivity = () => {
    if (timeExpired || submitted) return;

    setActivityDraft(currentStage.activityName);
    setEditActivityOpen(true);
  };

  const handleSaveActivity = async () => {
    const cleaned = stripHtml(activityDraft);

    const nextActivities = {
      ...teacherActivities,
      [currentIndex]:
        cleaned || `Khám phá ${currentStage.title}`,
    };

    setTeacherActivities(nextActivities);
    setEditActivityOpen(false);

    try {
      if (!username) {
        throw new Error(
          "Không xác định được tài khoản đăng nhập!"
        );
      }

      // Lưu tên hoạt động trong cấu hình bản đồ của tài khoản
      await setDoc(
        doc(
          db,
          "USERS",
          username,
          "TOOLS",
          "BANDO_KHOBAU"
        ),
        {
          teacherActivities: nextActivities,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      // Đồng bộ cấu hình riêng người dùng
      await setDoc(
        doc(db, "USERS", username),
        {
          treasureMapConfig: {
            teacherActivities: nextActivities,
          },
        },
        { merge: true }
      );
    } catch (err) {
      console.error("Lỗi lưu tên hoạt động:", err);

      setSnackbar({
        open: true,
        message:
          err.message || "Không thể lưu tên hoạt động!",
        severity: "error",
      });

      return;
    }

    setSnackbar({
      open: true,
      message: "Đã cập nhật tên hoạt động!",
      severity: "success",
    });
  };

  const formatCorrectAnswerText = (q) => {
    if (!q) return "";

    const opts = q.shuffledOptions || q.options || [];
    const labels = ["A", "B", "C", "D", "E", "F"];

    const getOptionDisplay = (idx) => {
      const opt = opts[Number(idx)];
      const text = stripHtml(opt);

      const prefix = labels[Number(idx)]
        ? `${labels[Number(idx)]}. `
        : "";

      return text
        ? `${prefix}${text}`
        : labels[Number(idx)] || String(idx);
    };

    if (q.type === "multiple" || q.type === "image") {
      const arr = Array.isArray(q.correct)
        ? q.correct
        : [q.correct];

      return arr
        .filter((x) => x !== undefined && x !== null)
        .map((idx) => getOptionDisplay(idx))
        .join(", ");
    }

    if (
      q.type === "single" ||
      (!q.type && typeof q.correct === "number")
    ) {
      return getOptionDisplay(q.correct);
    }

    if (
      q.type === "sort" &&
      Array.isArray(q.correctTexts)
    ) {
      return q.correctTexts
        .map((t) => stripHtml(t))
        .join(" → ");
    }

    if (Array.isArray(q.correct)) {
      return q.correct
        .map((c) => stripHtml(c))
        .join(", ");
    }

    return stripHtml(q.correct);
  };

  // ================= MATCHING & SELECTION =================
  const handleMatchSelect = (
    questionId,
    leftIndex,
    rightIndex
  ) => {
    if (timeExpired || submitted) return;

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

  function reorder(list, startIndex, endIndex) {
    const result = Array.from(list);

    const [removed] = result.splice(startIndex, 1);

    result.splice(endIndex, 0, removed);

    return result;
  }

  const handleSingleSelect = (
    questionId,
    optionIndex
  ) => {
    if (timeExpired || submitted) return;

    const idx = Number(optionIndex);

    setAnswers((prev) => ({
      ...prev,
      [questionId]: idx,
    }));
  };

  const handleMultipleSelect = (
    questionId,
    optionIndex,
    checked
  ) => {
    if (timeExpired || submitted) return;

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

  const handleDragEnd = (result) => {
    const { source, destination, draggableId } = result;

    if (
      !destination ||
      submitted ||
      timeExpired ||
      !started
    ) {
      return;
    }

    const question = activeQuestions[currentIndex];

    if (!question) return;

    const options =
      question.shuffledOptions ||
      question.options ||
      [];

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
        const wordIndex = Number(
          draggableId.replace("word-", "")
        );

        const blankIndex = Number(
          destination.droppableId.replace("blank-", "")
        );

        const word = options[wordIndex];
        const text = getWord(word);

        if (!text) return prev;

        if (
          filled.some(
            (item, index) =>
              index !== blankIndex && item === text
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

  const normalizeValue = (val) => {
    if (typeof val === "object" && val !== null) {
      if (val.image) return String(val.image).trim();
      if (val.text) return stripHtml(val.text);
    }

    if (typeof val === "string") return stripHtml(val);

    return String(val ?? "").trim();
  };

  const ratio = currentQuestion?.columnRatio || {
    left: 1,
    right: 1,
  };

  // ================= KIỂM TRA ĐÁP ÁN & LÀM LẠI CHẶNG =================
  const handleCheckCurrentAnswer = () => {
    if (!currentQuestion || submitted || timeExpired) return;

    const qId = currentQuestion.id;

    if (
      playMode === "assessment" &&
      checkedQuestions[qId]?.checked
    ) {
      return;
    }

    const rawAnswer =
      currentQuestion.type === "fillblank"
        ? currentQuestion.filled ?? answers[qId]
        : answers[qId];

    const { isCorrect, points } = checkSingleQuestion(
      currentQuestion,
      rawAnswer
    );

    setCheckedQuestions((prev) => {
      const prevPoints = prev[qId]?.points ?? 0;

      if (points !== prevPoints) {
        setScore((s) =>
          Math.max(0, s - prevPoints + points)
        );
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

    if (isCorrect && currentStage?.reward) {
      setEarnedRewards((prev) => {
        if (
          prev.some(
            (item) => item.stage === currentStage.number
          )
        ) {
          return prev;
        }

        return [
          ...prev,
          {
            stage: currentStage.number,
            label: currentStage.reward,
          },
        ];
      });
    }
  };

  const handleRetryCurrentStage = () => {
    if (
      !currentQuestion ||
      submitted ||
      timeExpired ||
      playMode === "assessment"
    ) {
      return;
    }

    const qId = currentQuestion.id;

    setCheckedQuestions((prev) => {
      const next = { ...prev };

      const prevPoints = next[qId]?.points ?? 0;

      if (prevPoints > 0) {
        setScore((s) =>
          Math.max(0, s - prevPoints)
        );
      }

      delete next[qId];

      return next;
    });

    setAnswers((prev) => {
      const next = { ...prev };

      delete next[qId];

      return next;
    });

    if (currentQuestion.type === "fillblank") {
      setQuestions((prev) =>
        prev.map((item) =>
          item.id === qId
            ? {
                ...item,
                filled: Array.isArray(item.filled)
                  ? item.filled.map(() => "")
                  : [],
              }
            : item
        )
      );
    }
  };

  const handleNextStage = () => {
    if (currentIndex >= totalStages - 1) {
      // Hiển thị màn hình kết quả ngay lập tức
      setSubmitted(true);

      // Lưu Firestore ở nền
      void saveTreasureMapResult(score);

      return;
    }

    setCurrentIndex((prev) => prev + 1);
  };

  const handleResetTreasureMap = () => {
    clearConfettiTimer();

    timeUpHandledRef.current = false;
    hasSavedGameResultRef.current = false;

    startTimeRef.current = Date.now();

    setCurrentIndex(0);
    setSubmitted(false);
    setTimeExpired(false);

    setAnswers({});
    setCheckedQuestions({});
    setEarnedRewards([]);

    setScore(0);
    setTimeLeft(timeLimitMinutes * 60);

    if (rawQuizData) {
      processQuestions({
        data: rawQuizData,
        buildRuntimeQuestions,
        setQuestions,

        setStarted: () => setStarted(true),

        setProgress,
        setAnswers,
      });
    }
  };

  const handleExit = () => {
    clearConfettiTimer();

    if (
      submitted ||
      timeExpired ||
      !started ||
      isTeacherMode
    ) {
      navigate(-1);
    } else {
      setOpenExitConfirm(true);
    }
  };

  const isCountdownActive =
    Number(timeLimitMinutes) > 0;

  const isLowTime =
    isCountdownActive &&
    timeLeft <= 30 &&
    !submitted;

  // ================= THỐNG KÊ SỐ CHẶNG ĐÃ HOÀN THÀNH =================
  // Chỉ tính chặng đã thực sự bấm KIỂM TRA ĐÁP ÁN
  const completedStages = useMemo(() => {
    return activeQuestions.filter((q) => {
      if (!q?.id) return false;

      const result = checkedQuestions[q.id];

      return (
        result?.checked === true &&
        result?.isCorrect === true
      );
    }).length;
  }, [activeQuestions, checkedQuestions]);

return (
  <Box
    id="quiz-container"
    sx={{
      minHeight: "100vh",
      background: "#eef2f6",
      py: { xs: 1, sm: 2 },
      px: { xs: 1, sm: 2 },
      display: "flex",
      justifyContent: "center",
      alignItems: "flex-start",
      textDecoration: "none",
      "& *": {
        textDecoration: "none !important",
      },
    }}
  >
    <Paper
      elevation={3}
      sx={{
        width: "100%",
        maxWidth: 1080,
        borderRadius: 3,
        overflow: "hidden",
        bgcolor: "#f8fafc",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* TOP HEADER */}
      <Box
        sx={{
          position: "relative",
          px: { xs: 2, sm: 3 },
          py: { xs: 1.25, sm: 1.75 },
          color: "#fff",
          background: submitted
            ? "linear-gradient(115deg, #d97706 0%, #f59e0b 55%, #ea580c 100%)"
            : `linear-gradient(115deg, ${activeTheme.color} 0%, #173b82 55%, #0284c7 100%)`,
          overflow: "hidden",
          flexShrink: 0,
        }}
      >
        {/* NÚT ĐÓNG GÓC PHẢI */}
        <IconButton
          onClick={() => window.close()}
          size="small"
          aria-label="Đóng"
          sx={{
            position: "absolute",
            top: 12,
            right: 14,
            zIndex: 3,
            color: "rgba(255,255,255,.9)",
            bgcolor: "rgba(255,255,255,.10)",
            border: "1px solid rgba(255,255,255,.16)",
            "&:hover": {
              bgcolor: "rgba(255,255,255,.2)",
            },
          }}
        >
          <CloseIcon fontSize="small" />
        </IconButton>

        {/* GRID HEADER */}
        <Box
          sx={{
            position: "relative",
            zIndex: 1,
            display: "grid",
            gridTemplateColumns: {
              xs: "36px minmax(0, 1fr)",
              sm: "44px minmax(0, 1fr) auto",
            },
            alignItems: "center",
            columnGap: { xs: 0.8, sm: 1.5 },
            rowGap: { xs: 0.8, sm: 0 },
            pr: { xs: 4, sm: 5 },
            minWidth: 0,
          }}
        >
          <Box
            sx={{
              gridColumn: 1,
              gridRow: 1,
              width: { xs: 36, sm: 44 },
              height: { xs: 36, sm: 44 },
              flexShrink: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 2.5,
              color: "#fff",
              background:
                "linear-gradient(145deg, #fbbf24 0%, #f59e0b 45%, #ea580c 100%)",
              boxShadow:
                "0 4px 14px rgba(245,158,11,.35), inset 0 1px 2px rgba(255,255,255,.4)",
              border: "1px solid rgba(255,255,255,.35)",
            }}
          >
            {submitted ? (
              <EmojiEventsIcon sx={{ fontSize: { xs: 22, sm: 27 } }} />
            ) : (
              <ExploreIcon sx={{ fontSize: { xs: 22, sm: 27 } }} />
            )}
          </Box>

          <Box
            sx={{
              gridColumn: 2,
              gridRow: 1,
              minWidth: 0,
            }}
          >
            <Typography
              sx={{
                fontWeight: 900,
                fontSize: { xs: 13, sm: 15 },
                letterSpacing: { xs: 0, sm: 0.5 },
                lineHeight: 1.25,
                color: "#fff",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {timeExpired
                ? "HẾT THỜI GIAN – ĐÃ CHẤM ĐIỂM!"
                : submitted
                ? "CHINH PHỤC KHO BÁU THÀNH CÔNG!"
                : mapTitle}
            </Typography>

            <Typography
              sx={{
                mt: 0.3,
                fontSize: { xs: 11, sm: 12.5 },
                fontWeight: 500,
                color: "rgba(219,234,254,.9)",
                lineHeight: 1.35,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {submitted
                ? `Đã hoàn thành ${completedStages}/${totalStages} chặng hoạt động · Điểm: ${score}`
                : `Chặng ${currentStage.number}/${totalStages || 6}: ${
                    currentStage.title
                  }`}
            </Typography>
          </Box>

          {/* ĐỒNG HỒ + CHIP CẤU HÌNH */}
          <Box
            sx={{
              gridColumn: { xs: 2, sm: 3 },
              gridRow: { xs: 2, sm: 1 },
              display: "flex",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 1,
            }}
          >
            {isCountdownActive && (
              <Chip
                icon={
                  <TimerIcon
                    sx={{
                      color: isLowTime ? "#fef08a !important" : "#fff !important",
                      fontSize: 16,
                    }}
                  />
                }
                label={formatTime(timeLeft)}
                size="small"
                sx={{
                  height: 30,
                  color: "#fff",
                  bgcolor: isLowTime
                    ? "rgba(220, 38, 38, 0.85)"
                    : "rgba(15, 23, 42, 0.32)",
                  border: isLowTime
                    ? "1px solid #fca5a5"
                    : "1px solid rgba(255,255,255,.28)",
                  fontWeight: 800,
                  fontSize: 12.5,
                  fontVariantNumeric: "tabular-nums",
                }}
              />
            )}

            <Chip
              icon={
                <SettingsIcon sx={{ color: "#fff !important", fontSize: 16 }} />
              }
              label="Cấu hình"
              onClick={() => setConfigOpen(true)}
              disabled={timeExpired}
              size="small"
              sx={{
                height: 30,
                color: "#fff",
                bgcolor: "rgba(255,255,255,.10)",
                border: "1px solid rgba(255,255,255,.2)",
                fontWeight: 600,
                fontSize: 12,
                cursor: "pointer",
                "&:hover": {
                  bgcolor: "rgba(255,255,255,.2)",
                },
              }}
            />
          </Box>
        </Box>
      </Box>

      {/* BODY */}
      <Box sx={{ p: { xs: 1.5, sm: 2.25 } }}>
        <QuizLoading loading={loading} progress={progress} />

        {/* BẢN ĐỒ */}
        {!loading && totalStages > 0 && !compactMap && (
          <Box sx={{ mb: 1.25, display: "flex", justifyContent: "center" }}>
            <Box
              sx={{
                position: "relative",
                width: "100%",
                maxWidth: isTeacherMode ? 820 : 420,
                height: isTeacherMode
                  ? { xs: 210, sm: 290 }
                  : { xs: 125, sm: 155 },
                borderRadius: 2.5,
                overflow: "hidden",
                boxShadow: "0 6px 18px rgba(15, 23, 42, 0.14)",
                bgcolor: activeTheme.light,
                transition: "max-width 0.25s ease, height 0.25s ease",
              }}
            >
              {mapImageSrc && (
                <Box
                  component="img"
                  src={mapImageSrc}
                  alt={activeTheme.name}
                  sx={{
                    position: "absolute",
                    inset: 0,
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                  }}
                />
              )}

              {/* ĐƯỜNG NỐI */}
              <Box
                component="svg"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                sx={{
                  position: "absolute",
                  inset: 0,
                  width: "100%",
                  height: "100%",
                  pointerEvents: "none",
                }}
              >
                <polyline
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth={isLargeMap ? "1.6" : "1.3"}
                  strokeDasharray="2.5 2"
                  points={stageList
                    .map((s) => `${s.coord.x},${s.coord.y}`)
                    .join(" ")}
                />
              </Box>

              {/* CÁC MỐC CHẶNG */}
              {stageList.map((st, idx) => {
                const stageQuestion = activeQuestions[idx];

                const stageResult = stageQuestion?.id
                  ? checkedQuestions[stageQuestion.id]
                  : null;

                const isCompleted =
                  stageResult?.checked === true &&
                  stageResult?.isCorrect === true;

                const isFailed =
                  playMode === "assessment" &&
                  stageResult?.checked === true &&
                  stageResult?.isCorrect === false;

                const isCurrent =
                  !submitted &&
                  idx === currentIndex &&
                  !isCompleted &&
                  !isFailed;

                return (
                  <Box
                    key={st.number}
                    sx={{
                      position: "absolute",
                      left: `${st.coord.x}%`,
                      top: `${st.coord.y}%`,
                      transform: "translate(-50%, -50%)",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      zIndex: isCurrent ? 3 : 2,
                    }}
                  >
                    <Box
                      sx={{
                        width: isLargeMap
                          ? isCurrent
                            ? 34
                            : 28
                          : isCurrent
                          ? 25
                          : 20,
                        height: isLargeMap
                          ? isCurrent
                            ? 34
                            : 28
                          : isCurrent
                          ? 25
                          : 20,
                        borderRadius: "50%",
                        bgcolor: isCompleted
                          ? "#16a34a"
                          : isFailed
                          ? "#dc2626"
                          : isCurrent
                          ? "#f59e0b"
                          : "#ffffff",
                        color:
                          isCompleted || isFailed || isCurrent
                            ? "#ffffff"
                            : "#1e293b",
                        border: isCompleted
                          ? "2px solid #86efac"
                          : isFailed
                          ? "2px solid #fecaca"
                          : isCurrent
                          ? "2.5px solid #fef08a"
                          : "2px solid #0f172a",
                        boxShadow: isCompleted
                          ? "0 0 0 3px rgba(22, 163, 74, 0.2)"
                          : isFailed
                          ? "0 0 0 3px rgba(220, 38, 38, 0.2)"
                          : isCurrent
                          ? "0 0 0 4px rgba(245, 158, 11, 0.35)"
                          : "0 2px 5px rgba(0,0,0,0.25)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontWeight: 800,
                        fontSize: isLargeMap
                          ? isCurrent
                            ? 13
                            : 11.5
                          : isCurrent
                          ? 11
                          : 10,
                      }}
                    >
                      {st.number}
                    </Box>

                    <Box
                      sx={{
                        mt: 0.35,
                        px: isLargeMap ? 1 : 0.7,
                        py: isLargeMap ? 0.2 : 0.08,
                        borderRadius: 1,
                        bgcolor: isCompleted
                          ? "rgba(22, 101, 52, 0.9)"
                          : isFailed
                          ? "rgba(185, 28, 28, 0.92)"
                          : "rgba(15, 23, 42, 0.78)",
                        color: "#fff",
                        fontSize: isLargeMap ? 10.5 : 8.5,
                        fontWeight: 700,
                        whiteSpace: "nowrap",
                      }}
                    >
                      Chặng {st.number}
                    </Box>
                  </Box>
                );
              })}
            </Box>
          </Box>
        )}

        {/* MÀN HÌNH KẾT QUẢ - GIỮ NGUYÊN ĐIỀU KIỆN HIỂN THỊ */}
        {!loading && submitted && totalStages > 0 && (
          <Paper
            elevation={0}
            sx={{
              p: { xs: 2, sm: 3 },
              borderRadius: 3,
              bgcolor: timeExpired ? "#fff7ed" : "#f0fdf4",
              border: timeExpired
                ? "1.5px solid #fdba74"
                : "1.5px solid #86efac",
              textAlign: "center",
            }}
          >
            {/* BIỂU TƯỢNG */}
            <Box
              sx={{
                width: 54,
                height: 54,
                borderRadius: 2.5,
                bgcolor: timeExpired ? "#ffedd5" : "#dcfce7",
                color: timeExpired ? "#ea580c" : "#16a34a",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                mb: 1,
              }}
            >
              {timeExpired ? (
                <TimerIcon sx={{ fontSize: 40 }} />
              ) : (
                <EmojiEventsIcon sx={{ fontSize: 30, color: "#f59e0b" }} />
              )}
            </Box>

            {/* TIÊU ĐỀ */}
            <Typography
              sx={{
                fontWeight: 900,
                fontSize: { xs: 18, sm: 22 },
                color: timeExpired ? "#9a3412" : "#166534",
                letterSpacing: 0.3,
              }}
            >
              {timeExpired
                ? "ĐÃ KẾT THÚC THỜI GIAN LÀM BÀI"
                : "CHINH PHỤC KHO BÁU THÀNH CÔNG!"}
            </Typography>

            <Typography
              sx={{
                mt: 0.5,
                fontSize: { xs: 13, sm: 14 },
                fontWeight: 600,
                color: timeExpired ? "#9a3412" : "#15803d",
              }}
            >
              {timeExpired
                ? `Đã hết thời gian làm bài (${timeLimitMinutes} phút)`
                : `Đã hoàn thành ${completedStages}/${totalStages} chặng hoạt động`}
            </Typography>

            {/* THÔNG TIN HỌC SINH */}
            <Box
              sx={{
                mt: 1.2,
                mb: 1,
                p: { xs: 1.2, sm: 1.6 },
                width: { xs: "fit-content", sm: 360 },
                maxWidth: "100%",
                mx: "auto",
                borderRadius: 2.5,
                bgcolor: "#ffffff",
                border: timeExpired
                  ? "1.5px solid #fed7aa"
                  : "1.5px solid #bbf7d0",
                boxShadow: "0 3px 10px rgba(15, 23, 42, 0.05)",
                textAlign: "center",
              }}
            >
              <Typography
                sx={{
                  mt: 0.5,
                  fontSize: { xs: 21, sm: 26 },
                  fontWeight: 700,
                  color: "#1e293b",
                  lineHeight: 1.4,
                }}
              >
                {capitalizeName(studentName || "Chưa có tên")}
              </Typography>

              {/* LỚP */}
              <Box
                sx={{
                  mt: 0.5,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 0.5,
                  px: 1.2,
                  py: 0.35,
                  borderRadius: 5,
                  bgcolor: "#eff6ff",
                  color: "#1d4ed8",
                }}
              >
                <Typography sx={{ fontSize: 13, fontWeight: 800 }}>
                  Lớp {studentClass || "Chưa xác định"}
                </Typography>
              </Box>

              {/* TỔNG ĐIỂM */}
              <Box
                sx={{
                  mt: 2,
                  display: "flex",
                  justifyContent: "center",
                }}
              >
                <Box
                  sx={{
                    mt: 1.2,
                    display: "flex",
                    justifyContent: "center",
                  }}
                >
                  <Box
                    sx={{
                      minWidth: 115,
                      px: 2.2,
                      py: 0.8,
                      borderRadius: 2.5,
                      background: "transparent",
                      border: "2px solid #ef4444",
                      boxShadow: "0 0 0 3px rgba(239, 68, 68, 0.10)",
                      textAlign: "center",
                    }}
                  >
                    <Typography
                      sx={{
                        fontSize: 10,
                        fontWeight: 800,
                        color: "#64748b",
                        letterSpacing: 0.8,
                      }}
                    >
                      TỔNG ĐIỂM
                    </Typography>

                    <Typography
                      sx={{
                        mt: 0.2,
                        fontSize: { xs: 25, sm: 29 },
                        fontWeight: 900,
                        color: "#dc2626",
                        lineHeight: 1.15,
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {score}
                    </Typography>
                  </Box>
                </Box>
              </Box>
            </Box>

            {/* DANH SÁCH PHẦN THƯỞNG */}
            {rewardSummaryList.length > 0 && (
              <Stack
                direction="row"
                flexWrap="wrap"
                justifyContent="center"
                gap={1}
                sx={{ mt: 1.75, mb: 2.25 }}
              >
                {rewardSummaryList.map((item, idx) => (
                  <Box
                    key={`${item}-${idx}`}
                    sx={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 0.6,
                      px: 1.3,
                      py: 0.5,
                      borderRadius: 2,
                      bgcolor: "#ffffff",
                      border: "1px solid #fde68a",
                      color: "#334155",
                      fontSize: 12.5,
                      fontWeight: 700,
                    }}
                  >
                    <CardGiftcardIcon
                      sx={{ fontSize: 15, color: "#ef4444" }}
                    />
                    {item}
                  </Box>
                ))}
              </Stack>
            )}

            {/* NÚT CHƠI LẠI VÀ QUAY LẠI */}
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns:
                  playMode === "practice"
                    ? { xs: "1fr", sm: "1fr 1fr" }
                    : "1fr",
                gap: 1.5,
              }}
            >
              {playMode === "practice" && (
                <Button
                  variant="contained"
                  startIcon={<ReplayIcon />}
                  onClick={handleResetTreasureMap}
                  sx={{
                    py: 1.15,
                    borderRadius: 2,
                    textTransform: "none",
                    fontWeight: 700,
                    fontSize: 14,
                    bgcolor: "#2563eb",
                    boxShadow: "0 4px 12px rgba(37, 99, 235, 0.2)",
                    "&:hover": { bgcolor: "#1d4ed8" },
                  }}
                >
                  Chơi lại
                </Button>
              )}

              <Button
                variant="outlined"
                onClick={() => navigate(-1)}
                sx={{
                  py: 1.15,
                  borderRadius: 2,
                  textTransform: "none",
                  fontWeight: 700,
                  fontSize: 14,
                  bgcolor: "#ffffff",
                  color: "#1e293b",
                  borderColor: "#cbd5e1",
                  "&:hover": {
                    bgcolor: "#f8fafc",
                    borderColor: "#94a3b8",
                  },
                }}
              >
                Quay lại
              </Button>
            </Box>
          </Paper>
        )}

        {/* CHẾ ĐỘ GV */}
        {!loading && !submitted && !timeExpired && isTeacherMode && totalStages > 0 && (
          <Paper
            elevation={0}
            sx={{
              p: { xs: 1.75, sm: 2.5 },
              borderRadius: 3,
              bgcolor: "#ffffff",
              border: "1px solid #e2e8f0",
            }}
          >
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 1,
                flexWrap: "wrap",
              }}
            >
              <Stack direction="row" spacing={0.75} alignItems="center">
                <PlaceIcon sx={{ color: "#ef4444", fontSize: 18 }} />
                <Typography
                  sx={{
                    fontSize: 12.5,
                    fontWeight: 800,
                    color: "#dc2626",
                    letterSpacing: 0.4,
                    textTransform: "uppercase",
                  }}
                >
                  CHẶNG {currentStage.number}/{totalStages} ·{" "}
                  {currentStage.title}
                </Typography>
              </Stack>

              <Stack direction="row" spacing={0.75} alignItems="center">
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<EditIcon sx={{ fontSize: 14 }} />}
                  onClick={handleOpenEditActivity}
                  sx={{
                    textTransform: "none",
                    fontWeight: 700,
                    fontSize: 12,
                    py: 0.3,
                    px: 1.1,
                    borderRadius: 1.5,
                    color: "#0284c7",
                    borderColor: "#bae6fd",
                    bgcolor: "#f0f9ff",
                    "&:hover": {
                      bgcolor: "#e0f2fe",
                      borderColor: "#7dd3fc",
                    },
                  }}
                >
                  Sửa tên hoạt động
                </Button>

                <Button
                  size="small"
                  variant="text"
                  startIcon={
                    compactMap ? <ExpandMoreIcon /> : <ExpandLessIcon />
                  }
                  onClick={() => setCompactMap((prev) => !prev)}
                  sx={{
                    textTransform: "none",
                    fontWeight: 700,
                    fontSize: 12,
                    py: 0.25,
                    px: 1,
                    borderRadius: 1.5,
                    color: "#0284c7",
                    flexShrink: 0,
                  }}
                >
                  {compactMap ? "Mở rộng" : "Thu hẹp"}
                </Button>
              </Stack>
            </Box>

            <Typography
              sx={{
                fontSize: 12.5,
                color: "#64748b",
                mt: 0.4,
                mb: 1.25,
              }}
            >
              Hoàn thành thử thách tại địa danh này để tiến bước tiếp.
            </Typography>

            <Typography
              sx={{
                fontSize: { xs: 15, sm: 16.5 },
                fontWeight: 800,
                color: "#0f172a",
                mb: 2,
              }}
            >
              Hoạt động {currentStage.number}: {currentStage.activityName}
            </Typography>

            <Button
              variant="contained"
              fullWidth
              endIcon={<CheckCircleOutlineIcon sx={{ fontSize: 18 }} />}
              onClick={handleNextStage}
              sx={{
                py: 1.15,
                borderRadius: 2,
                textTransform: "none",
                fontWeight: 700,
                fontSize: 14,
                bgcolor: "#16a34a",
                boxShadow: "0 4px 12px rgba(22, 163, 74, 0.25)",
                "&:hover": { bgcolor: "#15803d" },
              }}
            >
              {isLastStage ? "Chinh phục kho báu" : "Sang chặng tiếp theo"}
            </Button>
          </Paper>
        )}

        {/* CHẾ ĐỘ TRẮC NGHIỆM */}
        {!loading &&
          !submitted &&
          !timeExpired &&
          !isTeacherMode &&
          currentQuestion && (
            <Paper
              elevation={0}
              sx={{
                p: { xs: 1.75, sm: 2.5 },
                borderRadius: 3,
                bgcolor: "#ffffff",
                border: "1px solid #e2e8f0",
              }}
            >
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 1,
                  mb: 1.25,
                }}
              >
                <Stack direction="row" spacing={0.75} alignItems="center">
                  <PlaceIcon sx={{ color: "#ef4444", fontSize: 18 }} />
                  <Typography
                    sx={{
                      fontSize: 12.5,
                      fontWeight: 800,
                      color: "#dc2626",
                      letterSpacing: 0.4,
                      textTransform: "uppercase",
                    }}
                  >
                    CHẶNG {currentStage.number}/{totalStages} ·{" "}
                    {currentStage.title}
                  </Typography>
                </Stack>

                {totalStages > 0 && (
                  <Button
                    size="small"
                    variant="text"
                    startIcon={
                      compactMap ? <ExpandMoreIcon /> : <ExpandLessIcon />
                    }
                    onClick={() => setCompactMap((prev) => !prev)}
                    sx={{
                      textTransform: "none",
                      fontWeight: 700,
                      fontSize: 12,
                      py: 0.25,
                      px: 1,
                      borderRadius: 1.5,
                      color: "#0284c7",
                      flexShrink: 0,
                    }}
                  >
                    {compactMap ? "Mở rộng" : "Thu hẹp"}
                  </Button>
                )}
              </Box>

              <QuizQuestion
                currentQuestion={currentQuestion}
                currentIndex={currentIndex}
                answers={answers}
                setAnswers={setAnswers}
                setQuestions={setQuestions}
                submitted={
                  submitted ||
                  timeExpired ||
                  (playMode === "assessment" && isCurrentChecked)
                }
                started={
                  started &&
                  !timeExpired &&
                  !(playMode === "assessment" && isCurrentChecked)
                }
                choXemDapAn={playMode === "practice" && choXemDapAn}
                setZoomImage={setZoomImage}
                handleSingleSelect={handleSingleSelect}
                handleMultipleSelect={handleMultipleSelect}
                handleMatchSelect={handleMatchSelect}
                handleDragEnd={handleDragEnd}
                reorder={reorder}
                normalizeValue={normalizeValue}
                ratio={ratio}
              />

              {!isEmptyQuestion && (
                <Box sx={{ mt: 2 }}>
                  {!isCurrentChecked ? (
                    <Button
                      variant="contained"
                      startIcon={<CheckCircleOutlineIcon />}
                      onClick={handleCheckCurrentAnswer}
                      sx={{
                        borderRadius: 2,
                        textTransform: "none",
                        fontWeight: 700,
                        px: 2.2,
                        py: 0.95,
                        bgcolor: "#0284c7",
                        boxShadow: "0 4px 12px rgba(2, 132, 199, 0.25)",
                        "&:hover": { bgcolor: "#0369a1" },
                      }}
                    >
                      KIỂM TRA ĐÁP ÁN
                    </Button>
                  ) : isCurrentCorrect ? (
                    <Stack spacing={1.4}>
                      <Stack
                        direction={{ xs: "column", sm: "row" }}
                        spacing={{ xs: 1, sm: 2 }}
                        alignItems={{ xs: "flex-start", sm: "center" }}
                      >
                        <Box
                          sx={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 0.8,
                            px: 1.75,
                            py: 0.8,
                            borderRadius: 2,
                            bgcolor: "#f0fdf4",
                            border: "1px solid #86efac",
                            color: "#15803d",
                            fontWeight: 700,
                            fontSize: 13.5,
                          }}
                        >
                          <CheckCircleOutlineIcon sx={{ fontSize: 18 }} />
                          Chính xác! Em trả lời rất tốt.
                        </Box>

                        <Stack direction="row" spacing={0.6} alignItems="center">
                          <CardGiftcardIcon
                            sx={{ color: "#ef4444", fontSize: 17 }}
                          />
                          <Typography sx={{ fontSize: 13, color: "#1e293b" }}>
                            Phần thưởng: <strong>{currentStage.reward}</strong>
                          </Typography>
                        </Stack>
                      </Stack>

                      <Button
                        variant="contained"
                        fullWidth
                        onClick={handleNextStage}
                        sx={{
                          py: 1.15,
                          borderRadius: 2,
                          textTransform: "none",
                          fontWeight: 700,
                          fontSize: 14,
                          bgcolor: "#16a34a",
                          boxShadow: "0 4px 12px rgba(22, 163, 74, 0.25)",
                          "&:hover": { bgcolor: "#15803d" },
                        }}
                      >
                        {isLastStage
                          ? "Chinh phục kho báu →"
                          : "Đi tới chặng tiếp theo →"}
                      </Button>
                    </Stack>
                  ) : (
                    <Stack spacing={1.4}>
                      <Stack direction="row" spacing={1.5} alignItems="center">
                        <Button
                          variant="contained"
                          disabled
                          startIcon={<CheckCircleOutlineIcon />}
                          sx={{
                            borderRadius: 2,
                            textTransform: "none",
                            fontWeight: 700,
                            px: 2.2,
                            py: 0.95,
                            "&.Mui-disabled": {
                              background: "#e2e8f0",
                              backgroundColor: "#e2e8f0",
                              color: "#94a3b8",
                              boxShadow: "none",
                            },
                          }}
                        >
                          KIỂM TRA ĐÁP ÁN
                        </Button>

                        {playMode === "practice" && (
                          <Button
                            variant="outlined"
                            startIcon={<ReplayIcon />}
                            onClick={handleRetryCurrentStage}
                            sx={{
                              borderRadius: 2,
                              textTransform: "none",
                              fontWeight: 700,
                              px: 2,
                              py: 0.9,
                              color: "#0f172a",
                              borderColor: "#cbd5e1",
                              bgcolor: "#fff",
                              "&:hover": {
                                bgcolor: "#f8fafc",
                                borderColor: "#94a3b8",
                              },
                            }}
                          >
                            LÀM LẠI
                          </Button>
                        )}
                      </Stack>

                      <Box
                        sx={{
                          width: "100%",
                          p: 1.5,
                          borderRadius: 2,
                          bgcolor: "#fffbeb",
                          border: "1px solid #fcd34d",
                        }}
                      >
                        <Stack
                          direction="row"
                          spacing={0.8}
                          alignItems="center"
                          sx={{
                            color: "#ea580c",
                            fontWeight: 700,
                            fontSize: 13.5,
                          }}
                        >
                          <CancelOutlinedIcon sx={{ fontSize: 18 }} />
                          <span>
                            Chưa chính xác! Em hãy xem đáp án đúng nhé.
                          </span>
                        </Stack>

                        
                        {(() => {
                          const q = currentQuestion;
                          const options = Array.isArray(q.options) ? q.options : [];

                          const getText = (value) => {
                            if (value && typeof value === "object") {
                              return value.text ?? value.label ?? "";
                            }
                            return String(value ?? "");
                          };

                          const getImage = (value) => {
                            return value && typeof value === "object"
                              ? value.image ?? null
                              : null;
                          };

                          const renderOption = (value, index, control = null) => (
                            <Paper
                              key={index}
                              variant="outlined"
                              sx={{
                                display: "flex",
                                alignItems: "center",
                                gap: 1,
                                p: 1,
                                borderRadius: 1.5,
                                borderColor: "#cbd5e1",
                                bgcolor: "#fff",
                              }}
                            >
                              {control}
                              {getImage(value) && (
                                <Box
                                  component="img"
                                  src={getImage(value)}
                                  alt=""
                                  sx={{
                                    width: 55,
                                    maxHeight: 65,
                                    objectFit: "contain",
                                    borderRadius: 1,
                                  }}
                                />
                              )}
                              <Typography
                                sx={{
                                  fontSize: 13.5,
                                  fontWeight: 600,
                                  color: "#0f172a",
                                  minWidth: 0,
                                  overflowWrap: "anywhere",
                                }}
                                dangerouslySetInnerHTML={{ __html: getText(value) }}
                              />
                            </Paper>
                          );

                          let answerContent = null;

                          // 1. MỘT ĐÁP ÁN
                          if (q.type === "single") {
                            const correctIndex =
                              q.correctIndex ??
                              (Array.isArray(q.correct) ? q.correct[0] : q.correct);

                            answerContent = options.map((option, index) =>
                              Number(index) === Number(correctIndex)
                                ? renderOption(
                                    option,
                                    index,
                                    <Radio checked disabled size="small" color="success" />
                                  )
                                : null
                            );
                          }

                          // 2. NHIỀU ĐÁP ÁN
                          else if (q.type === "multiple") {
                            const correctIndexes =
                              q.correctIndexes ?? q.correctArray ?? q.correct ?? [];

                            const correctSet = new Set(
                              (Array.isArray(correctIndexes) ? correctIndexes : [correctIndexes])
                                .map(Number)
                            );

                            answerContent = options.map((option, index) =>
                              correctSet.has(index)
                                ? renderOption(
                                    option,
                                    index,
                                    <Checkbox checked disabled size="small" color="success" />
                                  )
                                : null
                            );
                          }

                          // 3. SẮP XẾP
                          else if (q.type === "sort") {
                            const correctTexts = Array.isArray(q.correctTexts)
                              ? q.correctTexts
                              : [];

                            answerContent = correctTexts.map((item, index) => (
                              <Paper
                                key={index}
                                variant="outlined"
                                sx={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: 1.2,
                                  p: 1,
                                  borderRadius: 1.5,
                                  borderColor: "#bbdefb",
                                  bgcolor: "#fff",
                                }}
                              >
                                <Box
                                  sx={{
                                    width: 25,
                                    height: 25,
                                    flexShrink: 0,
                                    borderRadius: "50%",
                                    bgcolor: "#dbeafe",
                                    color: "#1d4ed8",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    fontSize: 12,
                                    fontWeight: 800,
                                  }}
                                >
                                  {index + 1}
                                </Box>

                                {getImage(item) && (
                                  <Box
                                    component="img"
                                    src={getImage(item)}
                                    alt=""
                                    sx={{
                                      width: 55,
                                      maxHeight: 65,
                                      objectFit: "contain",
                                      borderRadius: 1,
                                    }}
                                  />
                                )}

                                <Typography
                                  sx={{
                                    fontSize: 13.5,
                                    fontWeight: 600,
                                    color: "#0f172a",
                                  }}
                                  dangerouslySetInnerHTML={{ __html: getText(item) }}
                                />
                              </Paper>
                            ));
                          }

                          // 4. NỐI CẶP
                          
                          

                          // 4. NỐI CẶP (MATCHING)
                          else if (q.type === "matching") {
                            const correctArray = Array.isArray(q.correct)
                              ? q.correct
                              : Array.isArray(q.correctArray)
                              ? q.correctArray
                              : [];

                            const leftOptions = q.pairs || [];
                            const rightOptions = q.rightOptions || [];

                            // Câu trả lời của học sinh
                            const userOrder = answers?.[q.id] || [];

                            // Loại bỏ thẻ HTML, giữ lại nội dung văn bản
                            const stripHtml = (value) => {
                              if (!value) return "";

                              return String(value)
                                .replace(/<p[^>]*>/gi, "")
                                .replace(/<\/p>/gi, " ")
                                .replace(/<br\s*\/?>/gi, " ")
                                .replace(/<[^>]*>/g, "")
                                .replace(/&nbsp;/gi, " ")
                                .replace(/&amp;/gi, "&")
                                .replace(/&lt;/gi, "<")
                                .replace(/&gt;/gi, ">")
                                .replace(/&quot;/gi, '"')
                                .replace(/&#39;/gi, "'")
                                .replace(/\s+/g, " ")
                                .trim();
                            };

                            answerContent = (
                              <Box
                                sx={{
                                  width: "100%",
                                  py: 0.3,
                                }}
                              >
                                <Stack spacing={1}>
                                  {correctArray.map((rightIndex, leftIndex) => {
                                    const index = Number(rightIndex);

                                    if (
                                      !Number.isInteger(index) ||
                                      index < 0 ||
                                      index >= rightOptions.length
                                    ) {
                                      return null;
                                    }

                                    // Bỏ qua cặp học sinh đã ghép đúng
                                    if (userOrder[leftIndex] === index) {
                                      return null;
                                    }

                                    const leftItem = leftOptions[leftIndex];

                                    const leftText = stripHtml(
                                      typeof leftItem === "string"
                                        ? leftItem
                                        : leftItem?.left
                                    );

                                    const rightItem = rightOptions[index];

                                    const rightText = stripHtml(
                                      typeof rightItem === "string"
                                        ? rightItem
                                        : rightItem?.text
                                    );

                                    return (
                                      <Stack
                                        key={leftIndex}
                                        direction="row"
                                        alignItems="center"
                                        spacing={1}
                                        sx={{
                                          width: "100%",
                                        }}
                                      >
                                        {/* ĐÁP ÁN BÊN TRÁI */}

                                        <Box
                                          sx={{
                                            flexGrow: ratio?.left ?? 1,
                                            flexBasis: 0,
                                            minWidth: 0,
                                          }}
                                        >
                                          <Typography
                                            sx={{
                                              fontSize: 13,
                                              fontWeight: 700,
                                              color: "#15803d",
                                              whiteSpace: "normal",
                                              overflowWrap: "anywhere",
                                            }}
                                          >
                                            {leftText}
                                          </Typography>
                                        </Box>

                                        {/* ICON GHÉP NỐI */}

                                        <LinkIcon
                                          sx={{
                                            fontSize: 17,
                                            color: "#64748b",
                                            flexShrink: 0,
                                          }}
                                        />

                                        {/* ĐÁP ÁN BÊN PHẢI */}

                                        <Box
                                          sx={{
                                            flexGrow: ratio?.right ?? 1,
                                            flexBasis: 0,
                                            minWidth: 0,
                                          }}
                                        >
                                          <Typography
                                            sx={{
                                              fontSize: 13,
                                              fontWeight: 700,
                                              color: "#15803d",
                                              whiteSpace: "normal",
                                              overflowWrap: "anywhere",
                                            }}
                                          >
                                            {rightText}
                                          </Typography>
                                        </Box>
                                      </Stack>
                                    );
                                  })}
                                </Stack>
                              </Box>
                            );
                          }

                          // 5. ĐÚNG / SAI
                          else if (q.type === "truefalse") {
                            const correctValues = Array.isArray(q.correct)
                              ? q.correct
                              : [];

                            const orderedValues = Array.isArray(q.initialOrder)
                              ? q.initialOrder.map((index) => correctValues[index])
                              : correctValues;

                            answerContent = (
                              <Typography
                                sx={{
                                  fontSize: 13.5,
                                  fontWeight: 700,
                                  color: "#0f172a",
                                }}
                              >
                                {orderedValues
                                  .map((value) => {
                                    const normalized = String(value ?? "").trim().toUpperCase();
                                    return normalized === "Đ" ||
                                      normalized === "D" ||
                                      normalized === "TRUE"
                                      ? "Đúng"
                                      : "Sai";
                                  })
                                  .join(" - ")}
                              </Typography>
                            );
                          }

                          // 6. ĐIỀN KHUYẾT
                          else if (q.type === "fillblank") {
                            const normalizeAcceptedAnswers = (value) => {
                              if (Array.isArray(value)) {
                                return value.map(getText).filter(Boolean);
                              }

                              if (value == null || value === "") return [];

                              return [getText(value)].filter(Boolean);
                            };

                            const blankAnswers = [];

                            // Ô trống thứ nhất
                            const firstAnswers = normalizeAcceptedAnswers(
                              q.acceptedAnswers
                            );

                            if (firstAnswers.length > 0) {
                              blankAnswers.push(firstAnswers);
                            }

                            // Các ô trống tiếp theo
                            if (Array.isArray(q.blanks)) {
                              q.blanks.forEach((blank) => {
                                const accepted = normalizeAcceptedAnswers(
                                  blank?.acceptedAnswers ??
                                  blank?.acceptedAnswer ??
                                  blank?.answer
                                );

                                blankAnswers.push(accepted);
                              });
                            }

                            // Dự phòng nếu dữ liệu đáp án được lưu trong options
                            if (blankAnswers.length === 0 && Array.isArray(q.options)) {
                              q.options.forEach((option) => {
                                blankAnswers.push(
                                  normalizeAcceptedAnswers(
                                    option?.acceptedAnswers ??
                                    option?.text ??
                                    option
                                  )
                                );
                              });
                            }

                            answerContent = blankAnswers.map((answers, index) => (
                              <Paper
                                key={index}
                                variant="outlined"
                                sx={{
                                  p: 1,
                                  borderRadius: 1.5,
                                  borderColor: "#bbf7d0",
                                  bgcolor: "#fff",
                                }}
                              >
                                <Typography
                                  sx={{
                                    fontSize: 13.5,
                                    fontWeight: 700,
                                    color: "#0f172a",
                                  }}
                                >
                                  Ô {index + 1}:{" "}
                                  <Box
                                    component="span"
                                    sx={{
                                      color: "#15803d",
                                      fontWeight: 800,
                                    }}
                                  >
                                    {answers.join(" / ") || "Chưa có dữ liệu đáp án"}
                                  </Box>
                                </Typography>
                              </Paper>
                            ));
                          }



                          // 7. CHỌN HÌNH
                          else if (q.type === "image") {
                            const correctIndexes =
                              q.correctIndexes ?? q.correctArray ?? q.correct ?? [];

                            const correctSet = new Set(
                              (Array.isArray(correctIndexes) ? correctIndexes : [correctIndexes])
                                .map(Number)
                            );

                            answerContent = options.map((option, index) =>
                              correctSet.has(index)
                                ? renderOption(option, index)
                                : null
                            );
                          }

                          if (!answerContent) return null;

                          return (
                            <Box sx={{ mt: 0.8 }}>
                              <Typography
                                sx={{
                                  fontSize: 12.5,
                                  fontWeight: 700,
                                  color: "#334155",
                                  mb: 0.7,
                                }}
                              >
                                Đáp án đúng:
                              </Typography>

                              <Stack spacing={0.7}>
                                {answerContent}
                              </Stack>
                            </Box>
                          );
                        })()}

                      </Box>

                      {playMode === "assessment" && (
                        <Button
                          variant="contained"
                          fullWidth
                          onClick={handleNextStage}
                          sx={{
                            py: 1.15,
                            borderRadius: 2,
                            textTransform: "none",
                            fontWeight: 700,
                            fontSize: 14,
                            bgcolor: "#2563eb",
                            "&:hover": { bgcolor: "#1d4ed8" },
                          }}
                        >
                          {isLastStage
                            ? "Hoàn thành bài kiểm tra"
                            : "Đi tới chặng tiếp theo →"}
                        </Button>
                      )}
                    </Stack>
                  )}
                </Box>
              )}
            </Paper>
          )}
      </Box>
    </Paper>

    {/* DIALOG SỬA TÊN HOẠT ĐỘNG */}
    <Dialog
      open={editActivityOpen}
      onClose={() => setEditActivityOpen(false)}
      maxWidth="xs"
      fullWidth
    >
      <DialogTitle sx={{ fontWeight: 800 }}>
        Sửa tên hoạt động – Chặng {currentStage.number}
      </DialogTitle>
      <DialogContent>
        <TextField
          fullWidth
          size="small"
          label="Tên hoạt động"
          value={activityDraft}
          onChange={(e) => setActivityDraft(e.target.value)}
          sx={{ mt: 1 }}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={() => setEditActivityOpen(false)}>Hủy</Button>
        <Button variant="contained" onClick={handleSaveActivity}>
          Lưu
        </Button>
      </DialogActions>
    </Dialog>

    {/* DIALOG CẤU HÌNH */}
    <TreasureMapConfigDialog
      open={configOpen}
      onClose={() => setConfigOpen(false)}
      themeId={themeId}
      stageCount={configuredStageCount}
      mode={gameMode}
      playMode={playMode}
      onApply={handleApplyConfig}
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
    <IncompleteAnswersDialog
      open={openAlertDialog}
      onClose={() => setOpenAlertDialog(false)}
      unansweredQuestions={unansweredQuestions}
    />

    <ExitConfirmDialog
      open={openExitConfirm}
      onClose={() => setOpenExitConfirm(false)}
    />

    <ImageZoomDialog
      open={Boolean(zoomImage)}
      imageSrc={zoomImage}
      onClose={() => setZoomImage(null)}
    />
  </Box>
);

}