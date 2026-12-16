
import React, { useState, useEffect, useRef } from "react";

import {
  Dialog,
  DialogContent,
  DialogActions,
  Box,
  Typography,
  Button,
  TextField,
  Paper,
  Stack,
  Chip,
  Fade,
  MenuItem,
} from "@mui/material";

import SettingsRoundedIcon from "@mui/icons-material/SettingsRounded";
import TimerRoundedIcon from "@mui/icons-material/TimerRounded";
import QuizRoundedIcon from "@mui/icons-material/QuizRounded";
import EmojiEventsRoundedIcon from "@mui/icons-material/EmojiEvents";
import SchoolRoundedIcon from "@mui/icons-material/SchoolRounded";
import AssignmentTurnedInRoundedIcon from "@mui/icons-material/AssignmentTurnedInRounded";

import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase";

import DialogHeader from "./DialogHeader";

// ================= STYLE =================

const paperSx = {
  borderRadius: 3,
  border: "1px solid #e2e8f0",
  bgcolor: "#fff",
  boxShadow: "none",
  minWidth: 0,
};

const primaryButtonSx = {
  borderRadius: 2.5,
  fontWeight: 900,
  textTransform: "none",
  background: "linear-gradient(90deg,#2563eb,#0ea5e9)",
  boxShadow: "0 5px 14px rgba(37,99,235,.18)",
  "&:hover": {
    background: "linear-gradient(90deg,#1d4ed8,#0284c7)",
  },
  "&.Mui-disabled": {
    color: "#fff",
    opacity: 0.5,
  },
};

// ================= COMPONENT =================

export default function ArenaConfigDialog({
  open,
  onClose,

  duration = 30,
  setDuration,

  questionLimit,
  setQuestionLimit,

  pointsPerQuestion = 25,
  setPointsPerQuestion,

  totalQuestions = 0,

  playMode = "practice",
  setPlayMode,
}) {
  const userEditedLimitRef = useRef(false);

  const defaultTotal = Math.max(
    0,
    Math.floor(Number(totalQuestions) || 0)
  );

  // ================= XỬ LÝ SỐ CÂU =================

  const resolveLimitValue = (rawVal) => {
    if (
      rawVal === "all" ||
      rawVal === "" ||
      rawVal === undefined ||
      rawVal === null
    ) {
      return defaultTotal;
    }

    const num = Math.max(
      1,
      Math.floor(Number(rawVal) || 1)
    );

    return defaultTotal > 0
      ? Math.min(num, defaultTotal)
      : num;
  };

  // ================= STATE =================

  const [draftDuration, setDraftDuration] = useState(
    duration ?? 30
  );

  const [draftLimitInput, setDraftLimitInput] = useState(
    String(resolveLimitValue(questionLimit))
  );

  const [draftPoints, setDraftPoints] = useState(
    pointsPerQuestion ?? 25
  );

  const [draftPlayMode, setDraftPlayMode] = useState(
    playMode === "assessment" ? "assessment" : "practice"
  );

  // ================= ĐỌC FIRESTORE =================

  useEffect(() => {
    if (!open) {
      userEditedLimitRef.current = false;
      return;
    }

    let cancelled = false;

    const fallbackDuration =
      Number(duration) > 0 ? Number(duration) : 30;

    const fallbackPoints =
      Number(pointsPerQuestion) > 0
        ? Number(pointsPerQuestion)
        : 25;

    const fallbackLimit = resolveLimitValue(questionLimit);

    const fallbackPlayMode =
      playMode === "assessment"
        ? "assessment"
        : "practice";

    setDraftDuration(fallbackDuration);
    setDraftPoints(fallbackPoints);
    setDraftLimitInput(String(fallbackLimit));
    setDraftPlayMode(fallbackPlayMode);

    const loadConfigFromFirestore = async () => {
      try {
        const snap = await getDoc(
          doc(db, "TOOLS", "DAU_TRUONG")
        );

        if (cancelled || !snap.exists()) return;

        const data = snap.data() || {};

        const nextDuration =
          Number(data.duration) > 0
            ? Number(data.duration)
            : fallbackDuration;

        const nextPoints =
          Number(data.pointsPerQuestion) > 0
            ? Number(data.pointsPerQuestion)
            : fallbackPoints;

        const nextPlayMode =
          data.playMode === "assessment"
            ? "assessment"
            : "practice";

        setDraftDuration(nextDuration);
        setDraftPoints(nextPoints);
        setDraftPlayMode(nextPlayMode);

        if (!userEditedLimitRef.current) {
          const nextLimit = resolveLimitValue(
            data.questionLimit
          );

          setDraftLimitInput(String(nextLimit));
          setQuestionLimit?.(nextLimit);
        }

        setDuration?.(nextDuration);
        setPointsPerQuestion?.(nextPoints);
        setPlayMode?.(nextPlayMode);
      } catch (err) {
        console.warn(
          "Không đọc được cấu hình từ TOOLS/DAU_TRUONG:",
          err
        );
      }
    };

    loadConfigFromFirestore();

    return () => {
      cancelled = true;
    };
  }, [open, totalQuestions]);

  // ================= GIÁ TRỊ HIỂN THỊ =================

  const parsedDraftLimit = resolveLimitValue(
    draftLimitInput
  );

  const isAllSelected =
    defaultTotal > 0 &&
    parsedDraftLimit === defaultTotal;

  // ================= CHỌN TẤT CẢ =================

  const handleSelectAll = () => {
    userEditedLimitRef.current = true;
    setDraftLimitInput(String(defaultTotal));
  };

  // ================= LƯU CẤU HÌNH =================

  const handleSave = () => {
    const normalizedDuration = Math.max(
      1,
      Math.floor(Number(draftDuration) || 30)
    );

    const normalizedPoints = Math.max(
      1,
      Math.floor(Number(draftPoints) || 25)
    );

    const normalizedLimit = resolveLimitValue(
      draftLimitInput
    );

    const normalizedPlayMode =
      draftPlayMode === "assessment"
        ? "assessment"
        : "practice";

    // Cập nhật state ngay
    setDuration?.(normalizedDuration);
    setPointsPerQuestion?.(normalizedPoints);
    setQuestionLimit?.(normalizedLimit);
    setPlayMode?.(normalizedPlayMode);

    // Đóng dialog ngay
    onClose?.();

    // Lưu nền lên Firestore
    const payload = {
      duration: normalizedDuration,
      pointsPerQuestion: normalizedPoints,
      questionLimit: normalizedLimit,
      playMode: normalizedPlayMode,
      updatedAt: serverTimestamp(),
    };

    setDoc(
      doc(db, "TOOLS", "DAU_TRUONG"),
      payload,
      { merge: true }
    ).catch((err) => {
      console.error(
        "Lỗi lưu nền cấu hình TOOLS/DAU_TRUONG:",
        err
      );
    });
  };

  // ================= GIAO DIỆN =================

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      TransitionComponent={Fade}
      PaperProps={{
        sx: {
          display: "flex",
          flexDirection: "column",
          width: "min(720px, 96vw)",
          height: "min(560px, 92vh)",
          maxHeight: "92vh",
          overflow: "hidden",
          borderRadius: 3,
          m: 1,
        },
      }}
    >
      {/* HEADER */}
      <DialogHeader
        title="CẤU HÌNH CUỘC THI"
        subtitle="Tùy chỉnh thử thách theo cách của bạn"
        icon={<SettingsRoundedIcon />}
        onClose={onClose}
      />

      {/* CONTENT */}
      <DialogContent
        sx={{
          p: { xs: 1, sm: 1.5 },
          overflow: "hidden",
          minHeight: 0,
          flex: 1,
          bgcolor: "#f8fbff",
          display: "flex",
        }}
      >
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              sm: "1fr 1fr",
            },
            gap: 1.2,
            width: "100%",
            minHeight: 0,
            height: "100%",
          }}
        >
          {/* ================= CỘT TRÁI ================= */}

          <Stack
            spacing={1.2}
            sx={{
              minWidth: 0,
              minHeight: 0,
            }}
          >
            {/* CHẾ ĐỘ CHƠI */}
            <Paper
              sx={{
                ...paperSx,
                p: 1.4,
                flex: "1 1 auto",
              }}
            >
              <Stack spacing={1}>
                <Stack
                  direction="row"
                  alignItems="center"
                  spacing={1}
                >
                  <Box
                    sx={{
                      width: 34,
                      height: 34,
                      borderRadius: 2,
                      display: "grid",
                      placeItems: "center",
                      color: "#2563eb",
                      bgcolor: "#eff6ff",
                      flexShrink: 0,
                    }}
                  >
                    <SchoolRoundedIcon fontSize="small" />
                  </Box>

                  <Box>
                    <Typography
                      sx={{
                        fontSize: 11.5,
                        fontWeight: 1000,
                      }}
                    >
                      CHẾ ĐỘ CHƠI
                    </Typography>

                    <Typography
                      sx={{
                        fontSize: 9.5,
                        color: "#94a3b8",
                      }}
                    >
                      Chọn hình thức tham gia
                    </Typography>
                  </Box>
                </Stack>

                <Stack direction="row" spacing={0.8}>
                  <Chip
                    clickable
                    icon={<QuizRoundedIcon />}
                    label="Luyện tập"
                    onClick={() =>
                      setDraftPlayMode("practice")
                    }
                    color={
                      draftPlayMode === "practice"
                        ? "primary"
                        : "default"
                    }
                    variant={
                      draftPlayMode === "practice"
                        ? "filled"
                        : "outlined"
                    }
                    sx={{
                      flex: 1,
                      height: 32,
                      borderRadius: 2,
                      fontWeight: 800,
                      fontSize: 11,
                      "& .MuiChip-icon": {
                        color:
                          draftPlayMode === "practice"
                            ? "#fff"
                            : "#64748b",
                      },
                    }}
                  />

                  <Chip
                    clickable
                    icon={
                      <AssignmentTurnedInRoundedIcon />
                    }
                    label="Kiểm tra"
                    onClick={() =>
                      setDraftPlayMode("assessment")
                    }
                    color={
                      draftPlayMode === "assessment"
                        ? "primary"
                        : "default"
                    }
                    variant={
                      draftPlayMode === "assessment"
                        ? "filled"
                        : "outlined"
                    }
                    sx={{
                      flex: 1,
                      height: 32,
                      borderRadius: 2,
                      fontWeight: 800,
                      fontSize: 11,
                      "& .MuiChip-icon": {
                        color:
                          draftPlayMode === "assessment"
                            ? "#fff"
                            : "#64748b",
                      },
                    }}
                  />
                </Stack>

                <Box
                  sx={{
                    p: 0.9,
                    borderRadius: 1.8,
                    bgcolor:
                      draftPlayMode === "practice"
                        ? "#eff6ff"
                        : "#fff7ed",
                    color:
                      draftPlayMode === "practice"
                        ? "#1d4ed8"
                        : "#c2410c",
                  }}
                >
                  <Typography
                    sx={{
                      fontSize: 9.5,
                      lineHeight: 1.5,
                      fontWeight: 700,
                    }}
                  >
                    {draftPlayMode === "practice"
                      ? "Có thể xem đáp án, làm lại câu hỏi và chơi lại sau khi hoàn thành."
                      : "Không tô màu thẻ đúng/sai. Kết quả được thông báo sau khi trả lời."}
                  </Typography>
                </Box>
              </Stack>
            </Paper>

            {/* THỜI GIAN */}
            <Paper
              sx={{
                ...paperSx,
                p: 1.4,
                flex: "1 1 auto",
              }}
            >
              <Stack spacing={1}>
                <Stack
                  direction="row"
                  alignItems="center"
                  spacing={1}
                >
                  <Box
                    sx={{
                      width: 34,
                      height: 34,
                      borderRadius: 2,
                      display: "grid",
                      placeItems: "center",
                      color: "#2563eb",
                      bgcolor: "#eff6ff",
                      flexShrink: 0,
                    }}
                  >
                    <TimerRoundedIcon fontSize="small" />
                  </Box>

                  <Box>
                    <Typography
                      sx={{
                        fontSize: 11.5,
                        fontWeight: 1000,
                      }}
                    >
                      THỜI GIAN TRẢ LỜI
                    </Typography>

                    <Typography
                      sx={{
                        fontSize: 9.5,
                        color: "#94a3b8",
                      }}
                    >
                      Thời gian tối đa cho mỗi câu
                    </Typography>
                  </Box>
                </Stack>

                <TextField
                  select
                  fullWidth
                  size="small"
                  label="Thời gian mỗi câu"
                  value={draftDuration}
                  onChange={(e) =>
                    setDraftDuration(Number(e.target.value))
                  }
                >
                  {[10, 15, 20, 30, 45, 60].map(
                    (value) => (
                      <MenuItem key={value} value={value}>
                        {value} giây
                      </MenuItem>
                    )
                  )}
                </TextField>
              </Stack>
            </Paper>
          </Stack>

          {/* ================= CỘT PHẢI ================= */}

          <Stack
            spacing={1.2}
            sx={{
              minWidth: 0,
              minHeight: 0,
            }}
          >
            {/* SỐ LƯỢNG CÂU HỎI */}
            <Paper
              sx={{
                ...paperSx,
                p: 1.4,
                flex: "1 1 auto",
              }}
            >
              <Stack spacing={1}>
                <Stack
                  direction="row"
                  alignItems="center"
                  justifyContent="space-between"
                  spacing={0.5}
                >
                  <Stack
                    direction="row"
                    alignItems="center"
                    spacing={1}
                    sx={{ minWidth: 0 }}
                  >
                    <Box
                      sx={{
                        width: 34,
                        height: 34,
                        borderRadius: 2,
                        display: "grid",
                        placeItems: "center",
                        color: "#7c3aed",
                        bgcolor: "#f5f3ff",
                        flexShrink: 0,
                      }}
                    >
                      <QuizRoundedIcon fontSize="small" />
                    </Box>

                    <Box sx={{ minWidth: 0 }}>
                      <Typography
                        sx={{
                          fontSize: 11.5,
                          fontWeight: 1000,
                        }}
                      >
                        SỐ LƯỢNG CÂU HỎI
                      </Typography>

                      <Typography
                        sx={{
                          fontSize: 9.5,
                          color: "#94a3b8",
                        }}
                      >
                        Có {defaultTotal} câu hợp lệ
                      </Typography>
                    </Box>
                  </Stack>

                  <Chip
                    size="small"
                    clickable
                    disabled={defaultTotal <= 0}
                    label={`Tất cả (${defaultTotal})`}
                    onClick={handleSelectAll}
                    color={
                      isAllSelected ? "primary" : "default"
                    }
                    variant={
                      isAllSelected ? "filled" : "outlined"
                    }
                    sx={{
                      fontWeight: 800,
                      fontSize: 9.5,
                      height: 23,
                      flexShrink: 0,
                    }}
                  />
                </Stack>

                <TextField
                  fullWidth
                  size="small"
                  type="number"
                  label="Nhập số câu hỏi"
                  value={draftLimitInput}
                  onChange={(e) => {
                    userEditedLimitRef.current = true;

                    const val = e.target.value;

                    if (val === "") {
                      setDraftLimitInput("");
                      return;
                    }

                    setDraftLimitInput(
                      val.replace(/[^\d]/g, "")
                    );
                  }}
                  inputProps={{
                    min: 1,
                    max:
                      defaultTotal > 0
                        ? defaultTotal
                        : undefined,
                    step: 1,
                  }}
                  helperText={`Tối đa ${defaultTotal} câu hỏi`}
                />

                <Box
                  sx={{
                    p: 0.9,
                    borderRadius: 1.8,
                    bgcolor: "#f5f3ff",
                    color: "#6d28d9",
                  }}
                >
                  <Typography
                    sx={{
                      fontSize: 10,
                      fontWeight: 800,
                    }}
                  >
                    {isAllSelected
                      ? `Sử dụng toàn bộ ${defaultTotal} câu hỏi`
                      : `Đã chọn ${parsedDraftLimit}/${defaultTotal} câu hỏi`}
                  </Typography>
                </Box>
              </Stack>
            </Paper>

            {/* ĐIỂM THƯỞNG */}
            <Paper
              sx={{
                ...paperSx,
                p: 1.4,
                flex: "1 1 auto",
              }}
            >
              <Stack spacing={1}>
                <Stack
                  direction="row"
                  alignItems="center"
                  spacing={1}
                >
                  <Box
                    sx={{
                      width: 34,
                      height: 34,
                      borderRadius: 2,
                      display: "grid",
                      placeItems: "center",
                      color: "#d97706",
                      bgcolor: "#fffbeb",
                      flexShrink: 0,
                    }}
                  >
                    <EmojiEventsRoundedIcon fontSize="small" />
                  </Box>

                  <Box>
                    <Typography
                      sx={{
                        fontSize: 11.5,
                        fontWeight: 1000,
                      }}
                    >
                      ĐIỂM THƯỞNG
                    </Typography>

                    <Typography
                      sx={{
                        fontSize: 9.5,
                        color: "#94a3b8",
                      }}
                    >
                      Điểm cộng mỗi câu đúng
                    </Typography>
                  </Box>
                </Stack>

                <TextField
                  select
                  fullWidth
                  size="small"
                  label="Điểm cho mỗi câu đúng"
                  value={draftPoints}
                  onChange={(e) =>
                    setDraftPoints(Number(e.target.value))
                  }
                >
                  {[5, 10, 15, 20, 25].map(
                    (value) => (
                      <MenuItem key={value} value={value}>
                        {value} điểm
                      </MenuItem>
                    )
                  )}
                </TextField>
              </Stack>
            </Paper>
          </Stack>
        </Box>
      </DialogContent>

      {/* FOOTER */}
      <DialogActions
        sx={{
          p: 1.2,
          borderTop: "1px solid #e2e8f0",
          flexShrink: 0,
          bgcolor: "#fff",
        }}
      >
        <Button
          onClick={handleSave}
          variant="contained"
          fullWidth
          sx={{
            ...primaryButtonSx,
            minHeight: 38,
          }}
        >
          HOÀN TẤT
        </Button>
      </DialogActions>
    </Dialog>
  );
}
