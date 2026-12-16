
import React from "react";

import {
  Dialog,
  DialogContent,
  IconButton,
  Typography,
  Box,
  Stack,
} from "@mui/material";

import CloseIcon from "@mui/icons-material/Close";

const StatusResultDialogGV = ({
  studentForTracNghiem,
  setStudentForTracNghiem,
  studentScores = {},
  config = {},
  convertPercentToScore,
  deleteStudentScore,
  onDeleteRequest,
}) => {
  // =========================================
  // KIỂM TRA HỌC SINH ĐƯỢC CHỌN
  // =========================================

  if (!studentForTracNghiem) {
    return null;
  }

  // =========================================
  // LẤY MÃ HỌC SINH
  // =========================================
  const studentId = String(
    studentForTracNghiem?.maDinhDanh ||
    studentForTracNghiem?.id ||
    studentForTracNghiem?.studentId ||
    ""
  );

  // =========================================
  // LẤY ĐIỂM TỪ STATE FIRESTORE
  // =========================================
  const scoreInfo = studentScores?.[studentId] || {};

  // =========================================
  // THÔNG TIN HỌC SINH
  // =========================================
  const studentName = String(
    studentForTracNghiem?.hoVaTen || "Học sinh"
  )
    .trim()
    .normalize("NFC");

  // =========================================
  // CHUẨN HÓA LOẠI KIỂM TRA
  // =========================================
  const normalizeExamType = (value) => {
    return String(value || "")
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/[\s_-]/g, "");
  };

  const type = normalizeExamType(config?.loaiKiemTra);

  const modeMap = {
    baitap: "btt",
    baitaptuan: "btt",
    btt: "btt",

    kiemtra: "ktdk",
    kiemtradinhki: "ktdk",
    kiemtradinhky: "ktdk",
    ktdk: "ktdk",

    danhgia: "tudanhgia",
    danhgiathuongxuyen: "tudanhgia",
    dgt: "tudanhgia",
    tudanhgia: "tudanhgia",

    kiemtrabaicu: "kiemtrabaicu",
    ktbc: "kiemtrabaicu",

    phieuhoc: "pht",
    phieuhoctap: "pht",
    pht: "pht",

    dautruong: "dau_truong",
    dautruongtrithuc: "dau_truong",
    knowledgearena: "dau_truong",

    bando: "ban_do",
    bandokhobau: "ban_do",
    ditimkhobau: "ban_do",
    treasuremap: "ban_do",

    ontap: "ontap",
  };

  const mode = modeMap[type] || "normal";

  // =========================================
  // LẤY ĐIỂM GIỐNG BẢNG XẾP HẠNG
  //
  // Trong GiaoVien_Kahoot:
  //
  // score = finalScore
  //
  // finalScore:
  // - KTĐK: scoreInfo.lyThuyet
  // - Các dạng còn lại: scoreInfo.diem
  // =========================================

  let rawScore = null;

  // ƯU TIÊN ĐIỂM ĐÃ ĐƯỢC TÍNH TRONG BẢNG XẾP HẠNG
  if (
    studentForTracNghiem.score !== null &&
    studentForTracNghiem.score !== undefined &&
    studentForTracNghiem.score !== ""
  ) {
    rawScore = studentForTracNghiem.score;
  } else if (mode === "ktdk") {
    rawScore = scoreInfo.lyThuyet ?? null;
  } else {
    rawScore = scoreInfo.diem ?? null;
  }

  // =========================================
  // KIỂM TRA GIÁ TRỊ ĐIỂM
  // KHÔNG QUY ĐỔI, KHÔNG CHIA 10
  // =========================================
  const finalScore =
    rawScore !== null &&
    rawScore !== undefined &&
    rawScore !== "" &&
    Number.isFinite(Number(rawScore))
      ? Number(rawScore)
      : null;

  // =========================================
  // THÔNG TIN KẾT QUẢ
  // =========================================
  const ngayLam =
    studentForTracNghiem?.ngayLam ??
    scoreInfo.ngayLam ??
    "";

  const thoiGianLamBai =
    studentForTracNghiem?.thoiGianLamBai ??
    scoreInfo.thoiGianLamBai ??
    "";

  const soCau =
    studentForTracNghiem?.soCau ??
    scoreInfo.soCau ??
    null;

  const soCauDung =
    studentForTracNghiem?.soCauDung ??
    scoreInfo.soCauDung ??
    null;

  const soLanLam =
    studentForTracNghiem?.soLanLam ??
    scoreInfo.soLanLam ??
    null;

  const status =
    studentForTracNghiem?.status ??
    scoreInfo.status ??
    "";

  // =========================================
  // KIỂM TRA CÓ DỮ LIỆU ĐỂ HIỆN NÚT XÓA
  // =========================================
  const showDeleteButton = (() => {
    if (mode === "ktdk") {
      return scoreInfo.lyThuyet != null;
    }

    if (mode === "tudanhgia") {
      return status !== "";
    }

    return (
      finalScore !== null ||
      status !== "" ||
      soCau != null ||
      soCauDung != null
    );
  })();

  // =========================================
  // ĐÓNG DIALOG
  // =========================================
  const handleClose = () => {
    setStudentForTracNghiem(null);
  };

  // =========================================
  // XÓA KẾT QUẢ
  // =========================================
  const handleDelete = () => {
    if (!onDeleteRequest || !studentId) {
      return;
    }

    onDeleteRequest(
      studentId,
      studentName
    );

    setStudentForTracNghiem(null);
  };

  // =========================================
  // TÊN LOẠI KIỂM TRA
  // =========================================
  const getModeTitle = () => {
    switch (mode) {
      case "dau_truong":
        return "ĐẤU TRƯỜNG TRI THỨC";

      case "ban_do":
        return "ĐI TÌM KHO BÁU";

      case "pht":
        return "PHIẾU HỌC TẬP";

      case "kiemtrabaicu":
        return "KIỂM TRA BÀI CŨ";

      case "btt":
        return "BÀI TẬP TUẦN";

      case "tudanhgia":
        return "ĐÁNH GIÁ THƯỜNG XUYÊN";

      case "ontap":
        return "ÔN TẬP";

      case "ktdk":
        return "KIỂM TRA ĐỊNH KỲ";

      default:
        return "KẾT QUẢ HỌC TẬP";
    }
  };

  // =========================================
  // GIAO DIỆN
  // =========================================
  return (
    <Dialog
      open={!!studentForTracNghiem}
      onClose={handleClose}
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
          background:
            "linear-gradient(135deg, #1976d2, #42a5f5)",
          position: "relative",
        }}
      >
        <Stack
          direction="row"
          spacing={1}
          alignItems="center"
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

          <Box>
            <Typography
              sx={{
                fontSize: 16,
                fontWeight: 700,
              }}
            >
              KẾT QUẢ
            </Typography>

            <Typography
              sx={{
                fontSize: 11,
                opacity: 0.9,
              }}
            >
              {getModeTitle()}
            </Typography>
          </Box>
        </Stack>

        <IconButton
          onClick={handleClose}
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
      <DialogContent sx={{ px: 3, py: 4 }}>
        <Stack
          spacing={2.5}
          alignItems="center"
          textAlign="center"
        >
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
            🏆
          </Box>

          {/* NAME */}
          <Typography
            sx={{
              fontSize: 22,
              fontWeight: 700,
              color: "#0f172a",
              fontFamily:
                '"Segoe UI","Arial","Helvetica","Noto Sans","sans-serif"',
            }}
          >
            {studentName}
          </Typography>

          {/* STATUS */}
          {finalScore !== null ? (
            <Typography
              sx={{
                fontSize: 16,
                fontWeight: 600,
                color: "#16a34a",
              }}
            >
              Đã hoàn thành bài kiểm tra
            </Typography>
          ) : (
            <Typography
              sx={{
                fontSize: 16,
                fontWeight: 600,
                color: "#f59e0b",
              }}
            >
              Chưa có dữ liệu bài kiểm tra
            </Typography>
          )}

          {/* SCORE */}
          {finalScore !== null && (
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
                Điểm bài làm
              </Typography>

              <Typography
                sx={{
                  fontSize: 30,
                  fontWeight: 900,
                  color: "#1976d2",
                }}
              >
                {finalScore}
              </Typography>
            </Box>
          )}

          {/* SỐ CÂU */}
          {(soCau !== null || soCauDung !== null) && (
            <Stack
              direction="row"
              spacing={2}
              justifyContent="center"
            >
              {soCauDung !== null && (
                <Typography
                  sx={{
                    fontSize: 13,
                    color: "#16a34a",
                    fontWeight: 600,
                  }}
                >
                  Số câu đúng: {soCauDung}
                </Typography>
              )}

              {soCau !== null && (
                <Typography
                  sx={{
                    fontSize: 13,
                    color: "#64748b",
                    fontWeight: 600,
                  }}
                >
                  Tổng số câu: {soCau}
                </Typography>
              )}
            </Stack>
          )}

          {/* TRẠNG THÁI */}
          {status && (
            <Typography
              sx={{
                fontSize: 14,
                fontWeight: 700,
                color: "#16a34a",
              }}
            >
              {status}
            </Typography>
          )}
        </Stack>
      </DialogContent>

      {/* ACTION - XÓA KẾT QUẢ */}
      {showDeleteButton && (
        <Box
          sx={{
            pb: 3,
            display: "flex",
            justifyContent: "center",
          }}
        >
          <Box
            onClick={handleDelete}
            sx={{
              px: 3,
              py: 1,
              borderRadius: "12px",
              background: "#ef4444",
              color: "#fff",
              fontSize: 13,
              cursor: "pointer",
              fontWeight: 700,
              "&:hover": {
                opacity: 0.9,
              },
            }}
          >
            XÓA KẾT QUẢ
          </Box>
        </Box>
      )}
    </Dialog>
  );
};

export default StatusResultDialogGV;
