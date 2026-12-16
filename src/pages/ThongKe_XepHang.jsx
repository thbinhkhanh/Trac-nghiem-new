
import React from "react";

import {
  Box,
  Paper,
  Typography,
} from "@mui/material";

/* =====================================================
   THỐNG KÊ KẾT QUẢ KAHOOT
===================================================== */

export default function ThongKe_XepHang({
  config,
  students = [],
  studentStatus = {},
  studentScores = {},
}) {
  // Nhận diện chế độ đánh giá tuần
  const isDanhGiaTuan =
    config?.loaiKiemTra === "danhgia" ||
    config?.danhGiaTuan === true;

  // Học sinh có kết quả
  const studentsWithScore = students
    .map((student) => ({
      ...student,
      score: isDanhGiaTuan
        ? String(
            studentStatus[student.maDinhDanh] || ""
          ).trim()
        : studentScores[student.maDinhDanh]?.TN_diem ?? null,
    }))
    .filter((student) =>
      isDanhGiaTuan
        ? [
            "Hoàn thành tốt",
            "Hoàn thành",
            "Chưa hoàn thành",
          ].includes(student.score)
        : student.score !== null &&
          student.score !== undefined &&
          !Number.isNaN(Number(student.score))
    );

  const total = studentsWithScore.length;

  const totCount = studentsWithScore.filter((s) =>
    isDanhGiaTuan
      ? s.score === "Hoàn thành tốt"
      : Number(s.score) >= 80 &&
        Number(s.score) <= 100
  ).length;

  const datCount = studentsWithScore.filter((s) =>
    isDanhGiaTuan
      ? s.score === "Hoàn thành"
      : Number(s.score) >= 50 &&
        Number(s.score) < 80
  ).length;

  const chuaDatCount = studentsWithScore.filter((s) =>
    isDanhGiaTuan
      ? s.score === "Chưa hoàn thành"
      : Number(s.score) < 50
  ).length;

  const getPercent = (count) =>
    total > 0
      ? Math.round((count / total) * 100)
      : 0;

  const statistics = [
    {
      label: isDanhGiaTuan ? "Hoàn thành tốt" : "Tốt",
      range: isDanhGiaTuan ? "" : "8 – 10",
      count: totCount,
      percent: getPercent(totCount),
      background:
        "linear-gradient(90deg,#16a34a,#4ade80)",
      text: "#15803d",
    },
    {
      label: isDanhGiaTuan ? "Hoàn thành" : "Đạt",
      range: isDanhGiaTuan ? "" : "5 – <8",
      count: datCount,
      percent: getPercent(datCount),
      background:
        "linear-gradient(90deg,#2563eb,#60a5fa)",
      text: "#1d4ed8",
    },
    {
      label: isDanhGiaTuan
        ? "Chưa hoàn thành"
        : "Chưa đạt",
      range: isDanhGiaTuan ? "" : "<5",
      count: chuaDatCount,
      percent: getPercent(chuaDatCount),
      background:
        "linear-gradient(90deg,#dc2626,#f87171)",
      text: "#b91c1c",
    },
  ];

  if (total === 0) return null;

  return (
    <Box
      sx={{
        width: "100%",
        mx: "auto",
        mb: 2,
      }}
    >
      <Paper
        elevation={0}
        sx={{
          p: {
            xs: 2,
            sm: 3,
          },
          width: "100%",
          maxWidth: 300,
          mx: "auto",
          borderRadius: 3,
          border: "1px solid #e2e8f0",
          background:
            "linear-gradient(135deg,#f8fafc,#ffffff)",
        }}
      >
        {/* TIÊU ĐỀ */}
        <Typography
          sx={{
            textAlign: "center",
            fontSize: {
              xs: 16,
              sm: 18,
            },
            fontWeight: 900,
            color: "#1976d2",
            mb: 1,
          }}
        >
          THỐNG KÊ
        </Typography>

        {/* TỔNG SỐ */}
        <Typography
          sx={{
            textAlign: "center",
            fontSize: 13,
            fontWeight: 700,
            color: "#64748b",
            mb: 0,
          }}
        >
          Tổng số học sinh: {total}
        </Typography>

        {/* BIỂU ĐỒ */}
        <Box
          sx={{
            height: {
              xs: 190,
              sm: 220,
            },
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "center",
            gap: {
              xs: 2,
              sm: 5,
            },
            borderBottom: "2px solid #cbd5e1",
            px: {
              xs: 1,
              sm: 3,
            },
          }}
        >
          {statistics.map((item) => (
            <Box
              key={item.label}
              sx={{
                height: "100%",
                display: "flex",
                flexDirection: "column",
                justifyContent: "flex-end",
                alignItems: "center",
                minWidth: {
                  xs: 65,
                  sm: 85,
                },
              }}
            >
              {/* SỐ LƯỢNG + TỶ LỆ */}
              <Box
                sx={{
                  textAlign: "center",
                  mb: 0.8,
                }}
              >
                <Typography
                  sx={{
                    fontSize: {
                      xs: 18,
                      sm: 21,
                    },
                    lineHeight: 1,
                    fontWeight: 900,
                    color: item.text,
                  }}
                >
                  {item.count}
                </Typography>

                <Typography
                  sx={{
                    mt: 0.4,
                    fontSize: {
                      xs: 12,
                      sm: 13,
                    },
                    lineHeight: 1,
                    fontWeight: 800,
                    color: item.text,
                  }}
                >
                  {item.percent}%
                </Typography>
              </Box>

              {/* CỘT */}
              <Box
                sx={{
                  width: {
                    xs: 32,
                    sm: 45,
                  },
                  height: `${Math.max(
                    item.percent * 1.7,
                    item.count > 0 ? 15 : 0
                  )}px`,
                  maxHeight: 200,
                  minHeight:
                    item.count > 0 ? 15 : 0,
                  borderRadius: "10px 10px 0 0",
                  background: item.background,
                  transition: "height .5s ease",
                  boxShadow:
                    "0 5px 15px rgba(15,23,42,.12)",
                }}
              />

              {/* NHÃN */}
              <Typography
                sx={{
                  mt: 1,
                  mb: 1,
                  fontSize: {
                    xs: 13,
                    sm: 15,
                  },
                  fontWeight: 900,
                  color: item.text,
                }}
              >
                {/* Giữ nguyên nhãn đang ẩn */}
              </Typography>
            </Box>
          ))}
        </Box>

        {/* CHÚ GIẢI */}
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 1,
            mt: 2,
            flexWrap: "nowrap",
            width: "100%",
          }}
        >
          {statistics.map((item) => (
            <Box
              key={`legend-${item.label}`}
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 0.5,
                minWidth: 0,
                whiteSpace: "nowrap",
              }}
            >
              <Box
                sx={{
                  width: 10,
                  height: 10,
                  flexShrink: 0,
                  borderRadius: "50%",
                  background: item.text,
                }}
              />

              <Typography
                sx={{
                  fontSize: {
                    xs: 9,
                    sm: 10,
                  },
                  fontWeight: 700,
                  color: "#475569",
                  whiteSpace: "nowrap",
                }}
              >
                {item.label}
              </Typography>
            </Box>
          ))}
        </Box>
      </Paper>
    </Box>
  );
}
