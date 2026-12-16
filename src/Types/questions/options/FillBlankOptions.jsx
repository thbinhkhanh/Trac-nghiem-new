
import React, { useRef, useState, useEffect } from "react";

import {
  Stack,
  Typography,
  Grid,
  IconButton,
  Button,
  Box,
  TextField,
  Divider,
} from "@mui/material";

import RemoveCircleOutlineIcon from "@mui/icons-material/RemoveCircleOutline";
import FormatBoldIcon from "@mui/icons-material/FormatBold";
import FormatItalicIcon from "@mui/icons-material/FormatItalic";
import FormatUnderlinedIcon from "@mui/icons-material/FormatUnderlined";

import ReactQuill from "react-quill";
import "react-quill/dist/quill.snow.css";

/* ===== QUILL CONFIG ===== */
const quillModules = { toolbar: false };
const quillFormats = ["bold", "italic", "underline"];

const createEmptyWord = () => ({
  text: "",
  image: "",
  formats: {},
});

const FillBlankOptions = ({ q, qi, update }) => {
  const quillRef = useRef(null);
  const [focused, setFocused] = useState(false);

  // ===== DỮ LIỆU =====
  const options = Array.isArray(q.options) ? q.options : [];

  const distractorWords = Array.isArray(q.distractorWords)
    ? q.distractorWords
    : [];

  // ===== ĐẾM SỐ CHỖ TRỐNG [...] =====
  const questionText = q.option || "";

  const blankCount = (
    questionText.match(/\[\.\.\.\]/g) || []
  ).length;

  // Chỉ hiển thị số đáp án tương ứng với số chỗ trống
  const correctOptions = options.slice(0, blankCount);

  // ===== TỰ ĐỘNG ĐỒNG BỘ SỐ ĐÁP ÁN =====
  useEffect(() => {
    if (options.length === blankCount) return;

    let nextOptions = [...options];

    if (nextOptions.length < blankCount) {
      while (nextOptions.length < blankCount) {
        nextOptions.push(createEmptyWord());
      }
    } else {
      nextOptions = nextOptions.slice(0, blankCount);
    }

    update(qi, { options: nextOptions });
  }, [blankCount, options.length, qi, update]);

  /* ===== FORMAT TEXT ===== */
  const applyFormat = (format) => {
    if (!focused) return;

    const quill = quillRef.current?.getEditor();
    if (!quill) return;

    const range = quill.getSelection();
    if (!range || range.length === 0) return;

    const current = quill.getFormat(range);
    quill.format(format, !current[format]);
  };

  /* ===== CẬP NHẬT ĐÁP ÁN ĐÚNG ===== */
  const updateCorrectWord = (index, value) => {
    const next = [...options];

    next[index] = {
      ...(typeof next[index] === "object" && next[index] !== null
        ? next[index]
        : createEmptyWord()),
      text: value,
    };

    update(qi, { options: next });
  };

  /* ===== CẬP NHẬT PHƯƠNG ÁN NHIỄU ===== */
  const updateDistractor = (index, value) => {
    const next = [...distractorWords];

    next[index] = {
      ...(typeof next[index] === "object" && next[index] !== null
        ? next[index]
        : createEmptyWord()),
      text: value,
    };

    update(qi, { distractorWords: next });
  };

  /* ===== THÊM PHƯƠNG ÁN NHIỄU ===== */
  const addDistractor = () => {
    update(qi, {
      distractorWords: [
        ...distractorWords,
        createEmptyWord(),
      ],
    });
  };

  /* ===== XÓA PHƯƠNG ÁN NHIỄU ===== */
  const removeDistractor = (index) => {
    const next = [...distractorWords];
    next.splice(index, 1);

    update(qi, { distractorWords: next });
  };

  return (
    <Stack spacing={2}>
      {/* ===== TOOLBAR ===== */}
      <Box
        sx={{
          display: "flex",
          justifyContent: "flex-end",
          gap: 1,
        }}
      >
        <IconButton
          size="small"
          onClick={() => applyFormat("bold")}
          sx={{ p: 0.4 }}
        >
          <FormatBoldIcon sx={{ fontSize: 20 }} />
        </IconButton>

        <IconButton
          size="small"
          onClick={() => applyFormat("italic")}
          sx={{ p: 0.4 }}
        >
          <FormatItalicIcon sx={{ fontSize: 20 }} />
        </IconButton>

        <IconButton
          size="small"
          onClick={() => applyFormat("underline")}
          sx={{ p: 0.4 }}
        >
          <FormatUnderlinedIcon sx={{ fontSize: 20 }} />
        </IconButton>
      </Box>

      {/* ===== NHẬP CÂU HỎI ===== */}
      <ReactQuill
        ref={quillRef}
        theme="snow"
        value={q.option || ""}
        modules={quillModules}
        formats={quillFormats}
        className="choice-option-editor"
        placeholder="Nhập câu hỏi với [...] cho chỗ trống"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(value) => {
          if (value === q.option) return;

          update(qi, { option: value });
        }}
      />

      {/* ===== ĐÁP ÁN ĐÚNG ===== */}
      <Box>
        <Typography
          variant="subtitle2"
          sx={{ fontWeight: 600, mb: 0.5 }}
        >
          Từ cần điền ({blankCount})
        </Typography>

        <Typography
          variant="caption"
          color="text.secondary"
        >
          Số ô nhập đáp án được tạo tự động theo số dấu [...] trong câu hỏi.
        </Typography>
      </Box>

      <Grid container spacing={1}>
        {correctOptions.map((opt, oi) => (
          <Grid item xs={12} sm={6} key={oi}>
            <TextField
              size="small"
              fullWidth
              value={
                typeof opt === "string"
                  ? opt
                  : opt?.text || ""
              }
              placeholder={`Đáp án ${oi + 1}`}
              onChange={(e) =>
                updateCorrectWord(oi, e.target.value)
              }
            />
          </Grid>
        ))}

        {blankCount === 0 && (
          <Grid item xs={12}>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{
                p: 1.5,
                textAlign: "center",
                bgcolor: "#f5f5f5",
                borderRadius: 1,
              }}
            >
              Nhập dấu [...] vào câu hỏi để tạo ô đáp án.
            </Typography>
          </Grid>
        )}
      </Grid>

      {/* ===== PHƯƠNG ÁN NHIỄU ===== */}
      <Divider />

      <Box>
        <Typography
          variant="subtitle2"
          sx={{
            fontWeight: 600,
            color: "#ed6c02",
            mb: 0.5,
          }}
        >
          Phương án nhiễu
        </Typography>

        <Typography
          variant="caption"
          color="text.secondary"
        >
          Các từ này xuất hiện trong ngân hàng từ nhưng không được tính là đáp án đúng.
        </Typography>
      </Box>

      <Grid container spacing={1}>
        {distractorWords.map((word, index) => (
          <Grid item xs={12} sm={6} key={index}>
            <Stack
              direction="row"
              spacing={1}
              alignItems="center"
            >
              <TextField
                size="small"
                fullWidth
                value={
                  typeof word === "string"
                    ? word
                    : word?.text || ""
                }
                placeholder={`Từ gây nhiễu ${index + 1}`}
                onChange={(e) =>
                  updateDistractor(index, e.target.value)
                }
              />

              <IconButton
                size="small"
                onClick={() => removeDistractor(index)}
              >
                <RemoveCircleOutlineIcon
                  sx={{ color: "error.main" }}
                />
              </IconButton>
            </Stack>
          </Grid>
        ))}

        <Grid item xs={12} sm={6}>
          <Button
            variant="outlined"
            color="warning"
            onClick={addDistractor}
            sx={{
              height: 40,
              width: "100%",
              borderRadius: 2,
              borderStyle: "dashed",
              textTransform: "none",
            }}
          >
            + Thêm từ
          </Button>
        </Grid>
      </Grid>

      {/* ===== PREVIEW ===== */}
      <Typography
        variant="subtitle2"
        sx={{
          fontWeight: 600,
          color: "#1976d2",
        }}
      >
        Xem trước câu hỏi
      </Typography>

      <Box
        sx={{
          p: 1,
          border: "1px dashed #90caf9",
          borderRadius: 1,
          minHeight: 50,
          lineHeight: 2,
        }}
        dangerouslySetInnerHTML={{
          __html: q.option
            ? q.option.replace(
                /\[\.\.\.\]/g,
                `<span style="
                  display:inline-block;
                  min-width:60px;
                  border-bottom:2px solid #000;
                  margin:0 4px;
                "></span>`
              )
            : "Câu hỏi chưa có nội dung",
        }}
      />
    </Stack>
  );
};

export default FillBlankOptions;
