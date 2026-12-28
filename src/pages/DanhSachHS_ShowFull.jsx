
import React, { useContext, useMemo } from "react";

import {
  Box,
  Grid,
  Paper,
  Typography,
  Chip,
} from "@mui/material";

import { ConfigContext } from "../context/ConfigContext";

/* =====================================================
   DANH SÁCH HỌC SINH - HIỂN THỊ 5 CỘT
   DỮ LIỆU THEO TÀI KHOẢN ĐĂNG NHẬP
===================================================== */

export default function DanhSachHS_ShowFull({
  students = [],
  config,
  studentScores = {},
  studentStatus = {},
  getMode,
  saveRecentStudent,
  setStudentForTracNghiem,
  setStudentForDanhGia,
  convertPercentToScore,
}) {
  const { username } = useContext(ConfigContext);

  // =====================================================
  // DANH SÁCH HỌC SINH THEO TÀI KHOẢN
  // =====================================================

  const accountStudents = useMemo(() => {
    if (!username || !Array.isArray(students)) {
      return [];
    }

    return students;
  }, [username, students]);

  // =====================================================
  // CHIA HỌC SINH THÀNH 5 CỘT
  // =====================================================

  const rows = Math.ceil(accountStudents.length / 5);

  // =====================================================
  // CHUYỂN TRẠNG THÁI THÀNH CHIP
  // =====================================================

  const getStatusChip = (status) => {
    const value = String(status || "").trim();

    return {
      "Hoàn thành tốt": {
        label: "T",
        color: "primary",
      },
      "Hoàn thành": {
        label: "H",
        color: "secondary",
      },
      "Chưa hoàn thành": {
        label: "C",
        color: "warning",
      },
    }[value] || null;
  };

  // =====================================================
  // CHUYỂN ĐIỂM THÀNH CHIP
  // =====================================================

  const getScoreChip = (diem, color = "primary") => {
    if (
      diem === null ||
      diem === undefined ||
      diem === "" ||
      Number.isNaN(Number(diem))
    ) {
      return null;
    }

    return {
      label: String(diem),
      color,
    };
  };

  return (
    <Grid container spacing={2} justifyContent="center">
      {Array.from({ length: 5 }).map((_, colIdx) => {
        const col = accountStudents.slice(
          colIdx * rows,
          (colIdx + 1) * rows
        );

        return (
          <Grid item key={colIdx}>
            <Box
              sx={{
                display: "flex",
                flexDirection: "column",
                gap: 2,
              }}
            >
              {col.map((student) => {
                const isGhiChuDacBiet = [
                  "khuyết tật",
                  "chuyển trường",
                  "bỏ học",
                ].includes(
                  String(student.ghiChu || "")
                    .trim()
                    .toLowerCase()
                );

                const mode = getMode(config);

                const score =
                  studentScores[String(student.maDinhDanh)] || {};

                let chipProps = null;

                // =====================================================
                // KIỂM TRA ĐỊNH KỲ
                // BẢNG XẾP HẠNG DÙNG score.lyThuyet
                // =====================================================

                if (mode === "ktdk") {
                  const diem = score.lyThuyet;
                  const phanTram = score.lyThuyetPhanTram;

                  if (
                    diem !== null &&
                    diem !== undefined &&
                    !Number.isNaN(Number(diem))
                  ) {
                    let color = "warning";

                    if (Number(phanTram) >= 85) {
                      color = "primary";
                    } else if (Number(phanTram) >= 50) {
                      color = "secondary";
                    }

                    chipProps = getScoreChip(diem, color);
                  }
                }

                // =====================================================
                // PHIẾU HỌC TẬP
                // BẢNG XẾP HẠNG DÙNG score.TN_diem
                // =====================================================

                else if (mode === "pht") {
                  const diem = score.TN_diem;

                  if (
                    diem !== null &&
                    diem !== undefined &&
                    !Number.isNaN(Number(diem))
                  ) {
                    const value = Number(diem);

                    chipProps = {
                      label:
                        typeof convertPercentToScore === "function"
                          ? convertPercentToScore(value)
                          : String(diem),
                      color:
                        value >= 80
                          ? "primary"
                          : value >= 50
                          ? "secondary"
                          : "warning",
                    };
                  }
                }

                // =====================================================
                // KIỂM TRA BÀI CŨ
                // BẢNG XẾP HẠNG DÙNG score.TN_diem
                // =====================================================

                else if (mode === "kiemtrabaicu") {
                  const diem = score.TN_diem;

                  if (
                    diem !== null &&
                    diem !== undefined &&
                    !Number.isNaN(Number(diem))
                  ) {
                    const value = Number(diem);

                    chipProps = {
                      label:
                        typeof convertPercentToScore === "function"
                          ? convertPercentToScore(value)
                          : String(diem),
                      color:
                        value >= 80
                          ? "primary"
                          : value >= 50
                          ? "secondary"
                          : "warning",
                    };
                  }
                }

                // =====================================================
                // BÀI TẬP TUẦN
                // =====================================================

                else if (mode === "btt") {
                  chipProps =
                    getScoreChip(score.TN_diem) ||
                    getStatusChip(score.TN_status);
                }

                // =====================================================
                // TỰ ĐÁNH GIÁ / ĐÁNH GIÁ THƯỜNG XUYÊN
                // =====================================================

                else if (mode === "tudanhgia") {
                  const status =
                    studentStatus[String(student.maDinhDanh)] ||
                    score.status ||
                    score.TN_status ||
                    "";

                  chipProps = getStatusChip(status);
                }

                // =====================================================
                // ĐẤU TRƯỜNG TRI THỨC
                // BẢNG XẾP HẠNG DÙNG score.DT_diem
                // KHÔNG DÙNG DT_diemThang10
                // =====================================================

                else if (mode === "dau_truong") {
                  chipProps = getScoreChip(score.DT_diem);
                }

                // =====================================================
                // BẢN ĐỒ KHO BÁU
                // BẢNG XẾP HẠNG DÙNG BDKB_diemThang10
                // =====================================================

                else if (mode === "ban_do") {
                  chipProps = getScoreChip(
                    score.BDKB_diemThang10
                  );
                }

                // =====================================================
                // ÔN TẬP
                // BẢNG XẾP HẠNG DÙNG score.TN_diem
                // =====================================================

                else if (mode === "ontap") {
                  chipProps =
                    getScoreChip(score.diem) ||
                    getScoreChip(score.TN_diem) ||
                    getStatusChip(score.status) ||
                    getStatusChip(score.TN_status);
                }

                return (
                  <Paper
                    key={student.maDinhDanh}
                    elevation={3}
                    onClick={() => {
                      if (!username) return;

                      saveRecentStudent(student);

                      if (
                        mode === "ktdk" ||
                        mode === "btt" ||
                        mode === "pht" ||
                        mode === "kiemtrabaicu" ||
                        mode === "ontap" ||
                        mode === "dau_truong" ||
                        mode === "ban_do"
                      ) {
                        setStudentForTracNghiem(student);
                      } else {
                        setStudentForDanhGia(student);
                      }
                    }}
                    sx={{
                      minWidth: 120,
                      width: {
                        xs: "75vw",
                        sm: "auto",
                      },
                      p: 2,
                      borderRadius: 2,
                      cursor: "pointer",
                      textAlign: "left",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      bgcolor: isGhiChuDacBiet
                        ? "#f3f3f3"
                        : "#ffffff",
                      transition: "0.2s",
                      boxShadow: 1,

                      "&:hover": {
                        transform: "scale(1.03)",
                        boxShadow: 4,
                        bgcolor: isGhiChuDacBiet
                          ? "#d6d6d6"
                          : "#f5f5f5",
                      },
                    }}
                  >
                    {/* TÊN HỌC SINH */}

                    <Typography
                      variant="subtitle2"
                      fontWeight="medium"
                      noWrap
                      sx={{
                        color: isGhiChuDacBiet
                          ? "red"
                          : "inherit",
                      }}
                    >
                      {student.stt}. {student.hoVaTen}
                    </Typography>

                    {/* CHIP ĐIỂM / TRẠNG THÁI */}

                    {chipProps && (
                      <Chip
                        key={`chip-${student.maDinhDanh}-${mode}`}
                        label={chipProps.label}
                        color={chipProps.color}
                        size="small"
                        sx={{
                          fontWeight: "bold",
                          borderRadius: "50%",
                          width: 28,
                          height: 28,
                          minWidth: 0,
                          flexShrink: 0,
                        }}
                      />
                    )}
                  </Paper>
                );
              })}
            </Box>
          </Grid>
        );
      })}
    </Grid>
  );
}
