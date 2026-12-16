
import React from "react";

import {
  Box,
  Stack,
  Paper,
  Radio,
  Typography,
} from "@mui/material";

/* ===================== MÀU KAHOOT ===================== */

const kahootColors = [
  "#e21b3c",
  "#1368ce",
  "#d89e00",
  "#26890c",
];

/* ===================== KIỂU CHỮ ĐỒNG BỘ ===================== */

const OPTION_FONT_SIZE = {
  xs: "1.15rem",
  sm: "1.2rem",
};

const OPTION_FONT_WEIGHT = 400;
const OPTION_LINE_HEIGHT = 1.55;

export default function SinglePlay({
  currentQuestion,
  answers,
  submitted,
  started,
  choXemDapAn,
  setZoomImage,
  handleSingleSelect,
  kahootMode = false,
  reviewResults = {},
}) {
  if (!currentQuestion) return null;

  const correctArray = Array.isArray(currentQuestion.correct)
    ? currentQuestion.correct
    : [currentQuestion.correct];

  const selectedAnswer = answers?.[currentQuestion.id];

  const isQuestionCorrect = correctArray.includes(selectedAnswer);

  const reviewResult = reviewResults?.[currentQuestion.id];

  const correctOption = currentQuestion.options?.[correctArray[0]];

  const correctAnswerText =
    reviewResult?.correctAnswerText ||
    (
      typeof correctOption === "string"
        ? correctOption
        : correctOption?.text || ""
    );

  const showFeedback = submitted && choXemDapAn;

  /* ===================== GIAO DIỆN ===================== */

  return (
    <Stack
      spacing={2}
      sx={{
        width: "100%",
        ...(kahootMode && {
          p: 0,
          bgcolor: "transparent",
          borderRadius: 0,
        }),
      }}
    >
      {/* ================= HÌNH MINH HỌA CÂU HỎI ================= */}

      {currentQuestion.questionImage && (
        <Box
          sx={{
            display: "flex",
            justifyContent: "center",
            mb: 2,
          }}
        >
          <Box
            sx={{
              maxHeight: kahootMode ? 200 : 150,
              maxWidth: "100%",
              overflow: "hidden",
              borderRadius: 1,
              border: kahootMode
                ? "none"
                : "1px solid #ddd",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              bgcolor: kahootMode
                ? "transparent"
                : "#fafafa",
            }}
          >
            <img
              src={currentQuestion.questionImage}
              alt="Hình minh họa"
              style={{
                maxHeight: kahootMode ? 200 : 150,
                maxWidth: "100%",
                height: "auto",
                objectFit: "contain",
                borderRadius: 8,
                cursor: "zoom-in",
              }}
              onClick={() =>
                setZoomImage?.(currentQuestion.questionImage)
              }
            />
          </Box>
        </Box>
      )}

      {/* ================= DANH SÁCH PHƯƠNG ÁN ================= */}

      <Box
        sx={{
          display: kahootMode ? "grid" : "flex",

          gridTemplateColumns: kahootMode
            ? {
                xs: "1fr",
                sm: "repeat(2, minmax(0, 1fr))",
              }
            : "none",

          flexDirection: "column",
          gap: 1.5,
          width: "100%",
          boxSizing: "border-box",
          p: 0,
          m: 0,
        }}
      >
        {(currentQuestion.displayOrder || []).map(
          (optIdx) => {
            const selected = selectedAnswer === optIdx;

            const handleSelect = () => {
              if (submitted || !started) return;

              handleSingleSelect(
                currentQuestion.id,
                optIdx
              );
            };

            const optionData =
              currentQuestion.options?.[optIdx];

            const optionText =
              typeof optionData === "string"
                ? optionData
                : optionData?.text ?? "";

            const optionImage =
              typeof optionData === "object"
                ? optionData?.image ?? null
                : null;

            // Màu gốc theo chỉ số phương án
            const cardColor =
              kahootColors[
                optIdx % kahootColors.length
              ];

            return (
              <Paper
                key={optIdx}
                onClick={handleSelect}
                elevation={kahootMode ? 2 : 0}
                sx={{
                  display: "flex",
                  alignItems: "center",
                  borderRadius: kahootMode ? 2 : 1,

                  cursor:
                    submitted || !started
                      ? "default"
                      : "pointer",

                  /* Giữ nguyên màu thẻ, không tô xanh/đỏ */
                  bgcolor: kahootMode
                    ? cardColor
                    : "transparent",

                  color: kahootMode
                    ? "#ffffff"
                    : "inherit",

                  border: kahootMode
                    ? selected
                      ? "4px solid #ffffff"
                      : "2px solid transparent"
                    : "1px solid #90caf9",

                  minHeight: kahootMode
                    ? { xs: 80, sm: 95 }
                    : 50,

                  py: kahootMode ? 1.5 : 0.5,
                  px: kahootMode ? 2 : 1,
                  gap: { xs: 1, sm: 1.5 },

                  boxShadow:
                    kahootMode && selected
                      ? "0 0 0 2px #263238"
                      : kahootMode
                        ? "0 3px 6px rgba(0,0,0,0.18)"
                        : "none",

                  transition:
                    "background-color 0.2s ease, border-color 0.2s ease",

                  "&:hover": {
                    borderColor: kahootMode
                      ? "#ffffff"
                      : "#1976d2",

                    bgcolor: kahootMode
                      ? cardColor
                      : submitted
                        ? "transparent"
                        : "#f5f5f5",

                    filter: kahootMode
                      ? "brightness(1.06)"
                      : "none",
                  },
                }}
              >
                {/* ================= RADIO BUTTON ================= */}

                <Radio
                  checked={selected}
                  disabled={submitted || !started}
                  onChange={handleSelect}
                  sx={{
                    mr: kahootMode ? 0.25 : 0.5,
                    p: 0.5,

                    color: kahootMode
                      ? "#ffffff"
                      : undefined,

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

                {/* ================= HÌNH ẢNH PHƯƠNG ÁN ================= */}

                {optionImage && (
                  <Box
                    component="img"
                    src={optionImage}
                    alt={`option-${optIdx}`}
                    sx={{
                      maxHeight: kahootMode ? 65 : 50,
                      maxWidth: kahootMode ? 100 : 80,
                      objectFit: "contain",
                      borderRadius: kahootMode ? 2 : 1,
                      flexShrink: 0,
                      bgcolor: kahootMode
                        ? "#ffffff"
                        : "transparent",
                      p: kahootMode ? 0.5 : 0,
                    }}
                  />
                )}

                {/* ================= NỘI DUNG PHƯƠNG ÁN ================= */}

                <Typography
                  component="div"
                  sx={{
                    userSelect: "none",
                    fontSize: OPTION_FONT_SIZE,
                    fontWeight: kahootMode
                      ? 600
                      : OPTION_FONT_WEIGHT,
                    lineHeight: OPTION_LINE_HEIGHT,
                    flex: 1,
                    minWidth: 0,
                    whiteSpace: "pre-wrap",
                    color: kahootMode
                      ? "#ffffff"
                      : "inherit",
                    "& p": {
                      margin: 0,
                    },
                  }}
                  dangerouslySetInnerHTML={{
                    __html: optionText,
                  }}
                />
              </Paper>
            );
          }
        )}
      </Box>

      {/* ================= THÔNG BÁO KẾT QUẢ ================= */}

      {showFeedback && (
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
            component="span"
            sx={{
              fontWeight: 700,
              color: "#263238",
            }}
          >
            Đáp án đúng:
          </Typography>

          <Box
            sx={{
              display: "flex",
              alignItems: "flex-start",
              gap: 0.5,
              mt: 0.5,
            }}
          >
            <Radio
              checked={true}
              disabled
              sx={{
                p: 0.25,
                color: "#1976d2",
                "&.Mui-checked": {
                  color: "#1976d2",
                },
                "&.Mui-disabled": {
                  color: "#1976d2",
                },
              }}
            />

            <Typography
              component="div"
              sx={{
                flex: 1,
                minWidth: 0,
                lineHeight: 1.6,
                color: "#263238",
                "& p": {
                  margin: 0,
                },
              }}
              dangerouslySetInnerHTML={{
                __html:
                  correctAnswerText ||
                  "Chưa có thông tin đáp án.",
              }}
            />
          </Box>
        </Box>
      )}
    </Stack>
  </Paper>
)}
    </Stack>
  );
}
