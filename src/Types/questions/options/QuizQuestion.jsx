import React from "react";
import { Box, Divider, Typography } from "@mui/material";

import FillBlankPlay from "../../player/FillBlankPlay";
import SortPlay from "../../player/SortPlay";
import MatchingPlay from "../../player/MatchingPlay";
import ImagePlay from "../../player/ImagePlay";
import TrueFalsePlay from "../../player/TrueFalsePlay";
import MultiplePlay from "../../player/MultiplePlay";
import SinglePlay from "../../player/SinglePlay";

export default function QuizQuestion({
  loading,
  currentQuestion,
  currentIndex,
  answers,
  setAnswers,
  setQuestions, 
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
}) {
  if (loading || !currentQuestion) return null;

  /* ===================== RENDER CHUNG ===================== */

  const renderHeader = () => (
    <>
      {/*<Divider sx={{ my: 2 }} />*/}
      <Typography variant="h6" sx={{ mb: 2 }}>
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
    </>
  );

  const renderQuestionImage = () =>
    currentQuestion.image ? (
      <Box sx={{ width: "100%", textAlign: "center", mb: 2 }}>
        <img
          src={currentQuestion.image}
          alt="question"
          style={{
            maxWidth: "100%",
            maxHeight: 150,
            objectFit: "contain",
            borderRadius: 8,
          }}
        />
      </Box>
    ) : null;

  /* ===================== SWITCH THEO TYPE ===================== */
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
          />
        );
      default:
        return null;
    }
  };

  /* ===================== RETURN ===================== */
  return (
    <Box key={currentQuestion.id || currentIndex}>
      {renderHeader()}
      {renderQuestionImage()}
      {renderByType()}
    </Box>
  );
}
