
import React from "react";

import {
  Box,
  Stack,
  Paper,
  Checkbox,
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

export default function MultiplePlay({
  currentQuestion,
  answers,
  submitted,
  started,
  choXemDapAn,
  setZoomImage,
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

  const correctAnswerText =
    reviewResult?.correctAnswerText ||
    correctArray
      .map((index) => {
        const option = currentQuestion.options?.[index];

        if (typeof option === "string") return option;

        return option?.text || "";
      })
      .filter(Boolean)
      .join("; ");

  const showFeedback = submitted && choXemDapAn;

  const handleSelectOption = (optIdx, checked) => {
    if (submitted || !started) return;

    handleMultipleSelect(
      currentQuestion.id,
      optIdx,
      !checked
    );
  };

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
            border: kahootMode ? "none" : "1px solid #ddd",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            bgcolor: kahootMode ? "transparent" : "#fafafa",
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
        (optIdx, displayIndex) => {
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

          const checked = userAns.includes(optIdx);

          const cardColor =
            kahootColors[
              displayIndex % kahootColors.length
            ];

          const handleSelect = () => {
            handleSelectOption(optIdx, checked);
          };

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

                /* Giữ màu gốc, không tô xanh/đỏ sau khi nộp */
                bgcolor: kahootMode
                  ? cardColor
                  : "transparent",

                color: kahootMode
                  ? "#ffffff"
                  : "inherit",

                border: kahootMode
                  ? checked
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
                  kahootMode && checked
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
              {/* CHECKBOX */}

              <Checkbox
                checked={checked}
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

              {/* HÌNH ẢNH PHƯƠNG ÁN */}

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

              {/* NỘI DUNG PHƯƠNG ÁN */}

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

          {/* ================= ĐÁP ÁN ĐÚNG ================= */}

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

              <Stack spacing={0.75} sx={{ mt: 1 }}>
                {correctArray.map((index, i) => {
                  const option = currentQuestion.options?.[index];

                  const optionText =
                    typeof option === "string"
                      ? option
                      : option?.text || "";

                  const optionImage =
                    typeof option === "object"
                      ? option?.image || null
                      : null;

                  if (!optionText && !optionImage) return null;

                  return (
                    <Paper
                      key={`${index}-${i}`}
                      elevation={0}
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        gap: 1,
                        p: 1,
                        borderRadius: 1.5,
                        border: "1px solid #bbdefb",
                        bgcolor: "#ffffff",
                      }}
                    >
                      <Checkbox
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

                      {optionImage && (
                        <Box
                          component="img"
                          src={optionImage}
                          alt={`Đáp án ${i + 1}`}
                          sx={{
                            maxWidth: 80,
                            maxHeight: 50,
                            objectFit: "contain",
                            borderRadius: 1,
                            flexShrink: 0,
                          }}
                        />
                      )}

                      {optionText && (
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
                            __html: optionText,
                          }}
                        />
                      )}
                    </Paper>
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
