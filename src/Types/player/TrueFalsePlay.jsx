
import React from "react";

import {
  Box,
  Stack,
  Paper,
  Typography,
  FormControl,
  Select,
  MenuItem,
} from "@mui/material";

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

export default function TrueFalsePlay({
  currentQuestion,
  answers,
  setAnswers,
  submitted,
  started,
  choXemDapAn,
  setZoomImage,
  kahootMode = false,
  reviewResults = {},
}) {
  if (!currentQuestion) return null;

  const options = currentQuestion.options || [];
  const questionId = currentQuestion.id;

  const userAns = answers?.[questionId] || [];

  const correctArray = Array.isArray(
    currentQuestion.correct
  )
    ? currentQuestion.correct
    : [];

  const showFeedback = submitted && choXemDapAn;

  const reviewResult = reviewResults?.[questionId];

  /* ===================== KIỂM TRA KẾT QUẢ ===================== */

  const isQuestionCorrect =
    options.length > 0 &&
    options.every((_, index) => {
      const originalIdx = Array.isArray(
        currentQuestion.initialOrder
      )
        ? currentQuestion.initialOrder[index]
        : index;

      const correctVal = correctArray[originalIdx] ?? "";
      const selected = userAns[index] ?? "";

      return selected !== "" && selected === correctVal;
    });

  /* ===================== LẤY NỘI DUNG PHƯƠNG ÁN ===================== */

  const getOptionText = (opt) =>
    typeof opt === "string"
      ? opt
      : opt?.text ?? "";

  const getOptionImage = (opt) =>
    typeof opt === "object"
      ? opt?.image ?? null
      : null;

  /* ===================== GIAO DIỆN ===================== */

  return (
    <Stack
      spacing={2}
      sx={
        kahootMode
          ? {
              width: "100%",
              bgcolor: "#f5f5f5",
              borderRadius: 2,
              p: { xs: 1, sm: 2 },
            }
          : {}
      }
    >
      {/* ================= ẢNH MINH HỌA ================= */}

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
              maxHeight: 150,
              maxWidth: "100%",
              overflow: "hidden",
              borderRadius: 1,
              border: "1px solid #ddd",
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              bgcolor: "#fafafa",
            }}
          >
            <img
              src={currentQuestion.questionImage}
              alt="Hình minh họa"
              style={{
                maxHeight: 150,
                maxWidth: "100%",
                objectFit: "contain",
                cursor: "zoom-in",
              }}
              onClick={() =>
                setZoomImage?.(currentQuestion.questionImage)
              }
            />
          </Box>
        </Box>
      )}

      {/* ================= CÁC NHẬN ĐỊNH ĐÚNG / SAI ================= */}

      {options.map((opt, i) => {
        const selected = userAns[i] ?? "";

        const originalIdx = Array.isArray(
          currentQuestion.initialOrder
        )
          ? currentQuestion.initialOrder[i]
          : i;

        const correctVal = correctArray[originalIdx] ?? "";

        const optionText = getOptionText(opt);
        const optionImage = getOptionImage(opt);

        const kahootColor =
          kahootColors[i % kahootColors.length];

        return (
          <Paper
            key={i}
            elevation={0}
            sx={{
              display: "flex",
              alignItems: "center",
              gap: { xs: 1, sm: 1.5 },
              borderRadius: kahootMode ? 2 : 1,
              minHeight: kahootMode
                ? { xs: 80, sm: 90 }
                : 50,
              py: kahootMode ? 1.5 : 0.5,
              px: kahootMode ? 2 : 1,

              // Không đổi màu xanh/đỏ sau khi nộp bài
              bgcolor: kahootMode
                ? kahootColor
                : "transparent",

              border: kahootMode
                ? "none"
                : "1px solid #90caf9",

              boxShadow: kahootMode
                ? "0 3px 6px rgba(0,0,0,0.18)"
                : "none",

              color: kahootMode ? "#fff" : "inherit",
              transition: "background-color 0.2s",
            }}
          >
            {/* HÌNH ẢNH PHƯƠNG ÁN */}

            {optionImage && (
              <Box
                component="img"
                src={optionImage}
                alt={`truefalse-${i}`}
                sx={{
                  maxHeight: kahootMode ? 65 : 50,
                  maxWidth: kahootMode ? 100 : 80,
                  objectFit: "contain",
                  borderRadius: 2,
                  flexShrink: 0,
                  bgcolor: "#fff",
                  p: 0.5,
                }}
              />
            )}

            {/* NỘI DUNG NHẬN ĐỊNH */}

            <Typography
              component="div"
              sx={{
                userSelect: "none",
                fontSize: OPTION_FONT_SIZE,
                lineHeight: OPTION_LINE_HEIGHT,
                flex: 1,
                minWidth: 0,
                whiteSpace: "pre-wrap",
                color: kahootMode ? "#fff" : "inherit",
                fontWeight: kahootMode
                  ? 600
                  : OPTION_FONT_WEIGHT,
                "& p": {
                  margin: 0,
                },
              }}
              dangerouslySetInnerHTML={{
                __html: optionText,
              }}
            />

            {/* CHỌN ĐÚNG / SAI */}

            <FormControl
              size="small"
              sx={{
                width: kahootMode
                  ? { xs: 105, sm: 125 }
                  : 140,
                flexShrink: 0,
                bgcolor: kahootMode ? "#fff" : "transparent",
                borderRadius: 1,
                "& .MuiOutlinedInput-notchedOutline": {
                  borderColor: kahootMode
                    ? "#fff"
                    : undefined,
                },
              }}
            >
              <Select
                value={selected}
                disabled={submitted || !started}
                onChange={(e) => {
                  if (submitted || !started) return;

                  const val = e.target.value;

                  setAnswers((prev) => {
                    const arr = Array.isArray(
                      prev[questionId]
                    )
                      ? [...prev[questionId]]
                      : Array(options.length).fill("");

                    arr[i] = val;

                    return {
                      ...prev,
                      [questionId]: arr,
                    };
                  });
                }}
                sx={{
                  height: kahootMode ? 40 : 32,
                  fontSize: "0.95rem",
                  fontWeight: kahootMode ? 600 : 400,
                  "& .MuiSelect-select": {
                    py: 0.5,
                  },
                }}
              >
                <MenuItem value="Đ">
                  {currentQuestion.trueLabel || "Đúng"}
                </MenuItem>

                <MenuItem value="S">
                  {currentQuestion.falseLabel || "Sai"}
                </MenuItem>
              </Select>
            </FormControl>
          </Paper>
        );
      })}

      {/* ================= PHẢN HỒI KẾT QUẢ ================= */}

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

                <Typography
                  component="div"
                  sx={{
                    mt: 0.5,
                    lineHeight: 1.6,
                    color: "#263238",
                    "& p": {
                      margin: 0,
                    },
                  }}
                >
                  {options
                    .map((_, i) => {
                      const originalIdx = Array.isArray(
                        currentQuestion.initialOrder
                      )
                        ? currentQuestion.initialOrder[i]
                        : i;

                      const correctVal =
                        correctArray[originalIdx] ?? "";

                      return correctVal === "Đ"
                        ? currentQuestion.trueLabel || "Đúng"
                        : correctVal === "S"
                          ? currentQuestion.falseLabel || "Sai"
                          : "";
                    })
                    .join(" - ")}
                </Typography>
              </Box>
            )}
          </Stack>
        </Paper>
      )}

    </Stack>
  );
}
