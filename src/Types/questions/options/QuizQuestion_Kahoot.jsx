import React from "react";
import { Box, Typography } from "@mui/material";

import SortPlay from "../../player/SortPlay";
import MatchingPlay from "../../player/MatchingPlay";
import SinglePlay from "../../player/SinglePlay";
import MultiplePlay from "../../player/MultiplePlay";
import TrueFalsePlay from "../../player/TrueFalsePlay";
import ImagePlay from "../../player/ImagePlay";
import FillBlankPlay from "../../player/FillBlankPlay";

export default function QuizQuestion({
  loading,
  currentQuestion,
  currentIndex,
  answers,
  setAnswers,
  setQuestions, // BỔ SUNG
  submitted,
  started,
  choXemDapAn,
  setZoomImage,
  handleSingleSelect,
  handleMultipleSelect,
  handleDragEnd,
  reorder,
  normalizeValue,
  ratio,
  kahootMode = false,
}) {
  if (loading || !currentQuestion) return null;

  /* ===================== RENDER CHUNG ===================== */

  const renderHeader = () => (
    <Typography
      variant="h6"
      sx={{
        mb: 2,
        ...(kahootMode && {
          textAlign: "left",
          fontWeight: 500,
          fontSize: { xs: "1.1rem", sm: "1.35rem" },
          bgcolor: "#fff",
          borderRadius: 2,
          p: { xs: 1.5, sm: 2 },
          boxShadow: "0 2px 8px rgba(0,0,0,0.12)",
        }),
      }}
    >
      <strong>Câu {currentIndex + 1}:</strong>{" "}
      <span
        dangerouslySetInnerHTML={{
          __html: (currentQuestion.question || "").replace(
            /^<p>|<\/p>$/g,
            ""
          ),
        }}
      />
    </Typography>
  );

  const renderQuestionImage = () => {
    const image =
      currentQuestion.image || currentQuestion.questionImage;

    return image ? (
      <Box
        sx={{
          width: "100%",
          textAlign: "center",
          mb: 2,
        }}
      >
        <img
          src={image}
          alt="question"
          style={{
            maxWidth: "100%",
            maxHeight: 150,
            objectFit: "contain",
            borderRadius: 8,
            cursor: "zoom-in",
          }}
          onClick={() => setZoomImage(image)}
        />
      </Box>
    ) : null;
  };

  /* ===================== SORT ===================== */
  const renderByType = () => {
    switch (currentQuestion.type) {
      case "sort":
        return (
          <SortPlay
            currentQuestion={currentQuestion}
            answers={answers}
            setAnswers={setAnswers}
            submitted={submitted}
            started={started}
            choXemDapAn={choXemDapAn}
            setZoomImage={setZoomImage}
            reorder={reorder}
            normalizeValue={normalizeValue}
            kahootMode={true}
          />
        );

      case "matching":
        return (
          <MatchingPlay
            currentQuestion={currentQuestion}
            answers={answers}
            setAnswers={setAnswers}
            submitted={submitted}
            started={started}
            choXemDapAn={choXemDapAn}
            setZoomImage={setZoomImage}
            reorder={reorder}
            ratio={ratio}
            kahootMode={true}
          />
        );

      case "single":
        return (
          <SinglePlay
            currentQuestion={currentQuestion}
            answers={answers}
            submitted={submitted}
            started={started}
            choXemDapAn={choXemDapAn}
            setZoomImage={setZoomImage}
            handleSingleSelect={handleSingleSelect}
            kahootMode={true}
          />
        );

      case "multiple":
        return (
          <MultiplePlay
            currentQuestion={currentQuestion}
            answers={answers}
            submitted={submitted}
            started={started}
            choXemDapAn={choXemDapAn}
            setZoomImage={setZoomImage}
            handleMultipleSelect={handleMultipleSelect}
            kahootMode={true}
          />
        );

      case "truefalse":
        return (
          <TrueFalsePlay
            currentQuestion={currentQuestion}
            answers={answers}
            setAnswers={setAnswers}
            submitted={submitted}
            started={started}
            choXemDapAn={choXemDapAn}
            setZoomImage={setZoomImage}
            kahootMode={true}
          />
        );

      case "image":
        return (
          <ImagePlay
            currentQuestion={currentQuestion}
            answers={answers}
            submitted={submitted}
            started={started}
            choXemDapAn={choXemDapAn}
            handleMultipleSelect={handleMultipleSelect}
            kahootMode={true}
          />
        );

      case "fillblank":
        return (
          <FillBlankPlay
            currentQuestion={currentQuestion}
            currentIndex={currentIndex}
            setAnswers={setAnswers}
            setQuestions={setQuestions}
            submitted={submitted}
            started={started}
            choXemDapAn={choXemDapAn}
            setZoomImage={setZoomImage}
            handleDragEnd={handleDragEnd}
            kahootMode={true}
          />
        );

      default:
        return null;
    }
  };

  /* ===================== RETURN ===================== */
  return (
    <Box
      key={currentQuestion.id || currentIndex}
      sx={{
        width: "100%",
        boxSizing: "border-box",
        ...(kahootMode && {
          //bgcolor: "#f5f5f5",
          bgcolor: "transparent",
          borderRadius: 2,
          p: { xs: 1, sm: 2 },
          boxSizing: "border-box",
          width: "100%",
        }),
      }}
    >
      {renderHeader()}
      {renderQuestionImage()}
      {renderByType()}
    </Box>
  );
}
