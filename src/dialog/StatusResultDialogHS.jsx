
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

// =============================================
// CHUẨN HÓA LOẠI KIỂM TRA
// =============================================
const normalizeLoaiKiemTra = (value = "") => {
  return String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toLowerCase();
};

const StatusResultDialogHS = ({
  open,
  onClose,
  doneStudent,
  config,
  choXemDiem,
  convertPercentToScore,
}) => {
  // =============================================
  // THÔNG TIN HỌC SINH
  // =============================================
  const studentName = (
    doneStudent?.hoVaTen || "Học sinh"
  ).normalize("NFC");

  // =============================================
  // XÁC ĐỊNH LOẠI KIỂM TRA
  // =============================================
  const loaiKiemTra = normalizeLoaiKiemTra(
    config?.loaiKiemTra
  );

  const isBaiTap =
    loaiKiemTra === "baitap" ||
    config?.baiTapTuan === true;

  const isKiemTraDinhKi =
    loaiKiemTra === "kiemtra" ||
    config?.kiemTraDinhKi === true;

  // =============================================
  // XỬ LÝ ĐIỂM HIỂN THỊ
  // =============================================
  const renderScore = () => {
    if (!choXemDiem) {
      return "";
    }

    const diem = doneStudent?.diemTN;

    if (diem === undefined || diem === null || diem === "") {
      return "Chưa có điểm";
    }

    if (isBaiTap) {
      return typeof convertPercentToScore === "function"
        ? convertPercentToScore(diem)
        : diem;
    }

    if (isKiemTraDinhKi) {
      return diem;
    }

    // Các loại kiểm tra khác
    return diem;
  };

  return (
    <Dialog
      open={Boolean(open)}
      onClose={onClose}
      maxWidth="xs"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: "18px",
          overflow: "hidden",
          background: "#f8fafc",
          boxShadow: "0 20px 60px rgba(0,0,0,0.18)",
          fontFamily:
            '"Segoe UI","Arial","Helvetica","sans-serif"',
          textRendering: "optimizeLegibility",
          WebkitFontSmoothing: "antialiased",
        },
      }}
    >
      {/* HEADER */}
      <Box
        sx={{
          px: 3,
          py: 1.5,
          color: "#fff",
          background:
            "linear-gradient(135deg, #1976d2, #42a5f5)",
          position: "relative",
        }}
      >
        <Stack
          direction="row"
          alignItems="center"
          spacing={1}
        >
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

          <Typography
            sx={{
              fontSize: 16,
              fontWeight: 700,
            }}
          >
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
            "&:hover": {
              bgcolor: "rgba(255,255,255,0.25)",
            },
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
        <Stack spacing={2.5} alignItems="center">
          {/* ICON */}
          <Box
            sx={{
              width: 90,
              height: 90,
              borderRadius: "50%",
              background: "#4caf50",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#fff",
              fontSize: 38,
            }}
          >
            {choXemDiem ? "🏆" : "✓"}
          </Box>

          {/* TÊN HỌC SINH */}
          <Typography
            sx={{
              fontSize: 22,
              fontWeight: 700,
              color: "#0f172a",
              textTransform: "none",
              letterSpacing: 0,
              fontFamily:
                '"Segoe UI","Arial","Helvetica","sans-serif"',
              fontFeatureSettings: '"kern" 1',
            }}
          >
            {studentName}
          </Typography>

          {/* TRẠNG THÁI */}
          <Typography
            sx={{
              fontSize: 16,
              fontWeight: 600,
              color: choXemDiem
                ? "#16a34a"
                : "#dc2626",
            }}
          >
            Đã hoàn thành bài kiểm tra
          </Typography>

          {/* ĐIỂM */}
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
                mb: 1,
              }}
            >
              Điểm của bạn
            </Typography>

            <Box
              sx={{
                height: 40,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Typography
                sx={{
                  fontSize: 30,
                  fontWeight: 900,
                  color: "#1976d2",
                  lineHeight: 1,
                  textAlign: "center",
                }}
              >
                {renderScore()}
              </Typography>
            </Box>
          </Box>
        </Stack>
      </DialogContent>

      {/* ACTION */}
      <Box
        sx={{
          px: 3,
          pb: 3,
          display: "flex",
          justifyContent: "center",
        }}
      >
        <Box
          onClick={onClose}
          sx={{
            px: 3,
            py: 1,
            borderRadius: "12px",
            background: "#1976d2",
            color: "#fff",
            fontSize: 13,
            fontWeight: 600,
            cursor: "pointer",
            transition: "0.2s",
            userSelect: "none",
            "&:hover": {
              opacity: 0.9,
              transform: "translateY(-1px)",
            },
            "&:active": {
              transform: "scale(0.98)",
            },
          }}
        >
          OK
        </Box>
      </Box>
    </Dialog>
  );
};

export default StatusResultDialogHS;
