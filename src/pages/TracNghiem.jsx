// ================= REACT =================
import React, {
  useState,
  useEffect,
  useContext,
  useRef,
} from "react";

// ================= MUI =================
import {
  Box,
  Paper,
  Stack,
  Typography,
  IconButton,
  useTheme,
  useMediaQuery,
  Snackbar,
  Alert,
} from "@mui/material";

import AccessTimeIcon from "@mui/icons-material/AccessTime";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";

// ================= FIREBASE =================
import {
  doc,
  getDoc,
} from "firebase/firestore";

import { db } from "../firebase";

// ================= CONTEXT =================
import { ConfigContext } from "../context/ConfigContext";

// ================= ROUTER =================
import {
  useLocation,
  useNavigate,
} from "react-router-dom";

// ================= UTILS =================
import { exportQuizPDF } from "../utils/exportQuizPDF";
import { handleSubmitQuiz } from "../utils/submitQuiz";
import { autoSubmitQuiz } from "../utils/autoSubmitQuiz";
import { buildRuntimeQuestions } from "../utils/buildRuntimeQuestions";
import { processQuestions } from "../utils/processQuestions";
import { getQuizDocId } from "../utils/getQuizDocId";
import { useQuizTimer } from "../utils/useQuizTimer";

// ================= COMPONENTS =================
import QuizSidebar from "../components/quiz/QuizSidebar";
import QuizNavigation from "../components/quiz/QuizNavigation";
import QuizLoading from "../components/quiz/QuizLoading";
import QuizQuestion from "../Types/questions/options/QuizQuestion";
import QuizQuestion_Kahoot from "../Types/questions/options/QuizQuestion_Kahoot";

// ================= DIALOGS =================
import ImageZoomDialog from "../dialog/ImageZoomDialog";
import IncompleteAnswersDialog from "../dialog/IncompleteAnswersDialog";
import ExitConfirmDialog from "../dialog/ExitConfirmDialog";
import ResultDialog from "../dialog/ResultDialog";

// ================= NORMALIZE LOAI KIEM TRA =================

const normalizeExamType = (type = "") => {
  const value = String(type).trim().toLowerCase();

  const aliases = {
    kiemtrabaicu: "kiemtrabaicu",
    ktbc: "kiemtrabaicu",

    phieuhoc: "phieuhoctap",
    phieuhoctap: "phieuhoctap",
    pht: "phieuhoctap",

    bt: "baitap",
    baitap: "baitap",
    baitaptuan: "baitap",

    danhgia: "danhgia",
    danhgiatuan: "danhgia",

    ktdk: "kiemtra",
    kiemtra: "kiemtra",
    kiemtradinhki: "kiemtra",

    ontap: "ontap",

    "treasure-map": "treasure-map",
    ditimkhobau: "treasure-map",

    "knowledge-arena": "knowledge-arena",
    dautruongtrithuc: "knowledge-arena",
  };

  return aliases[value] || value;
};

// ================= ACTIVITY LABEL =================

const getExamTitle = (loaiKiemTra) => {
  switch (loaiKiemTra) {
    case "kiemtrabaicu":
      return "KIỂM TRA BÀI CŨ";

    case "phieuhoctap":
      return "PHIẾU HỌC TẬP";

    case "treasure-map":
      return "ĐI TÌM KHO BÁU";

    case "knowledge-arena":
      return "ĐẤU TRƯỜNG TRI THỨC";

    case "kiemtra":
      return "KTĐK";

    case "ontap":
      return "ÔN TẬP";

    case "danhgia":
      return "ĐÁNH GIÁ TUẦN";

    case "baitap":
    default:
      return "BÀI TẬP TUẦN";
  }
};

// ================= COMPONENT =================

export default function TracNghiem() {
  // ================= CONTEXT / ACCOUNT =================

  const {
    config,
    username: contextUsername,
    configLoading,
  } = useContext(ConfigContext);

  const username = String(contextUsername || "")
    .trim()
    .toLowerCase();

  // ================= ROUTER =================

  const location = useLocation();
  const navigate = useNavigate();
  const locationState = location.state || {};

  // ================= QUIZ STATE =================

  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [quizClass, setQuizClass] = useState("");
  const [score, setScore] = useState(0);

  const answersRef = useRef({});

  // ================= UI STATE =================

  const [openAlertDialog, setOpenAlertDialog] = useState(false);
  const [dialogMode, setDialogMode] = useState("");
  const [unansweredQuestions, setUnansweredQuestions] = useState([]);
  const [openExitConfirm, setOpenExitConfirm] = useState(false);
  const [openResultDialog, setOpenResultDialog] = useState(false);
  const [zoomImage, setZoomImage] = useState(null);
  const [dialogMessage, setDialogMessage] = useState("");
  const [notFoundMessage, setNotFoundMessage] = useState("");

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

  // ================= LOADING / PROCESS =================

  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(0);
  const [saving, setSaving] = useState(false);

  // ================= CONFIG =================

  const [configData, setConfigData] = useState(null);
  const [lessonName, setLessonName] = useState("");
  const [hocKi, setHocKi] = useState("");
  const [monHoc, setMonHoc] = useState("");
  const [choXemDiem, setChoXemDiem] = useState(false);
  const [choXemDapAn, setChoXemDapAn] = useState(false);
  const [timeLimitMinutes, setTimeLimitMinutes] = useState(0);
  const [selectedExamType, setSelectedExamType] = useState("Giữa kỳ I");

  // ================= STUDENT STATE =================

  const [studentId, setStudentId] = useState(
    locationState.studentId || "HS001"
  );

  const [fullname, setFullname] = useState(
    locationState.fullname || "Test"
  );

  const [lop, setLop] = useState(
    locationState.lop || "4.1"
  );

  const [selectedWeek, setSelectedWeek] = useState(
    locationState.selectedWeek || 13
  );

  const [mon, setMon] = useState(
    locationState.mon || "Tin học"
  );

  const [studentResult, setStudentResult] = useState(null);

  // ================= STUDENT INFO =================

  const studentInfo = {
    id: studentId,
    name: fullname,
    className: lop,
    selectedWeek: selectedWeek || 1,
    mon: mon || config?.mon || "Tin học",
  };

  const studentClass = studentInfo.className;
  const studentName = studentInfo.name;

  // ================= THEME =================

  const theme = useTheme();
  const isBelow1024 = useMediaQuery("(max-width:1023px)");
  const [showSidebar, setShowSidebar] = useState(true);

  // ================= CONTROL =================

  const [started, setStarted] = useState(false);

  // ================= DISPLAY =================

  const hocKiDisplay = config?.hocKy || "Cuối kỳ I";

  const monHocDisplay =
    studentInfo.mon || config?.mon || "Tin học";

  // ================= FILL BLANK =================

  const [fillBlankStatus, setFillBlankStatus] = useState({});

  // ================= CHECK STUDENT INFO =================

  useEffect(() => {
    if (!studentInfo.id || !studentInfo.name || !studentClass) {
      console.warn(
        "❌ Thiếu dữ liệu học sinh, quay lại danh sách"
      );

      navigate("/hoc-sinh", {
        replace: true,
      });
    }
  }, [
    studentInfo.id,
    studentInfo.name,
    studentClass,
    navigate,
  ]);

  // ================= MATCH SELECT =================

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

  // ================= SYNC ANSWERS =================

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  // ================= NOT FOUND DIALOG =================

  const showNotFoundDialog = (msg) => {
    setDialogMessage(msg);
    setDialogMode("notFound");
    setOpenResultDialog(true);
  };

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

  // ================= MAP SEMESTER =================

  function mapHocKyToDocKey(loaiKT) {
    switch (loaiKT) {
      case "Giữa kỳ I":
        return "GKI";

      case "Cuối kỳ I":
        return "CKI";

      case "Giữa kỳ II":
        return "GKII";

      case "Cuối năm":
        return "CN";

      default:
        console.warn(
          "❌ Loại kiểm tra không xác định:",
          loaiKT
        );

        return "UNKNOWN";
    }
  }

  // ================= QUESTION MAX SCORE =================

  const getQuestionMax = (q) => {
    if (typeof q.scoreTotal === "number") {
      return q.scoreTotal;
    }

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

  const maxScore = questions.reduce(
    (sum, q) => sum + getQuestionMax(q),
    0
  );

  const currentQuestion = questions[currentIndex] || null;

  const isEmptyQuestion =
    currentQuestion?.question === "";

  // ================= TIMER =================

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
        setOpenResultDialog,
        questions,
        answers: answersRef.current,
        startTime,
        db,
        config,
        configData,
        username,
        selectedWeek,
        getQuestionMax,
        capitalizeName,
        mapHocKyToDocKey,
        formatTime,
        exportQuizPDF,
      });
    },
  });

  // ================= FETCH CONFIG AND QUESTIONS =================

  useEffect(() => {
    if (configLoading) return;

    if (!username) {
      setLoading(false);
      setQuestions([]);

      setSnackbar({
        open: true,
        message: "❌ Không xác định được tài khoản đăng nhập!",
        severity: "error",
      });

      return;
    }

    let isMounted = true;

    const fetchQuestions = async () => {
      try {
        setLoading(true);
        setProgress(0);

        console.group("🔍 KIỂM TRA QUÁ TRÌNH TẢI ĐỀ");

        // ================= LOAD ACCOUNT CONFIG =================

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
          throw new Error(
            `Không tìm thấy USERS/${username}/CONFIG/config`
          );
        }

        const loadedConfig = configSnap.data();

        // ================= IDENTIFY EXAM TYPE =================

        const loaiKiemTra = normalizeExamType(
          loadedConfig.loaiKiemTra
        );

        if (!loaiKiemTra) {
          throw new Error(
            `Loại kiểm tra không hợp lệ: ${loadedConfig.loaiKiemTra || "Chưa cấu hình"}`
          );
        }

        const namHoc = loadedConfig.namHoc;

        const finalConfig = {
          ...loadedConfig,
          loaiKiemTra,
        };

        setConfigData(finalConfig);

        // ================= CONFIG VALUES =================

        const hocKiFromConfig = loadedConfig.hocKy || "";
        const monHocFromConfig = loadedConfig.mon || "";
        const loadedTimeLimit = Number(loadedConfig.timeLimit ?? 0);

        setTimeLimitMinutes(loadedTimeLimit);
        setChoXemDiem(loadedConfig.choXemDiem ?? false);
        setChoXemDapAn(loadedConfig.choXemDapAn ?? false);

        setSelectedExamType(
          hocKiFromConfig || "Giữa kỳ I"
        );

        setHocKi(hocKiFromConfig);
        setMonHoc(monHocFromConfig);

        setProgress(30);

        // ================= VALIDATE STUDENT CLASS =================

        const classValue = String(
          studentInfo.className || ""
        );

        const classNumber = classValue.match(/\d+/)?.[0];

        if (!classNumber) {
          throw new Error(
            `Không xác định được lớp: ${classValue}`
          );
        }

        const classLabel = `Lớp ${classNumber}`;

        // ================= VALIDATE CONFIG TARGET =================

        const collectionName = String(
          loadedConfig.collection || ""
        ).trim();

        const configuredDocId = String(
          loadedConfig.deTracNghiem || ""
        ).trim();

        // Các loại hoạt động đều lấy đích từ cấu hình.
        // Không tự tạo mã đề nếu quản trị đã lưu mã đề.
       if (loaiKiemTra !== "kiemtra") {
        if (!collectionName) {
          throw new Error(
            `CONFIG chưa có collection cho loại ${loaiKiemTra}.`
          );
        }

        if (!configuredDocId) {
          throw new Error(
            `CONFIG chưa có deTracNghiem cho loại ${loaiKiemTra}.`
          );
        }
      }

          // ================= GET EXAM DOC ID =================

        const result = await getQuizDocId({
          db,
          username,
          configData: finalConfig,
          namHoc,
          classLabel,
          hocKiFromConfig,
          monHocFromConfig,
          studentInfo,
          setNotFoundMessage,
          loaiKiemTra,
          examType: loaiKiemTra,
        });

        if (!isMounted) return;

        if (!result) {
          throw new Error(
            `Không tìm thấy đề cho loại ${loaiKiemTra}.`
          );
        }

        const docId = String(
          result.docId || configuredDocId
        ).trim();

        const finalCollectionName = String(
          result.collectionName || collectionName
        ).trim();

        if (!docId || !finalCollectionName) {
          throw new Error(
            "Thông tin collection hoặc document ID không hợp lệ."
          );
        }

        // Ôn tập cho phép dùng kết quả do getQuizDocId dò được trong DE_ONTAP_{namHoc}
        if (
          loaiKiemTra !== "ontap" &&
          loaiKiemTra !== "kiemtra" &&
          (docId !== configuredDocId ||
            finalCollectionName !== collectionName)
        ) {
          throw new Error(
            `Đề trả về không khớp cấu hình. CONFIG: ${collectionName}/${configuredDocId}; Kết quả: ${finalCollectionName}/${docId}`
          );
        }

        // ================= LOAD EXAM =================

        setTimeLeft(loadedTimeLimit * 60);

        const examRef = doc(
          db,
          "USERS",
          username,
          finalCollectionName,
          docId
        );

        const examPath =
          `USERS/${username}/${finalCollectionName}/${docId}`;

        const docSnap = await getDoc(examRef);

        if (!isMounted) return;

        if (!docSnap.exists()) {
          throw new Error(
            `Không tìm thấy đề: ${examPath}`
          );
        }

        setProgress(60);

        const data = docSnap.data();

        // ================= META =================

        setQuizClass(data.class || "");

        setHocKi(
          data.semester || hocKiFromConfig
        );

        setMonHoc(
          data.subject || monHocFromConfig
        );

        setLessonName(data.lessonName || "");

        window.currentHocKi =
          data.semester || hocKiFromConfig;

        window.currentMonHoc =
          data.subject || monHocFromConfig;

        // ================= PROCESS QUESTIONS =================

        processQuestions({
          data,
          buildRuntimeQuestions,
          setQuestions,
          setStarted,
          setProgress,
          setAnswers,
        });

      } catch (err) {
        console.error("❌ Lỗi khi load câu hỏi:", err);

        if (isMounted) {
          setQuestions([]);
          setStarted(false);

          const danhSachLoaiDe = {
            kiemtrabaicu: "KTBC",
            phieuhoctap: "Phiếu học tập",
            baitap: "Bài tập tuần",
            danhgia: "Đánh giá tuần",
            kiemtra: "KTĐK",
            ontap: "Ôn tập",
            "treasure-map": "Đi tìm kho báu",
            "knowledge-arena": "Đấu trường tri thức",
          };

          const maLoaiDe = String(
            config?.loaiKiemTra ||
            configData?.loaiKiemTra ||
            loaiKiemTra ||
            ""
          )
            .trim()
            .toLowerCase();

          const tenLoaiDe =
            danhSachLoaiDe[maLoaiDe] || loaiKiemTra || "Chưa xác định";

          setSnackbar({
            open: true,
            message: `❌ Lỗi không tìm thấy đề: ${tenLoaiDe} - ${mon} - Tuần ${selectedWeek}`,
            severity: "error",
          });
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }

        console.groupEnd();
      }
    };

    fetchQuestions();

    return () => {
      isMounted = false;
    };
  }, [username, configLoading]);

  // ================= SUBMIT QUIZ =================

  const handleSubmit = () =>
    handleSubmitQuiz({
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
      setOpenResultDialog,
      questions,
      answers,
      startTime,
      db,
      config,
      configData,
      username,
      selectedWeek,
      getQuestionMax,
      capitalizeName,
      mapHocKyToDocKey,
      formatTime,
      exportQuizPDF,
    });

  // ================= AUTO SUBMIT =================

  const autoSubmit = () => {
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
      setOpenResultDialog,
      questions,
      answers: answersRef.current,
      startTime,
      db,
      config,
      configData,
      username,
      selectedWeek,
      getQuestionMax,
      capitalizeName,
      mapHocKyToDocKey,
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

    if (!destination || submitted || !started) {
      return;
    }

    const question = questions[currentIndex];

    if (!question) return;

    const options =
      question.shuffledOptions ||
      question.options ||
      [];

    const getWord = (item) =>
      typeof item === "string"
        ? item
        : item?.text || "";

    setQuestions((prev) => {
      const updated = [...prev];

      const q = {
        ...updated[currentIndex],
      };

      const filled = [...(q.filled || [])];

      // Kéo từ ngân hàng vào ô trống
      if (
        source.droppableId === "words" &&
        destination.droppableId.startsWith("blank-")
      ) {
        const wordIndex = Number(
          draggableId.replace("word-", "")
        );

        const blankIndex = Number(
          destination.droppableId.replace(
            "blank-",
            ""
          )
        );

        const word = options[wordIndex];
        const text = getWord(word);

        if (!text) return prev;

        if (
          filled.some(
            (item, index) =>
              index !== blankIndex &&
              item === text
          )
        ) {
          return prev;
        }

        filled[blankIndex] = text;
      }

      // Kéo từ ô trống trở lại ngân hàng
      if (
        source.droppableId.startsWith("blank-") &&
        destination.droppableId === "words"
      ) {
        const blankIndex = Number(
          source.droppableId.replace(
            "blank-",
            ""
          )
        );

        filled[blankIndex] = "";
      }

      q.filled = filled;

      updated[currentIndex] = q;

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

  // ================= QUESTION DISPLAY =================

  const ratio =
    currentQuestion?.columnRatio || {
      left: 1,
      right: 1,
    };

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

  // ================= EXIT =================

  const handleExit = () => {
    if (submitted) {
      navigate(-1);
    } else {
      setOpenExitConfirm(true);
    }
  };

  // ================= SIDEBAR =================

  const sidebarConfig = React.useMemo(() => {
    if (isBelow1024) return null;

    return {
      width: 260,
      cols: 5,
    };
  }, [isBelow1024]);

  const hasSidebar =
    sidebarConfig && questions.length > 0;

  const isSidebarVisible =
    hasSidebar && showSidebar;

  // ================= CURRENT QUESTION =================

  const reviewMode = submitted && choXemDapAn;

  const loaiKiemTra = normalizeExamType(
    configData?.loaiKiemTra
  );

  const examTitle = getExamTitle(loaiKiemTra);

  // ================= RETURN =================

  return (
    <Box
      id="quiz-container"
      sx={{
        minHeight: "100vh",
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
        display: "flex",
        justifyContent: "center",
      }}
    >
      {/* ================= WRAPPER ================= */}

      <Box
        sx={{
          display: "flex",
          width: "100%",
          maxWidth: isSidebarVisible ? 1280 : 1000,
          gap: 2,
          alignItems: "flex-start",
        }}
      >
        {/* ================= MAIN PAPER ================= */}

        <Paper
          sx={{
            p: 0,
            borderRadius: 3,
            width: "100%",
            minHeight: {
              xs: "auto",
              sm: 650,
            },
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            position: "relative",
          }}
        >
          {/* ================= HEADER ================= */}

          <Box
            sx={{
              px: 3,
              py: 1.5,
              background: "#1976d2",
              color: "#fff",
            }}
          >
            <Box
              sx={{
                position: "relative",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                minHeight: 56,
              }}
            >
                {/* LEFT: STUDENT */}

                <Box
                  sx={{
                    textAlign: "left",
                    zIndex: 1,
                  }}
                >
                  <Typography
                    sx={{
                      fontSize: 17,
                      fontWeight: 700,
                    }}
                  >
                    {capitalizeName(
                      studentInfo?.name || "Học sinh"
                    )}
                  </Typography>

                  <Typography
                    sx={{
                      fontSize: 15,
                      opacity: 0.9,
                    }}
                  >
                    Lớp: {studentInfo?.className || "4A"}
                  </Typography>
                </Box>

                {/* CENTER */}

                <Box
                  sx={{
                    position: {
                      xs: "static",
                      sm: "absolute",
                    },
                    left: {
                      sm: "50%",
                    },
                    transform: {
                      sm: "translateX(-50%)",
                    },
                    textAlign: {
                      xs: "right",
                      sm: "center",
                    },
                    ml: "auto",
                  }}
                >
                  <Typography
                    sx={{
                      fontSize: 16,
                      fontWeight: 700,
                    }}
                  >
                    {examTitle}
                    {loaiKiemTra === "kiemtra" && (
                      <>
                        {" - "}
                        {(hocKiDisplay || "CUỐI NĂM").toUpperCase()}
                      </>
                    )}
                    {loaiKiemTra === "ontap" && (
                      <>
                        {" - "}
                        {(hocKiDisplay || "HỌC KỲ").toUpperCase()}
                      </>
                    )}
                    {loaiKiemTra === "baitap" && (
                      <>
                        {" "}
                        {selectedWeek}
                      </>
                    )}
                    {loaiKiemTra === "danhgia" && (
                      <>
                        {" "}
                        {selectedWeek}
                      </>
                    )}
                  </Typography>

                  <Typography
                    sx={{
                      fontSize: 15,
                      opacity: 0.9,
                    }}
                  >
                    {loaiKiemTra === "kiemtrabaicu"
                      ? lessonName
                      : `Môn: ${(monHocDisplay || "TIN HỌC").toUpperCase()}`}
                  </Typography>
                </Box>

                {/* RIGHT */}

                <Box sx={{ zIndex: 1 }}>
                  <Stack
                    direction="row"
                    spacing={1}
                    alignItems="center"
                  >
                    {/* TIMER DESKTOP */}

                    {started && !loading && (
                      <Box
                        sx={{
                          display: {
                            xs: "none",
                            sm: "flex",
                          },
                          alignItems: "center",
                          gap: 1,
                          px: 2,
                          py: 0.6,
                          borderRadius: 2,
                          bgcolor: "#fff",
                          color: "#d32f2f",
                          fontWeight: 700,
                          minWidth: 90,
                          justifyContent: "center",
                        }}
                      >
                        <AccessTimeIcon
                          sx={{
                            fontSize: 20,
                          }}
                        />

                        {formatTime(timeLeft)}
                      </Box>
                    )}

                    {/* SIDEBAR */}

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
            </Box>
          </Box>

          {/* ================= TIMER MOBILE ================= */}

          {started && !loading && (
            <Box
              sx={{
                display: {
                  xs: "flex",
                  sm: "none",
                },
                justifyContent: "center",
                mt: 2,
              }}
            >
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1,
                  px: 2,
                  py: 0.6,
                  borderRadius: 2,
                  bgcolor: "#fff",
                  color: "#d32f2f",
                  fontWeight: 800,
                  boxShadow: 1,
                }}
              >
                <AccessTimeIcon
                  sx={{
                    fontSize: 20,
                  }}
                />

                {formatTime(timeLeft)}
              </Box>
            </Box>
          )}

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
            <QuizLoading
              loading={loading}
              progress={progress}
            />

            {!loading && currentQuestion && (
              configData?.giaoDien === "kahoot" ? (
                <QuizQuestion_Kahoot
                  currentQuestion={currentQuestion}
                  currentIndex={currentIndex}
                  answers={answers}
                  setQuestions={setQuestions}
                  setAnswers={setAnswers}
                  submitted={submitted}
                  started={started}
                  choXemDapAn={choXemDapAn}
                  setZoomImage={setZoomImage}
                  handleSingleSelect={handleSingleSelect}
                  handleMultipleSelect={handleMultipleSelect}
                  handleDragEnd={handleDragEnd}
                  reorder={reorder}
                  normalizeValue={normalizeValue}
                  ratio={ratio}
                  kahootMode={true}
                />
              ) : (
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
                  handleDragEnd={handleDragEnd}
                  reorder={reorder}
                  normalizeValue={normalizeValue}
                  ratio={ratio}
                />
              )
            )}

            <Box sx={{ flexGrow: 1 }} />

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
                isSidebarVisible={isSidebarVisible}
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
            reviewMode={reviewMode}
            handleSubmit={handleSubmit}
            navigate={navigate}
            setOpenExitConfirm={setOpenExitConfirm}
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

      <ResultDialog
        open={openResultDialog}
        onClose={() =>
          setOpenResultDialog(false)
        }
        dialogMode={dialogMode}
        dialogMessage={dialogMessage}
        studentResult={studentResult}
        choXemDiem={choXemDiem}
        configData={configData}
        convertPercentToScore={convertPercentToScore}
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
          variant="filled"
          sx={{ width: "100%" }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}
