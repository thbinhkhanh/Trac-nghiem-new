
import React, { useState, useEffect } from "react";

import {
  Box,
  Stack,
  Paper,
  Typography,
  IconButton,
} from "@mui/material";

import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import LinkIcon from "@mui/icons-material/Link";

/* ===================== MÀU GHÉP NỐI ===================== */

const PAIR_COLORS = [
  { bg: "#e3f2fd", border: "#2196f3", text: "#1565c0" },
  { bg: "#e8f5e9", border: "#4caf50", text: "#2e7d32" },
  { bg: "#fff3e0", border: "#ff9800", text: "#e65100" },
  { bg: "#f3e5f5", border: "#ab47bc", text: "#7b1fa2" },
  { bg: "#fce4ec", border: "#ec407a", text: "#c2185b" },
  { bg: "#e0f7fa", border: "#00acc1", text: "#00838f" },
  { bg: "#fff9c4", border: "#fbc02d", text: "#f57f17" },
  { bg: "#ede7f6", border: "#7e57c2", text: "#4527a0" },
];

/* ===================== MÀU KAHOOT ===================== */

const KAHOOT_COLORS = [
  "#e21b3c",
  "#1368ce",
  "#d89e00",
  "#26890c",
];

/* ===================== KIỂU CHỮ ===================== */

const OPTION_FONT_SIZE = {
  xs: "1.15rem",
  sm: "1.2rem",
};

const OPTION_FONT_WEIGHT = 400;
const OPTION_LINE_HEIGHT = 1.55;

export default function MatchingPlay({
  currentQuestion,
  answers,
  setAnswers,
  submitted,
  started,
  choXemDapAn,
  setZoomImage,
  ratio,
  kahootMode = false,
  reviewResults = {},
}) {
  const [selectedLeft, setSelectedLeft] = useState(null);

  if (!currentQuestion) return null;

  /* ===================== DỮ LIỆU ===================== */

  const pairs = currentQuestion.pairs || [];
  const rightOptions = currentQuestion.rightOptions || [];
  const questionId = currentQuestion.id;

  const isDisabled = submitted || !started;
  const showFeedback = submitted && choXemDapAn;

  const userOrder =
    answers?.[questionId] ?? Array(pairs.length).fill(null);

  const correctArray = currentQuestion.correct || [];

  const reviewResult = reviewResults?.[questionId];

  const isQuestionCorrect =
    pairs.length > 0 &&
    pairs.every(
      (_, index) =>
        userOrder[index] !== null &&
        userOrder[index] !== undefined &&
        userOrder[index] === correctArray[index]
    );

  /* ===================== RESET LỰA CHỌN ===================== */

  useEffect(() => {
    setSelectedLeft(null);
  }, [questionId]);

  /* ===================== CHỌN THẺ TRÁI ===================== */

  const handleSelectLeft = (leftIndex) => {
    if (isDisabled) return;

    if (
      userOrder[leftIndex] !== null &&
      userOrder[leftIndex] !== undefined
    ) {
      handleRemoveMatch(leftIndex);
      return;
    }

    setSelectedLeft((prev) =>
      prev === leftIndex ? null : leftIndex
    );
  };

  /* ===================== CHỌN THẺ PHẢI ===================== */

  const handleSelectRight = (rightIndex) => {
    if (isDisabled || selectedLeft === null) return;

    setAnswers((prev) => {
      const current = [
        ...(prev[questionId] ?? Array(pairs.length).fill(null)),
      ];

      const previousLeft = current.findIndex(
        (value, index) =>
          value === rightIndex && index !== selectedLeft
      );

      if (previousLeft !== -1) {
        current[previousLeft] = null;
      }

      current[selectedLeft] = rightIndex;

      return {
        ...prev,
        [questionId]: current,
      };
    });

    setSelectedLeft(null);
  };

  /* ===================== XÓA GHÉP NỐI ===================== */

  const handleRemoveMatch = (leftIndex) => {
    if (isDisabled) return;

    setAnswers((prev) => {
      const current = [
        ...(prev[questionId] ?? Array(pairs.length).fill(null)),
      ];

      current[leftIndex] = null;

      return {
        ...prev,
        [questionId]: current,
      };
    });

    setSelectedLeft(null);
  };

  /* ===================== KIỂM TRA ĐÁP ÁN ===================== */

  const isCorrect = (leftIndex) => {
    return (
      userOrder[leftIndex] !== null &&
      userOrder[leftIndex] !== undefined &&
      userOrder[leftIndex] === correctArray[leftIndex]
    );
  };

  /* ===================== TÌM THẺ ĐÃ GHÉP ===================== */

  const getMatchedLeft = (rightIndex) =>
    userOrder.findIndex((value) => value === rightIndex);

  /* ===================== DỮ LIỆU THẺ PHẢI ===================== */

  const getRightText = (item) => {
    if (typeof item === "string") return item;
    return item?.text || "";
  };

  const getRightImage = (item) => {
    if (!item || typeof item !== "object") return null;
    return item.url || item.image || null;
  };

  /* ===================== HÌNH MINH HỌA ===================== */

  const renderQuestionImage = () =>
    currentQuestion.questionImage && (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          mb: 2,
        }}
      >
        <Box
          sx={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            maxHeight: 150,
            overflow: "hidden",
          }}
        >
          <img
            src={currentQuestion.questionImage}
            alt="Hình minh họa"
            style={{
              maxHeight: 150,
              maxWidth: "100%",
              height: "auto",
              objectFit: "contain",
              borderRadius: 8,
              display: "block",
              cursor: "zoom-in",
            }}
            onClick={() =>
              setZoomImage?.(currentQuestion.questionImage)
            }
          />
        </Box>
      </Box>
    );

  /* ===================== GIAO DIỆN ===================== */

  return (
  <Box
    sx={{
      width: "100%",
      p: 0,
      m: 0,
      bgcolor: "transparent",
      borderRadius: 0,
      boxSizing: "border-box",
    }}
  >
    {renderQuestionImage()}

    <Stack
      spacing={1.5}
      sx={{
        width: "100%",
        px: 0,
        m: 0,
        boxSizing: "border-box",
      }}
    >
      {/* TIÊU ĐỀ HAI CỘT */}

      <Stack direction="row" spacing={2} alignItems="center">
        <Typography
          sx={{
            flexGrow: ratio?.left ?? 1,
            flexBasis: 0,
            fontSize: "0.95rem",
            fontWeight: 700,
            color: "#1976d2",
            textAlign: "center",
          }}
        >
          BÊN TRÁI
        </Typography>

        <Typography
          sx={{
            flexGrow: ratio?.right ?? 1,
            flexBasis: 0,
            fontSize: "0.95rem",
            fontWeight: 700,
            color: "#1976d2",
            textAlign: "center",
          }}
        >
          BÊN PHẢI
        </Typography>
      </Stack>

      <Stack
        direction="row"
        spacing={2}
        alignItems="stretch"
        sx={{ width: "100%", m: 0 }}
      >
        {/* ================= CỘT TRÁI ================= */}

        <Stack
          spacing={1.5}
          sx={{
            flexGrow: ratio?.left ?? 1,
            flexBasis: 0,
            minWidth: 0,
          }}
        >
          {pairs.map((pair, i) => {
            const optionText = pair.left || "";

            const optionImage =
              pair.leftImage?.url ||
              pair.leftIconImage?.url ||
              null;

            const matched =
              userOrder[i] !== null &&
              userOrder[i] !== undefined;

            const selected = selectedLeft === i;

            const color = PAIR_COLORS[i % PAIR_COLORS.length];
            const kahootColor =
              KAHOOT_COLORS[i % KAHOOT_COLORS.length];

            let bgcolor = "transparent";
            let borderColor = "#64b5f6";
            let textColor = "inherit";

            if (kahootMode && matched) {
              bgcolor = kahootColor;
              borderColor = kahootColor;
              textColor = "#ffffff";
            } else if (matched || selected) {
              bgcolor = color.bg;
              borderColor = color.border;
              textColor = color.text;
            }

            return (
              <Paper
                key={i}
                elevation={0}
                onClick={() => handleSelectLeft(i)}
                sx={{
                  flexGrow: 1,
                  flexBasis: 0,
                  minHeight: kahootMode
                    ? { xs: 70, sm: 90 }
                    : 50,
                  display: "flex",
                  alignItems: "center",
                  gap: 1.5,
                  px: kahootMode ? 2 : 1,
                  py: kahootMode ? 1.5 : 0.5,
                  border: "1px solid",
                  borderColor,
                  borderRadius: kahootMode ? 2 : 1,
                  boxShadow: kahootMode
                    ? "0 3px 6px rgba(0,0,0,0.18)"
                    : "none",
                  minWidth: 0,
                  bgcolor,
                  color: textColor,
                  cursor: isDisabled ? "default" : "pointer",
                  transition:
                    "background-color 0.2s ease, border-color 0.2s ease",
                  "&:hover": {
                    borderColor: isDisabled
                      ? borderColor
                      : kahootMode
                        ? "#ffffff"
                        : color.border,
                  },
                }}
              >
                {optionImage && (
                  <Box
                    sx={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      maxHeight: 50,
                      flexShrink: 0,
                      overflow: "hidden",
                      bgcolor: "#fff",
                      borderRadius: 1,
                      p: 0.25,
                    }}
                  >
                    <img
                      src={optionImage}
                      alt={`left-${i}`}
                      style={{
                        maxHeight: 50,
                        maxWidth: 80,
                        width: "auto",
                        height: "auto",
                        objectFit: "contain",
                        borderRadius: 2,
                        display: "block",
                      }}
                    />
                  </Box>
                )}

                {optionText && (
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
                      wordBreak: "break-word",
                      whiteSpace: "pre-wrap",
                      color: textColor,
                      "& p": { margin: 0 },
                    }}
                    dangerouslySetInnerHTML={{
                      __html: optionText,
                    }}
                  />
                )}

                {matched && !submitted && (
                  <IconButton
                    size="small"
                    aria-label="Xóa ghép nối"
                    title="Xóa ghép nối"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRemoveMatch(i);
                    }}
                    sx={{
                      width: 27,
                      height: 27,
                      flexShrink: 0,
                      color: "#e53935",
                      bgcolor: "#ffebee",
                      "&:hover": {
                        bgcolor: "#ffcdd2",
                        color: "#c62828",
                      },
                    }}
                  >
                    <CloseRoundedIcon sx={{ fontSize: 18 }} />
                  </IconButton>
                )}

                {selected && !submitted && (
                  <Typography
                    sx={{
                      fontSize: "0.95rem",
                      fontWeight: 700,
                      color: kahootMode ? "#fff" : color.text,
                      flexShrink: 0,
                    }}
                  >
                    ĐÃ CHỌN
                  </Typography>
                )}
              </Paper>
            );
          })}
        </Stack>

        {/* ================= CỘT PHẢI ================= */}

        <Stack
          spacing={1.5}
          sx={{
            flexGrow: ratio?.right ?? 1,
            flexBasis: 0,
            minWidth: 0,
          }}
        >
          {rightOptions.map((rightVal, rightIndex) => {
            const rightText = getRightText(rightVal);
            const rightImage = getRightImage(rightVal);

            const matchedLeft = getMatchedLeft(rightIndex);
            const matched = matchedLeft !== -1;

            const color = matched
              ? PAIR_COLORS[matchedLeft % PAIR_COLORS.length]
              : null;

            const kahootColor = matched
              ? KAHOOT_COLORS[
                  matchedLeft % KAHOOT_COLORS.length
                ]
              : null;

            let bgcolor = "transparent";
            let borderColor = "#90caf9";
            let textColor = "inherit";

            if (kahootMode && matched) {
              bgcolor = kahootColor;
              borderColor = kahootColor;
              textColor = "#ffffff";
            } else if (matched) {
              bgcolor = color.bg;
              borderColor = color.border;
              textColor = color.text;
            }

            return (
              <Paper
                key={rightIndex}
                elevation={0}
                onClick={() => handleSelectRight(rightIndex)}
                sx={{
                  flexGrow: 1,
                  flexBasis: 0,
                  minHeight: kahootMode
                    ? { xs: 70, sm: 90 }
                    : 50,
                  display: "flex",
                  alignItems: "center",
                  gap: 1.5,
                  px: kahootMode ? 2 : 1,
                  py: kahootMode ? 1.5 : 0.5,
                  border: "1px solid",
                  borderColor,
                  borderRadius: kahootMode ? 2 : 1,
                  boxShadow: kahootMode
                    ? "0 3px 6px rgba(0,0,0,0.18)"
                    : "none",
                  minWidth: 0,
                  bgcolor,
                  color: textColor,
                  cursor:
                    isDisabled || selectedLeft === null
                      ? "default"
                      : "pointer",
                  transition:
                    "background-color 0.2s ease, border-color 0.2s ease",
                  "&:hover": {
                    borderColor:
                      !isDisabled && selectedLeft !== null
                        ? "#1976d2"
                        : borderColor,
                  },
                }}
              >
                {rightImage && (
                  <Box
                    sx={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      maxHeight: 50,
                      flexShrink: 0,
                      overflow: "hidden",
                      bgcolor: "#fff",
                      borderRadius: 1,
                      p: 0.25,
                    }}
                  >
                    <img
                      src={rightImage}
                      alt={`right-${rightIndex}`}
                      style={{
                        maxHeight: 50,
                        maxWidth: 80,
                        width: "auto",
                        height: "auto",
                        objectFit: "contain",
                        borderRadius: 2,
                        display: "block",
                      }}
                    />
                  </Box>
                )}

                {rightText && (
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
                      wordBreak: "break-word",
                      whiteSpace: "pre-wrap",
                      color: textColor,
                      "& p": { margin: 0 },
                    }}
                    dangerouslySetInnerHTML={{
                      __html: rightText,
                    }}
                  />
                )}

                {matched && (
                  <Box
                    sx={{
                      width: 10,
                      height: 10,
                      borderRadius: "50%",
                      bgcolor: kahootMode
                        ? "#ffffff"
                        : color.border,
                      flexShrink: 0,
                    }}
                  />
                )}
              </Paper>
            );
          })}
        </Stack>
      </Stack>
    </Stack>

    {/* ================= PHẢN HỒI KẾT QUẢ ================= */}

    {showFeedback && (
      <Paper
        elevation={0}
        sx={{
          mt: 2,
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

              <Stack spacing={1}>
                {pairs.map((pair, index) => {
                  const correctRightIndex = correctArray[index];

                  // Chỉ hiển thị cặp học sinh ghép sai
                  if (userOrder[index] === correctRightIndex) {
                    return null;
                  }

                  const rightItem =
                    rightOptions[correctRightIndex];

                  const rightText = getRightText(rightItem);
                  const rightImage = getRightImage(rightItem);

                  const leftImage =
                    pair.leftImage?.url ||
                    pair.leftIconImage?.url ||
                    null;

                  return (
                    <Paper
                      key={index}
                      variant="outlined"
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        gap: 1.5,
                        p: 1,
                        borderRadius: 1,
                        borderColor: "#bbdefb",
                        bgcolor: "#ffffff",
                      }}
                    >
                      {/* ĐÁP ÁN BÊN TRÁI */}

                      <Box
                        sx={{
                          flexGrow: ratio?.left ?? 1,
                          flexBasis: 0,
                          minWidth: 0,
                        }}
                      >
                        {leftImage && (
                          <Box
                            component="img"
                            src={leftImage}
                            alt={`left-answer-${index}`}
                            sx={{
                              maxWidth: "100%",
                              maxHeight: 65,
                              objectFit: "contain",
                              display: "block",
                              mb: pair.left ? 0.5 : 0,
                            }}
                          />
                        )}

                        {pair.left && (
                          <Typography
                            component="div"
                            sx={{
                              lineHeight: 1.6,
                              color: "#263238",
                              "& p": { m: 0 },
                            }}
                            dangerouslySetInnerHTML={{
                              __html: pair.left,
                            }}
                          />
                        )}
                      </Box>

                      <Box
                        sx={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                          color: "#1976d2",
                        }}
                      >
                        <LinkIcon sx={{ fontSize: 20 }} />
                      </Box>

                      {/* ĐÁP ÁN ĐÚNG BÊN PHẢI */}

                     <Box
                        sx={{
                          flexGrow: ratio?.right ?? 1,
                          flexBasis: 0,
                          minWidth: 0,
                        }}
                      >
                        {rightImage && (
                          <Box
                            component="img"
                            src={rightImage}
                            alt={`right-answer-${index}`}
                            sx={{
                              maxWidth: "100%",
                              maxHeight: 65,
                              objectFit: "contain",
                              display: "block",
                              mb: rightText ? 0.5 : 0,
                            }}
                          />
                        )}

                        {rightText && (
                          <Typography
                            component="div"
                            sx={{
                              lineHeight: 1.6,
                              color: "#263238",
                              "& p": { m: 0 },
                            }}
                            dangerouslySetInnerHTML={{
                              __html: rightText,
                            }}
                          />
                        )}
                      </Box>
                    </Paper>
                  );
                })}
              </Stack>
            </Box>
          )}
        </Stack>
      </Paper>
    )}
  </Box>
);
}
