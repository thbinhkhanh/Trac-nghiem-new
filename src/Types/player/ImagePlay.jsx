
import React from "react";

import {
  Box,
  Stack,
  Paper,
  Checkbox,
  Typography,
} from "@mui/material";

/* ===================== MÀU KAHOOT ===================== */

const KAHOOT_COLORS = [
  "#e21b3c",
  "#1368ce",
  "#d89e00",
  "#26890c",
];

export default function ImagePlay({
  currentQuestion,
  answers,
  submitted,
  started,
  choXemDapAn,
  handleMultipleSelect,
  kahootMode = false,
  reviewResults = {},
}) {
  if (!currentQuestion) return null;

  const userAns = answers?.[currentQuestion.id] || [];

  const correctArray = Array.isArray(currentQuestion.correct)
    ? currentQuestion.correct
    : [];

  const isQuestionCorrect =
    correctArray.length > 0 &&
    correctArray.every((index) => userAns.includes(index)) &&
    userAns.every((index) => correctArray.includes(index));

  const reviewResult = reviewResults?.[currentQuestion.id];

  const showFeedback = submitted && choXemDapAn;

  const handleSelect = (optIdx, checked) => {
    if (submitted || !started) return;

    handleMultipleSelect(
      currentQuestion.id,
      optIdx,
      !checked
    );
  };

  return (
    <Stack spacing={2} sx={{ width: "100%" }}>
      {/* ================= DANH SÁCH HÌNH ẢNH ================= */}

      <Stack
        direction="row"
        gap={1.5}
        flexWrap="wrap"
        justifyContent="center"
        alignItems="center"
        sx={
          kahootMode
            ? {
                width: "100%",
                bgcolor: "#f5f5f5",
                borderRadius: 2,
                p: { xs: 1, sm: 2 },
              }
            : {
                width: "100%",
              }
        }
      >
        {(currentQuestion.displayOrder || []).map(
          (optIdx, displayIndex) => {
            const option = currentQuestion.options?.[optIdx];

            // Ảnh được lưu trong option.text
            const imageUrl =
              typeof option === "string"
                ? option
                : option?.text ?? "";

            if (!imageUrl) return null;

            const checked = userAns.includes(optIdx);

            const kahootColor =
              KAHOOT_COLORS[
                displayIndex % KAHOOT_COLORS.length
              ];

            return (
              <Paper
                key={optIdx}
                onClick={() => handleSelect(optIdx, checked)}
                elevation={kahootMode ? 2 : 0}
                sx={{
                  width: kahootMode
                    ? { xs: "calc(50% - 8px)", sm: 180 }
                    : { xs: "calc(50% - 8px)", sm: 160 },

                  height: kahootMode
                    ? { xs: 155, sm: 180 }
                    : 170,

                  boxSizing: "border-box",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  position: "relative",
                  overflow: "hidden",
                  borderRadius: kahootMode ? 2 : 1,

                  /* Giữ màu gốc, không tô xanh/đỏ */
                  bgcolor: kahootMode
                    ? kahootColor
                    : "#ffffff",

                  border: kahootMode
                    ? checked
                      ? "4px solid #ffffff"
                      : "2px solid transparent"
                    : "1px solid #90caf9",

                  boxShadow:
                    kahootMode && checked
                      ? "0 0 0 2px #263238"
                      : kahootMode
                        ? "0 3px 6px rgba(0,0,0,0.18)"
                        : "none",

                  cursor:
                    submitted || !started
                      ? "default"
                      : "pointer",

                  color: kahootMode
                    ? "#ffffff"
                    : "inherit",

                  transition:
                    "background-color 0.2s ease, border-color 0.2s ease",

                  "&:hover": {
                    borderColor: kahootMode
                      ? "#ffffff"
                      : "#1976d2",

                    bgcolor: kahootMode
                      ? kahootColor
                      : submitted
                        ? "#ffffff"
                        : "#f5f5f5",

                    filter: kahootMode
                      ? "brightness(1.06)"
                      : "none",
                  },
                }}
              >
                {/* HÌNH ẢNH */}

                <Box
                  sx={{
                    flex: 1,
                    width: "100%",
                    minHeight: 0,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    p: 1,
                  }}
                >
                  <Box
                    component="img"
                    src={imageUrl}
                    alt={`option-${optIdx}`}
                    sx={{
                      maxWidth: "100%",
                      maxHeight: "100%",
                      width: "auto",
                      height: "auto",
                      objectFit: "contain",
                      borderRadius: kahootMode ? 2 : 1,
                      bgcolor: kahootMode
                        ? "#ffffff"
                        : "transparent",
                      p: kahootMode ? 0.5 : 0,
                    }}
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                </Box>

                {/* CHECKBOX */}

                <Checkbox
                  checked={checked}
                  disabled={submitted || !started}
                  onChange={() => handleSelect(optIdx, checked)}
                  sx={{
                    color: kahootMode
                      ? "#ffffff"
                      : undefined,
                    p: 0.5,
                    mb: 0.5,

                    "&.Mui-checked": {
                      color: kahootMode
                        ? "#ffffff"
                        : undefined,
                    },

                    "& .MuiSvgIcon-root": {
                      fontSize: kahootMode ? 26 : 22,
                    },
                  }}
                />
              </Paper>
            );
          }
        )}
      </Stack>

      {/* ================= THÔNG BÁO KẾT QUẢ ================= */}

      {submitted && choXemDapAn && (
        <Paper
          elevation={0}
          sx={{
            p: 2,
            borderRadius: 2,
            bgcolor: "#f5f9ff",
            border: "1px solid #bbdefb",
          }}
        >
          <Stack spacing={1}>
            <Typography
              sx={{
                fontWeight: 700,
                fontSize: "1rem",
                color: isQuestionCorrect
                  ? "#1976d2"
                  : "#d32f2f",
              }}
            >
              {reviewResult?.message ||
                (isQuestionCorrect
                  ? "Chính xác! Em trả lời rất tốt."
                  : "Chưa chính xác! Em hãy xem đáp án đúng nhé.")}
            </Typography>

            {!isQuestionCorrect && (
              <Box>
                <Typography
                  sx={{
                    fontWeight: 700,
                    color: "#263238",
                    mb: 1,
                  }}
                >
                  Đáp án đúng:
                </Typography>

                <Stack
                  direction="row"
                  gap={1.5}
                  flexWrap="wrap"
                  alignItems="center"
                >
                  {correctArray.map((correctIndex) => {
                    const correctOption =
                      currentQuestion.options?.[correctIndex];

                    const correctImage =
                      typeof correctOption === "string"
                        ? correctOption
                        : correctOption?.text ?? "";

                    if (!correctImage) return null;

                    return (
                      <Box
                        key={correctIndex}
                        component="img"
                        src={correctImage}
                        alt={`Đáp án đúng ${correctIndex + 1}`}
                        sx={{
                          width: { xs: 100, sm: 130 },
                          height: { xs: 100, sm: 130 },
                          objectFit: "contain",
                          borderRadius: 1,
                          border: "1px solid #bbdefb",
                          bgcolor: "#ffffff",
                          p: 0.5,
                        }}
                      />
                    );
                  })}
                </Stack>
              </Box>
            )}
          </Stack>
        </Paper>
      )}
    </Stack>
  );
}
