import React, { useState, useEffect, useContext } from "react";

// ===== MUI =====
import {
  Box,
  Typography,
  Paper,
  Button,
  IconButton,
  Snackbar,
  Alert,
} from "@mui/material";
import { useTheme, useMediaQuery } from "@mui/material";

// ===== Firebase =====
import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";

// ===== Context =====
import { ConfigContext } from "../context/ConfigContext";

// ===== Router =====
import { useLocation, useNavigate } from "react-router-dom";

// ===== Icons =====
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import AccessTimeIcon from "@mui/icons-material/AccessTime";

// ===== Dialogs =====
import ExitConfirmDialog from "../dialog/ExitConfirmDialog";
import ImageZoomDialog from "../dialog/ImageZoomDialog";
import IncompleteAnswersDialog from "../dialog/IncompleteAnswersDialog";
import ResultDialog from "../dialog/ResultDialog";

// ===== Quiz Components =====
import QuizQuestion from "../Types/questions/options/QuizQuestion";
import QuizSidebar from "../components/quiz/QuizSidebar";
import QuizNavigation from "../components/quiz/QuizNavigation";
import QuizLoading from "../components/quiz/QuizLoading";

// ===== Utils =====
import { buildRuntimeQuestions } from "../utils/buildRuntimeQuestions";
import { handleSubmitQuiz } from "../utils/submitQuiz";
import { autoSubmitQuiz } from "../utils/autoSubmitQuiz";
import { getQuestionStatus } from "../utils/questionStatus";
import { processQuestions } from "../utils/processQuestions";
import { useQuizTimer } from "../utils/useQuizTimer";

//import { jsPDF } from "jspdf";
//import html2canvas from "html2canvas";

export default function TracNghiem_OnTap() {
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [quizClass, setQuizClass] = useState("");

  // ===== UI dialogs =====
  const [openAlertDialog, setOpenAlertDialog] = useState(false);
  const [unansweredQuestions, setUnansweredQuestions] = useState([]);
  const [openExitConfirm, setOpenExitConfirm] = useState(false);
  const [openResultDialog, setOpenResultDialog] = useState(false);

  // ===== loading / progress =====
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(0);
  const [saving, setSaving] = useState(false);

  // ===== Snackbar =====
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

  // ===== ConfigContext =====
  const {
    config,
    username: contextUsername,
    configLoading,
  } = useContext(ConfigContext);

  // Username của tài khoản đang đăng nhập
  const username = String(contextUsername || "")
    .trim()
    .toLowerCase();

  // Cấu hình đọc từ Firestore của tài khoản
  const [configData, setConfigData] = useState(null);

  const [selectedYear, setSelectedYear] = useState(
    config?.namHoc || "2026-2027"
  );

  const [hocKi, setHocKi] = useState(
    config?.hocKy || "Cuối kỳ I"
  );

  const displayHocKi =
    hocKi === "Cả năm" ? "Cuối năm" : hocKi;

  // ===== quiz settings =====
  const [timeLimitMinutes, setTimeLimitMinutes] = useState(0);
  const [monHoc, setMonHoc] = useState("");
  const [choXemDiem, setChoXemDiem] = useState(false);
  const [choXemDapAn, setChoXemDapAn] = useState(false);

  // ===== result =====
  const [studentResult, setStudentResult] = useState(null);

  // ===== navigation / UI state =====
  const [started, setStarted] = useState(false);
  const [showSidebar, setShowSidebar] = useState(true);
  const [zoomImage, setZoomImage] = useState(null);

  // ===== router =====
  const location = useLocation();
  const navigate = useNavigate();

  // ===== derived data =====
  const studentName = location.state?.fullname || "";
  const studentClass = location.state?.lop || "";

  // ===== responsive =====
  const theme = useTheme();
  const isBelow1024 = useMediaQuery("(max-width:1023px)");

  useEffect(() => {
    if (location.state?.autoStart) {
      setStarted(true);
    }
  }, [location.state]);

  // ===== BUILD EXAM ID =====
  const buildExamId = (state = {}, config = {}) => {
    const normalize = (str = "") =>
      str
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/\s+/g, " ")
        .trim();

    // Lớp: lấy số
    const lop = String(state.lop || config.lop || "")
      .match(/\d+/)?.[0];

    // Môn: giữ nguyên tiếng Việt để khớp Firestore
    const mon = (state.mon || config.mon || "").trim();

    const hocKyMap = {
      "giua ky i": "GKI",
      "cuoi ky i": "CKI",
      "giua ky ii": "GKII",
      "cuoi nam": "CN",
    };

    const hocKy =
      hocKyMap[
        normalize(state.hocKy || config.hocKy || "")
      ] ||
      state.hocKy ||
      config.hocKy;

    const rawYear = state.namHoc || config.namHoc || "";

    const namHoc =
      rawYear && rawYear.length >= 9
        ? rawYear.slice(2, 4) + "-" + rawYear.slice(7, 9)
        : rawYear;

    if (!lop || !mon || !hocKy || !namHoc) return null;

    return `quiz_Lớp ${lop}_${mon}_${hocKy}_${namHoc}`;
  };

  // ===== TẢI CẤU HÌNH VÀ ĐỀ ÔN TẬP THEO TÀI KHOẢN =====
  useEffect(() => {
    // Chờ ConfigContext tải xong
    if (configLoading) return;

    // Không có username
    if (!username) {
      setLoading(false);
      setSnackbar({
        open: true,
        message: "❌ Không xác định được tài khoản đăng nhập",
        severity: "error",
      });
      return;
    }

    let isMounted = true;

    const fetchQuestions = async () => {
      try {
        setLoading(true);
        setProgress(0);

        // =========================================
        // 1. ĐỌC CONFIG
        // USERS/{username}/CONFIG/config
        // =========================================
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
          setSnackbar({
            open: true,
            message: "❌ Không tìm thấy cấu hình tài khoản",
            severity: "error",
          });

          setLoading(false);
          return;
        }

        const configDataFirestore = configSnap.data();

        setConfigData(configDataFirestore);

        setTimeLimitMinutes(
          configDataFirestore.timeLimit ?? 0
        );

        setChoXemDiem(
          configDataFirestore.choXemDiem ?? false
        );

        setChoXemDapAn(
          configDataFirestore.choXemDapAn ?? false
        );

        setSelectedYear(
          configDataFirestore.namHoc ||
          config?.namHoc ||
          "2026-2027"
        );

        setProgress(30);

        // =========================================
        // 2. TẠO ID ĐỀ ÔN TẬP
        // =========================================
        const examConfig = {
          ...config,
          ...configDataFirestore,
        };

        const examId = buildExamId(
          location.state,
          examConfig
        );

        if (!examId) {
          setSnackbar({
            open: true,
            message: "❌ Thiếu thông tin để xác định đề ôn tập",
            severity: "error",
          });

          setLoading(false);
          return;
        }

        setProgress(60);

        // =========================================
        // 3. ĐỌC ĐỀ ÔN TẬP
        // USERS/{username}/DE_ONTAP/{examId}
        // =========================================
        const examRef = doc(
          db,
          "USERS",
          username,
          "DE_ONTAP",
          examId
        );

        const docSnap = await getDoc(examRef);

        if (!isMounted) return;

        if (!docSnap.exists()) {
          setSnackbar({
            open: true,
            message: "❌ Không tìm thấy đề ôn tập phù hợp",
            severity: "error",
          });

          setLoading(false);
          return;
        }

        const data = docSnap.data();

        setQuizClass(data.class || "");

        setHocKi(
          data.semester ||
          configDataFirestore.hocKy ||
          config?.hocKy ||
          ""
        );

        setMonHoc(
          data.subject ||
          configDataFirestore.mon ||
          config?.mon ||
          ""
        );

        window.currentHocKi = data.semester;
        window.currentMonHoc = data.subject;

        setProgress(90);

        // =========================================
        // 4. XỬ LÝ CÂU HỎI
        // =========================================
        processQuestions({
          data,
          buildRuntimeQuestions,
          setQuestions,
          setStarted,
          setProgress,
          setAnswers,
        });

        setProgress(100);
      } catch (err) {
        console.error("Lỗi tải đề ôn tập:", err);

        if (isMounted) {
          setSnackbar({
            open: true,
            message: "❌ Lỗi khi tải đề: " + (err.message || ""),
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
  }, [username, configLoading]);

  // ===== CHUẨN HÓA THÔNG TIN ĐỀ =====
  const normalizeExam = (state = {}, config = {}) => {
    const normalize = (str = "") =>
      str
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[_-]/g, " ")
        .replace(/\s+/g, " ")
        .trim();

    const mon = normalize(
      state.mon || config.mon || ""
    ).replace(/\s+/g, "_");

    const lop =
      String(state.lop || config.lop || "")
        .match(/\d+/)?.[0] || "";

    const hocKyMap = {
      "giua ky i": "GKI",
      "cuoi ky i": "CKI",
      "giua ky ii": "GKII",
      "cuoi nam": "CN",
    };

    const hocKy =
      hocKyMap[
        normalize(state.hocKy || config.hocKy || "")
      ] ||
      (state.hocKy || config.hocKy || "");

    const rawYear = state.namHoc || config.namHoc || "";

    const namHoc =
      rawYear && rawYear.length >= 9
        ? rawYear.slice(2, 4) + "-" + rawYear.slice(7, 9)
        : "";

    return {
      mon,
      lop,
      hocKy,
      namHoc,
    };
  };

  const parseOntapExamId = (id = "") => {
    const match = id.match(
      /^ontap_(.+)_(\d+)_-_(GKI|CKI|GKII|CN)_(\d{2}-\d{2})$/i
    );

    if (!match) return null;

    return {
      mon: match[1],
      lop: match[2],
      hocKy: match[3],
      namHoc: match[4],
    };
  };

  // ===== HÀM CHUYỂN CHỮ ĐẦU THÀNH HOA =====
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

  const currentQuestion = questions[currentIndex] || null;
  const isEmptyQuestion = currentQuestion?.question === "";

  // ===== XỬ LÝ CHỌN ĐÁP ÁN GHÉP ĐÔI =====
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

  // ===== NỘP BÀI =====
  const handleSubmit = () =>
    handleSubmitQuiz({
      studentName,
      studentClass,
      studentId: null,
      studentInfo: null,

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

      // Cấu hình tài khoản đã tải từ USERS/{username}/CONFIG/config
      configData: configData || config,

      // Truyền username để tiện ích nộp bài có thể lưu đúng tài khoản
      username,

      selectedWeek: null,

      getQuestionMax: () => 1,

      capitalizeName,

      mapHocKyToDocKey: () => "",

      formatTime,

      exportQuizPDF: () => {},
    });

  // ===== TỰ ĐỘNG NỘP BÀI =====
  const autoSubmit = () =>
    autoSubmitQuiz({
      studentName,
      studentClass,
      studentId: null,
      studentInfo: null,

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

      // Truyền username để tiện ích tự động nộp bài lưu đúng tài khoản
      username,

      selectedWeek: null,

      getQuestionMax: () => 1,

      capitalizeName,

      mapHocKyToDocKey: () => "",

      formatTime,

      exportQuizPDF: () => {},
    });

  // ===== ĐỒNG BỘ THỜI GIAN =====
  const {
    timeLeft,
    setTimeLeft,
    startTime,
    formatTime,
  } = useQuizTimer({
    started,
    submitted,
    initialTime: timeLimitMinutes * 60,
    onTimeUp: autoSubmit,
    resetKey: buildExamId(location.state, {
      ...config,
      ...(configData || {}),
    }),
  });

  // ===== ĐIỀU HƯỚNG CÂU HỎI =====
  const handleNext = () =>
    currentIndex < questions.length - 1 &&
    setCurrentIndex(currentIndex + 1);

  const handlePrev = () =>
    currentIndex > 0 &&
    setCurrentIndex(currentIndex - 1);

  // ===== CHUYỂN PHẦN TRĂM THÀNH ĐIỂM =====
  const convertPercentToScore = (percent) => {
    if (percent === undefined || percent === null) return "?";

    const raw = percent / 10;
    const decimal = raw % 1;

    if (decimal < 0.25) return Math.floor(raw);
    if (decimal < 0.75) return Math.floor(raw) + 0.5;

    return Math.ceil(raw);
  };

  // ===== SẮP XẾP DANH SÁCH =====
  function reorder(list, startIndex, endIndex) {
    const result = Array.from(list);

    const [removed] = result.splice(startIndex, 1);

    result.splice(endIndex, 0, removed);

    return result;
  }

  // ===== CHỌN ĐÁP ÁN MỘT LỰA CHỌN =====
  const handleSingleSelect = (questionId, optionIndex) => {
    const idx = Number(optionIndex);

    setAnswers((prev) => ({
      ...prev,
      [questionId]: idx,
    }));
  };

  // ===== CHỌN ĐÁP ÁN NHIỀU LỰA CHỌN =====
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

  // ===== KÉO THẢ ĐÁP ÁN =====
  const handleDragEnd = (result) => {
    const { source, destination, draggableId } = result;

    if (!destination) return;

    setQuestions((prev) => {
      const updated = [...prev];
      const q = updated[currentIndex];

      if (!q) return prev;

      let filled = q.filled ? [...q.filled] : [];

      // Kéo từ words vào blank
      if (
        destination.droppableId.startsWith("blank-") &&
        source.droppableId === "words"
      ) {
        const blankIndex = Number(
          destination.droppableId.split("-")[1]
        );

        const word = draggableId.replace("word-", "");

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

  // ===== CHUẨN HÓA GIÁ TRỊ =====
  const normalizeValue = (val) => {
    if (typeof val === "object" && val !== null) {
      if (val.image) return String(val.image).trim();
      if (val.text) return val.text.trim();
    }

    if (typeof val === "string") {
      return val.trim();
    }

    return String(val).trim();
  };

  const ratio = currentQuestion?.columnRatio || {
    left: 1,
    right: 1,
  };

  // ===== STYLE NÚT SỐ CÂU HỎI =====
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

  // ===== THOÁT BÀI =====
  const handleExit = () => {
    if (submitted) {
      navigate(-1);
    } else {
      setOpenExitConfirm(true);
    }
  };

  /*
  const sidebarConfig = React.useMemo(() => {
    if (isBelow900) return null;

    if (isBelow1080) return { width: 130, cols: 2 };
    if (isBelow1200) return { width: 165, cols: 3 };

    return { width: 260, cols: 5 };
  }, [isBelow900, isBelow1080, isBelow1200]);
  */

  // ===== SIDEBAR =====
  const sidebarConfig = React.useMemo(() => {
    // < 1024px → ẨN sidebar
    if (isBelow1024) return null;

    // ≥ 1024px → sidebar 5 ô số
    return {
      width: 260,
      cols: 5,
    };
  }, [isBelow1024]);

  const hasSidebar =
    sidebarConfig && questions.length > 0;

  const isSidebarVisible =
    hasSidebar && showSidebar;

  return (
    <Box
      id="quiz-container"
      sx={{
        minHeight: "100vh",
        background: "linear-gradient(to bottom, #e3f2fd, #bbdefb)",
        pt: { xs: 2, sm: 3 },
        px: { xs: 1, sm: 2 },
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
            minHeight: { xs: "auto", sm: 650 },
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            position: "relative",
          }}
        >
          {/* ================= HEADER XANH ================= */}
          <Box
            sx={{
              px: 3,
              py: 1.5,
              background: "#1976d2",
              color: "#fff",
              display: "flex",
              alignItems: "center",
            }}
          >
            {/* LEFT */}
            <Box sx={{ flex: 1 }}>
              <Typography sx={{ fontSize: 17, fontWeight: 700 }}>
                {hoVaTen}
              </Typography>

              <Typography sx={{ fontSize: 13, opacity: 0.9 }}>
                Lớp: {studentClass}
              </Typography>
            </Box>

            {/* CENTER */}
            <Box
              sx={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                textAlign: "center",
              }}
            >
              <Typography sx={{ fontSize: 16, fontWeight: 700 }}>
                ÔN TẬP - {(displayHocKi || "CUỐI NĂM").toUpperCase()}
              </Typography>

              <Typography sx={{ fontSize: 15, opacity: 0.9 }}>
                Môn: {(monHoc || "TIN HỌC").toUpperCase()}
              </Typography>
            </Box>

            {/* RIGHT */}
            <Box
              sx={{
                flex: 1,
                display: "flex",
                justifyContent: "flex-end",
                alignItems: "center",
                gap: 1,
              }}
            >
              {started && !loading && (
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
                    minWidth: 90,
                    justifyContent: "center",
                  }}
                >
                  <AccessTimeIcon sx={{ fontSize: 20 }} />
                  {formatTime(timeLeft)}
                </Box>
              )}

              {hasSidebar && (
                <IconButton
                  onClick={() => setShowSidebar((p) => !p)}
                  sx={{
                    color: "#fff",
                    bgcolor: "rgba(255,255,255,0.15)",
                    "&:hover": {
                      bgcolor: "rgba(255,255,255,0.25)",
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
            </Box>
          </Box>

          {/* ================= BODY ================= */}
          <Box
            sx={{
              p: { xs: 2, sm: 3 },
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
                key={currentQuestion.id || currentIndex}
                currentQuestion={currentQuestion}
                currentIndex={currentIndex}
                answers={answers}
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
              />
            )}

            <Box sx={{ flexGrow: 1 }} />

            {/* NAVIGATION */}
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
            handleSubmit={handleSubmit}
            navigate={navigate}
            setOpenExitConfirm={setOpenExitConfirm}
            getQuestionStatus={getQuestionStatus}
            choXemDiem={choXemDiem}
            choXemDapAn={choXemDapAn}
          />
        )}
      </Box>

      {/* ================= DIALOGS ================= */}
      <IncompleteAnswersDialog
        open={openAlertDialog}
        onClose={() => setOpenAlertDialog(false)}
        unansweredQuestions={unansweredQuestions}
      />

      <ExitConfirmDialog
        open={openExitConfirm}
        onClose={() => setOpenExitConfirm(false)}
      />

      <ResultDialog
        open={openResultDialog}
        onClose={() => setOpenResultDialog(false)}
        dialogMode={null}
        dialogMessage=""
        studentResult={studentResult}
        choXemDiem={choXemDiem}
        configData={configData || config}
        convertPercentToScore={convertPercentToScore}
      />

      <ImageZoomDialog
        open={Boolean(zoomImage)}
        imageSrc={zoomImage}
        onClose={() => setZoomImage(null)}
      />

      {/* ================= SNACKBAR ================= */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={3000}
        onClose={handleCloseSnackbar}
      >
        <Alert severity={snackbar.severity}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}