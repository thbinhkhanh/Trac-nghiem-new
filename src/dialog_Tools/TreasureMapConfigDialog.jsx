
import React, { useEffect, useState } from "react";

import {
  Dialog,
  DialogTitle,
  DialogContent,
  Box,
  Typography,
  Button,
  IconButton,
  Paper,
  Fade,
  Divider,
  Snackbar,
  Alert,
} from "@mui/material";

import CloseIcon from "@mui/icons-material/Close";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import PublicRoundedIcon from "@mui/icons-material/PublicRounded";
import SchoolRoundedIcon from "@mui/icons-material/SchoolRounded";
import SettingsRoundedIcon from "@mui/icons-material/SettingsRounded";
import AddRoundedIcon from "@mui/icons-material/AddRounded";

//import ThemePreviewDialog from "../dialog_Tools/ThemePreviewDialog";
import tropicalMap from "../assets/maps/tropical-map.png";
import arcticMap from "../assets/maps/arctic-map.png";
import desertMap from "../assets/maps/desert-map.png";
import volcanoMap from "../assets/maps/volcano-map.png";

import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
} from "firebase/firestore";

import { db } from "../firebase";

// ======================================================
// DANH SÁCH BẢN ĐỒ
// ======================================================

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

const THEME_KEYS = Object.keys(MAP_THEMES);

// ======================================================
// LẤY TÀI KHOẢN ĐĂNG NHẬP
// ======================================================

const getCurrentUsername = () => {
  try {
    const user = JSON.parse(
      localStorage.getItem("tools_user") || "null"
    );

    return String(user?.username || "")
      .trim()
      .toLowerCase();
  } catch {
    return "";
  }
};

// ======================================================
// COMPONENT
// ======================================================

export default function TreasureMapConfigDialog({
  open,
  onClose,
  themeId = "tropical",
  stageCount = 4,
  mode = "teacher",
  playMode = "practice",
  onApply,
}) {
  const [draftThemeId, setDraftThemeId] = useState(themeId);
  const [draftStageCount, setDraftStageCount] = useState(stageCount);
  const [draftMode, setDraftMode] = useState(mode);
  const [draftPlayMode, setDraftPlayMode] = useState(playMode);

  //const [previewThemeId, setPreviewThemeId] = useState(null);
  const [savingConfig, setSavingConfig] = useState(false);

  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "success",
  });

  const currentTheme =
    MAP_THEMES[draftThemeId] || MAP_THEMES.tropical;

  // ====================================================
  // THÔNG BÁO
  // ====================================================

  const showMessage = (message, severity = "success") => {
    setSnackbar({
      open: true,
      message,
      severity,
    });
  };

  const closeSnackbar = () => {
    setSnackbar((prev) => ({
      ...prev,
      open: false,
    }));
  };

  // ====================================================
  // ĐỒNG BỘ CẤU HÌNH
  // ====================================================

  useEffect(() => {
    if (!open) return;

    setDraftThemeId(
      MAP_THEMES[themeId] ? themeId : "tropical"
    );

    setDraftStageCount(
      Math.min(8, Math.max(3, Number(stageCount) || 4))
    );

    setDraftMode(
      ["teacher", "quiz"].includes(mode) ? mode : "teacher"
    );

    setDraftPlayMode(
      ["practice", "assessment"].includes(playMode)
        ? playMode
        : "practice"
    );
  }, [open, themeId, stageCount, mode, playMode]);

  // ====================================================
  // LƯU CẤU HÌNH FIRESTORE
  // ====================================================

  // ======================================================
  // LƯU CẤU HÌNH VÀO TOOLS/BANDO_KHOBAU
  // ======================================================

  // ======================================================
// LƯU CẤU HÌNH TOOLS/BANDO_KHOBAU
// ======================================================

const saveGameConfig = async (nextConfig = {}) => {
  try {
    setSavingConfig(true);

    const configRef = doc(db, "TOOLS", "BANDO_KHOBAU");

    // Đọc cấu hình hiện tại
    const configSnap = await getDoc(configRef);

    const oldConfig = configSnap.exists()
      ? configSnap.data()
      : {};

    // Gộp cấu hình cũ với cấu hình mới
    const newConfig = {
      themeId:
        nextConfig.themeId ??
        oldConfig.themeId ??
        draftThemeId ??
        "tropical",

      stageCount:
        nextConfig.stageCount ??
        oldConfig.stageCount ??
        draftStageCount ??
        4,

      mode:
        nextConfig.mode ??
        oldConfig.mode ??
        draftMode ??
        "teacher",

      playMode:
        nextConfig.playMode ??
        oldConfig.playMode ??
        draftPlayMode ??
        "practice",

      updatedAt: serverTimestamp(),
    };

    await setDoc(configRef, newConfig, { merge: true });

    return true;
  } catch (error) {
    console.error("Lỗi lưu cấu hình bản đồ kho báu:", error);

    showMessage(
      "Không thể lưu cấu hình vào Firestore.",
      "error"
    );

    return false;
  } finally {
    setSavingConfig(false);
  }
};

  // ====================================================
  // CHỌN BẢN ĐỒ
  // ====================================================

  const handleSelectTheme = async (nextThemeId) => {
    if (!MAP_THEMES[nextThemeId]) return;

    setDraftThemeId(nextThemeId);

    onApply?.({
      themeId: nextThemeId,
      stageCount: draftStageCount,
      mode: draftMode,
      playMode: draftPlayMode,
    });

    await saveGameConfig({
      themeId: nextThemeId,
    });
  };

  // ====================================================
  // CHỌN CHẾ ĐỘ CHƠI
  // ====================================================

  const handleSelectMode = async (nextMode) => {
    if (!["teacher", "quiz"].includes(nextMode)) return;

    setDraftMode(nextMode);

    onApply?.({
      themeId: draftThemeId,
      stageCount: draftStageCount,
      mode: nextMode,
      playMode: draftPlayMode,
    });

    await saveGameConfig({
      mode: nextMode,
    });
  };

  // ====================================================
  // CHỌN HÌNH THỨC LÀM BÀI: LUYỆN TẬP / KIỂM TRA
  // ====================================================

  const handleSelectPlayMode = async (nextPlayMode) => {
    if (!["practice", "assessment"].includes(nextPlayMode)) return;
    if (nextPlayMode === draftPlayMode) return;

    setDraftPlayMode(nextPlayMode);

    onApply?.({
      themeId: draftThemeId,
      stageCount: draftStageCount,
      mode: draftMode,
      playMode: nextPlayMode,
    });

    await saveGameConfig({
      playMode: nextPlayMode,
    });
  };

  // ====================================================
  // THAY ĐỔI SỐ CHẶNG
  // ====================================================

  const handleStageCountChange = async (nextCount) => {
    const count = Math.min(
      8,
      Math.max(3, Number(nextCount))
    );

    if (count === draftStageCount) return;

    setDraftStageCount(count);

    onApply?.({
      themeId: draftThemeId,
      stageCount: count,
      mode: draftMode,
      playMode: draftPlayMode,
    });

    await saveGameConfig({
      stageCount: count,
    });
  };

  // ====================================================
  // RENDER
  // ====================================================

  
return (
  <>
    <Dialog
      open={open}
      onClose={() => {}}
      fullWidth
      maxWidth={false}
      TransitionComponent={Fade}
      PaperProps={{
        sx: {
          width: {
            xs: "calc(100vw - 16px)",
            sm: "900px",
          },
          maxWidth: "900px",
          borderRadius: 3,
          overflow: "hidden",
          maxHeight: "94vh",
        },
      }}
    >
      {/* HEADER */}
      <DialogTitle
        sx={{
          p: 2,
          color: "#fff",
          background:
            "linear-gradient(120deg, #075985, #2563eb)",
        }}
      >
        <Box
          display="flex"
          alignItems="center"
          justifyContent="space-between"
          gap={1}
        >
          <Box display="flex" alignItems="center" gap={1.2}>
            <SettingsRoundedIcon sx={{ fontSize: 27 }} />

            <Box>
              <Typography
                fontWeight={800}
                fontSize={18}
                lineHeight={1.3}
              >
                CẤU HÌNH BẢN ĐỒ KHO BÁU
              </Typography>

              <Typography fontSize={12} sx={{ opacity: 0.9 }}>
                Thiết lập bản đồ và chế độ chơi
              </Typography>
            </Box>
          </Box>

          <IconButton onClick={onClose} sx={{ color: "#fff" }}>
            <CloseIcon />
          </IconButton>
        </Box>
      </DialogTitle>

      <DialogContent
        sx={{
          p: { xs: 1.5, sm: 2.5 },
          backgroundColor: "#f8fafc",
        }}
      >
        {/* 1. CHỌN BẢN ĐỒ */}
        <Box mb={2.5}>
          <Box
            display="flex"
            alignItems="center"
            gap={1}
            mb={1.2}
            mt={3}
          >
            <PublicRoundedIcon color="primary" />

            <Typography fontWeight={800} fontSize={15}>
              1. CHỌN BẢN ĐỒ
            </Typography>
          </Box>

          <Box
            display="grid"
            gridTemplateColumns={{
              xs: "repeat(2, minmax(0, 1fr))",
              sm: "repeat(4, minmax(0, 1fr))",
            }}
            gap={1}
          >
            {THEME_KEYS.map((key) => {
              const item = MAP_THEMES[key];
              const selected = draftThemeId === key;

              return (
                <Paper
                  key={key}
                  onClick={() => handleSelectTheme(key)}
                  elevation={0}
                  sx={{
                    cursor: "pointer",
                    borderRadius: 2,
                    overflow: "hidden",
                    minWidth: 0,
                    border: selected
                      ? `2px solid ${item.color}`
                      : "1px solid #e2e8f0",
                    bgcolor: selected ? item.light : "#fff",
                    transition: "all 0.2s",
                    "&:hover": {
                      borderColor: item.color,
                      transform: "translateY(-2px)",
                    },
                  }}
                >
                  <Box
                    sx={{
                      width: "100%",
                      height: { xs: 90, sm: 110 },
                      overflow: "hidden",
                      bgcolor: "#e2e8f0",
                    }}
                  >
                    <Box
                      component="img"
                      src={item.image}
                      alt={item.name}
                      onError={(event) => {
                        console.error(
                          "Lỗi tải ảnh bản đồ:",
                          item.image
                        );
                        event.currentTarget.style.display = "none";
                      }}
                      sx={{
                        display: "block",
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                      }}
                    />
                  </Box>

                  <Box
                    sx={{
                      p: 1,
                      textAlign: "center",
                    }}
                  >
                    <Typography
                      fontSize={{ xs: 11, sm: 12 }}
                      fontWeight={800}
                      sx={{
                        lineHeight: 1.35,
                        minHeight: 32,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {item.emoji} {item.name}
                    </Typography>

                    {selected && (
                      <CheckCircleRoundedIcon
                        sx={{
                          display: "block",
                          mx: "auto",
                          color: item.color,
                          fontSize: 18,
                          mt: 0.2,
                        }}
                      />
                    )}
                  </Box>
                </Paper>
              );
            })}
          </Box>

          {savingConfig && (
            <Typography
              mt={0.8}
              fontSize={12}
              color="text.secondary"
            >
              Đang lưu cấu hình...
            </Typography>
          )}
        </Box>

        <Divider sx={{ mb: 2.5 }} />

        {/* 2. SỐ LƯỢNG CHẶNG */}
        <Box mb={2.5}>
          <Box
            display="flex"
            alignItems="center"
            gap={0.8}
            mb={1.3}
          >
            <SettingsRoundedIcon
              sx={{ fontSize: 22, color: "#2563eb" }}
            />

            <Typography
              fontSize={14}
              fontWeight={900}
              color="#172554"
            >
              2. SỐ LƯỢNG CHẶNG
            </Typography>
          </Box>

          <Paper
            elevation={0}
            sx={{
              p: 1.5,
              borderRadius: 3,
              border: "1px solid #dbeafe",
              background:
                "linear-gradient(110deg,#eff6ff 0%,#fff 65%,#f0f9ff 100%)",
            }}
          >
            <Box
              display="flex"
              alignItems="center"
              justifyContent="space-between"
              gap={1}
            >
              <Box minWidth={0}>
                <Typography
                  fontSize={14}
                  fontWeight={800}
                  color="#334155"
                >
                  Hành trình khám phá
                </Typography>

                <Typography
                  mt={0.35}
                  fontSize={12}
                  color="#64748b"
                >
                  Từ 3 đến 8 chặng
                </Typography>
              </Box>

              <Box
                display="flex"
                alignItems="center"
                gap={1}
                flexShrink={0}
              >
                <IconButton
                  size="small"
                  disabled={draftStageCount <= 3}
                  onClick={() =>
                    handleStageCountChange(draftStageCount - 1)
                  }
                  sx={{
                    width: 36,
                    height: 36,
                    borderRadius: 2,
                    color: "#2563eb",
                    border: "1px solid #bfdbfe",
                    bgcolor: "#fff",
                  }}
                >
                  <Typography fontSize={22} lineHeight={1}>
                    −
                  </Typography>
                </IconButton>

                <Box minWidth={65} textAlign="center">
                  <Typography
                    fontSize={24}
                    lineHeight={1.1}
                    fontWeight={900}
                    color="#1d4ed8"
                  >
                    {draftStageCount}
                  </Typography>

                  <Typography
                    fontSize={11}
                    fontWeight={800}
                    color="#64748b"
                  >
                    CHẶNG
                  </Typography>
                </Box>

                <IconButton
                  size="small"
                  disabled={draftStageCount >= 8}
                  onClick={() =>
                    handleStageCountChange(draftStageCount + 1)
                  }
                  sx={{
                    width: 36,
                    height: 36,
                    borderRadius: 2,
                    color: "#fff",
                    bgcolor: "#2563eb",
                    "&:hover": {
                      bgcolor: "#1d4ed8",
                    },
                    "&.Mui-disabled": {
                      bgcolor: "#e2e8f0",
                      color: "#94a3b8",
                    },
                  }}
                >
                  <AddRoundedIcon fontSize="small" />
                </IconButton>
              </Box>
            </Box>

            <Box
              display="flex"
              alignItems="center"
              gap={0.5}
              mt={1.6}
            >
              {Array.from({ length: 8 }, (_, index) => (
                <Box
                  key={index}
                  flex={1}
                  height={7}
                  borderRadius={5}
                  bgcolor={
                    index < draftStageCount
                      ? "#3b82f6"
                      : "#e2e8f0"
                  }
                />
              ))}
            </Box>
          </Paper>
        </Box>

        <Divider sx={{ mb: 2.5 }} />

        {/* 3. CHẾ ĐỘ CHƠI */}
        <Box mb={2}>
          <Box
            display="flex"
            alignItems="center"
            gap={1}
            mb={1.2}
          >
            <SchoolRoundedIcon color="primary" />

            <Typography fontWeight={800} fontSize={15}>
              3. CHẾ ĐỘ CHƠI
            </Typography>
          </Box>

          {/* HAI CHẾ ĐỘ CHÍNH */}
          <Box
            display="grid"
            gridTemplateColumns={{
              xs: "1fr",
              sm: "repeat(2, minmax(0, 1fr))",
            }}
            gap={1.2}
          >
            {/* GV ĐIỀU KHIỂN */}
            <Paper
              onClick={() => handleSelectMode("teacher")}
              elevation={0}
              sx={{
                p: 1.6,
                cursor: "pointer",
                borderRadius: 2.5,
                border:
                  draftMode === "teacher"
                    ? "2px solid #0284c7"
                    : "1px solid #e2e8f0",
                background:
                  draftMode === "teacher"
                    ? "linear-gradient(135deg,#e0f2fe,#f0f9ff)"
                    : "#fff",
                transition: "all 0.2s",
                "&:hover": {
                  borderColor: "#0284c7",
                  bgcolor: "#f0f9ff",
                },
              }}
            >
              <Box
                display="flex"
                alignItems="center"
                gap={1.5}
              >
                <Box
                  sx={{
                    width: 48,
                    height: 48,
                    flexShrink: 0,
                    borderRadius: 2,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    bgcolor:
                      draftMode === "teacher"
                        ? "#bae6fd"
                        : "#f1f5f9",
                    fontSize: 27,
                  }}
                >
                  👩‍🏫
                </Box>

                <Box flex={1} minWidth={0}>
                  <Typography fontWeight={800} fontSize={14}>
                    GV điều khiển
                  </Typography>

                  <Typography
                    fontSize={12}
                    color="text.secondary"
                    mt={0.3}
                  >
                    Giáo viên điều khiển trò chơi
                  </Typography>
                </Box>

                {draftMode === "teacher" && (
                  <CheckCircleRoundedIcon
                    sx={{
                      color: "#0284c7",
                      fontSize: 23,
                      flexShrink: 0,
                    }}
                  />
                )}
              </Box>
            </Paper>

            {/* HS TRẢ LỜI */}
            <Paper
              onClick={() => handleSelectMode("quiz")}
              elevation={0}
              sx={{
                p: 1.6,
                cursor: "pointer",
                borderRadius: 2.5,
                border:
                  draftMode === "quiz"
                    ? "2px solid #0284c7"
                    : "1px solid #e2e8f0",
                background:
                  draftMode === "quiz"
                    ? "linear-gradient(135deg,#e0f2fe,#f0f9ff)"
                    : "#fff",
                transition: "all 0.2s",
                "&:hover": {
                  borderColor: "#0284c7",
                  bgcolor: "#f0f9ff",
                },
              }}
            >
              <Box
                display="flex"
                alignItems="center"
                gap={1.5}
              >
                <Box
                  sx={{
                    width: 48,
                    height: 48,
                    flexShrink: 0,
                    borderRadius: 2,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    bgcolor:
                      draftMode === "quiz"
                        ? "#bae6fd"
                        : "#f1f5f9",
                    fontSize: 27,
                  }}
                >
                  🧑‍🎓
                </Box>

                <Box flex={1} minWidth={0}>
                  <Typography fontWeight={800} fontSize={14}>
                    HS trả lời
                  </Typography>

                  <Typography
                    fontSize={12}
                    color="text.secondary"
                    mt={0.3}
                  >
                    Học sinh tự chọn đáp án
                  </Typography>
                </Box>

                {draftMode === "quiz" && (
                  <CheckCircleRoundedIcon
                    sx={{
                      color: "#0284c7",
                      fontSize: 23,
                      flexShrink: 0,
                    }}
                  />
                )}
              </Box>
            </Paper>
          </Box>

          {/* HÌNH THỨC LÀM BÀI - CHỈ HIỆN KHI CHỌN HS TRẢ LỜI */}
          {draftMode === "quiz" && (
            <Fade in={draftMode === "quiz"}>
              <Box mt={1.8}>
                <Box
                  display="flex"
                  alignItems="center"
                  justifyContent="space-between"
                  gap={1}
                  mb={0.8}
                >
                  <Typography
                    fontSize={13}
                    fontWeight={800}
                    color="#334155"
                  >
                    HÌNH THỨC LÀM BÀI
                  </Typography>

                  <Typography
                    fontSize={11}
                    color="#64748b"
                  >
                    Chọn một hình thức
                  </Typography>
                </Box>

                {/* THANH LỰA CHỌN CHIA ĐÔI */}
                <Paper
                  elevation={0}
                  sx={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    borderRadius: 2.5,
                    border: "1px solid #cbd5e1",
                    overflow: "hidden",
                    bgcolor: "#fff",
                  }}
                >
                  {/* LUYỆN TẬP */}
                  <Box
                    onClick={() =>
                      handleSelectPlayMode("practice")
                    }
                    sx={{
                      p: { xs: 1.2, sm: 1.5 },
                      cursor: "pointer",
                      minWidth: 0,
                      display: "flex",
                      alignItems: "center",
                      gap: 1,
                      bgcolor:
                        draftPlayMode === "practice"
                          ? "#eff6ff"
                          : "#fff",
                      boxShadow:
                        draftPlayMode === "practice"
                          ? "inset 0 0 0 2px #0284c7"
                          : "none",
                      transition: "all 0.2s",
                      "&:hover": {
                        bgcolor: "#f0f9ff",
                      },
                    }}
                  >
                    <Box
                      sx={{
                        width: 38,
                        height: 38,
                        flexShrink: 0,
                        borderRadius: 2,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        bgcolor:
                          draftPlayMode === "practice"
                            ? "#dbeafe"
                            : "#f1f5f9",
                        fontSize: 22,
                      }}
                    >
                      🎯
                    </Box>

                    <Box flex={1} minWidth={0}>
                      <Box
                        display="flex"
                        alignItems="center"
                        gap={0.5}
                      >
                        <Typography
                          fontSize={13}
                          fontWeight={800}
                          color="#1e293b"
                        >
                          Luyện tập
                        </Typography>

                        {draftPlayMode === "practice" && (
                          <CheckCircleRoundedIcon
                            sx={{
                              fontSize: 16,
                              color: "#0284c7",
                            }}
                          />
                        )}
                      </Box>

                      <Typography
                        fontSize={11}
                        lineHeight={1.4}
                        color="text.secondary"
                        mt={0.2}
                      >
                        Xem đáp án, làm lại và chơi lại
                      </Typography>
                    </Box>
                  </Box>

                  {/* ĐƯỜNG PHÂN CÁCH */}
                  <Box
                    sx={{
                      borderLeft: "1px solid #e2e8f0",
                    }}
                  >
                    {/* KIỂM TRA */}
                    <Box
                      onClick={() =>
                        handleSelectPlayMode("assessment")
                      }
                      sx={{
                        height: "100%",
                        p: { xs: 1.2, sm: 1.5 },
                        cursor: "pointer",
                        minWidth: 0,
                        display: "flex",
                        alignItems: "center",
                        gap: 1,
                        bgcolor:
                          draftPlayMode === "assessment"
                            ? "#eff6ff"
                            : "#fff",
                        boxShadow:
                          draftPlayMode === "assessment"
                            ? "inset 0 0 0 2px #0284c7"
                            : "none",
                        transition: "all 0.2s",
                        "&:hover": {
                          bgcolor: "#f0f9ff",
                        },
                      }}
                    >
                      <Box
                        sx={{
                          width: 38,
                          height: 38,
                          flexShrink: 0,
                          borderRadius: 2,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          bgcolor:
                            draftPlayMode === "assessment"
                              ? "#dbeafe"
                              : "#f1f5f9",
                          fontSize: 22,
                        }}
                      >
                        📝
                      </Box>

                      <Box flex={1} minWidth={0}>
                        <Box
                          display="flex"
                          alignItems="center"
                          gap={0.5}
                        >
                          <Typography
                            fontSize={13}
                            fontWeight={800}
                            color="#1e293b"
                          >
                            Kiểm tra
                          </Typography>

                          {draftPlayMode === "assessment" && (
                            <CheckCircleRoundedIcon
                              sx={{
                                fontSize: 16,
                                color: "#0284c7",
                              }}
                            />
                          )}
                        </Box>

                        <Typography
                          fontSize={11}
                          lineHeight={1.4}
                          color="text.secondary"
                          mt={0.2}
                        >
                          Mỗi câu một lần, không làm lại
                        </Typography>
                      </Box>
                    </Box>
                  </Box>
                </Paper>
              </Box>
            </Fade>
          )}
        </Box>

        <Divider sx={{ mb: 2.5 }} />

        {/* TỔNG QUAN */}
        <Paper
          elevation={0}
          sx={{
            mt: 2,
            p: 1.5,
            borderRadius: 2,
            border: "1px solid #bae6fd",
            backgroundColor: "#f0f9ff",
          }}
        >
          <Typography
            fontSize={14}
            fontWeight={800}
            color="#075985"
            mb={1}
          >
            TỔNG QUAN CẤU HÌNH
          </Typography>

          <Box display="flex" flexDirection="column" gap={0.6}>
            <Typography fontSize={13} color="#334155">
              <strong>Bản đồ:</strong>{" "}
              {currentTheme.emoji} {currentTheme.name}
            </Typography>

            <Typography fontSize={13} color="#334155">
              <strong>Số chặng:</strong> {draftStageCount} chặng
            </Typography>

            <Typography fontSize={13} color="#334155">
              <strong>Cách chơi:</strong>{" "}
              {draftMode === "quiz"
                ? "HS trả lời"
                : "GV điều khiển"}
            </Typography>

            {draftMode === "quiz" && (
              <Typography fontSize={13} color="#334155">
                <strong>Hình thức:</strong>{" "}
                {draftPlayMode === "assessment"
                  ? "Kiểm tra"
                  : "Luyện tập"}
              </Typography>
            )}
          </Box>
        </Paper>
      </DialogContent>
    </Dialog>

    {/* THÔNG BÁO */}
    <Snackbar
      open={snackbar.open}
      autoHideDuration={3500}
      onClose={closeSnackbar}
      anchorOrigin={{
        vertical: "bottom",
        horizontal: "right",
      }}
    >
      <Alert
        onClose={closeSnackbar}
        severity={snackbar.severity}
        variant="filled"
        sx={{
          width: "100%",
          fontSize: 14,
          fontWeight: 600,
        }}
      >
        {snackbar.message}
      </Alert>
    </Snackbar>

    {/* XEM TRƯỚC BẢN ĐỒ */}
    {/*<ThemePreviewDialog
      open={Boolean(previewThemeId)}
      themeId={previewThemeId}
      theme={MAP_THEMES[previewThemeId]}
      onClose={() => setPreviewThemeId(null)}
      onSelect={() => {
        if (previewThemeId) {
          handleSelectTheme(previewThemeId);
        }
        setPreviewThemeId(null);
      }}
    />*/}
  </>
);

}
