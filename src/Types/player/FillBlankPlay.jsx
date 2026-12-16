
import React, { useEffect } from "react";

import {
  Box,
  Stack,
  Paper,
  Typography,
  Button,
} from "@mui/material";

import {
  DragDropContext,
  Droppable,
  Draggable,
} from "@hello-pangea/dnd";

import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";

/* ===================== HÀM XÁO TRỘN ===================== */

const shuffleArray = (array) => {
  const result = [...array];

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
};

const getWord = (item) =>
  typeof item === "string" ? item : item?.text || "";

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

const WORD_FONT_WEIGHT = 400;
const WORD_LINE_HEIGHT = 1.55;

export default function FillBlankPlay({
  currentQuestion,
  currentIndex,
  setAnswers,
  setQuestions,
  submitted,
  started,
  choXemDapAn,
  setZoomImage,
  kahootMode = false,
}) {
  /* ===================== DỮ LIỆU ===================== */

  const question = currentQuestion || {};

  const questionText =
    question.option ||
    question.question ||
    "";

  const parts = questionText.split("[...]");

  const blankCount = Math.max(0, parts.length - 1);

  const correctWords = Array.isArray(question.options)
    ? question.options
    : [];

  // GIỮ NGUYÊN TỪ GÂY NHIỄU
  const distractorWords = Array.isArray(
    question.distractorWords
  )
    ? question.distractorWords
    : [];

  const wordBankKey = JSON.stringify([
    correctWords,
    distractorWords,
  ]);

  /* ===================== TẠO NGÂN HÀNG TỪ ===================== */

  useEffect(() => {
    if (!currentQuestion || submitted) return;

    if (
      question.shuffledWordBankKey === wordBankKey &&
      Array.isArray(question.shuffledWordBank)
    ) {
      return;
    }

    // Gộp đáp án đúng và từ gây nhiễu
    const allWords = [
      ...correctWords.map(getWord),
      ...distractorWords.map(getWord),
    ];

    const shuffledWords = shuffleArray(allWords);

    setQuestions((prev) =>
      prev.map((q, index) =>
        index === currentIndex
          ? {
              ...q,
              shuffledWordBank: shuffledWords,
              shuffledWordBankKey: wordBankKey,
            }
          : q
      )
    );
  }, [
    currentIndex,
    wordBankKey,
    question.shuffledWordBankKey,
    setQuestions,
    submitted,
  ]);

  const options =
    question.shuffledWordBankKey === wordBankKey &&
    Array.isArray(question.shuffledWordBank)
      ? question.shuffledWordBank
      : [];

  /* ===================== CÁC Ô TRỐNG ===================== */

  const filled = Array.isArray(question.filled)
    ? question.filled
    : [];

  const savedWordIndexes = Array.isArray(
    question.filledWordIndexes
  )
    ? question.filledWordIndexes
    : [];

  const currentFilled = Array.from(
    { length: blankCount },
    (_, index) => filled[index] || ""
  );

  const currentFilledIndexes = Array.from(
    { length: blankCount },
    (_, index) => {
      if (!currentFilled[index]) return null;

      if (
        Number.isInteger(savedWordIndexes[index]) &&
        savedWordIndexes[index] >= 0
      ) {
        return savedWordIndexes[index];
      }

      return options.findIndex(
        (word) => getWord(word) === currentFilled[index]
      );
    }
  );

  const isCorrect = (index) => {
    const answer = getWord(correctWords[index]);
    const userAnswer = currentFilled[index] || "";

    return (
      answer.trim().toLowerCase() ===
      userAnswer.trim().toLowerCase()
    );
  };

  const usedWords = currentFilled.filter(Boolean);

  // KẾT QUẢ CỦA CÂU HỎI
  const allCorrect =
    blankCount > 0 &&
    currentFilled.every((word) => Boolean(word)) &&
    currentFilled.every((_, index) => isCorrect(index));

  // CHỈ HIỂN THỊ PHẢN HỒI KHI ĐÃ NỘP VÀ ĐƯỢC PHÉP XEM ĐÁP ÁN
  const showFeedback = submitted && choXemDapAn;

  /* ===================== LƯU ĐÁP ÁN ===================== */

  const saveFilled = (nextFilled, nextIndexes) => {
    setQuestions((prev) =>
      prev.map((q, index) =>
        index === currentIndex
          ? {
              ...q,
              filled: nextFilled,
              filledWordIndexes: nextIndexes,
            }
          : q
      )
    );

    setAnswers((prev) => ({
      ...prev,
      [question.id]: nextFilled,
    }));
  };

  /* ===================== LÀM LẠI ===================== */

  const handleResetFillBlank = () => {
    if (submitted || !started) return;

    saveFilled(
      Array(blankCount).fill(""),
      Array(blankCount).fill(null)
    );
  };

  /* ===================== LỌC TỪ ĐÃ SỬ DỤNG ===================== */

  const visibleOptions = options
    .map((word, index) => ({
      text: getWord(word),
      originalIndex: index,
    }))
    .filter((option, index, array) => {
      const previousCount = array
        .slice(0, index)
        .filter((item) => item.text === option.text).length;

      const totalUsed = usedWords.filter(
        (word) => word === option.text
      ).length;

      return previousCount >= totalUsed;
    });

  /* ===================== XỬ LÝ KÉO THẢ ===================== */

  const handleLocalDragEnd = (result) => {
    if (!result.destination || submitted || !started) {
      return;
    }

    const { source, destination } = result;

    const sourceId = source.droppableId;
    const destinationId = destination.droppableId;

    const nextFilled = [...currentFilled];
    const nextIndexes = [...currentFilledIndexes];

    // 1. Ngân hàng từ -> ô trống
    if (
      sourceId === "words" &&
      destinationId.startsWith("blank-")
    ) {
      const blankIndex = Number(
        destinationId.replace("blank-", "")
      );

      const selectedWord = visibleOptions[source.index];

      if (
        !selectedWord ||
        blankIndex < 0 ||
        blankIndex >= blankCount
      ) {
        return;
      }

      nextFilled[blankIndex] = selectedWord.text;
      nextIndexes[blankIndex] = selectedWord.originalIndex;

      saveFilled(nextFilled, nextIndexes);
      return;
    }

    // 2. Ô trống -> ngân hàng từ
    if (
      sourceId.startsWith("blank-") &&
      destinationId === "words"
    ) {
      const blankIndex = Number(
        sourceId.replace("blank-", "")
      );

      if (
        blankIndex < 0 ||
        blankIndex >= blankCount
      ) {
        return;
      }

      nextFilled[blankIndex] = "";
      nextIndexes[blankIndex] = null;

      saveFilled(nextFilled, nextIndexes);
      return;
    }

    // 3. Hoán đổi từ giữa hai ô trống
    if (
      sourceId.startsWith("blank-") &&
      destinationId.startsWith("blank-")
    ) {
      const sourceIndex = Number(
        sourceId.replace("blank-", "")
      );

      const destinationIndex = Number(
        destinationId.replace("blank-", "")
      );

      if (
        sourceIndex < 0 ||
        destinationIndex < 0 ||
        sourceIndex >= blankCount ||
        destinationIndex >= blankCount ||
        sourceIndex === destinationIndex
      ) {
        return;
      }

      const tempWord = nextFilled[sourceIndex];

      nextFilled[sourceIndex] =
        nextFilled[destinationIndex];

      nextFilled[destinationIndex] = tempWord;

      const tempIndex = nextIndexes[sourceIndex];

      nextIndexes[sourceIndex] =
        nextIndexes[destinationIndex];

      nextIndexes[destinationIndex] = tempIndex;

      saveFilled(nextFilled, nextIndexes);
    }
  };

  if (!currentQuestion) return null;

  /* ===================== GIAO DIỆN ===================== */

  return (
    <DragDropContext onDragEnd={handleLocalDragEnd}>
      <Stack
        spacing={2}
        sx={{
          width: "100%",
          p: 0,
          bgcolor: "transparent",
          borderRadius: 0,
        }}
      >
        {/* ================= HÌNH MINH HỌA ================= */}

        {question.questionImage && (
          <Box
            sx={{
              display: "flex",
              justifyContent: "center",
            }}
          >
            <Box
              sx={{
                maxWidth: "100%",
                maxHeight: 150,
                borderRadius: 1,
                border: kahootMode ? "none" : "1px solid #ddd",
                bgcolor: kahootMode ? "transparent" : "#fafafa",
                overflow: "hidden",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <img
                src={question.questionImage}
                alt="Hình minh họa"
                style={{
                  maxWidth: "100%",
                  maxHeight: 150,
                  objectFit: "contain",
                  cursor: "zoom-in",
                }}
                onClick={() =>
                  setZoomImage?.(question.questionImage)
                }
              />
            </Box>
          </Box>
        )}

        {/* ================= NỘI DUNG CÂU HỎI ================= */}

        <Paper
          elevation={kahootMode ? 2 : 0}
          sx={{
            width: "100%",
            boxSizing: "border-box",
            p: { xs: 1.5, sm: 2.5 },
            borderRadius: kahootMode ? 2 : 1,
            border: kahootMode
              ? "none"
              : "1px solid #90caf9",
            bgcolor: "#ffffff",
          }}
        >
          <Typography
            component="div"
            sx={{
              fontSize: OPTION_FONT_SIZE,
              fontWeight: WORD_FONT_WEIGHT,
              color: "#263238",
              lineHeight: WORD_LINE_HEIGHT,
            }}
          >
            {parts.map((part, index) => (
              <React.Fragment key={index}>
                <Box
                  component="span"
                  sx={{
                    "& p": {
                      display: "inline",
                      m: 0,
                    },
                    "& div": {
                      display: "inline",
                    },
                  }}
                  dangerouslySetInnerHTML={{
                    __html: part,
                  }}
                />

                {/* ================= Ô TRỐNG ================= */}

                {index < parts.length - 1 && (
                  <Droppable
                    droppableId={`blank-${index}`}
                    direction="horizontal"
                  >
                    {(provided, snapshot) => {
                      const userWord =
                        currentFilled[index] || "";

                      const originalIndex =
                        currentFilledIndexes[index];

                      const kahootColor =
                        originalIndex !== null &&
                        originalIndex !== undefined &&
                        originalIndex >= 0
                          ? kahootColors[
                              originalIndex % kahootColors.length
                            ]
                          : "#90a4ae";

                      return (
                        <Box
                          component="span"
                          ref={provided.innerRef}
                          {...provided.droppableProps}
                          sx={{
                            display: "inline-flex",
                            verticalAlign: "middle",
                            alignItems: "center",
                            justifyContent: "center",
                            minWidth: userWord
                              ? kahootMode
                                ? 100
                                : 85
                              : kahootMode
                                ? 125
                                : 110,
                            minHeight: kahootMode ? 42 : 36,
                            mx: 0.5,
                            p: 0,
                            borderRadius: 1,

                            border:
                              !userWord &&
                              !submitted &&
                              !snapshot.isDraggingOver
                                ? kahootMode
                                  ? "2px dashed #90a4ae"
                                  : "2px dashed #90caf9"
                                : "none",

                            outline: "none",
                            boxShadow: "none",
                            bgcolor: "transparent",
                            transition: "border 0.2s ease",
                          }}
                        >
                          {userWord ? (
                            <Draggable
                              draggableId={`filled-${index}`}
                              index={0}
                              isDragDisabled={
                                submitted || !started
                              }
                            >
                              {(prov, snap) => (
                                <Paper
                                  ref={prov.innerRef}
                                  {...prov.draggableProps}
                                  {...prov.dragHandleProps}
                                  elevation={kahootMode ? 2 : 0}
                                  sx={{
                                    px: kahootMode ? 2 : 1.5,
                                    py: kahootMode ? 0.6 : 0.3,
                                    borderRadius: kahootMode ? 2 : 1,
                                    bgcolor: kahootMode
                                      ? kahootColor
                                      : "#ffffff",
                                    color: kahootMode
                                      ? "#ffffff"
                                      : "#263238",
                                    border: kahootMode
                                      ? "none"
                                      : "1px solid #90caf9",
                                    fontSize: OPTION_FONT_SIZE,
                                    fontWeight: kahootMode
                                      ? 600
                                      : WORD_FONT_WEIGHT,
                                    lineHeight: 1.4,
                                    fontFamily: "inherit",
                                    letterSpacing: "normal",
                                    cursor:
                                      submitted || !started
                                        ? "default"
                                        : "grab",
                                    whiteSpace: "nowrap",
                                    opacity: snap.isDragging
                                      ? 0.7
                                      : 1,
                                  }}
                                >
                                  {userWord}
                                </Paper>
                              )}
                            </Draggable>
                          ) : (
                            <Typography
                              sx={{
                                fontSize: "0.95rem",
                                color: "#90a4ae",
                                whiteSpace: "nowrap",
                              }}
                            >
                              Kéo từ vào đây
                            </Typography>
                          )}

                          {provided.placeholder}
                        </Box>
                      );
                    }}
                  </Droppable>
                )}
              </React.Fragment>
            ))}
          </Typography>
        </Paper>

        {/* ================= NGÂN HÀNG TỪ ================= */}

        <Box
          sx={{
            width: "100%",
            boxSizing: "border-box",
            p: 0,
            m: 0,
          }}
        >
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              mb: 1,
              gap: 1,
            }}
          >
            <Typography
              sx={{
                fontWeight: 700,
                fontSize: "0.95rem",
                color: kahootMode ? "#263238" : "#1976d2",
              }}
            >
              <span>▦</span>{" "}
              {kahootMode
                ? "KÉO THẺ TỪ VÀO CHỖ TRỐNG"
                : "CÁC TỪ CẦN ĐIỀN"}
            </Typography>

            <Button
              size="small"
              variant="outlined"
              startIcon={<RefreshRoundedIcon />}
              disabled={
                submitted ||
                !started ||
                !currentFilled.some(Boolean)
              }
              onClick={handleResetFillBlank}
              sx={{
                textTransform: "none",
                fontWeight: 600,
                fontSize: "0.95rem",
                borderRadius: kahootMode ? 2 : 1,
                px: 1.5,
                py: 0.4,
                minWidth: "auto",
                borderColor: kahootMode
                  ? "#b0bec5"
                  : "#90caf9",
                color: kahootMode ? "#455a64" : "#1976d2",
                whiteSpace: "nowrap",

                "&:hover": {
                  bgcolor: kahootMode
                    ? "#eceff1"
                    : "#e3f2fd",
                  borderColor: kahootMode
                    ? "#78909c"
                    : "#1976d2",
                },

                "&.Mui-disabled": {
                  borderColor: "#e0e0e0",
                  color: "#bdbdbd",
                },
              }}
            >
              Làm lại
            </Button>
          </Box>

          {/* ================= NGÂN HÀNG TỪ ================= */}

          <Paper
            elevation={kahootMode ? 2 : 0}
            sx={{
              width: "100%",
              boxSizing: "border-box",
              p: kahootMode ? { xs: 1.5, sm: 2 } : 1.5,
              border: kahootMode
                ? "none"
                : "1px solid #90caf9",
              borderRadius: kahootMode ? 2 : 1,
              bgcolor: "#ffffff",
              minHeight: 40,
            }}
          >
            <Droppable
              droppableId="words"
              direction="horizontal"
            >
              {(provided) => (
                <Box
                  ref={provided.innerRef}
                  {...provided.droppableProps}
                  sx={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: kahootMode ? 1.5 : 1,
                    minHeight: 40,
                    alignItems: "center",
                    bgcolor: "transparent",
                    borderRadius: 1,
                  }}
                >
                  {visibleOptions.map((word, index) => {
                    const cardColor =
                      kahootColors[
                        word.originalIndex % kahootColors.length
                      ];

                    return (
                      <Draggable
                        key={`word-${word.originalIndex}`}
                        draggableId={`word-${word.originalIndex}`}
                        index={index}
                        isDragDisabled={
                          submitted || !started
                        }
                      >
                        {(prov, snap) => (
                          <Paper
                            ref={prov.innerRef}
                            {...prov.draggableProps}
                            {...prov.dragHandleProps}
                            elevation={kahootMode ? 3 : 0}
                            sx={{
                              px: kahootMode ? 2 : 1.5,
                              py: kahootMode ? 0.8 : 0.4,
                              borderRadius: kahootMode ? 2 : 1,
                              bgcolor: kahootMode
                                ? cardColor
                                : "#ffffff",
                              border: kahootMode
                                ? "none"
                                : "1px solid #90caf9",
                              color: kahootMode
                                ? "#ffffff"
                                : "inherit",
                              fontFamily: "inherit",
                              fontSize: OPTION_FONT_SIZE,
                              fontWeight: kahootMode
                                ? 600
                                : WORD_FONT_WEIGHT,
                              lineHeight: 1.4,
                              letterSpacing: "normal",
                              cursor:
                                submitted || !started
                                  ? "default"
                                  : "grab",
                              userSelect: "none",
                              transition:
                                "background-color 0.2s ease, border-color 0.2s ease",
                              opacity: snap.isDragging
                                ? 0.7
                                : 1,

                              "&:hover": {
                                bgcolor: kahootMode
                                  ? cardColor
                                  : "#f5f5f5",
                                borderColor: kahootMode
                                  ? "#ffffff"
                                  : "#1976d2",
                                filter: kahootMode
                                  ? "brightness(1.06)"
                                  : "none",
                              },
                            }}
                          >
                            {word.text}
                          </Paper>
                        )}
                      </Draggable>
                    );
                  })}

                  {provided.placeholder}

                  {options.length === 0 && (
                    <Typography
                      sx={{
                        color: "#78909c",
                        fontSize: "0.95rem",
                      }}
                    >
                      Chưa có từ để điền
                    </Typography>
                  )}

                  {options.length > 0 &&
                    visibleOptions.length === 0 && (
                      <Typography
                        sx={{
                          color: "#78909c",
                          fontSize: "0.95rem",
                        }}
                      >
                        Đã sử dụng hết các từ
                      </Typography>
                    )}
                </Box>
              )}
            </Droppable>
          </Paper>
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
                  color: allCorrect ? "#1976d2" : "#d32f2f",
                }}
              >
                {allCorrect
                  ? "Chính xác! Em trả lời rất tốt."
                  : "Chưa chính xác! Em hãy xem đáp án đúng nhé."}
              </Typography>

              {!allCorrect && (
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

                  <Stack spacing={0.5} sx={{ mt: 0.5 }}>
                    {correctWords
                      .slice(0, blankCount)
                      .map((word, index) => (
                        <Box
                          key={index}
                          sx={{
                            display: "flex",
                            alignItems: "flex-start",
                            gap: 0.5,
                          }}
                        >
                          {blankCount > 1 && (
                            <Typography
                              component="span"
                              sx={{
                                color: "#1976d2",
                                fontWeight: 700,
                                lineHeight: 1.6,
                                flexShrink: 0,
                              }}
                            >
                              Ô {index + 1}:
                            </Typography>
                          )}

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
                          >
                            {getWord(word) ||
                              "Chưa có thông tin đáp án."}
                          </Typography>
                        </Box>
                      ))}
                  </Stack>
                </Box>
              )}
            </Stack>
          </Paper>
        )}
      </Stack>
    </DragDropContext>
  );
}
