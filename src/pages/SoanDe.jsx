
import React, { useState, useEffect, useRef } from "react";

// ================= MUI =================
import {
  Box,
  Typography,
  Paper,
  Button,
  Stack,
  Select,
  MenuItem,
  IconButton,
  Snackbar,
  Alert,
  FormControl,
  InputLabel,
  Card,
  Tooltip,
  TextField,
} from "@mui/material";

import FolderOpenIcon from "@mui/icons-material/FolderOpen";
import SaveIcon from "@mui/icons-material/Save";
import AddIcon from "@mui/icons-material/Add";
import DownloadIcon from "@mui/icons-material/Download";
import UploadFileIcon from "@mui/icons-material/UploadFile";

// ================= FIREBASE =================
import {
  collection,
  getDocs,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
} from "firebase/firestore";

import { db } from "../firebase";

// ================= CONTEXT =================
import { useConfig } from "../context/ConfigContext";
import { useTracNghiem } from "../context/TracNghiemContext";

// ================= COMPONENTS =================
import QuestionCard from "../Types/questions/QuestionCard";

// ================= DIALOGS =================
import ExportDialog from "../dialog/ExportDialog";
import OpenExamDialog from "../dialog/OpenExamDialog";
import ExamDeleteConfirmDialog from "../dialog/ExamDeleteConfirmDialog";
import ImportSourceDialog from "../dialog/ImportSourceDialog";
import ImportModeDialog from "../dialog/ImportModeDialog";
import DeleteQuestionDialog from "../dialog/DeleteQuestionDialog";
import ExportSourceDialog from "../dialog/ExportSourceDialog";

// ================= UTILS =================
import { saveAllQuestions } from "../utils/saveAllQuestions";
import { uploadImageToCloudinary } from "../utils/uploadCloudinary";
import { handleImportQuiz } from "../utils/importQuizJson";
import {
  handleExportQuiz,
  handleConfirmExportQuiz,
} from "../utils/exportQuizJson";
import { handleImportWordQuiz } from "../utils/importWordQuiz";
import { normalizeFirestoreQuiz } from "../utils/normalizeFirestoreQuiz";
import { exportQuestionsToWord } from "../utils/exportQuizWORD";

// ================= CHUẨN HÓA LOẠI ĐỀ =================

const normalizeLoaiKiemTra = (value) => {
  const aliases = {
    baitap: "baitap",
    bt: "baitap",
    baiTapTuan: "baitap",

    phieuhoctap: "phieuhoctap",
    phieuhoc: "phieuhoctap",
    phieuHocTap: "phieuhoctap",

    kiemtra: "kiemtra",
    ktdk: "kiemtra",
    kiemTraDinhKi: "kiemtra",

    kiemtrabaicu: "kiemtrabaicu",
    kiemTraBaiCu: "kiemtrabaicu",

    ontap: "ontap",
    onTap: "ontap",

    danhgia: "danhgia",
    danhGiaTuan: "danhgia",

    "knowledge-arena": "knowledge-arena",
    dauTruongTriThuc: "knowledge-arena",

    "treasure-map": "treasure-map",
    diTimKhoBau: "treasure-map",
  };

  return aliases[value] || "baitap";
};

// Collection gốc theo loại đề
const COLLECTION_BY_TYPE = {
  baitap: "BAITAP_TUAN",
  danhgia: "BAITAP_TUAN",
  kiemtra: "NGANHANG_DE",
  ontap: "DE_ONTAP",
  phieuhoctap: "PHIEUHOCTAP",
  kiemtrabaicu: "KIEMTRA_BAICU",
  luyentap: "TRACNGHIEM",
  "knowledge-arena": "DAUTRUONG",
  "treasure-map": "GAME",
};

// Nhận diện loại đề từ tên collection
const getLoaiKiemTraFromCollection = (collectionName = "") => {
  const collectionTypeMap = [
    ["DAUTRUONG_", "knowledge-arena"],
    ["GAME_", "treasure-map"],
    ["NGANHANG_DE_", "kiemtra"],
    ["DE_ONTAP_", "ontap"],
    ["PHIEUHOCTAP_", "phieuhoctap"],
    ["KIEMTRA_BAICU_", "kiemtrabaicu"],
    ["BAITAP_TUAN_", "baitap"],
  ];

  const found = collectionTypeMap.find(([prefix]) =>
    collectionName.startsWith(prefix)
  );

  return found ? found[1] : "baitap";
};

// Lấy username đăng nhập
const getCurrentUsername = () => {
  try {
    const account = JSON.parse(
      localStorage.getItem("account") || "{}"
    );

    return account?.username || "";
  } catch (error) {
    console.error("Không đọc được tài khoản:", error);
    return "";
  }
};

export default function SoanDe() {
  // ================= CONTEXT =================
  const { config } = useConfig();

  const {
    config: quizConfig,
    updateConfig: updateQuizConfig,
  } = useTracNghiem();

  // ================= LOCAL STORAGE =================
  const savedConfig = (() => {
    try {
      return JSON.parse(
        localStorage.getItem("teacherConfig") || "{}"
      );
    } catch {
      return {};
    }
  })();

  // ================= FILTER =================
  const [filterClass, setFilterClass] = useState("Lớp 4");
  const [filterYear, setFilterYear] = useState("2026-2027");

  // ================= EXAM CONFIG =================
  const [selectedClass, setSelectedClass] = useState(
    savedConfig.selectedClass || ""
  );

  const [selectedSubject, setSelectedSubject] = useState(
    savedConfig.selectedSubject || ""
  );

  const [semester, setSemester] = useState(
    savedConfig.semester || "Giữa kỳ I"
  );

  const [schoolYear, setSchoolYear] = useState(
    savedConfig.schoolYear || "2026-2027"
  );

  const [examLetter, setExamLetter] = useState(
    savedConfig.examLetter || ""
  );

  // Chỉ sử dụng mã loại đề chuẩn
  const [loaiKiemTra, setLoaiKiemTra] = useState("baitap");

  const [dialogExamType, setDialogExamType] = useState("baitap");

  // ================= DOCUMENT / DATA =================
  const [docList, setDocList] = useState([]);
  const [loadingList, setLoadingList] = useState(false);
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [isEditingNewDoc, setIsEditingNewDoc] = useState(true);

  const [importData, setImportData] = useState([]);
  const [lessonInput, setLessonInput] = useState("");

  const [lessonName, setLessonName] = useState(
    savedConfig.lessonName || ""
  );

  // ================= FILE =================
  const fileInputRef = useRef(null);
  const wordInputRef = useRef(null);

  const [fileName, setFileName] = useState("de_trac_nghiem");

  // ================= DIALOGS =================
  const [openDialog, setOpenDialog] = useState(false);
  const [openDeleteDialog, setOpenDeleteDialog] = useState(false);
  const [openExportDialog, setOpenExportDialog] = useState(false);
  const [openImportSourceDialog, setOpenImportSourceDialog] =
    useState(false);

  const [openImportModeDialog, setOpenImportModeDialog] =
    useState(false);

  const [openExport, setOpenExport] = useState(false);
  const [openDelete, setOpenDelete] = useState(false);

  // ================= DELETE CONTROL =================
  const [deleteIndex, setDeleteIndex] = useState(null);

  // ================= TUẦN =================
  const [deTuan, setDeTuan] = useState(
    Number(localStorage.getItem("deTuan")) || 1
  );

  // ================= CẤU HÌNH DROPDOWN =================
  const semesters = [
    "Giữa kỳ I",
    "Cuối kỳ I",
    "Giữa kỳ II",
    "Cuối năm",
  ];

  const classes = [
    "Lớp 1",
    "Lớp 2",
    "Lớp 3",
    "Lớp 4",
    "Lớp 5",
  ];

  const subjects = ["Tin học", "Công nghệ"];

  const years = [
    "2025-2026",
    "2026-2027",
    "2027-2028",
    "2028-2029",
    "2029-2030",
  ];

  // ================= CÂU HỎI =================
  const [questions, setQuestions] = useState([]);

  // ================= SNACKBAR =================
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "success",
  });

  // ================= TẠO CÂU HỎI TRỐNG =================
  const createEmptyQuestion = () => ({
    id: `q_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    title: "",
    question: "",
    option: "",
    type: "single",
    options: ["", "", "", ""],
    score: 0.5,
    correct: [],
    sortType: "fixed",
    pairs: [],
    distractorWords: [],
    questionImage: "",
  });

  // ================= LẤY COLLECTION =================
  const getCollectionByExamType = (type) => {
    const normalized = normalizeLoaiKiemTra(type);

    return COLLECTION_BY_TYPE[normalized] || "BAITAP_TUAN";
  };

  // ================= ĐỌC CONFIG FIRESTORE =================
  useEffect(() => {
    const loadFromConfig = async () => {
      try {
        const username = getCurrentUsername();

        if (!username) return;

        const configRef = doc(
          db,
          "USERS",
          username,
          "CONFIG",
          "config"
        );

        const snap = await getDoc(configRef);

        if (!snap.exists()) return;

        const data = snap.data();

        const docId = data.deTracNghiem;

        const savedCollection = data.collection || "";

        const savedType =
          data.loaiKiemTra ||
          data.examType ||
          (savedCollection
            ? getLoaiKiemTraFromCollection(savedCollection)
            : "baitap");

        const normalizedType = normalizeLoaiKiemTra(savedType);

        setLoaiKiemTra(normalizedType);

        setDialogExamType(normalizedType);

        if (docId) {
          setSelectedDoc(docId);
        }

        if (data.namHoc) {
          setSchoolYear(data.namHoc);
        }

        if (data.deTuan) {
          setDeTuan(Number(data.deTuan));
          localStorage.setItem("deTuan", data.deTuan);
        }

        const needsLessonName = [
          "phieuhoctap",
          "kiemtrabaicu",
        ].includes(normalizedType);

        setLessonName(
          needsLessonName
            ? data.lessonName ||
                localStorage.getItem("lessonName") ||
                ""
            : ""
        );

        updateQuizConfig({
          deTracNghiem: docId || null,
          loaiKiemTra: normalizedType,
          collection:
            savedCollection ||
            getCollectionByExamType(normalizedType),
          deTuan: Number(data.deTuan) || 1,
        });

      } catch (err) {
        console.error("Lỗi đọc CONFIG:", err);
      }
    };

    loadFromConfig();
  }, []);

  // ================= LOAD LOCAL STORAGE =================
  useEffect(() => {
    try {
      const cfg = JSON.parse(
        localStorage.getItem("teacherConfig") || "{}"
      );

      if (cfg.selectedClass) {
        setSelectedClass(cfg.selectedClass);
      }

      if (cfg.selectedSubject) {
        setSelectedSubject(cfg.selectedSubject);
      }

      if (cfg.semester) {
        setSemester(cfg.semester);
      }

      if (cfg.schoolYear) {
        setSchoolYear(cfg.schoolYear);
      }

      if (cfg.examLetter) {
        setExamLetter(cfg.examLetter);
      }

      if (cfg.lessonName) {
        setLessonName(cfg.lessonName);
      }

      const saved = JSON.parse(
        localStorage.getItem("teacherQuiz") || "[]"
      );

      if (Array.isArray(saved) && saved.length > 0) {
        const fixed = saved.map((q) => {
          const typeMap = {
            single: "single",
            multiple: "multiple",
            truefalse: "truefalse",
            true_false: "truefalse",
            sort: "sort",
            ordering: "sort",
            matching: "matching",
            image: "image",
            fillblank: "fillblank",
            fill_blank: "fillblank",
          };

          const questionType = typeMap[q.type] || "single";

          switch (questionType) {
            case "single":
            case "multiple":
            case "sort":
              return {
                ...q,
                type: questionType,
                options: q.options || ["", "", "", ""],
                correct: Array.isArray(q.correct)
                  ? q.correct
                  : [],
              };

            case "truefalse":
              return {
                ...q,
                type: "truefalse",
                options: q.options || ["Đúng", "Sai"],
                correct: Array.isArray(q.correct)
                  ? q.correct
                  : ["Đúng"],
              };

            case "matching":
              return {
                ...q,
                type: "matching",
                pairs: Array.isArray(q.pairs) ? q.pairs : [],
              };

            case "image":
              return {
                ...q,
                type: "image",
                options: Array.from(
                  { length: 4 },
                  (_, i) => q.options?.[i] || ""
                ),
                correct: Array.isArray(q.correct)
                  ? q.correct
                  : [],
              };

            case "fillblank":
              return {
                ...q,
                type: "fillblank",
                options: Array.isArray(q.options)
                  ? q.options
                  : [],
                distractorWords: Array.isArray(q.distractorWords)
                  ? q.distractorWords
                  : [],
                correct: Array.isArray(q.correct)
                  ? q.correct
                  : [],
              };

            default:
              return {
                ...q,
                type: questionType,
                options: q.options || ["", "", "", ""],
                correct: Array.isArray(q.correct)
                  ? q.correct
                  : [],
              };
          }
        });

        setQuestions(fixed);
      } else {
        setQuestions([createEmptyQuestion()]);
      }

    } catch (err) {
      console.error("Không thể load dữ liệu:", err);
      setQuestions([createEmptyQuestion()]);
    }
  }, []);

  // ================= LƯU CONFIG LOCAL STORAGE =================
  useEffect(() => {
    const cfg = {
      selectedClass,
      selectedSubject,
      semester,
      schoolYear,
      examLetter,
      lessonName,
    };

    localStorage.setItem(
      "teacherConfig",
      JSON.stringify(cfg)
    );
  }, [
    selectedClass,
    selectedSubject,
    semester,
    schoolYear,
    examLetter,
    lessonName,
  ]);

  // ================= REORDER =================
  function reorder(list, startIndex, endIndex) {
    const result = Array.from(list);

    const [removed] = result.splice(startIndex, 1);

    result.splice(endIndex, 0, removed);

    return result;
  }

  // ================= TẠO ĐỀ MỚI =================
  const handleCreateNewQuiz = () => {
    setSelectedDoc(null);

    setQuestions([createEmptyQuestion()]);

    setIsEditingNewDoc(true);

    setLoaiKiemTra("baitap");

    setDialogExamType("baitap");

    localStorage.setItem("teacherExamType", "baitap");

    setSelectedClass("");
    setSelectedSubject("");
    setSemester("");
    setSchoolYear("");
    setExamLetter("");
    setLessonName("");

    setDeTuan(1);

    localStorage.setItem("deTuan", "1");

    updateQuizConfig({
      deTracNghiem: null,
      loaiKiemTra: "baitap",
      collection: "BAITAP_TUAN",
      deTuan: 1,
    });
  };

  // ================= THÊM CÂU HỎI =================
  const handleAddQuestion = () => {
    setQuestions((prev) => [
      ...prev,
      createEmptyQuestion(),
    ]);
  };

  const addQuestion = handleAddQuestion;

  // ================= XÓA CÂU HỎI =================
  const handleDeleteQuestion = (index) => {
    setDeleteIndex(index);
    setOpenDelete(true);
  };

  const updateQuestionAt = (index, patch) => {
    setQuestions((prev) => {
      const next = [...prev];

      next[index] = {
        ...next[index],
        ...patch,
      };

      return next;
    });
  };

  // ================= KIỂM TRA CÂU HỎI =================
  const isQuestionValid = (q) => {
    if (!q.question?.trim()) return false;

    if (q.score <= 0) return false;

    if (q.type === "sort") {
      const nonEmptyOpts = (q.options || []).filter(
        (o) => o?.trim()
      );

      return nonEmptyOpts.length >= 2;
    }

    if (q.type === "matching") {
      const pairs = q.pairs || [];

      return (
        pairs.length > 0 &&
        pairs.every(
          (p) => p.left?.trim() && p.right?.trim()
        )
      );
    }

    if (q.type === "single") {
      return (
        q.options?.some((o) => o.trim()) &&
        q.correct?.length === 1
      );
    }

    if (q.type === "multiple") {
      return (
        q.options?.some((o) => o.trim()) &&
        q.correct?.length > 0
      );
    }

    if (q.type === "truefalse") {
      const opts = q.options || [];
      const correct = q.correct || [];

      return (
        opts.length > 0 &&
        opts.some((o) => o?.trim()) &&
        correct.length === opts.length
      );
    }

    if (q.type === "image") {
      const hasImage = q.options?.some((o) => o);
      const hasAnswer = q.correct?.length > 0;

      return hasImage && hasAnswer;
    }

    if (q.type === "fillblank") {
      const hasOptions = q.options?.some(
        (o) => o?.trim()
      );

      const hasBlanks = q.option?.includes("[...]");

      return hasOptions && hasBlanks;
    }

    return false;
  };

  function extractMatchingCorrect(pairs) {
    const correct = {};

    pairs.forEach((p) => {
      correct[p.left.trim()] = p.right.trim();
    });

    return correct;
  }

  // ================= LƯU ĐỀ =================
  const handleSaveAll = () => {
    saveAllQuestions({
      questions,
      isQuestionValid,
      db,
      username: getCurrentUsername(),
      selectedClass,
      selectedSubject,
      semester,
      schoolYear,
      examLetter,

      // Giữ tên tham số để tương thích với saveAllQuestions.
      // Giá trị truyền vào luôn là mã chuẩn.
      examType: loaiKiemTra,

      week:
        quizConfig?.deTuan ??
        deTuan ??
        localStorage.getItem("deTuan") ??
        "1",

      quizConfig,
      updateQuizConfig,
      setDeTuan,
      setSnackbar,
      setIsEditingNewDoc,
      lessonName,
    });
  };

  // ================= MỞ DIALOG DANH SÁCH =================
  const handleOpenDialog = () => {
    setSelectedDoc(null);

    setFilterClass("Lớp 4");

    setOpenDialog(true);
  };

  // ================= TẢI DANH SÁCH ĐỀ =================
  const fetchQuizList = async (
    type = loaiKiemTra,
    year = filterYear,
    cls = filterClass
  ) => {
    setLoadingList(true);

    try {
      const username = getCurrentUsername();

      if (!username) {
        throw new Error(
          "Không xác định được tài khoản đăng nhập!"
        );
      }

      const normalizedType = normalizeLoaiKiemTra(type);

      const baseName = getCollectionByExamType(
        normalizedType
      );

      const namHoc = String(
        year || config?.namHoc || schoolYear || ""
      ).replace(/_/g, "-");

      if (!namHoc) {
        throw new Error("Không xác định được năm học!");
      }

      const colName = `${baseName}_${namHoc}`;

      const examCollection = collection(
        db,
        "USERS",
        username,
        colName
      );

      const snap = await getDocs(examCollection);

      let docs = snap.docs.map((d) => {
        const data = d.data();

        const name = d.id.replace(/^quiz_/, "");

        const parts = name.split("_");

        const classPart = parts.find((p) =>
          /^lớp\s*\d+/i.test(p)
        ) || "";

        const classNumber =
          classPart.match(/\d+/)?.[0] || "";

        const classFromId = classNumber
          ? `Lớp ${classNumber}`
          : "";

        const subjectFromId =
          parts.find(
            (p) =>
              !/^lớp\s*\d+/i.test(p) &&
              !/^\d+$/.test(p)
          ) || "";

        return {
          id: d.id,
          name: d.id,
          collection: colName,
          ...data,

          class:
            data.class ||
            data.lop ||
            classFromId,

          lop:
            data.lop ||
            data.class ||
            classFromId,

          subject:
            data.subject ||
            data.mon ||
            subjectFromId,

          mon:
            data.mon ||
            data.subject ||
            subjectFromId,

          namHoc:
            data.namHoc ||
            data.schoolYear ||
            namHoc,
        };
      });

      if (cls) {
        docs = docs.filter(
          (item) =>
            item.class === cls ||
            item.lop === cls
        );
      }

      setDocList(docs);

      if (docs.length > 0) {
        setSelectedDoc(docs[0].id);
      } else {
        setSelectedDoc("");
      }

      setDialogExamType(normalizedType);

    } catch (err) {
      console.error("Lỗi lấy danh sách đề:", err);

      setDocList([]);
      setSelectedDoc("");

      setSnackbar({
        open: true,
        message: `Không thể tải danh sách đề: ${err.message}`,
        severity: "error",
      });

    } finally {
      setLoadingList(false);
      setOpenDialog(true);
    }
  };

  // ================= KHI MỞ DIALOG =================
  useEffect(() => {
    if (!openDialog) return;

    const savedType = normalizeLoaiKiemTra(
      localStorage.getItem("teacherExamType") ||
      loaiKiemTra
    );

    setDialogExamType(savedType);

    fetchQuizList(
      savedType,
      filterYear,
      filterClass
    );
  }, [openDialog]);

  // ================= MỞ ĐỀ ĐƯỢC CHỌN =================
  const handleOpenSelectedDoc = async () => {
    if (!selectedDoc) {
      setSnackbar({
        open: true,
        message: "Vui lòng chọn một đề trước khi mở.",
        severity: "warning",
      });

      return;
    }

    try {
      const username = getCurrentUsername();

      if (!username) {
        throw new Error(
          "Không xác định được tài khoản đăng nhập!"
        );
      }

      const currentDoc = docList.find(
        (item) => item.id === selectedDoc
      );

      if (!currentDoc) {
        throw new Error(
          "Không tìm thấy thông tin đề trong danh sách!"
        );
      }

      const collectionName = currentDoc.collection;

      if (!collectionName) {
        throw new Error(
          "Không xác định được collection của đề!"
        );
      }

      // Đọc đề đúng tài khoản
      const docRef = doc(
        db,
        "USERS",
        username,
        collectionName,
        selectedDoc
      );

      const docSnap = await getDoc(docRef);

      if (!docSnap.exists()) {
        throw new Error(
          `Không tìm thấy đề tại USERS/${username}/${collectionName}/${selectedDoc}`
        );
      }

      const data = docSnap.data();

      // Xác định loại đề từ tên collection.
      // Dùng startsWith để không cắt sai NGANHANG_DE, BAITAP_TUAN.
      const normalizedType = getLoaiKiemTraFromCollection(
        collectionName
      );

      setLoaiKiemTra(normalizedType);
      setDialogExamType(normalizedType);

      localStorage.setItem(
        "teacherExamType",
        normalizedType
      );

      localStorage.setItem(
        "deTracNghiemId",
        selectedDoc
      );

      localStorage.setItem(
        "deTracNghiemCollection",
        collectionName
      );

      // Tên bài học
      const savedLessonName =
        data.lessonName ||
        data.title ||
        data.tenBai ||
        data.lesson ||
        "";

      const needsLessonName = [
        "phieuhoctap",
        "kiemtrabaicu",
      ].includes(normalizedType);

      const finalLessonName = needsLessonName
        ? savedLessonName
        : "";

      setLessonName(finalLessonName);

      // Tuần
      const weekFromId =
        Number(selectedDoc.match(/_(\d+)$/)?.[1]) || 1;

      const weekFromFile = Number(
        data.week || data.tuan || weekFromId
      );

      setDeTuan(weekFromFile);

      localStorage.setItem(
        "deTuan",
        String(weekFromFile)
      );

      // Câu hỏi
      let rawQuestions = Array.isArray(data.questions)
        ? data.questions
        : [];

      if (
        normalizedType === "baitap" ||
        normalizedType === "kiemtra"
      ) {
        rawQuestions = normalizeFirestoreQuiz(
          rawQuestions
        );
      }

      const fixedQuestions = rawQuestions;

      // Lớp
      const classValue =
        data.class ||
        data.lop ||
        currentDoc.class ||
        currentDoc.lop ||
        "";

      // Môn
      const subjectValue =
        data.subject ||
        data.mon ||
        data.monHoc ||
        currentDoc.subject ||
        currentDoc.mon ||
        "";

      // Năm học
      const yearValue =
        data.namHoc ||
        data.schoolYear ||
        currentDoc.namHoc ||
        currentDoc.schoolYear ||
        "";

      const semesterValue = data.semester || "";

      const examLetterValue = data.examLetter || "";

      // Cập nhật state
      setQuestions(fixedQuestions);

      setSelectedClass(classValue);
      setSelectedSubject(subjectValue);
      setSemester(semesterValue);
      setSchoolYear(yearValue);
      setExamLetter(examLetterValue);

      // Cập nhật context
      updateQuizConfig({
        deTracNghiem: selectedDoc,
        loaiKiemTra: normalizedType,
        collection: collectionName,
        deTuan: weekFromFile,
      });

      // LocalStorage
      localStorage.setItem(
        "teacherQuiz",
        JSON.stringify(fixedQuestions)
      );

      localStorage.setItem(
        "teacherConfig",
        JSON.stringify({
          selectedClass: classValue,
          selectedSubject: subjectValue,
          semester: semesterValue,
          schoolYear: yearValue,
          examLetter: examLetterValue,
          lessonName: finalLessonName,
        })
      );

      // Ghi CONFIG theo tài khoản
      const configRef = doc(
        db,
        "USERS",
        username,
        "CONFIG",
        "config"
      );

      await setDoc(
        configRef,
        {
          deTracNghiem: selectedDoc,
          loaiKiemTra: normalizedType,
          collection: collectionName,
          deTuan: weekFromFile,
          namHoc: yearValue,
          lessonName: finalLessonName,
        },
        { merge: true }
      );

      setIsEditingNewDoc(false);

      setOpenDialog(false);

      setSnackbar({
        open: true,
        message: "Mở đề thành công!",
        severity: "success",
      });

    } catch (err) {
      console.error("Lỗi khi mở đề:", err);

      setSnackbar({
        open: true,
        message: `Lỗi khi mở đề: ${err.message}`,
        severity: "error",
      });
    }
  };

  // ================= XÓA ĐỀ =================
  const handleDeleteSelectedDoc = () => {
    if (!selectedDoc) {
      setSnackbar({
        open: true,
        message: "Vui lòng chọn một đề trước khi xóa.",
        severity: "warning",
      });

      return;
    }

    setOpenDialog(false);
    setOpenDeleteDialog(true);
  };

  const confirmDeleteSelectedDoc = async () => {
    setOpenDeleteDialog(false);

    try {
      const username = getCurrentUsername();

      if (!username) {
        throw new Error(
          "Không xác định được tài khoản đăng nhập!"
        );
      }

      const docToDelete = docList.find(
        (d) => d.id === selectedDoc
      );

      if (!docToDelete) {
        throw new Error(
          "Không tìm thấy đề cần xóa!"
        );
      }

      // Xóa đúng đường dẫn USERS/{username}/{collection}/{id}
      await deleteDoc(
        doc(
          db,
          "USERS",
          username,
          docToDelete.collection,
          docToDelete.id
        )
      );

      const updatedList = docList.filter(
        (d) => d.id !== docToDelete.id
      );

      setDocList(updatedList);

      updateQuizConfig({
        quizList: updatedList,
      });

      setSelectedDoc(null);

      const isCurrentQuizDeleted =
        quizConfig?.deTracNghiem === docToDelete.id;

      if (isCurrentQuizDeleted) {
        setQuestions([createEmptyQuestion()]);

        setIsEditingNewDoc(true);

        updateQuizConfig({
          deTracNghiem: null,
        });

        localStorage.removeItem("deTracNghiemId");
        localStorage.removeItem("deTracNghiemCollection");
      }

      setSnackbar({
        open: true,
        message: "Đã xóa đề thành công!",
        severity: "success",
      });

    } catch (err) {
      console.error("Lỗi khi xóa đề:", err);

      setSnackbar({
        open: true,
        message: `Lỗi khi xóa đề: ${err.message}`,
        severity: "error",
      });
    }
  };

  // ================= UPLOAD ẢNH =================
  const handleImageChange = async (qi, oi, file) => {
    try {
      const imageUrl = await uploadImageToCloudinary(file);

      const newOptions = [
        ...questions[qi].options,
      ];

      newOptions[oi] = imageUrl;

      updateQuestionAt(qi, {
        options: newOptions,
      });

    } catch (err) {
      console.error("Lỗi upload hình:", err);

      setSnackbar({
        open: true,
        message: `Upload hình thất bại: ${err.message}`,
        severity: "error",
      });
    }
  };

  // ================= XUẤT JSON =================
  const handleExportJSON = () => {
    handleExportQuiz({
      questions,
      selectedClass,
      semester,
      schoolYear,
      examLetter,
      selectedSubject,
      selectedDoc,
      fileName,
      setFileName,
      setOpenExportDialog,
      setSnackbar,
    });
  };

  const handleConfirmExport = () => {
    setOpenExportDialog(false);

    handleConfirmExportQuiz({
      fileName,
      questions,
      setSnackbar,
    });
  };

  // ================= NHẬP JSON =================
  const handleImportJSON = (e) => {
    handleImportQuiz({
      event: e,

      setQuestions: (data) => {
        setImportData(data);
        setOpenImportModeDialog(true);
      },

      setSnackbar,
    });
  };

  const handleImportOverwrite = () => {
    setQuestions(importData);

    setSelectedDoc(null);

    setIsEditingNewDoc(true);

    setOpenImportModeDialog(false);

    setSnackbar({
      open: true,
      message: "Nhập đề thành công!",
      severity: "success",
    });
  };

  const handleImportAppend = () => {
    setQuestions((prev) => {
      const isEmpty =
        prev.length === 1 &&
        !prev[0].question;

      const base = isEmpty ? [] : prev;

      const newData = importData.map((q) => ({
        ...q,
        id: `q_${Date.now()}_${Math.random()}`,
      }));

      return [...base, ...newData];
    });

    setOpenImportModeDialog(false);

    setSnackbar({
      open: true,
      message: "Nhập đề thành công!",
      severity: "success",
    });
  };

  // ================= NHẬP WORD =================
  const handleImportWord = async (e) => {
    await handleImportWordQuiz({
      event: e,
      questions,
      setQuestions,
      setImportData,
      setOpenImportModeDialog,
      setLessonInput,
      setSnackbar,
    });
  };

  // ================= TRẠNG THÁI LOẠI ĐỀ =================
  const isKTDK = loaiKiemTra === "kiemtra";

  const isPhieuHoc = loaiKiemTra === "phieuhoctap";

  const isKiemTraBaiCu =
    loaiKiemTra === "kiemtrabaicu";

  const getSx = () => {
    if (isKTDK) {
      return {
        flex: 1,
        minWidth: 130,
      };
    }

    if (isPhieuHoc || isKiemTraBaiCu) {
      return {
        flex: 1,
        minWidth: 130,
      };
    }

    return {
      flex: 1,
      minWidth: 160,
    };
  };

  // ================= XUẤT WORD =================
  const handleExportWord = (name) => {
    const finalName =
      name && name.trim()
        ? name.trim()
        : "questions";

    exportQuestionsToWord(
      questions,
      finalName
    );

    setOpenExport(false);
  };

  // ================= TÊN FILE XUẤT =================
  const buildExportFileName = () => {
    const lop =
      selectedClass?.replace("Lớp ", "") || "";

    const mon = selectedSubject || "";

    const nam = schoolYear || "";

    const ky = semester || "";

    const de = examLetter || "";

    if (loaiKiemTra === "kiemtra") {
      const kyShort =
        ky === "Cuối năm"
          ? "CN"
          : ky === "Giữa kỳ I"
          ? "GK1"
          : ky === "Cuối kỳ I"
          ? "CK1"
          : ky === "Giữa kỳ II"
          ? "GK2"
          : ky;

      return `KTĐK_${mon} ${lop}_${kyShort}_${nam} (${de})`;
    }

    if (loaiKiemTra === "baitap") {
      return `BaiTap_${mon} ${lop}_Tuan ${deTuan || ""}`;
    }

    return `DE_${mon}_${lop}`;
  };

  // ================= XÓA CÂU HỎI =================
  const confirmDelete = () => {
    setQuestions((prev) =>
      prev.filter((_, i) => i !== deleteIndex)
    );

    setOpenDelete(false);

    setDeleteIndex(null);
  };

  // ================= DI CHUYỂN CÂU HỎI =================
  const moveQuestionUp = (index) => {
    if (index === 0) return;

    setQuestions((prev) => {
      const newArr = [...prev];

      [
        newArr[index - 1],
        newArr[index],
      ] = [
        newArr[index],
        newArr[index - 1],
      ];

      return newArr;
    });
  };

  const moveQuestionDown = (index) => {
    setQuestions((prev) => {
      if (index === prev.length - 1) {
        return prev;
      }

      const newArr = [...prev];

      [
        newArr[index + 1],
        newArr[index],
      ] = [
        newArr[index],
        newArr[index + 1],
      ];

      return newArr;
    });
  };

  const moveQuestionTop = (index) => {
    setQuestions((prev) => {
      const arr = [...prev];

      const item = arr.splice(index, 1)[0];

      arr.unshift(item);

      return arr;
    });
  };

  const moveQuestionBottom = (index) => {
    setQuestions((prev) => {
      const arr = [...prev];

      const item = arr.splice(index, 1)[0];

      arr.push(item);

      return arr;
    });
  };

  // ================= GIAO DIỆN =================
  return (
    <Box
      sx={{
        height: "94vh",
        bgcolor: "#f4f6f8",
        display: "flex",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      <Box
        sx={{
          width: "100%",
          maxWidth: 1000,
          display: "flex",
          flexDirection: "column",
          height: "100%",
          overflow: "hidden",
        }}
      >
        {/* ================= CARD 1 ================= */}
        <Card
          elevation={3}
          sx={{
            flexShrink: 0,
            mt: 1,
            mb: 1,
            borderRadius: 2,
            bgcolor: "rgba(255,255,255,0.92)",
            backdropFilter: "blur(14px)",
            overflow: "visible",
            border: "1px solid rgba(0,0,0,0.05)",
          }}
        >
          {/* ================= HEADER ================= */}
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              px: 2,
              py: 1,
              borderBottom: "1px solid rgba(0,0,0,0.06)",
              background:
                "linear-gradient(to right, #ffffff, #f9fbff)",
              flexWrap: "wrap",
              gap: 1,
            }}
          >
            <Stack
              direction="row"
              spacing={0.5}
              alignItems="center"
            >
              <Tooltip title="Soạn đề mới">
                <IconButton
                  onClick={handleCreateNewQuiz}
                  sx={{
                    color: "#1976d2",
                    "&:hover": {
                      bgcolor: "rgba(25,118,210,0.08)",
                    },
                  }}
                >
                  <AddIcon />
                </IconButton>
              </Tooltip>

              <Tooltip title="Mở đề">
                <IconButton
                  onClick={handleOpenDialog}
                  sx={{
                    color: "#1976d2",
                    "&:hover": {
                      bgcolor: "rgba(25,118,210,0.08)",
                    },
                  }}
                >
                  <FolderOpenIcon />
                </IconButton>
              </Tooltip>

              <Tooltip title="Lưu đề">
                <IconButton
                  onClick={handleSaveAll}
                  sx={{
                    color: "#1976d2",
                    "&:hover": {
                      bgcolor: "rgba(25,118,210,0.08)",
                    },
                  }}
                >
                  <SaveIcon />
                </IconButton>
              </Tooltip>

              <Tooltip title="Xuất đề kiểm tra">
                <IconButton
                  onClick={() => setOpenExport(true)}
                  sx={{
                    color: "#2e7d32",
                    "&:hover": {
                      bgcolor: "rgba(46,125,50,0.08)",
                    },
                  }}
                >
                  <DownloadIcon />
                </IconButton>
              </Tooltip>

              <Tooltip title="Nhập đề kiểm tra">
                <IconButton
                  onClick={() =>
                    setOpenImportSourceDialog(true)
                  }
                  sx={{
                    color: "#ed6c02",
                    "&:hover": {
                      bgcolor: "rgba(237,108,2,0.08)",
                    },
                  }}
                >
                  <UploadFileIcon />
                </IconButton>
              </Tooltip>
            </Stack>

            <Box
              sx={{
                ml: 2,
                px: 1.5,
                py: 0.5,
                borderRadius: 1,
                bgcolor: "rgba(25,118,210,0.08)",
                flex: "1 1 auto",
                minWidth: 0,
                display: "flex",
                justifyContent: "center",
              }}
            >
              <Typography
                sx={{
                  fontSize: {
                    xs: "1rem",
                    sm: "1.3rem",
                  },
                  fontWeight: 700,
                  color: "#1976d2",
                  letterSpacing: 0.5,
                  textAlign: "center",
                  wordBreak: "break-word",
                  lineHeight: 1.5,
                }}
              >
                TẠO ĐỀ KIỂM TRA
              </Typography>
            </Box>
          </Box>

          {/* ================= FORM ================= */}
          <Paper
            elevation={0}
            sx={{
              p: 2,
              borderRadius: 0,
              bgcolor: "transparent",
            }}
          >
            <Stack
              direction="row"
              spacing={1.2}
              sx={{
                width: "100%",
                alignItems: "center",
                flexWrap: "nowrap",
                overflowX: "auto",
                overflowY: "hidden",
                pb: 0.5,
                pt: 1,
                "&::-webkit-scrollbar": {
                  height: 6,
                },
              }}
            >
              {/* LOẠI ĐỀ */}
              <FormControl
                size="small"
                sx={
                  isPhieuHoc || isKiemTraBaiCu
                    ? { flex: 1, minWidth: 160 }
                    : getSx(145)
                }
                variant="outlined"
              >
                <InputLabel id="exam-type-label">
                  Loại đề
                </InputLabel>

                <Select
                  labelId="exam-type-label"
                  id="exam-type"
                  value={loaiKiemTra}
                  label="Loại đề"
                  onChange={(e) => {
                    const value = normalizeLoaiKiemTra(e.target.value);

                    setLoaiKiemTra(value);

                    localStorage.setItem("teacherExamType", value);

                    updateQuizConfig({
                      loaiKiemTra: value,
                      collection: getCollectionByExamType(value),
                    });

                    if (
                      !["phieuhoctap", "kiemtrabaicu"].includes(value)
                    ) {
                      setLessonName("");
                    }
                  }}
                >
                  <MenuItem value="kiemtrabaicu">
                    Kiểm tra bài cũ
                  </MenuItem>

                  <MenuItem value="phieuhoctap">
                    Phiếu học tập
                  </MenuItem>

                  <MenuItem value="baitap">
                    Bài tập tuần
                  </MenuItem>

                  <MenuItem value="kiemtra">
                    KTĐK
                  </MenuItem>

                  <MenuItem value="ontap">
                    Ôn tập
                  </MenuItem>

                  <MenuItem value="knowledge-arena">
                    Đấu trường kiến thức
                  </MenuItem>

                  <MenuItem value="treasure-map">
                    Đi tìm kho báu
                  </MenuItem>
                </Select>
              </FormControl>

              {/* LỚP */}
              <FormControl
                size="small"
                sx={
                  isPhieuHoc || isKiemTraBaiCu
                    ? { flex: 1, minWidth: 80 }
                    : getSx(120)
                }
                variant="outlined"
              >
                <InputLabel id="class-label">
                  Lớp
                </InputLabel>

                <Select
                  labelId="class-label"
                  id="class-select"
                  value={selectedClass || ""}
                  label="Lớp"
                  onChange={(e) =>
                    setSelectedClass(e.target.value)
                  }
                >
                  <MenuItem value="">
                    Chọn
                  </MenuItem>

                  {classes.map((lop) => (
                    <MenuItem key={lop} value={lop}>
                      {lop}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              {/* MÔN HỌC */}
              <FormControl
                size="small"
                sx={
                  isPhieuHoc || isKiemTraBaiCu
                    ? { flex: 1, minWidth: 120 }
                    : isKTDK || loaiKiemTra === "ontap"
                    ? getSx(175)
                    : getSx(500)
                }
                variant="outlined"
              >
                <InputLabel id="subject-label">
                  Môn học
                </InputLabel>

                <Select
                  labelId="subject-label"
                  id="subject-select"
                  value={selectedSubject || ""}
                  label="Môn học"
                  onChange={(e) =>
                    setSelectedSubject(e.target.value)
                  }
                >
                  {subjects.map((mon) => (
                    <MenuItem key={mon} value={mon}>
                      {mon}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              {/* TÊN BÀI HỌC */}
              {(isPhieuHoc || isKiemTraBaiCu) && (
                <TextField
                  size="small"
                  label="Tên bài học"
                  value={lessonName || ""}
                  onChange={(e) =>
                    setLessonName(e.target.value)
                  }
                  sx={{
                    flex: 1,
                    minWidth: 400,
                  }}
                />
              )}

              {/* TUẦN */}
              {[
                "baitap",
                "phieuhoctap",
                "kiemtrabaicu",
                "knowledge-arena",
                "treasure-map",
              ].includes(loaiKiemTra) && (
                <FormControl
                  size="small"
                  sx={
                    isPhieuHoc || isKiemTraBaiCu
                      ? { flex: 1, minWidth: 100 }
                      : getSx(120)
                  }
                  variant="outlined"
                >
                  <InputLabel id="week-label">
                    Tuần
                  </InputLabel>

                  <Select
                    labelId="week-label"
                    id="week-select"
                    value={deTuan || ""}
                    label="Tuần"
                    onChange={(e) => {
                      const value = Number(e.target.value);

                      setDeTuan(value);

                      localStorage.setItem(
                        "deTuan",
                        String(value)
                      );
                    }}
                  >
                    <MenuItem value="">
                      Chọn tuần
                    </MenuItem>

                    {Array.from(
                      { length: 35 },
                      (_, i) => i + 1
                    ).map((t) => (
                      <MenuItem key={t} value={t}>
                        Tuần {t}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              )}

              {/* NĂM HỌC VÀ HỌC KỲ (KTĐK & ÔN TẬP) */}
              {(isKTDK || loaiKiemTra === "ontap") && (
                <>
                  <FormControl
                    size="small"
                    sx={getSx(120)}
                    variant="outlined"
                  >
                    <InputLabel id="year-label">
                      Năm học
                    </InputLabel>

                    <Select
                      labelId="year-label"
                      id="year-select"
                      value={schoolYear || ""}
                      label="Năm học"
                      onChange={(e) =>
                        setSchoolYear(e.target.value)
                      }
                    >
                      {years.map((y) => (
                        <MenuItem key={y} value={y}>
                          {y}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>

                  <FormControl
                    size="small"
                    sx={getSx(125)}
                    variant="outlined"
                  >
                    <InputLabel id="semester-label">
                      Học kỳ
                    </InputLabel>

                    <Select
                      labelId="semester-label"
                      value={semester}
                      label="Học kỳ"
                      onChange={(e) =>
                        setSemester(e.target.value)
                      }
                    >
                      <MenuItem value="Giữa kỳ I">
                        Giữa kỳ I
                      </MenuItem>

                      <MenuItem value="Cuối kỳ I">
                        Cuối kỳ I
                      </MenuItem>

                      <MenuItem value="Giữa kỳ II">
                        Giữa kỳ II
                      </MenuItem>

                      <MenuItem value="Cả năm">
                        Cuối năm
                      </MenuItem>
                    </Select>
                  </FormControl>
                </>
              )}

              {/* Ô ĐỀ CHỈ DÀNH CHO KTĐK */}
              {isKTDK && (
                <FormControl
                  size="small"
                  sx={getSx(90)}
                  variant="outlined"
                >
                  <InputLabel id="letter-label">
                    Đề
                  </InputLabel>

                  <Select
                    labelId="letter-label"
                    value={examLetter || ""}
                    label="Đề"
                    onChange={(e) =>
                      setExamLetter(e.target.value)
                    }
                  >
                    {["A", "B", "C", "D"].map((d) => (
                      <MenuItem key={d} value={d}>
                        {d}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              )}
            </Stack>
          </Paper>
        </Card>

        {/* ================= CARD 2 ================= */}
        <Box
          sx={{
            flex: 1,
            overflowY: "auto",
            minHeight: 0,
          }}
        >
          <Card
            elevation={4}
            sx={{
              p: 3,
              borderRadius: 2,
            }}
          >
            <Stack spacing={3}>
              {questions.map((q, qi) => (
                <QuestionCard
                  key={q.id || qi}
                  q={q}
                  qi={qi}
                  updateQuestionAt={updateQuestionAt}
                  handleDeleteQuestion={handleDeleteQuestion}
                  handleImageChange={handleImageChange}
                  handleSaveAll={() =>
                    saveAllQuestions({
                      questions,
                      isQuestionValid,
                      db,
                      username: getCurrentUsername(),
                      selectedClass,
                      selectedSubject,
                      semester,
                      schoolYear,
                      examLetter,
                      examType: loaiKiemTra,
                      week: deTuan,
                      quizConfig,
                      updateQuizConfig,
                      setDeTuan,
                      setSnackbar,
                      setIsEditingNewDoc,
                      lessonName,
                    })
                  }
                  moveQuestionUp={moveQuestionUp}
                  moveQuestionDown={moveQuestionDown}
                  moveQuestionTop={moveQuestionTop}
                  moveQuestionBottom={moveQuestionBottom}
                  totalQuestions={questions.length}
                />
              ))}
            </Stack>

            <Stack
              direction="row"
              spacing={2}
              sx={{ mt: 3 }}
            >
              <Button
                variant="contained"
                onClick={addQuestion}
              >
                Thêm câu hỏi
              </Button>
            </Stack>
          </Card>
        </Box>

        {/* ================= OPEN EXAM DIALOG ================= */}
        <OpenExamDialog
          open={openDialog}
          onClose={() => setOpenDialog(false)}
          dialogExamType={dialogExamType}
          setDialogExamType={setDialogExamType}
          filterClass={filterClass}
          setFilterClass={setFilterClass}
          filterYear={filterYear}
          setFilterYear={setFilterYear}
          classes={classes}
          loadingList={loadingList}
          docList={docList}
          selectedDoc={selectedDoc}
          setSelectedDoc={setSelectedDoc}
          handleOpenSelectedDoc={handleOpenSelectedDoc}
          handleDeleteSelectedDoc={handleDeleteSelectedDoc}
          fetchQuizList={fetchQuizList}
        />

        {/* ================= EXPORT DIALOG ================= */}
        <ExportDialog
          open={openExportDialog}
          onClose={() => setOpenExportDialog(false)}
          fileName={fileName}
          setFileName={setFileName}
          onConfirm={handleConfirmExport}
        />

        {/* ================= SNACKBAR ================= */}
        <Snackbar
          open={snackbar.open}
          autoHideDuration={4000}
          onClose={() =>
            setSnackbar((s) => ({
              ...s,
              open: false,
            }))
          }
          anchorOrigin={{
            vertical: "bottom",
            horizontal: "right",
          }}
        >
          <Alert severity={snackbar.severity}>
            {snackbar.message}
          </Alert>
        </Snackbar>

        {/* ================= DELETE EXAM ================= */}
        <ExamDeleteConfirmDialog
          open={openDeleteDialog}
          onClose={() => setOpenDeleteDialog(false)}
          onConfirm={confirmDeleteSelectedDoc}
        />

        {/* ================= IMPORT MODE ================= */}
        <ImportModeDialog
          open={openImportModeDialog}
          onClose={() =>
            setOpenImportModeDialog(false)
          }
          onOverwrite={handleImportOverwrite}
          onAppend={handleImportAppend}
        />

        {/* ================= IMPORT SOURCE ================= */}
        <ImportSourceDialog
          open={openImportSourceDialog}
          onClose={() =>
            setOpenImportSourceDialog(false)
          }
          onSelectJSON={() => {
            setOpenImportSourceDialog(false);
            fileInputRef.current?.click();
          }}
          onSelectWord={() => {
            setOpenImportSourceDialog(false);
            wordInputRef.current?.click();
          }}
        />

        {/* ================= EXPORT SOURCE ================= */}
        <ExportSourceDialog
          open={openExport}
          onClose={() => setOpenExport(false)}
          onSelectJSON={() => {
            setOpenExport(false);

            handleConfirmExportQuiz({
              fileName:
                buildExportFileName() ||
                "de_trac_nghiem",
              questions,
              setSnackbar,
            });
          }}
          onSelectWord={() => {
            const name = buildExportFileName();

            setOpenExport(false);

            handleExportWord(name);
          }}
        />

        {/* ================= DELETE QUESTION ================= */}
        <DeleteQuestionDialog
          open={openDelete}
          onClose={() => setOpenDelete(false)}
          onConfirm={confirmDelete}
          index={deleteIndex}
        />

        {/* ================= INPUT IMPORT JSON ================= */}
        <input
          type="file"
          accept=".json,application/json"
          ref={fileInputRef}
          style={{ display: "none" }}
          onChange={handleImportJSON}
        />

        {/* ================= INPUT IMPORT WORD ================= */}
        <input
          type="file"
          accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          ref={wordInputRef}
          style={{ display: "none" }}
          onChange={handleImportWord}
        />
      </Box>
    </Box>
  );
}
