
import React from "react";
import {
  Dialog,
  DialogContent,
  Typography,
  Box,
  IconButton,
  Stack,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";

const ResultDialog = ({
  open,
  onClose,
  dialogMode,
  dialogMessage,
  studentResult,
  choXemDiem,
  configData,
}) => {
  // =========================================
  // LẤY ĐIỂM TRỰC TIẾP THEO THANG ĐIỂM 10
  // =========================================
  const getScore = () => {
    if (!choXemDiem || !studentResult) return null;

    const loaiKiemTra = String(configData?.loaiKiemTra || "")
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/[\s_-]/g, "");

    let score = null;

    // KIỂM TRA ĐỊNH KÌ
    if (
      configData?.kiemTraDinhKi ||
      ["kiemtra", "kiemtradinhki", "kiemtradinhky", "ktdk"].includes(
        loaiKiemTra
      )
    ) {
      score =
        studentResult?.lyThuyet ??
        studentResult?.diem ??
        studentResult?.diemTN;
    }

    // ĐI TÌM KHO BÁU
    else if (
      ["treasuremap", "ditimkhobau", "bando"].includes(loaiKiemTra)
    ) {
      score =
        studentResult?.diem ??
        studentResult?.diemTN;
    }

    // ĐẤU TRƯỜNG TRI THỨC
    else if (
      ["knowledgearena", "dautruong", "dautruongtrithuc"].includes(
        loaiKiemTra
      )
    ) {
      score =
        studentResult?.diem ??
        studentResult?.diemTN;
    }

    // BÀI TẬP TUẦN
    else if (
      configData?.baiTapTuan ||
      ["baitap", "baitaptuan", "btt"].includes(loaiKiemTra)
    ) {
      score =
        studentResult?.diem ??
        studentResult?.diemTN;
    }

    // ÔN TẬP
    else if (configData?.onTap || loaiKiemTra === "ontap") {
      score =
        studentResult?.diem ??
        studentResult?.diemTN;
    }

    // KIỂM TRA BÀI CŨ
    else if (
      configData?.kiemTraBaiCu === true ||
      ["kiemtrabaicu", "ktbc"].includes(loaiKiemTra)
    ) {
      score =
        studentResult?.diem ??
        studentResult?.diemTN;
    }

    // CÁC DẠNG CÒN LẠI
    else {
      score =
        studentResult?.diem ??
        studentResult?.diemTN ??
        studentResult?.lyThuyet;
    }

    // Không dùng điều kiện if (!score), vì điểm 0 là hợp lệ.
    if (
      score === null ||
      score === undefined ||
      score === ""
    ) {
      return null;
    }

    return score;
  };

  const finalScore = getScore();

  return (
    <Dialog
      open={open}
      onClose={(event, reason) => {
        if (
          reason === "backdropClick" ||
          reason === "escapeKeyDown"
        ) {
          return;
        }
        onClose();
      }}
      disableEscapeKeyDown
      maxWidth="xs"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: "18px",
          overflow: "hidden",
          background: "#f8fafc",
          boxShadow: "0 20px 60px rgba(0,0,0,0.18)",
          fontFamily:
            '"Segoe UI","Arial","Helvetica","Noto Sans","sans-serif"',
          textRendering: "optimizeLegibility",
          WebkitFontSmoothing: "antialiased",
          MozOsxFontSmoothing: "grayscale",
          fontFeatureSettings: '"kern" 1, "liga" 1',
        },
      }}
    >
      {/* HEADER */}
      <Box
        sx={{
          px: 3,
          py: 1.5,
          color: "#fff",
          background: "linear-gradient(135deg, #1976d2, #42a5f5)",
          position: "relative",
        }}
      >
        <Stack direction="row" alignItems="center" spacing={1}>
          <Box
            sx={{
              width: 34,
              height: 34,
              borderRadius: "50%",
              bgcolor: "rgba(255,255,255,0.2)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 16,
            }}
          >
            🎯
          </Box>

          <Typography sx={{ fontSize: 16, fontWeight: 700 }}>
            KẾT QUẢ
          </Typography>
        </Stack>

        <IconButton
          onClick={onClose}
          sx={{
            position: "absolute",
            right: 10,
            top: 10,
            color: "#fff",
            bgcolor: "rgba(255,255,255,0.15)",
          }}
        >
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>

      {/* CONTENT */}
      <DialogContent
        sx={{
          px: 3,
          py: 4,
          textAlign: "center",
        }}
      >
        {dialogMode === "notFound" ? (
          <Typography
            sx={{
              fontSize: 16,
              fontWeight: 700,
              color: "#ef4444",
            }}
          >
            {dialogMessage}
          </Typography>
        ) : (
          <Stack spacing={2.5} alignItems="center">
            {/* ICON */}
            <Box
              sx={{
                width: 85,
                height: 85,
                borderRadius: "50%",
                background: "#4caf50",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#fff",
                fontSize: 36,
              }}
            >
              {choXemDiem ? "🏆" : "✓"}
            </Box>

            {/* NAME */}
            <Typography
              sx={{
                fontSize: 22,
                fontWeight: 700,
                color: "#0f172a",
                textTransform: "none",
                fontFamily:
                  '"Segoe UI","Arial","Helvetica","Noto Sans","sans-serif"',
                fontFeatureSettings: '"kern" 1, "liga" 1',
                textRendering: "optimizeLegibility",
              }}
            >
              {(studentResult?.hoVaTen || "Học sinh")
                .trim()
                .normalize("NFC")
                .toLocaleUpperCase("vi-VN")}
            </Typography>

            {/* CLASS */}
            <Typography
              sx={{
                fontSize: 15,
                color: "#1565c0",
                fontWeight: 600,
              }}
            >
              Lớp: {studentResult?.lop || ""}
            </Typography>

            {/* STATUS */}
            <Typography
              sx={{
                fontSize: 16,
                fontWeight: 600,
                color: choXemDiem ? "#16a34a" : "#dc2626",
              }}
            >
              Đã hoàn thành bài kiểm tra
            </Typography>

            {/* SCORE */}
            <Box
              sx={{
                mt: 1,
                px: 3,
                py: 2,
                borderRadius: "14px",
                background: "#ffffff",
                border: "1px solid #e2e8f0",
                minWidth: 160,
              }}
            >
              <Typography
                sx={{
                  fontSize: 13,
                  color: "#64748b",
                }}
              >
                Điểm của bạn
              </Typography>

              <Typography
                sx={{
                  fontSize: 30,
                  fontWeight: 900,
                  color: "#1976d2",
                  minHeight: 40,
                  lineHeight: 1,
                }}
              >
                {choXemDiem
                  ? finalScore !== null
                    ? finalScore
                    : "—"
                  : "\u200B"}
              </Typography>
            </Box>
          </Stack>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default ResultDialog;
