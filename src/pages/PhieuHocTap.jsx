
// ================= REACT =================
import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
} from "react";

// ================= MATERIAL UI =================
import {
  Box,
  Paper,
  Typography,
  Button,
  Chip,
  Snackbar, 
  Alert,
} from "@mui/material";

// ================= MATERIAL UI ICONS =================
import SendIcon from "@mui/icons-material/Send";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import PictureAsPdfRoundedIcon from "@mui/icons-material/PictureAsPdfRounded";
import PersonIcon from "@mui/icons-material/Person";
import SchoolIcon from "@mui/icons-material/School";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import TaskAltIcon from "@mui/icons-material/TaskAlt";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import SettingsIcon from "@mui/icons-material/Settings";
import AssignmentTurnedInRoundedIcon from "@mui/icons-material/AssignmentTurnedInRounded";

// ================= FIRESTORE =================
import {
  doc,
  getDoc,
  getDocs,
  collection,
} from "firebase/firestore";

import { db } from "../firebase";

// ================= ROUTER =================
import { useLocation } from "react-router-dom";

// ================= LIBRARIES =================
import confetti from "canvas-confetti";

// ================= COMPONENTS =================
import QuizLoading from "../components/quiz/QuizLoading";
import QuizQuestion from "../Types/questions/options/QuizQuestion";
import ImageZoomDialog from "../dialog/ImageZoomDialog";
import BackgroundPHT_Dialog from "../dialog_Tools/BackgroundPHT_Dialog";

// ================= UTILS =================
import { processQuestions } from "../utils/processQuestions";
import { buildRuntimeQuestions } from "../utils/buildRuntimeQuestions";
import { handleSubmitQuizPHT } from "../utils/submitQuizPHT";
import { exportPhieuHocTapPDF } from "../utils/exportPhieuHocTapPDF";
import WorksheetHeader from "./WorksheetHeader";

// ======================================================
// LẤY TÀI KHOẢN ĐĂNG NHẬP
// ======================================================
const getCurrentUsername = () => {
  try {
    const account = JSON.parse(
      localStorage.getItem("account") || "null"
    );

    return String(
      account?.username ||
      account?.user?.username ||
      ""
    ).trim();
  } catch (error) {
    console.error("Không đọc được tài khoản đăng nhập:", error);
    return "";
  }
};

export default function PhieuHocTap() {
  // ================= TÀI KHOẢN =================
  const username = getCurrentUsername();

  // ================= HEADER BACKGROUND =================
  const DEFAULT_HEADER_BACKGROUND = "";

  const [headerBackground, setHeaderBackground] = useState(
    DEFAULT_HEADER_BACKGROUND
  );

  // ================= ROUTER =================
  const location = useLocation();
  const locationState = location.state || {};

  // ================= QUIZ STATE =================
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState(0);
  const [started, setStarted] = useState(false);

  const [startTime, setStartTime] = useState(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [systemTimeLimit, setSystemTimeLimit] = useState(10);
  const [unansweredQuestions, setUnansweredQuestions] = useState([]);


  // ================= CONFIG =================
  const [configData, setConfigData] = useState(null);
  const [selectedWeek, setSelectedWeek] = useState(1);
  const [subject, setSubject] = useState("Tin học");

  const [choXemDiem, setChoXemDiem] = useState(false);
  const [choXemDapAn, setChoXemDapAn] = useState(false);

  const reviewMode = submitted && choXemDapAn;

  // ================= RESULT =================
  const [studentResult, setStudentResult] = useState(null);
  const [saving, setSaving] = useState(false);

  // ================= LOADING =================
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(0);

  // ================= IMAGE =================
  const [zoomImage, setZoomImage] = useState(null);

  // ================= SNACKBAR =================
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "info",
  });

  // ================= DIALOG =================
  const [openAlertDialog, setOpenAlertDialog] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [notFoundMessage, setNotFoundMessage] = useState("");

  const [openTimeDialog, setOpenTimeDialog] = useState(false);

  // ================= REFS =================
  const pdfRef = useRef(null);
  const headerBoxRef = useRef(null);
  const resultRef = useRef(null);

  // ================= SOURCE INFO =================
  const [sourceInfo, setSourceInfo] = useState({
    collectionName: "",
    docId: "",
  });

  // ================= WORKSHEET INFO =================
  const [worksheetInfo, setWorksheetInfo] = useState({
    title: "PHIẾU HỌC TẬP TRỰC TUYẾN",
    lessonTitle: "",
    subtitle: "(Tích hợp năng lực số)",
    sectionTitle: "BÀI TẬP TRẮC NGHIỆM",
  });

  // ================= STUDENT STATE =================
  const [studentList, setStudentList] = useState([]);

  const [selectedClass, setSelectedClass] = useState(
    String(
      locationState.lop ||
        locationState.selectedClass ||
        locationState.className ||
        locationState.studentClass ||
        ""
    ).trim()
  );

  const [studentClass, setStudentClass] = useState(
    String(
      locationState.lop ||
        locationState.selectedClass ||
        locationState.className ||
        locationState.studentClass ||
        ""
    ).trim()
  );

  const [fullname, setFullname] = useState(
    String(
      locationState.fullname ||
        locationState.studentName ||
        locationState.hoVaTen ||
        locationState.hoTen ||
        ""
    ).trim()
  );

  const [studentId, setStudentId] = useState(
    String(
      locationState.studentId ||
        locationState.maDinhDanh ||
        ""
    ).trim()
  );

  const [selectedStudent, setSelectedStudent] = useState(
    String(
      locationState.fullname ||
        locationState.studentName ||
        locationState.hoVaTen ||
        locationState.hoTen ||
        ""
    ).trim()
  );

  // ================= STUDENT INFO =================
  const studentInfo = {
    id: studentId,
    name: selectedStudent || fullname,
    className: studentClass,
    selectedWeek: selectedWeek || 1,
    mon: subject || configData?.mon || "Tin học",
  };

  // ================= DATE =================
  const today = new Date();

  const formattedDate = `${today.getDate()}/${today.getMonth() + 1}/${today.getFullYear()}`;

  // ======================================================
  // HELPERS
  // ======================================================

  const getStudentFullName = (student) =>
    String(
      student?.hoVaTen ||
        student?.hoTen ||
        student?.fullName ||
        student?.name ||
        ""
    ).trim();

  const handleSingleSelect = (questionId, optionKey) => {
    if (submitted) return;

    setAnswers((prev) => ({
      ...prev,
      [questionId]: optionKey,
    }));
  };

  const handleMultipleSelect = (questionId, optionIndex, checked) => {
    if (submitted) return;

    setAnswers((prev) => {
      const current = Array.isArray(prev[questionId])
        ? prev[questionId]
        : [];

      const next = checked
        ? Array.from(new Set([...current, optionIndex]))
        : current.filter((item) => item !== optionIndex);

      return {
        ...prev,
        [questionId]: next,
      };
    });
  };

  const reorder = (list, startIndex, endIndex) => {
    const result = [...list];
    const [removed] = result.splice(startIndex, 1);

    result.splice(endIndex, 0, removed);

    return result;
  };

  const handleDragEnd = (result, questionId) => {
    if (!result.destination || submitted || !started) return;

    const currentOrder =
      answers[questionId] ??
      questions.find((q) => q.id === questionId)?.options.map((_, i) => i) ??
      [];

    const newOrder = reorder(
      currentOrder,
      result.source.index,
      result.destination.index
    );

    setAnswers((prev) => ({
      ...prev,
      [questionId]: newOrder,
    }));
  };

  const normalizeValue = (value) =>
    typeof value === "object"
      ? value?.text || ""
      : String(value ?? "");

  const ratio = {
    left: 1,
    right: 1,
  };

  // ======================================================
  // TÍNH ĐIỂM
  // ======================================================

  const getQuestionMax = (question) => {
    if (typeof question.scoreTotal === "number") {
      return question.scoreTotal;
    }

    if (typeof question.perItemScore === "number") {
      const subCount =
        question.type === "truefalse"
          ? Array.isArray(question.correct)
            ? question.correct.length
            : 0
          : question.type === "fillblank"
            ? Array.isArray(question.options)
              ? question.options.length
              : 0
            : question.type === "matching"
              ? Array.isArray(question.correct)
                ? question.correct.length
                : 0
              : question.type === "sort"
                ? Array.isArray(question.correctTexts)
                  ? question.correctTexts.length
                  : 0
                : 1;

      return question.perItemScore * subCount;
    }

    return Number(question.score ?? question.points ?? 1) || 1;
  };

  

  const maxTotalScore = questions.reduce(
    (sum, question) => sum + getQuestionMax(question),
    0
  );

  const formatElapsedTime = (seconds) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;

    return `${String(minutes).padStart(2, "0")}:${String(
      remainingSeconds
    ).padStart(2, "0")}`;
  }; 

  // ======================================================
  // GHI NHẬN THỜI ĐIỂM BẮT ĐẦU
  // ======================================================

  useEffect(() => {
    if (started && !startTime) {
      setStartTime(Date.now());
    }
  }, [started, startTime]);

  // ======================================================
  // ĐỒNG HỒ ĐẾM NGƯỢC
  // ======================================================

  useEffect(() => {
    if (!started || submitted || !startTime) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }

        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [started, submitted, startTime]);

  // ======================================================
  // FETCH FIRESTORE DATA THEO TÀI KHOẢN
  // =====================================================
  
  useEffect(() => {
    let isMounted = true;

    const fetchWorksheetData = async () => {
      try {
        setLoading(true);
        setProgress(0);
        setErrorMsg("");
        setNotFoundMessage("");

        // =================================================
        // 0. KIỂM TRA TÀI KHOẢN
        // =================================================

        if (!username) {
          throw new Error(
            "Không xác định được tài khoản đăng nhập! Vui lòng đăng nhập lại."
          );
        }

        // =================================================
        // 1. ĐỌC CONFIG THEO TÀI KHOẢN
        // USERS/{username}/CONFIG/config
        // =================================================

        const configSnap = await getDoc(
          doc(db, "USERS", username, "CONFIG", "config")
        );

        if (!isMounted) return;

        if (!configSnap.exists()) {
          throw new Error(
            `Không tìm thấy CONFIG/config của tài khoản ${username}!`
          );
        }

        const currentConfig = configSnap.data() || {};

        // =================================================
        // ĐỌC THỜI GIAN LÀM BÀI TỪ CẤU HÌNH HỆ THỐNG
        // USERS/admin/CONFIG/config
        // =================================================

        const systemConfigSnap = await getDoc(
          doc(db, "USERS", "admin", "CONFIG", "config")
        );

        if (!isMounted) return;

        if (!systemConfigSnap.exists()) {
          throw new Error(
            "Không tìm thấy cấu hình thời gian làm bài của hệ thống!"
          );
        }

        const systemConfig = systemConfigSnap.data() || {};
        const configuredTimeLimit = Number(systemConfig.timeLimit);

        if (
          !Number.isFinite(configuredTimeLimit) ||
          configuredTimeLimit <= 0
        ) {
          throw new Error(
            "Thời gian làm bài trong USERS/admin/CONFIG/config không hợp lệ!"
          );
        }

        // timeLimit được tính bằng phút
        const timeLimitSeconds = configuredTimeLimit * 60;

        setSystemTimeLimit(configuredTimeLimit);
        setTimeLeft(timeLimitSeconds);

        // =================================================
        // 2. ĐỌC HÌNH NỀN THEO TÀI KHOẢN
        // USERS/{username}/TOOLS/PHIEU_HOC_TAP
        // =================================================

        setHeaderBackground(
          String(currentConfig.headerBackground || "")
        );

        // =================================================
        // 3. CẬP NHẬT CONFIG
        // =================================================

        setConfigData(currentConfig);

        const namHoc = String(
          currentConfig.namHoc || ""
        ).trim();

        if (!namHoc) {
          throw new Error(
            "Không tìm thấy năm học trong CONFIG của tài khoản!"
          );
        }

        // =================================================
        // 4. QUYỀN XEM ĐIỂM VÀ ĐÁP ÁN
        // =================================================

        setChoXemDiem(
          currentConfig.choXemDiem ?? false
        );

        setChoXemDapAn(
          currentConfig.choXemDapAn ?? false
        );

        setProgress(15);

        // =================================================
        // 5. XÁC ĐỊNH LỚP
        // Ưu tiên lớp trong CONFIG
        // Ví dụ: 4.1 => khối 4
        // =================================================

        const classToUse = String(
          currentConfig.lop ||
            locationState.lop ||
            locationState.selectedClass ||
            locationState.className ||
            locationState.studentClass ||
            studentClass ||
            ""
        ).trim();

        if (!classToUse) {
          throw new Error(
            "Không xác định được lớp học sinh trong CONFIG/config!"
          );
        }

        const gradeMatch = classToUse.match(/\d+/);

        if (!gradeMatch) {
          throw new Error(
            `Không xác định được khối từ lớp ${classToUse}!`
          );
        }

        const grade = gradeMatch[0];

        // =================================================
        // 6. XÁC ĐỊNH TUẦN
        // Ưu tiên config.tuan
        // KHÔNG dùng config.deTuan hoặc config.deTracNghiem
        // =================================================

        const configuredWeek = Number(
          currentConfig.tuan
        );

        const fallbackWeek = Number(
          locationState.selectedWeek ??
            locationState.week ??
            locationState.weekValue ??
            locationState.tuan ??
            0
        );

        const weekNumber =
          Number.isInteger(configuredWeek) &&
          configuredWeek >= 1 &&
          configuredWeek <= 35
            ? configuredWeek
            : fallbackWeek;

        if (
          !Number.isInteger(weekNumber) ||
          weekNumber < 1 ||
          weekNumber > 35
        ) {
          throw new Error(
            `Tuần học không hợp lệ: ${weekNumber}. Vui lòng kiểm tra CONFIG/config.tuan!`
          );
        }

        setSelectedWeek(weekNumber);

        // =================================================
        // 7. XÁC ĐỊNH MÔN HỌC
        // =================================================

        const subjectToUse = String(
          currentConfig.mon ||
            locationState.mon ||
            locationState.selectedSubject ||
            locationState.subject ||
            "Tin học"
        ).trim();

        setSubject(subjectToUse);
        setSelectedClass(classToUse);
        setStudentClass(classToUse);

        // =================================================
        // 8. XÁC ĐỊNH COLLECTION VÀ DOCUMENT ID
        //
        // Collection: CONFIG/config.collection
        // Document: quiz_Lớp 4_Tin học_10
        // =================================================

        const collectionName = String(
          currentConfig.collection || "PHIEUHOCTAP"
        ).trim();

        if (!collectionName) {
          throw new Error(
            "Không xác định được collection chứa phiếu học tập trong CONFIG/config!"
          );
        }

        // Giữ nguyên cấu trúc mã đề
        const docId = `quiz_Lớp ${grade}_${subjectToUse}_${weekNumber}`;

        setProgress(35);

        // =================================================
        // 9. TẢI ĐỀ THEO TÀI KHOẢN
        //
        // USERS/{username}/{collectionName}/{docId}
        // =================================================

        const docRef = doc(
          db,
          "USERS",
          username,
          collectionName,
          docId
        );

        const docSnap = await getDoc(docRef);

        if (!isMounted) return;

        if (!docSnap.exists()) {
          throw new Error(
            `Không tìm thấy phiếu học tập!\n` +
              `Tài khoản: ${username}\n` +
              `Collection: ${collectionName}\n` +
              `Document: ${docId}\n` +
              `Lớp: ${classToUse}\n` +
              `Tuần: ${weekNumber}\n` +
              `Môn học: ${subjectToUse}`
          );
        }

        const data = docSnap.data();

        setSourceInfo({
          collectionName,
          docId,
        });

        setProgress(60);

        // =================================================
        // 10. THÔNG TIN HIỂN THỊ
        // =================================================

        setWorksheetInfo({
          title: "PHIẾU HỌC TẬP",
          lessonTitle:
            data.lessonName ||
            data.title ||
            data.lessonTitle ||
            data.subject ||
            subjectToUse,
          subtitle:
            data.subtitle ||
            (data.week
              ? `Tuần ${data.week}`
              : `Năm học ${namHoc}`),
          sectionTitle:
            data.sectionTitle || "BÀI TẬP TRẮC NGHIỆM",
        });

        // =================================================
        // 11. XỬ LÝ CÂU HỎI
        // =================================================

        const rawQuestions = Array.isArray(data.questions)
          ? data.questions
          : [];

        processQuestions({
          data,
          buildRuntimeQuestions,

          setQuestions: (processedList) => {
            if (
              Array.isArray(processedList) &&
              processedList.length > 0
            ) {
              setQuestions(processedList);
            } else if (rawQuestions.length > 0) {
              const fallbackList =
                typeof buildRuntimeQuestions === "function"
                  ? buildRuntimeQuestions(rawQuestions)
                  : rawQuestions;

              setQuestions(
                Array.isArray(fallbackList) &&
                  fallbackList.length > 0
                  ? fallbackList
                  : rawQuestions
              );
            } else {
              setQuestions([]);
            }
          },

          setStarted: (val) => {
            setStarted(val ?? rawQuestions.length > 0);
          },

          setProgress,
          setAnswers,
        });

        if (rawQuestions.length > 0) {
          setStarted(true);
        }

        // =================================================
        // 12. TẢI DANH SÁCH HỌC SINH THEO TÀI KHOẢN
        //
        // USERS/{username}/
        // HOSO_HOCSINH_{namHoc}/
        // {classKey}/HOCSINH
        // =================================================

        let list = [];

        if (classToUse) {
          const classKey = classToUse.replace(/\./g, "_");

          const studentsRef = collection(
            db,
            "USERS",
            username,
            `HOSO_HOCSINH_${namHoc}`,
            classKey,
            "HOCSINH"
          );

          const studentsSnap = await getDocs(studentsRef);

          if (!isMounted) return;

          list = studentsSnap.docs.map((studentDoc) => ({
            id: studentDoc.id,
            ...studentDoc.data(),
          }));

          setStudentList(list);
        } else {
          setStudentList([]);
        }

        // =================================================
        // 13. KHÔI PHỤC TÊN VÀ MÃ HỌC SINH
        // =================================================

        const suppliedName = String(
          fullname ||
            locationState.fullname ||
            locationState.studentName ||
            locationState.hoVaTen ||
            locationState.hoTen ||
            ""
        ).trim();

        const suppliedId = String(
          studentId ||
            locationState.studentId ||
            locationState.maDinhDanh ||
            ""
        ).trim();

        const matchedStudent = list.find((student) => {
          const matchById =
            suppliedId &&
            (
              String(student.maDinhDanh || "") === suppliedId ||
              String(student.id || "") === suppliedId
            );

          const matchByName =
            suppliedName &&
            getStudentFullName(student).toLowerCase() ===
              suppliedName.toLowerCase();

          return Boolean(matchById || matchByName);
        });

        if (matchedStudent) {
          const resolvedName =
            getStudentFullName(matchedStudent) || suppliedName;

          const resolvedId =
            matchedStudent.maDinhDanh || matchedStudent.id;

          setFullname(resolvedName);
          setSelectedStudent(resolvedName);
          setStudentId(resolvedId);
        } else if (suppliedName) {
          setFullname(suppliedName);
          setSelectedStudent(suppliedName);
        }

        setProgress(100);

      } catch (error) {
        console.error(
          "Lỗi khi tải đề phiếu học tập từ Firestore:",
          error
        );

        if (isMounted) {
          setQuestions([]);

          const isNotFound =
            error.message?.includes("Không tìm thấy phiếu học tập!");

          setErrorMsg(
            isNotFound
              ? `❌ Lỗi không tìm thấy đề: Phiếu học tập - ${subject || currentConfig?.mon || "Tin học"} - Tuần ${selectedWeek || currentConfig?.tuan || 1}`
              : error.message || "Không tải được đề từ Firestore."
          );
        }

      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchWorksheetData();

    return () => {
      isMounted = false;
    };
  }, []);


  // ======================================================
  // HELPERS
  // ======================================================

  const mapHocKyToDocKey = (hocKy) => {
    switch (hocKy) {
      case "Giữa kỳ I":
        return "GKI";
      case "Cuối kỳ I":
        return "CKI";
      case "Giữa kỳ II":
        return "GKII";
      case "Cuối kỳ II":
        return "CN";
      default:
        return hocKy;
    }
  };

  const capitalizeName = (name) => {
    return String(name || "")
      .trim()
      .replace(/\s+/g, " ");
  };

  const formatTime = (seconds) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;

    return `${String(minutes).padStart(2, "0")}:${String(
      remainingSeconds
    ).padStart(2, "0")}`;
  };

  // ======================================================
  // SUBMIT PHIẾU HỌC TẬP
  // ======================================================

  const handleSubmit = async () => {
    const totalTime = systemTimeLimit * 60;

    const elapsedSeconds = Math.max(
      0,
      totalTime - timeLeft
    );

    const durationStr = formatElapsedTime(elapsedSeconds);

    if (!username) {
      setErrorMsg(
        "Không xác định được tài khoản đăng nhập!"
      );
      return;
    }

    if (!selectedStudent || !studentClass || !studentId) {
      setErrorMsg(
        "Thiếu thông tin học sinh. Vui lòng kiểm tra họ tên, lớp và mã học sinh!"
      );
      return;
    }

    if (!questions.length) {
      setErrorMsg("Không có câu hỏi để nộp!");
      return;
    }

    setErrorMsg("");

    // =================================================
    // TÍNH ĐIỂM
    // =================================================

    let correctCount = 0;

    questions.forEach((question) => {
      const answer = answers[question.id];
      const correct = question.correct;

      if (answer === undefined || answer === null) return;

      let isCorrect = false;

      switch (question.type) {
        case "single": {
          const selected = Array.isArray(answer)
            ? answer[0]
            : answer;

          isCorrect = Array.isArray(correct)
            ? correct.includes(Number(selected))
            : Number(correct) === Number(selected);

          break;
        }

        case "multiple":
        case "image": {
          const selected = Array.isArray(answer)
            ? answer.map(Number)
            : [Number(answer)];

          const expected = Array.isArray(correct)
            ? correct.map(Number)
            : [Number(correct)];

          isCorrect =
            selected.length === expected.length &&
            selected.every((value) =>
              expected.includes(value)
            );

          break;
        }

        case "matching": {
          isCorrect =
            Array.isArray(answer) &&
            Array.isArray(correct) &&
            answer.length === correct.length &&
            answer.every(
              (value, index) =>
                Number(value) === Number(correct[index])
            );

          break;
        }

        case "truefalse": {
          isCorrect =
            Array.isArray(answer) &&
            Array.isArray(correct) &&
            answer.length === correct.length &&
            answer.every((value, index) => {
              const originalIndex =
                question.initialOrder?.[index] ?? index;

              return value === correct[originalIndex];
            });

          break;
        }

        case "sort": {
          isCorrect =
            Array.isArray(answer) &&
            Array.isArray(question.options) &&
            Array.isArray(question.correctTexts) &&
            answer.length === question.correctTexts.length &&
            answer.every(
              (optionIndex, index) =>
                question.options[optionIndex] ===
                question.correctTexts[index]
            );

          break;
        }

        case "fillblank": {
          const correctAnswers = Array.isArray(question.options)
            ? question.options
            : [];

          isCorrect =
            Array.isArray(answer) &&
            answer.length === correctAnswers.length &&
            correctAnswers.every((item, index) => {
              const correctText =
                typeof item === "object"
                  ? item?.text
                  : item;

              return (
                String(answer[index] ?? "").trim().toLowerCase() ===
                String(correctText ?? "").trim().toLowerCase()
              );
            });

          break;
        }

        default:
          break;
      }

      if (isCorrect) {
        correctCount++;
      }
    });

    // =================================================
    // 1. HIỂN THỊ KẾT QUẢ
    // =================================================

    // Quy đổi tỷ lệ câu đúng sang thang điểm 10, làm tròn số nguyên
    const totalScore =
      questions.length > 0
        ? Math.round((correctCount / questions.length) * 10)
        : 0;

    setScore(totalScore);
    setSubmitted(true);

    // =================================================
    // 2. BẬT TRẠNG THÁI ĐANG LƯU
    // =================================================

    setSaving(true);

    // =================================================
    // 3. LƯU KẾT QUẢ THEO TÀI KHOẢN
    // =================================================

    handleSubmitQuizPHT({
      username,

      studentName: selectedStudent,
      studentClass,
      studentId,
      studentInfo,

      totalScore,
      maxTotalScore: 10,

      questions,
      answers,

      db,
      config: configData,
      configData,
      selectedWeek,
      startTime,
      durationStr,

      setStudentResult,
      setSnackbar,
      setSaving,
      setSubmitted,
      setOpenAlertDialog,
      setUnansweredQuestions,

      getQuestionMax,
      capitalizeName,
      formatTime,

      setOpenResultDialog: () => {},
    }).catch((error) => {
      console.error("Lỗi lưu phiếu học tập:", error);
    });

    // =================================================
    // 4. HIỆU ỨNG KHI ĐẠT ĐIỂM TỐI ĐA
    // =================================================

    if (totalScore === 10) {
      confetti({
        particleCount: 120,
        spread: 80,
        origin: { y: 0.6 },
      });
    }

    // =================================================
    // 5. CUỘN ĐẾN PHẦN KẾT QUẢ
    // =================================================

    setTimeout(() => {
      resultRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }, 100);
  };

  // ======================================================
  // TỰ ĐỘNG NỘP BÀI KHI HẾT THỜI GIAN
  // ======================================================

  useEffect(() => {
    if (started && !submitted && timeLeft === 0) {
      handleSubmit();
    }
  }, [timeLeft, started, submitted]);

  // ======================================================
  // RESET
  // ======================================================

  const handleReset = () => {
    setAnswers({});
    setSubmitted(false);
    setScore(0);
    setErrorMsg("");
    setStartTime(Date.now());
    setTimeLeft(systemTimeLimit * 60);
  };

  // ======================================================
  // RENDER
  // ======================================================

  const answeredCount = Object.values(answers || {}).filter((val) => {
    if (Array.isArray(val)) return val.length > 0;

    return (
      val !== undefined &&
      val !== null &&
      String(val).trim() !== ""
    );
  }).length;

  // ======================================================
  // XUẤT FILE PDF
  // ======================================================

  const showMessage = useCallback((message, severity = "info") => {
    setSnackbar({
      open: true,
      message,
      severity,
    });
  }, []);

  const handleExportPDF = useCallback(async () => {
    try {
      if (!questions || questions.length === 0) {
        showMessage("Không có câu hỏi để xuất PDF.", "warning");
        return;
      }

      await exportPhieuHocTapPDF({
        headerElement: headerBoxRef.current,
        questions,
        worksheetInfo,
        selectedWeek,
      });
    } catch (error) {
      console.error("Lỗi xuất PDF:", error);
      showMessage("Không thể xuất file PDF.", "error");
    }
  }, [
    questions,
    worksheetInfo,
    selectedWeek,
    showMessage,
  ]);

  // ======================================================
  // JSX
  // ======================================================

  
return (
  <Box
    id="quiz-container"
    sx={{
      width: "100%",
      maxWidth: 1400,
      mx: "auto",
      p: { xs: 1.5, md: 3 },
      pb: 3,
      boxSizing: "border-box",
      overflow: "visible",
      position: "relative",
      fontFamily: "'Nunito', sans-serif",
    }}
  >
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: {
          xs: "minmax(0, 1fr)",
          md: "minmax(0, 1fr) 250px",
        },
        gap: 2,
        alignItems: "start",
      }}
    >
      {/* CỘT TRÁI: PHIẾU HỌC TẬP */}
      <Box sx={{ minWidth: 0 }}>
        {/* TIÊU ĐỀ PHIẾU & THÔNG TIN HỌC SINH */}
        <Paper
          elevation={0}
          sx={{
            width: "100%",
            backgroundColor: "#fff",
            borderRadius: "16px",
            overflow: "visible",
            border: "1px solid #e2e8f0",
            boxShadow: "0 5px 15px rgba(0,0,0,0.10)",
            position: "sticky",
            top: 0,
            zIndex: 1100,
            mb: 2,
          }}
        >
          {/* HEADER */}
          <WorksheetHeader
            headerBoxRef={headerBoxRef}
            headerBackground={headerBackground}
            worksheetInfo={worksheetInfo}
            started={started}
            submitted={submitted}
            setOpenTimeDialog={setOpenTimeDialog}
            handleExportPDF={handleExportPDF}
          />

          {/* THÔNG TIN HỌC SINH, LỚP, NGÀY & ĐỒNG HỒ */}
          <Box
            sx={{
              backgroundColor: "#f8fafc",
              px: { xs: 1.5, sm: 2.5 },
              py: 1.25,
              borderTop: "1px solid #e2e8f0",
              borderBottomLeftRadius: "16px",
              borderBottomRightRadius: "16px",
              display: "flex",
              flexDirection: { xs: "column", sm: "row" },
              alignItems: "center",
              justifyContent: "space-between",
              gap: 1.5,
              flexWrap: "wrap",
            }}
          >
            {/* HỌ VÀ TÊN HS */}
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1.2,
                backgroundColor: "#ffffff",
                border: "1.5px solid #e0f2fe",
                borderRadius: "12px",
                px: 1.5,
                py: 0.65,
                width: { xs: "100%", sm: "auto" },
              }}
            >
              <Box
                sx={{
                  backgroundColor: "#e0f2fe",
                  color: "#0284c7",
                  width: 28,
                  height: 28,
                  borderRadius: "8px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <PersonIcon sx={{ fontSize: 18 }} />
              </Box>

              <Typography
                sx={{
                  fontSize: 13.5,
                  fontWeight: 800,
                  color: "#64748b",
                  whiteSpace: "nowrap",
                }}
              >
                Họ và tên HS:
              </Typography>

              <Typography
                sx={{
                  color: "#0369a1",
                  fontWeight: 900,
                  fontSize: 14.5,
                  whiteSpace: "nowrap",
                }}
              >
                {fullname || "Chưa xác định"}
              </Typography>
            </Box>

            {/* LỚP, NGÀY & THỜI GIAN */}
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1.2,
                flexWrap: "wrap",
                justifyContent: { xs: "space-between", sm: "flex-end" },
                width: { xs: "100%", sm: "auto" },
              }}
            >
              {/* LỚP */}
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 0.8,
                  backgroundColor: "#ffffff",
                  border: "1.5px solid #fef3c7",
                  borderRadius: "12px",
                  px: 1.4,
                  py: 0.65,
                }}
              >
                <SchoolIcon sx={{ fontSize: 18, color: "#d97706" }} />

                <Typography
                  sx={{
                    fontSize: 13.5,
                    fontWeight: 800,
                    color: "#64748b",
                  }}
                >
                  Lớp:
                </Typography>

                <Typography
                  sx={{
                    color: "#b45309",
                    fontWeight: 900,
                    fontSize: 14.5,
                  }}
                >
                  {studentClass || "---"}
                </Typography>
              </Box>

              {/* NGÀY */}
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 0.8,
                  backgroundColor: "#ffffff",
                  border: "1.5px solid #e2e8f0",
                  borderRadius: "12px",
                  px: 1.4,
                  py: 0.65,
                }}
              >
                <CalendarMonthIcon
                  sx={{ fontSize: 18, color: "#475569" }}
                />

                <Typography
                  sx={{
                    fontSize: 13.5,
                    fontWeight: 800,
                    color: "#64748b",
                  }}
                >
                  Ngày:
                </Typography>

                <Typography
                  sx={{
                    color: "#334155",
                    fontWeight: 900,
                    fontSize: 13.5,
                  }}
                >
                  {formattedDate}
                </Typography>
              </Box>

              {/* ĐỒNG HỒ */}
              {started && (
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 0.8,
                    backgroundColor: submitted ? "#ffffff" : "#fef2f2",
                    border: "1.5px solid #fecaca",
                    borderRadius: "12px",
                    px: 1.4,
                    py: 0.65,
                  }}
                >
                  <AccessTimeIcon
                    sx={{
                      fontSize: 18,
                      color: submitted ? "#64748b" : "#dc2626",
                    }}
                  />

                  <Typography
                    sx={{
                      color: submitted ? "#64748b" : "#dc2626",
                      fontWeight: 900,
                      fontSize: 14.5,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {formatElapsedTime(timeLeft)}
                  </Typography>
                </Box>
              )}
            </Box>
          </Box>
        </Paper>

        {/* LOADING */}
        <QuizLoading
          loading={loading}
          progress={progress}
        />

        {/* DANH SÁCH CÂU HỎI */}
        {!loading && (
          <Paper
            elevation={2}
            sx={{
              borderRadius: 3,
              overflow: "hidden",
            }}
          >
            <Box
              sx={{
                background: "linear-gradient(135deg, #ed6c02, #ff9800)",
                color: "#fff",
                px: 2,
                py: 1.5,
                display: "flex",
                alignItems: "center",
                gap: 1,
              }}
            >
              <TaskAltIcon />

              <Typography fontWeight={900} fontSize={18}>
                {worksheetInfo.sectionTitle}
              </Typography>
            </Box>

            <Box sx={{ p: { xs: 1.5, md: 3 } }}>
              {!questions.length ? (
                <Typography
                  textAlign="center"
                  color="text.secondary"
                  py={5}
                >
                  Chưa có câu hỏi trong phiếu học tập.
                </Typography>
              ) : (
                questions.map((question, index) => (
                  <Box key={question.id || index} mb={3}>
                    <QuizQuestion
                      loading={loading}
                      currentQuestion={question}
                      currentIndex={index}
                      answers={answers}
                      setAnswers={setAnswers}
                      setQuestions={setQuestions}
                      submitted={submitted}
                      started={started}
                      choXemDapAn={choXemDapAn || reviewMode}
                      setZoomImage={setZoomImage}
                      handleSingleSelect={handleSingleSelect}
                      handleMultipleSelect={handleMultipleSelect}
                      handleDragEnd={handleDragEnd}
                      reorder={reorder}
                      normalizeValue={normalizeValue}
                      ratio={ratio}
                    />
                  </Box>
                ))
              )}
            </Box>
          </Paper>
        )}
      </Box>

      {/* CỘT PHẢI: ĐIỀU KHIỂN VÀ KẾT QUẢ */}
      {!loading && questions.length > 0 && (
        <Box
          sx={{
            width: "100%",
            position: { xs: "relative", md: "sticky" },
            top: { md: 16 },
            display: "flex",
            flexDirection: "column",
            gap: 2,
          }}
        >
          {/* ĐIỀU KHIỂN BÀI LÀM */}
          <Paper
            elevation={2}
            sx={{
              p: 2,
              borderRadius: 3,
              border: "1px solid #e2e8f0",
              display: "flex",
              flexDirection: "column",
              gap: 1.5,
            }}
          >
            <Typography
              fontWeight={900}
              fontSize={15}
              color="text.primary"
              textAlign="center"
            >
              ĐIỀU KHIỂN BÀI LÀM
            </Typography>

            {!submitted ? (
              <Button
                fullWidth
                variant="contained"
                color="success"
                startIcon={<AssignmentTurnedInRoundedIcon />}
                onClick={handleSubmit}
                disabled={saving}
                sx={{
                  py: 1.2,
                  borderRadius: 2,
                  fontWeight: 900,
                  fontSize: 14,
                  boxShadow: "0 4px 12px rgba(0,0,0,0.12)",
                }}
              >
                NỘP BÀI
              </Button>
            ) : (
              <Button
                fullWidth
                variant="outlined"
                color="primary"
                startIcon={<RestartAltIcon sx={{ fontSize: 17 }} />}
                onClick={handleReset}
                sx={{
                  py: 1.1,
                  borderRadius: 2,
                  fontWeight: 900,
                  fontSize: 14,
                  backgroundColor: "#fff",
                }}
              >
                LÀM LẠI
              </Button>
            )}
          </Paper>

          {/* KẾT QUẢ BÀI LÀM */}
          {submitted && (
            <Paper
              ref={resultRef}
              elevation={3}
              sx={{
                p: 2.5,
                borderRadius: 3,
                textAlign: "center",
                border: "1px solid #bbdefb",
                backgroundColor: "#f8fbff",
              }}
            >
              <Typography
                fontWeight={900}
                color="primary"
                fontSize={19}
              >
                KẾT QUẢ BÀI LÀM
              </Typography>

              {choXemDiem && (
                <Typography
                  fontWeight={900}
                  fontSize={36}
                  color="error.main"
                  mt={1}
                >
                  {score}
                </Typography>
              )}

              <Typography
                color="text.secondary"
                mt={1}
                fontSize={14}
              >
                {answeredCount}/{questions.length} câu đã trả lời
              </Typography>

              {saving && (
                <Typography
                  mt={1.5}
                  fontSize={13}
                  fontWeight={700}
                  color="success.main"
                >
                  Đang lưu kết quả...
                </Typography>
              )}
            </Paper>
          )}
        </Box>
      )}
    </Box>

    {/* DIALOG CẤU HÌNH */}
    <BackgroundPHT_Dialog
      open={openTimeDialog}
      onClose={() => setOpenTimeDialog(false)}
      headerBackground={headerBackground}
      onChangeBackground={setHeaderBackground}
    />

    {/* DIALOG PHÓNG TO HÌNH ẢNH */}
    <ImageZoomDialog
      open={Boolean(zoomImage)}
      image={zoomImage}
      imageUrl={zoomImage}
      onClose={() => setZoomImage(null)}
    />

    <Snackbar
      open={Boolean(errorMsg)}
      autoHideDuration={3000}
      onClose={() => setErrorMsg("")}
      anchorOrigin={{
        vertical: "bottom",
        horizontal: "right",
      }}
    >
      <Alert
        onClose={() => setErrorMsg("")}
        severity="error"
        variant="filled"
        sx={{ width: "100%" }}
      >
        {errorMsg}
      </Alert>
    </Snackbar>
  </Box>
);

}
