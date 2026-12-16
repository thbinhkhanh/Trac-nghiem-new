
import React, { useContext } from "react";

import {
  Box,
  Stack,
  Paper,
  Typography,
  Chip,
} from "@mui/material";

import { ConfigContext } from "../context/ConfigContext";

/* =====================================================
   BẢNG XẾP HẠNG VÀ KẾT QUẢ ĐÁNH GIÁ
   THEO TÀI KHOẢN ĐĂNG NHẬP
===================================================== */

export default function BangXepHang({
  config,
  students = [],
  studentStatus = {},
  rankedStudents = [],
  saveRecentStudent,
  setStudentForDanhGia,
  setStudentForTracNghiem,
}) {
  const { username } = useContext(ConfigContext);

  const loaiKiemTra = String(config?.loaiKiemTra || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

  const isKiemTraDinhKi = [
    "ktdk",
    "kiemtra",
    "kiemtradinhki",
    "kiemtradinhky",
  ].includes(loaiKiemTra);

  const isDauTruong = [
    "dautruong",
    "dautruongtrithuc",
    "knowledgearena",
  ].includes(loaiKiemTra);

  const isBanDo = [
    "bando",
    "bandokhobau",
    "treasuremap",
  ].includes(loaiKiemTra);

  // Chưa đăng nhập thì không hiển thị dữ liệu
  if (!username) return null;

  return (
    <Box
      sx={{
        width: "100%",
        maxWidth: 700,
        mx: "auto",
      }}
    >
      <Box
        sx={{
          width: "100%",
          maxWidth: 700,
          mx: "auto",
          mb: 2,
        }}
      >
        {/* ================= TIÊU ĐỀ ================= */}

        <Box
          sx={{
            textAlign: "center",
            mb: 2.5,
          }}
        >
          <Typography
            sx={{
              fontSize: {
                xs: "1.5rem",
                sm: "1.9rem",
              },
              fontWeight: 900,
              color: "#0f172a",
              letterSpacing: 0.3,
            }}
          >
            {config?.loaiKiemTra === "danhgia"
              ? "KẾT QUẢ ĐÁNH GIÁ"
              : "🏆 BẢNG XẾP HẠNG"}
          </Typography>

          <Typography
            sx={{
              mt: 0.4,
              fontSize: 13,
              color: "#64748b",
              fontWeight: 600,
            }}
          >
              {/* Danh sách kết quả của toàn bộ học sinh */}
          </Typography>
        </Box>

        {/* =====================================================
            KẾT QUẢ ĐÁNH GIÁ
        ===================================================== */}

        {config?.loaiKiemTra === "danhgia" ? (
          <Stack spacing={1.4}>
            {[...students]
              .filter((student) =>
                studentStatus[student.maDinhDanh]
              )
              .sort((a, b) => {
                const order = {
                  "Hoàn thành tốt": 1,
                  "Hoàn thành": 2,
                  "Chưa hoàn thành": 3,
                };

                const statusA =
                  studentStatus[a.maDinhDanh] || "";

                const statusB =
                  studentStatus[b.maDinhDanh] || "";

                return (
                  (order[statusA] || 99) -
                  (order[statusB] || 99)
                );
              })
              .map((student, index) => (
                <Paper
                  key={student.maDinhDanh}
                  elevation={0}
                  onClick={() => {
                    saveRecentStudent?.(student);
                    setStudentForDanhGia?.(student);
                  }}
                  sx={{
                    p: 2,
                    borderRadius: 2,
                    border: "1px solid #e2e8f0",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 1,

                    "&:hover": {
                      bgcolor: "#f1f5f9",
                    },
                  }}
                >
                  <Typography
                    sx={{
                      fontWeight: 700,
                      overflowWrap: "anywhere",
                    }}
                  >
                    {index + 1}. {student.hoVaTen}
                  </Typography>

                  <Chip
                    label={studentStatus[student.maDinhDanh]}
                    size="small"
                    color={
                      studentStatus[student.maDinhDanh] ===
                      "Hoàn thành tốt"
                        ? "success"
                        : studentStatus[student.maDinhDanh] ===
                          "Hoàn thành"
                        ? "primary"
                        : "warning"
                    }
                  />
                </Paper>
              ))}
          </Stack>
        ) : rankedStudents.length === 0 ? (
          /* =====================================================
             CHƯA CÓ HỌC SINH HOÀN THÀNH
          ===================================================== */

          <Paper
            elevation={0}
            sx={{
              p: 3,
              textAlign: "center",
              borderRadius: 3,
              border: "1px solid #e2e8f0",
              background:
                "linear-gradient(135deg,#f8fafc,#ffffff)",
              color: "#64748b",
            }}
          >
            <Typography
              sx={{
                fontWeight: 600,
                fontSize: 15,
              }}
            >
              Chưa có học sinh hoàn thành bài.
            </Typography>
          </Paper>
        ) : (
          /* =====================================================
             BẢNG XẾP HẠNG
          ===================================================== */

          <Stack spacing={1.4}>
            {rankedStudents.map((student) => {
              const isTop1 = student.rank === 1;
              const isTop2 = student.rank === 2;
              const isTop3 = student.rank === 3;
              const isTop = student.rank <= 3;

              return (
                <Paper
                  key={student.maDinhDanh}
                  elevation={0}
                  onClick={() => {
                    saveRecentStudent?.(student);
                    setStudentForTracNghiem?.(student);
                  }}
                  sx={{
                    position: "relative",
                    display: "grid",

                    // Hạng | Tên | Điểm + Thời gian
                    gridTemplateColumns: {
                      xs: "52px minmax(0,1fr) auto",
                      sm: "72px minmax(0,1fr) 175px",
                    },

                    alignItems: "center",

                    minHeight: {
                      xs: isTop1 ? 76 : 68,
                      sm: isTop1 ? 86 : 70,
                    },

                    px: {
                      xs: 1.2,
                      sm: 2,
                    },

                    borderRadius: {
                      xs: 2.5,
                      sm: 3,
                    },

                    cursor: "pointer",
                    overflow: "hidden",

                    background: isTop1
                      ? "linear-gradient(135deg,#fffdf0,#fff8d8)"
                      : isTop2
                      ? "linear-gradient(135deg,#ffffff,#f5f7fa)"
                      : isTop3
                      ? "linear-gradient(135deg,#fffaf5,#fff1e6)"
                      : "#ffffff",

                    border: isTop1
                      ? "2px solid #f5c542"
                      : isTop2
                      ? "1px solid #cbd5e1"
                      : isTop3
                      ? "1px solid #e5b58c"
                      : "1px solid #e2e8f0",

                    boxShadow: isTop1
                      ? "0 8px 25px rgba(234,179,8,.18)"
                      : isTop
                      ? "0 5px 18px rgba(15,23,42,.07)"
                      : "0 3px 12px rgba(15,23,42,.04)",

                    transition:
                      "transform .2s ease, box-shadow .2s ease",

                    "&:hover": {
                      transform: "translateY(-2px)",
                      boxShadow:
                        "0 10px 25px rgba(37,99,235,.14)",
                    },

                    "&::before": {
                      content: '""',
                      position: "absolute",
                      left: 0,
                      top: 0,
                      bottom: 0,
                      width: isTop1 ? 6 : 4,

                      background: isTop1
                        ? "linear-gradient(180deg,#facc15,#f59e0b)"
                        : isTop2
                        ? "#94a3b8"
                        : isTop3
                        ? "#d97706"
                        : "#dbeafe",
                    },
                  }}
                >
                  {/* ================= HẠNG ================= */}

                  <Box
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      position: "relative",
                      zIndex: 1,
                    }}
                  >
                    {isTop ? (
                      <Box
                        sx={{
                          width: {
                            xs: 40,
                            sm: isTop1 ? 52 : 46,
                          },

                          height: {
                            xs: 40,
                            sm: isTop1 ? 52 : 46,
                          },

                          borderRadius: "50%",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",

                          background: isTop1
                            ? "linear-gradient(135deg,#facc15,#f59e0b)"
                            : isTop2
                            ? "linear-gradient(135deg,#e2e8f0,#94a3b8)"
                            : "linear-gradient(135deg,#fdba74,#d97706)",

                          boxShadow: isTop1
                            ? "0 5px 15px rgba(245,158,11,.3)"
                            : "0 3px 10px rgba(100,116,139,.2)",

                          fontSize: {
                            xs: "1.3rem",
                            sm: isTop1 ? "1.6rem" : "1.4rem",
                          },
                        }}
                      >
                        {isTop1
                          ? "🥇"
                          : isTop2
                          ? "🥈"
                          : "🥉"}
                      </Box>
                    ) : (
                      <Typography
                        sx={{
                          fontSize: {
                            xs: "1rem",
                            sm: "1.15rem",
                          },
                          fontWeight: 900,
                          color: "#64748b",
                        }}
                      >
                        #{student.rank}
                      </Typography>
                    )}
                  </Box>

                  {/* ================= TÊN ================= */}

                  <Box
                    sx={{
                      minWidth: 0,
                      pl: {
                        xs: 0.5,
                        sm: 1,
                      },
                    }}
                  >
                    <Typography
                      sx={{
                        fontSize: {
                          xs: isTop1 ? "1rem" : "0.95rem",
                          sm: isTop1 ? "1.2rem" : "1.05rem",
                        },

                        fontWeight: isTop1 ? 900 : 750,
                        color: "#0f172a",

                        whiteSpace: "normal",
                        overflowWrap: "anywhere",
                        wordBreak: "break-word",
                        lineHeight: 1.35,
                      }}
                    >
                      {student.hoVaTen}
                    </Typography>

                    <Typography
                      sx={{
                        mt: 0.3,
                        fontSize: {
                          xs: 11,
                          sm: 12,
                        },
                        color: "#64748b",
                        fontWeight: 600,
                      }}
                    >
                      Hạng {student.rank}
                    </Typography>
                  </Box>

                  {/* ================= ĐIỂM + THỜI GIAN ================= */}

                  <Box
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "flex-end",
                      gap: {
                        xs: 0.8,
                        sm: 1.2,
                      },
                      pr: {
                        xs: 0.3,
                        sm: 0.5,
                      },
                    }}
                  >
                    {/* ĐIỂM */}

                    <Box
                      sx={{
                        minWidth: {
                          xs: 48,
                          sm: 65,
                        },
                        textAlign: "center",
                        px: {
                          xs: 0.6,
                          sm: 1,
                        },
                        py: {
                          xs: 0.5,
                          sm: 0.7,
                        },
                        borderRadius: 2,
                        background: isTop1
                          ? "#fff3b0"
                          : "#eff6ff",
                      }}
                    >
                      <Typography
                        sx={{
                          fontSize: {
                            xs: "1.05rem",
                            sm: "1.25rem",
                          },
                          lineHeight: 1,
                          fontWeight: 900,
                          color: "#1976d2",
                        }}
                      >
                        {student.score !== null &&
                        student.score !== undefined &&
                        student.score !== "" &&
                        Number.isFinite(Number(student.score))
                          ? Number(student.score)
                          : "-"}
                      </Typography>

                      <Typography
                        sx={{
                          mt: 0.3,
                          fontSize: 9,
                          fontWeight: 700,
                          color: "#64748b",
                          textTransform: "uppercase",
                        }}
                      >
                        điểm
                      </Typography>
                    </Box>

                    {/* THỜI GIAN */}

                    <Box
                      sx={{
                        minWidth: {
                          xs: 50,
                          sm: 70,
                        },
                        textAlign: "center",
                        px: {
                          xs: 0.5,
                          sm: 0.8,
                        },
                        py: {
                          xs: 0.5,
                          sm: 0.7,
                        },
                        borderRadius: 2,
                        background: "#f8fafc",
                        border: "1px solid #e2e8f0",
                      }}
                    >
                      <Typography
                        sx={{
                          fontSize: {
                            xs: "0.85rem",
                            sm: "1rem",
                          },
                          lineHeight: 1,
                          fontWeight: 800,
                          color: "#475569",
                        }}
                      >
                        {student.thoiGianLamBai != null
                          ? `${student.thoiGianLamBai}s`
                          : "-"}
                      </Typography>

                      <Typography
                        sx={{
                          mt: 0.3,
                          fontSize: 9,
                          fontWeight: 700,
                          color: "#94a3b8",
                          textTransform: "uppercase",
                        }}
                      >
                        thời gian
                      </Typography>
                    </Box>
                  </Box>
                </Paper>
              );
            })}
          </Stack>
        )}
      </Box>
    </Box>
  );
}
