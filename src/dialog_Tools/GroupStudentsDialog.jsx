import React, {
  useEffect,
  useState,
  useContext,
  useRef,
} from "react";

import { StudentContext } from "../context/StudentContext";
import { useConfig } from "../context/ConfigContext";

import {
  Box,
  Paper,
  Typography,
  Dialog,
  DialogContent,
  Button,
  Slider,
  Chip,
  Grid,
  IconButton,
  Fade,
  Stack,
  Snackbar,
  Alert,
  CircularProgress,
} from "@mui/material";

import {
  collection,
  getDocs,
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
} from "firebase/firestore";

import { db } from "../firebase";

import GroupsRoundedIcon from "@mui/icons-material/GroupsRounded";
import ShuffleRoundedIcon from "@mui/icons-material/ShuffleRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import SaveRoundedIcon from "@mui/icons-material/SaveRounded";

// XÁO TRỘN DANH SÁCH
const shuffleArray = (array) => {
  const result = [...array];

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
};

// LẤY TÊN HỌC SINH
const getStudentName = (student) =>
  student?.hoVaTen || student?.ten || "Chưa có tên";

// TẠO KEY LỚP HỌC
const getClassKey = (className) =>
  String(className || "")
    .trim()
    .replace(/\./g, "_")
    .replace(/\//g, "_")
    .replace(/\s+/g, "_");

// MÀU SẮC CÁC NHÓM
const groupColors = [
  {
    main: "#2563EB",
    light: "#EFF6FF",
    border: "#BFDBFE",
  },
  {
    main: "#059669",
    light: "#ECFDF5",
    border: "#A7F3D0",
  },
  {
    main: "#9333EA",
    light: "#FAF5FF",
    border: "#E9D5FF",
  },
  {
    main: "#D97706",
    light: "#FFFBEB",
    border: "#FDE68A",
  },
  {
    main: "#E11D48",
    light: "#FFF1F2",
    border: "#FECDD3",
  },
  {
    main: "#0891B2",
    light: "#ECFEFF",
    border: "#A5F3FC",
  },
];

// KHÔI PHỤC HỌC SINH THEO DANH SÁCH HIỆN TẠI
const restoreStudent = (savedStudent, students) => {
  const savedId = String(savedStudent?.maDinhDanh || "").trim();

  const currentStudent = students.find((student) => {
    const currentId = String(student?.maDinhDanh || "").trim();

    if (savedId && currentId) {
      return savedId === currentId;
    }

    return (
      getStudentName(student).trim() ===
      getStudentName(savedStudent).trim()
    );
  });

  return (
    currentStudent || {
      maDinhDanh: savedStudent?.maDinhDanh || "",
      hoVaTen: getStudentName(savedStudent),
      stt: savedStudent?.stt ?? "",
    }
  );
};

export default function GroupStudentsDialog({
  open,
  onClose,
  students: propStudents = [],
  username = "",
  className = "",
}) {
  // ==================== CONTEXT ====================

  const { studentData } = useContext(StudentContext);
  const { config } = useConfig();

  // NĂM HỌC TỪ CONFIG
  const namHocKey = (
    config?.namHoc || "2026-2027"
  ).replace(/-/g, "_");

  // ==================== STATE ====================

  const [selectedClass, setSelectedClass] = useState(className);

  const [loadedStudents, setLoadedStudents] = useState([]);

  const [loadingStudents, setLoadingStudents] = useState(false);
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [savingGroups, setSavingGroups] = useState(false);

  const [groupCount, setGroupCount] = useState(4);
  const [groups, setGroups] = useState([]);

  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "success",
  });

  // ĐÁNH DẤU ĐÃ TẢI NHÓM CHO LỚP HIỆN TẠI
  const loadedGroupKeyRef = useRef("");

  // ==================== ĐỒNG BỘ LỚP HỌC ====================

  useEffect(() => {
    setSelectedClass(String(className || "").trim());
  }, [className]);

  // ==================== NẠP DANH SÁCH HỌC SINH ====================

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    loadedGroupKeyRef.current = "";

    const loadStudents = async () => {
      setLoadingStudents(true);

      try {
        const targetClass = String(selectedClass || "").trim();

        // 1. Tải từ Firestore theo lớp và năm học
        if (db && targetClass) {
          const snap = await getDocs(collection(db, "HOC_SINH"));
          if (cancelled) return;

          const list = snap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .filter((item) => {
              const itemClass = String(
                item?.lop || item?.className || item?.tenLop || ""
              ).trim();
              const itemYear = item?.namHoc
                ? String(item.namHoc).replace(/-/g, "_")
                : namHocKey;

              return itemClass === targetClass && itemYear === namHocKey;
            })
            .sort(
              (a, b) => Number(a?.stt || 0) - Number(b?.stt || 0)
            );

          if (list.length > 0) {
            setLoadedStudents(list);
            return;
          }
        }

        // 2. Fallback sang StudentContext nếu có
        const contextList = Array.isArray(studentData)
          ? studentData
          : Array.isArray(studentData?.students)
            ? studentData.students
            : [];

        if (contextList.length > 0) {
          const filteredContext = targetClass
            ? contextList.filter(
                (s) =>
                  String(s?.lop || s?.className || "").trim() ===
                  targetClass
              )
            : contextList;

          if (filteredContext.length > 0) {
            setLoadedStudents(filteredContext);
            return;
          }
        }

        // 3. Fallback sang propStudents
        setLoadedStudents(
          Array.isArray(propStudents) ? propStudents : []
        );
      } catch (error) {
        console.error("Lỗi tải danh sách học sinh:", error);

        if (!cancelled) {
          setLoadedStudents(
            Array.isArray(propStudents) ? propStudents : []
          );
          setSnackbar({
            open: true,
            message: "Không thể tải danh sách học sinh.",
            severity: "error",
          });
        }
      } finally {
        if (!cancelled) {
          setLoadingStudents(false);
        }
      }
    };

    loadStudents();

    return () => {
      cancelled = true;
    };
  }, [open, selectedClass, namHocKey, studentData, propStudents]);

  // DANH SÁCH HỌC SINH ĐANG SỬ DỤNG
  const students =
    loadedStudents.length > 0 ? loadedStudents : propStudents;

  const hasStudents =
    Array.isArray(students) && students.length > 0;

  // ==================== GIỚI HẠN SỐ NHÓM ====================

  const maxGroupsValue = Math.max(
    2,
    Math.min(12, students.length || 12)
  );

  // ==================== KEY LƯU NHÓM ====================

  const groupDocumentKey = selectedClass
    ? getClassKey(selectedClass)
    : "";

  // ==================== TẢI NHÓM ĐÃ LƯU ====================

  useEffect(() => {
    if (
      !open ||
      !selectedClass ||
      !groupDocumentKey ||
      loadingStudents ||
      !hasStudents
    ) {
      return;
    }

    let cancelled = false;

    const loadKey = groupDocumentKey;

    if (loadedGroupKeyRef.current === loadKey) {
      return;
    }

    const loadSavedGroups = async () => {
      setLoadingGroups(true);

      try {
        const groupRef = doc(
          db,
          "TOOLS",
          "CHIA_NHOM",
          "DANH_SACH",
          groupDocumentKey
        );

        const groupSnap = await getDoc(groupRef);

        if (cancelled) return;

        if (!groupSnap.exists()) {
          setGroups([]);
          loadedGroupKeyRef.current = loadKey;
          return;
        }

        const data = groupSnap.data();

        const savedGroups = Array.isArray(data.groups)
          ? data.groups
          : [];

        let restoredGroups = [];

        // HỖ TRỢ CẤU TRÚC CŨ VÀ MỚI
        const isOldFormat =
          savedGroups.length > 0 &&
          Array.isArray(savedGroups[0]);

        if (isOldFormat) {
          restoredGroups = savedGroups.map((group) =>
            (Array.isArray(group) ? group : []).map(
              (savedStudent) =>
                restoreStudent(savedStudent, students)
            )
          );
        } else {
          const savedCount = Number(data.groupCount) || 0;

          const maxGroupIndex = savedGroups.reduce(
            (max, student) => {
              const index = Number(student?.groupIndex);

              return Number.isInteger(index)
                ? Math.max(max, index)
                : max;
            },
            -1
          );

          const totalGroups = Math.max(
            savedCount,
            maxGroupIndex + 1
          );

          restoredGroups = Array.from(
            { length: totalGroups },
            () => []
          );

          savedGroups.forEach((savedStudent) => {
            const index = Number(savedStudent?.groupIndex);

            if (
              Number.isInteger(index) &&
              index >= 0 &&
              index < totalGroups
            ) {
              restoredGroups[index].push(
                restoreStudent(savedStudent, students)
              );
            }
          });
        }

        if (cancelled) return;

        setGroups(restoredGroups);

        const savedCount =
          Number(data.groupCount) || restoredGroups.length;

        if (savedCount >= 2) {
          setGroupCount(
            Math.min(savedCount, maxGroupsValue)
          );
        } else if (restoredGroups.length >= 2) {
          setGroupCount(
            Math.min(restoredGroups.length, maxGroupsValue)
          );
        }

        loadedGroupKeyRef.current = loadKey;

      } catch (error) {
        console.error("Lỗi tải nhóm đã lưu:", error);

        if (!cancelled) {
          setSnackbar({
            open: true,
            message: "Không thể tải nhóm đã lưu.",
            severity: "error",
          });
        }
      } finally {
        if (!cancelled) {
          setLoadingGroups(false);
        }
      }
    };

    loadSavedGroups();

    return () => {
      cancelled = true;
    };
  }, [
    open,
    selectedClass,
    groupDocumentKey,
    loadingStudents,
    hasStudents,
    maxGroupsValue,
    students,
  ]);

  // ==================== CHIA NHÓM NGẪU NHIÊN ====================

  const handleCreateGroups = () => {
    if (!students.length) return;

    const actualGroupCount = Math.min(
      groupCount,
      students.length
    );

    const shuffled = shuffleArray(students);

    const result = Array.from(
      { length: actualGroupCount },
      () => []
    );

    shuffled.forEach((student, index) => {
      result[index % actualGroupCount].push(student);
    });

    setGroups(result);
  };

  // ==================== LƯU NHÓM VÀO FIRESTORE ====================

  const handleSaveGroups = async () => {
    if (!selectedClass) {
      setSnackbar({
        open: true,
        message: "Vui lòng chọn lớp trước khi lưu nhóm.",
        severity: "warning",
      });
      return;
    }

    if (!groups.length) {
      setSnackbar({
        open: true,
        message: "Chưa có kết quả chia nhóm để lưu.",
        severity: "warning",
      });
      return;
    }

    setSavingGroups(true);

    try {
      const classKey = getClassKey(selectedClass);

      const groupRef = doc(
        db,
        "TOOLS",
        "CHIA_NHOM",
        "DANH_SACH",
        classKey
      );

      // Chuyển groups thành mảng phẳng vì Firestore
      // không hỗ trợ mảng lồng mảng.
      const safeGroups = groups.flatMap(
        (group, groupIndex) =>
          group.map((student) => ({
            groupIndex,
            maDinhDanh: student.maDinhDanh || "",
            hoVaTen: getStudentName(student),
            stt: student.stt ?? "",
          }))
      );

      await setDoc(
        groupRef,
        {
          lop: selectedClass,
          groupCount: groups.length,
          groups: safeGroups,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      loadedGroupKeyRef.current = classKey;

      setSnackbar({
        open: true,
        message: `Đã lưu ${groups.length} nhóm của lớp ${selectedClass}.`,
        severity: "success",
      });

    } catch (error) {
      console.error("Lỗi lưu nhóm:", error);

      setSnackbar({
        open: true,
        message: "Lưu nhóm thất bại. Vui lòng thử lại.",
        severity: "error",
      });
    } finally {
      setSavingGroups(false);
    }
  };

  // ==================== ĐÓNG THÔNG BÁO ====================

  const handleCloseSnackbar = () => {
    setSnackbar((prev) => ({
      ...prev,
      open: false,
    }));
  };

  const handleClose = () => {
    onClose?.();
  };

  // ==================== GIAO DIỆN ====================

  return (
    <>
      <Dialog
        open={open}
        onClose={(event, reason) => {
          if (
            reason === "backdropClick" ||
            reason === "escapeKeyDown"
          ) {
            return;
          }

          handleClose();
        }}
        disableEscapeKeyDown
        fullWidth
        maxWidth={false}
        sx={{
          "& .MuiDialog-container": {
            alignItems: "center",
          },
          "& .MuiDialog-paper": {
            margin: { xs: "8px", sm: "32px" },
          },
        }}
        TransitionComponent={Fade}
        PaperProps={{
          sx: {
            borderRadius: 4,
            overflow: "hidden",
            background: "#fff",
            boxShadow: "0 25px 80px rgba(15,23,42,.25)",
            position: "relative",
            width: {
              xs: "calc(100vw - 16px)",
              sm: "calc(100% - 64px)",
            },
            maxWidth: {
              xs: "calc(100vw - 16px)",
              sm: "1100px",
            },
            height: { xs: "96%", sm: "94%" },
            maxHeight: { xs: "96%", sm: "94%" },
            display: "flex",
            flexDirection: "column",
          },
        }}
      >
        {/* HEADER */}
        <Box
          sx={{
            px: 2.5,
            py: 2,
            color: "#fff",
            background:
              "linear-gradient(115deg, #101B3C 0%, #173B82 55%, #087DB5 100%)",
            display: "flex",
            alignItems: "center",
            gap: 1.5,
          }}
        >
          <Box
            sx={{
              width: 44,
              height: 44,
              borderRadius: 2.5,
              bgcolor: "rgba(56,189,248,0.18)",
              border: "1px solid rgba(125,211,252,0.25)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <GroupsRoundedIcon
              sx={{ fontSize: 27, color: "#7DD3FC" }}
            />
          </Box>

          <Box flex={1}>
            <Typography
              fontWeight={900}
              fontSize={18}
              letterSpacing={0.3}
            >
              CHIA NHÓM HỌC SINH
            </Typography>

            <Typography
              fontSize={12}
              sx={{ opacity: 0.9 }}
            >
              Xáo trộn ngẫu nhiên và phân chia đồng đều
            </Typography>
          </Box>

          <IconButton
            onClick={handleClose}
            sx={{
              color: "#fff",
              bgcolor: "rgba(56,189,248,0.16)",
              "&:hover": {
                bgcolor: "rgba(56,189,248,0.3)",
              },
            }}
          >
            <CloseRoundedIcon />
          </IconButton>
        </Box>

        <DialogContent
          sx={{
            px: { xs: 1.5, sm: 3 },
            py: { xs: 1, sm: 1.5 },
            background:
              "linear-gradient(180deg,#f8fbff 0%,#ffffff 100%)",
            display: "flex",
            flexDirection: "column",
            gap: { xs: 1, sm: 1.5 },
            flex: "1 1 0",
            minHeight: 0,
            overflowY: "auto",
            overflowX: "hidden",
          }}
        >
          {/* THÔNG TIN SĨ SỐ */}
          <Grid container spacing={1.5} sx={{ mb: 2.5 }}>
            {/* LỚP ĐANG CHỌN */}
            <Grid item xs={4}>
              <Paper
                elevation={0}
                sx={{
                  p: 1,
                  borderRadius: 2,
                  bgcolor: "#EFF6FF",
                  border: "1px solid #BFDBFE",
                  textAlign: "center",
                }}
              >
                <GroupsRoundedIcon
                  sx={{ color: "#2563EB", fontSize: 21 }}
                />

                <Typography
                  fontSize={20}
                  fontWeight={900}
                  color="#1D4ED8"
                  lineHeight={1.2}
                >
                  {selectedClass || "--"}
                </Typography>

                <Typography
                  fontSize={9}
                  fontWeight={700}
                  color="#1D4ED8"
                >
                  LỚP ĐANG CHỌN
                </Typography>
              </Paper>
            </Grid>

            {/* TỔNG SỐ HỌC SINH */}
            <Grid item xs={4}>
              <Paper
                elevation={0}
                sx={{
                  p: 1,
                  borderRadius: 2,
                  bgcolor: "#ECFDF5",
                  border: "1px solid #A7F3D0",
                  textAlign: "center",
                }}
              >
                <GroupsRoundedIcon
                  sx={{ color: "#059669", fontSize: 21 }}
                />

                <Typography
                  fontSize={20}
                  fontWeight={900}
                  color="#047857"
                  lineHeight={1.2}
                >
                  {students.length}
                </Typography>

                <Typography
                  fontSize={9}
                  fontWeight={700}
                  color="#047857"
                >
                  TỔNG SỐ HỌC SINH
                </Typography>
              </Paper>
            </Grid>

            {/* SỐ NHÓM */}
            <Grid item xs={4}>
              <Paper
                elevation={0}
                sx={{
                  p: 1,
                  borderRadius: 2,
                  bgcolor: "#FFF7ED",
                  border: "1px solid #FED7AA",
                  textAlign: "center",
                }}
              >
                <ShuffleRoundedIcon
                  sx={{ color: "#EA580C", fontSize: 21 }}
                />

                <Typography
                  fontSize={20}
                  fontWeight={900}
                  color="#C2410C"
                  lineHeight={1.2}
                >
                  {groups.length || groupCount}
                </Typography>

                <Typography
                  fontSize={9}
                  fontWeight={700}
                  color="#C2410C"
                >
                  SỐ NHÓM
                </Typography>
              </Paper>
            </Grid>
          </Grid>

          {/* ĐIỀU CHỈNH SỐ NHÓM */}
          <Paper
            elevation={0}
            sx={{
              p: 2,
              borderRadius: 3,
              border: "1px solid #E2E8F0",
              bgcolor: "#fff",
              mb: 2,
              mt: -2,
            }}
          >
            <Stack
              direction="row"
              alignItems="center"
              justifyContent="space-between"
              mb={1}
            >
              <Typography
                fontWeight={800}
                fontSize={14}
                color="#334155"
              >
                SỐ NHÓM MUỐN CHIA
              </Typography>

              <Chip
                label={`${groupCount} nhóm`}
                sx={{
                  fontWeight: 800,
                  color: "#1D4ED8",
                  bgcolor: "#DBEAFE",
                  border: "1px solid #BFDBFE",
                }}
              />
            </Stack>

            <Slider
              value={Math.min(groupCount, maxGroupsValue)}
              onChange={(_, value) => {
                setGroupCount(value);
                setGroups([]);
              }}
              min={2}
              max={maxGroupsValue}
              marks
              step={1}
              valueLabelDisplay="auto"
              sx={{
                color: "#2563EB",
                mt: 1,
                "& .MuiSlider-thumb": {
                  width: 19,
                  height: 19,
                  boxShadow:
                    "0 0 0 5px rgba(37,99,235,0.12)",
                },
                "& .MuiSlider-rail": {
                  opacity: 0.2,
                },
              }}
            />

            <Typography
              fontSize={12}
              color="text.secondary"
              textAlign="center"
            >
              Kéo thanh trượt để chọn số nhóm từ 2 đến{" "}
              {maxGroupsValue}
            </Typography>
          </Paper>

          {/* NÚT CHIA NHÓM */}
          <Button
            fullWidth
            variant="contained"
            startIcon={<ShuffleRoundedIcon />}
            onClick={handleCreateGroups}
            disabled={!students.length || loadingStudents}
            sx={{
              py: 1.5,
              borderRadius: 2.5,
              fontWeight: 900,
              fontSize: 14,
              letterSpacing: 0.3,
              color: "#fff",
              textTransform: "none",
              background:
                "linear-gradient(90deg, #2563EB, #0EA5E9)",
              boxShadow: "0 4px 12px rgba(37,99,235,0.3)",
              "&:hover": {
                background:
                  "linear-gradient(90deg, #1D4ED8, #0284C7)",
                boxShadow:
                  "0 6px 16px rgba(37,99,235,0.4)",
              },
              "&.Mui-disabled": {
                color: "#FFFFFF",
                background: "#94A3B8",
              },
            }}
          >
            XÁO TRỘN VÀ CHIA NHÓM
          </Button>

          {/* ĐANG TẢI NHÓM */}
          {loadingGroups && (
            <Stack
              direction="row"
              alignItems="center"
              justifyContent="center"
              spacing={1}
              sx={{ mt: 2 }}
            >
              <CircularProgress size={17} />

              <Typography
                fontSize={12}
                color="text.secondary"
              >
                Đang tải nhóm đã lưu...
              </Typography>
            </Stack>
          )}

          {/* KẾT QUẢ CHIA NHÓM */}
          {groups.length > 0 && (
            <Box sx={{ mt: 2.5 }}>
              <Stack
                direction={{ xs: "column", sm: "row" }}
                alignItems={{ xs: "stretch", sm: "center" }}
                spacing={1}
                mb={1.5}
              >
                <Stack
                  direction="row"
                  alignItems="center"
                  spacing={1}
                >
                  <AutoAwesomeRoundedIcon
                    sx={{ color: "#2563EB" }}
                  />

                  <Typography
                    fontWeight={900}
                    fontSize={15}
                    color="#0F172A"
                  >
                    KẾT QUẢ CHIA NHÓM
                  </Typography>
                </Stack>

                <Box
                  sx={{
                    flex: 1,
                    display: "flex",
                    justifyContent: {
                      xs: "flex-start",
                      sm: "flex-end",
                    },
                    gap: 1,
                    flexWrap: "wrap",
                  }}
                >
                  <Button
                    variant="contained"
                    size="small"
                    startIcon={
                      savingGroups ? (
                        <CircularProgress
                          size={15}
                          color="inherit"
                        />
                      ) : (
                        <SaveRoundedIcon />
                      )
                    }
                    onClick={handleSaveGroups}
                    disabled={savingGroups || loadingGroups}
                    sx={{
                      borderRadius: 2,
                      px: 2,
                      py: 0.7,
                      fontWeight: 800,
                      fontSize: 12,
                      textTransform: "none",
                      color: "#fff",
                      background:
                        "linear-gradient(90deg,#059669,#10B981)",
                      boxShadow:
                        "0 3px 9px rgba(5,150,105,.2)",
                      "&:hover": {
                        background:
                          "linear-gradient(90deg,#047857,#059669)",
                      },
                    }}
                  >
                    {savingGroups ? "Đang lưu..." : "LƯU NHÓM"}
                  </Button>
                </Box>
              </Stack>

              {/* DANH SÁCH NHÓM */}
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: {
                    xs: "minmax(0, 1fr)",
                    sm: "repeat(auto-fill, 230px)",
                  },
                  justifyContent: "center",
                  gap: 2,
                  width: "100%",
                  minWidth: 0,
                }}
              >
                {groups.map((group, index) => {
                  const color =
                    groupColors[index % groupColors.length];

                  return (
                    <Paper
                      key={index}
                      elevation={0}
                      sx={{
                        p: 1.7,
                        width: "230px",
                        maxWidth: "100%",
                        minWidth: 0,
                        height: "100%",
                        minHeight: 210,
                        boxSizing: "border-box",
                        borderRadius: 2.5,
                        border: `1px solid ${color.border}`,
                        bgcolor: color.light,
                        display: "flex",
                        flexDirection: "column",
                        transition: "all 0.2s ease",
                        "&:hover": {
                          transform: "translateY(-2px)",
                          boxShadow:
                            "0 5px 14px rgba(15,23,42,0.07)",
                        },
                      }}
                    >
                      {/* TIÊU ĐỀ NHÓM */}
                      <Stack
                        direction="row"
                        justifyContent="space-between"
                        alignItems="center"
                        mb={1.2}
                        sx={{ flexShrink: 0 }}
                      >
                        <Stack
                          direction="row"
                          alignItems="center"
                          spacing={1}
                        >
                          <Box
                            sx={{
                              width: 30,
                              height: 30,
                              flexShrink: 0,
                              borderRadius: 2,
                              bgcolor: color.main,
                              color: "#fff",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontWeight: 900,
                              fontSize: 14,
                            }}
                          >
                            {index + 1}
                          </Box>

                          <Typography
                            fontWeight={900}
                            color={color.main}
                            fontSize={14}
                          >
                            NHÓM {index + 1}
                          </Typography>
                        </Stack>

                        <Chip
                          size="small"
                          label={`${group.length} HS`}
                          sx={{
                            fontWeight: 800,
                            color: color.main,
                            bgcolor: "#fff",
                            border: `1px solid ${color.border}`,
                          }}
                        />
                      </Stack>

                      {/* DANH SÁCH HỌC SINH */}
                      <Box
                        sx={{
                          borderTop: `1px dashed ${color.border}`,
                          pt: 1,
                          flex: 1,
                          minWidth: 0,
                        }}
                      >
                        {group.map((student, studentIndex) => (
                          <Box
                            key={
                              student.maDinhDanh ||
                              `${index}-${studentIndex}`
                            }
                            sx={{
                              display: "flex",
                              alignItems: "flex-start",
                              gap: 1,
                              py: 0.65,
                              minWidth: 0,
                            }}
                          >
                            <Typography
                              fontSize={12}
                              fontWeight={700}
                              color={color.main}
                              sx={{
                                minWidth: 19,
                                flexShrink: 0,
                                textAlign: "right",
                              }}
                            >
                              {studentIndex + 1}.
                            </Typography>

                            <Typography
                              fontSize={13}
                              color="#334155"
                              fontWeight={500}
                              sx={{
                                flex: 1,
                                minWidth: 0,
                                lineHeight: 1.5,
                                overflowWrap: "anywhere",
                                wordBreak: "normal",
                              }}
                            >
                              {getStudentName(student)}
                            </Typography>
                          </Box>
                        ))}
                      </Box>
                    </Paper>
                  );
                })}
              </Box>

              {/* THÔNG BÁO */}
              <Paper
                elevation={0}
                sx={{
                  mt: 1.5,
                  p: 1.3,
                  borderRadius: 2,
                  bgcolor: "#EFF6FF",
                  border: "1px solid #BFDBFE",
                }}
              >
                <Typography
                  fontSize={12}
                  color="#1E40AF"
                  textAlign="center"
                  fontWeight={600}
                >
                  <AutoAwesomeRoundedIcon
                    sx={{
                      fontSize: 15,
                      verticalAlign: "middle",
                      mr: 0.5,
                    }}
                  />
                  Đã chia đều{" "}
                  {groups.reduce(
                    (total, group) => total + group.length,
                    0
                  )}{" "}
                  học sinh thành {groups.length} nhóm
                </Typography>
              </Paper>
            </Box>
          )}

          {/* TRẠNG THÁI HỌC SINH */}
          {loadingStudents ? (
            <Stack
              direction="row"
              alignItems="center"
              justifyContent="center"
              spacing={1}
              sx={{ mt: 2 }}
            >
              <CircularProgress size={17} />

              <Typography
                textAlign="center"
                color="primary"
                fontSize={13}
              >
                Đang tải danh sách học sinh...
              </Typography>
            </Stack>
          ) : !students.length ? (
            <Typography
              textAlign="center"
              color="text.secondary"
              fontSize={13}
              sx={{ mt: 2 }}
            >
              {selectedClass
                ? `Chưa có danh sách học sinh lớp ${selectedClass}.`
                : "Vui lòng chọn lớp trước khi chia nhóm."}
            </Typography>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* THÔNG BÁO LƯU / TẢI */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={3000}
        onClose={handleCloseSnackbar}
        anchorOrigin={{
          vertical: "bottom",
          horizontal: "center",
        }}
      >
        <Alert
          onClose={handleCloseSnackbar}
          severity={snackbar.severity}
          variant="filled"
          sx={{
            width: "100%",
            borderRadius: 2,
            fontWeight: 600,
          }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </>
  );
}