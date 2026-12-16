
import React from "react";

import {
  Box,
  Stack,
  Typography,
  Paper,
} from "@mui/material";

import {
  DragDropContext,
  Droppable,
  Draggable,
} from "@hello-pangea/dnd";

import DragIndicatorRoundedIcon from "@mui/icons-material/DragIndicatorRounded";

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
const OPTION_LINE_HEIGHT = 1.5;

export default function SortPlay({
  currentQuestion,
  answers,
  setAnswers,
  submitted,
  started,
  choXemDapAn,
  setZoomImage,
  reorder,
  normalizeValue,
  kahootMode = false,
  reviewResults = {},
}) {
  if (!currentQuestion) return null;

  const options = currentQuestion.options || [];
  const questionId = currentQuestion.id;

  const showFeedback = submitted && choXemDapAn;

  const orderIdx =
    answers?.[questionId] ??
    options.map((_, index) => index);

  const correctTexts = currentQuestion.correctTexts || [];

  const reviewResult = reviewResults?.[questionId];

  /* ===================== KIỂM TRA THỨ TỰ ===================== */

  const isQuestionCorrect =
    options.length > 0 &&
    orderIdx.length === correctTexts.length &&
    orderIdx.every((optIdx, pos) => {
      const optionData = options[optIdx];
      const correctData = correctTexts[pos];

      return (
        optionData !== undefined &&
        correctData !== undefined &&
        normalizeValue(optionData) ===
          normalizeValue(correctData)
      );
    });

  /* ===================== HIỂN THỊ NỘI DUNG ===================== */

  const getOptionText = (optionData) => {
    if (typeof optionData === "string") {
      return optionData;
    }

    return optionData?.text ?? "";
  };

  const getOptionImage = (optionData) => {
    if (
      optionData &&
      typeof optionData === "object"
    ) {
      return optionData.image ?? null;
    }

    return null;
  };

  /* ===================== GIAO DIỆN ===================== */

  return (
    <Box
      sx={{
        mt: 0,
        width: "100%",
        maxWidth: "100%",
        minWidth: 0,
        boxSizing: "border-box",

        ...(kahootMode && {
          bgcolor: "#f5f5f5",
          borderRadius: 2,
          p: { xs: 1, sm: 2 },
        }),
      }}
    >
      {/* ================= HÌNH MINH HỌA ================= */}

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

      {/* ================= KÉO THẢ SẮP XẾP ================= */}

      <DragDropContext
        onDragEnd={(result) => {
          if (
            !result.destination ||
            submitted ||
            !started
          ) {
            return;
          }

          const order =
            answers?.[questionId] ??
            options.map((_, index) => index);

          const newOrder = reorder(
            order,
            result.source.index,
            result.destination.index
          );

          setAnswers((prev) => ({
            ...prev,
            [questionId]: newOrder,
          }));
        }}
      >
        <Droppable droppableId="sort-options">
          {(provided) => {
            const currentOrder =
              answers?.[questionId] ??
              options.map((_, index) => index);

            return (
              <Stack
                {...provided.droppableProps}
                ref={provided.innerRef}
                spacing={2}
                sx={{
                  width: "100%",
                  maxWidth: "100%",
                  minWidth: 0,
                  boxSizing: "border-box",
                }}
              >
                {currentOrder.map((optIdx, pos) => {
                  const optionData = options[optIdx];

                  if (optionData === undefined) return null;

                  const optionText =
                    getOptionText(optionData);

                  const optionImage =
                    getOptionImage(optionData);

                  const cardColor =
                    kahootColors[
                      optIdx % kahootColors.length
                    ];

                  return (
                    <Draggable
                      key={optIdx}
                      draggableId={String(optIdx)}
                      index={pos}
                      isDragDisabled={
                        submitted || !started
                      }
                    >
                      {(provided, snapshot) => (
                        <Box
                          ref={provided.innerRef}
                          {...provided.draggableProps}
                          {...provided.dragHandleProps}
                          sx={{
                            width: "100%",
                            maxWidth: "100%",
                            minWidth: 0,
                            boxSizing: "border-box",
                            borderRadius: kahootMode ? 2 : 1,

                            // Giữ nguyên màu thẻ, không tô xanh/đỏ
                            bgcolor: kahootMode
                              ? cardColor
                              : "#ffffff",

                            color: kahootMode
                              ? "#ffffff"
                              : "inherit",

                            border: kahootMode
                              ? "none"
                              : "1px solid #90caf9",

                            cursor:
                              submitted || !started
                                ? "default"
                                : "grab",

                            boxShadow: snapshot.isDragging
                              ? "0 6px 16px rgba(0,0,0,0.22)"
                              : kahootMode
                                ? "0 3px 6px rgba(0,0,0,0.18)"
                                : "none",

                            transition:
                              "background-color 0.2s ease, border-color 0.2s ease",

                            minHeight: kahootMode
                              ? { xs: 80, sm: 90 }
                              : 50,

                            py: kahootMode ? 1.5 : 0.5,
                            px: kahootMode ? 2 : 1,

                            display: "flex",
                            alignItems: "center",
                            gap: { xs: 1, sm: 1.5 },

                            "&:hover": {
                              borderColor: kahootMode
                                ? undefined
                                : "#1976d2",

                              bgcolor: kahootMode
                                ? cardColor
                                : "#f5f5f5",

                              filter: kahootMode
                                ? "brightness(1.06)"
                                : "none",
                            },
                          }}
                        >
                          {/* SỐ THỨ TỰ KAHOOT */}

                          {kahootMode && (
                            <Box
                              sx={{
                                width: 32,
                                height: 32,
                                minWidth: 32,
                                borderRadius: 1,
                                bgcolor: "rgba(0,0,0,0.2)",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontWeight: 700,
                                fontSize: "0.95rem",
                                color: "#ffffff",
                              }}
                            >
                              {pos + 1}
                            </Box>
                          )}

                          {/* BIỂU TƯỢNG KÉO THẢ */}

                          <DragIndicatorRoundedIcon
                            sx={{
                              color: kahootMode
                                ? "#ffffff"
                                : "#90a4ae",
                              fontSize: 22,
                              flexShrink: 0,
                              cursor:
                                submitted || !started
                                  ? "default"
                                  : "grab",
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
                        </Box>
                      )}
                    </Draggable>
                  );
                })}

                {provided.placeholder}
              </Stack>
            );
          }}
        </Droppable>
      </DragDropContext>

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
                  {correctTexts.map((correctData, index) => {
                    const correctText = getOptionText(correctData);
                    const correctImage = getOptionImage(correctData);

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
                        <Typography
                          sx={{
                            minWidth: 25,
                            fontWeight: 700,
                            color: "#1976d2",
                          }}
                        >
                          {index + 1}.
                        </Typography>

                        {correctImage && (
                          <Box
                            component="img"
                            src={correctImage}
                            alt={`correct-${index}`}
                            sx={{
                              maxHeight: 60,
                              maxWidth: 90,
                              objectFit: "contain",
                              flexShrink: 0,
                            }}
                          />
                        )}

                        {correctText && (
                          <Typography
                            component="div"
                            sx={{
                              lineHeight: 1.6,
                              color: "#263238",
                              minWidth: 0,
                              "& p": {
                                margin: 0,
                              },
                            }}
                            dangerouslySetInnerHTML={{
                              __html: correctText,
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
    </Box>
  );
}
