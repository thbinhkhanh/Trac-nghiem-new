import React, { useContext, useEffect } from "react";
import { Box, Typography } from "@mui/material";
import { Navigate } from "react-router-dom";

import { ConfigContext } from "../context/ConfigContext";

import SchoolRoundedIcon from "@mui/icons-material/SchoolRounded";
import AnalyticsRoundedIcon from "@mui/icons-material/AnalyticsRounded";
import LeaderboardRoundedIcon from "@mui/icons-material/LeaderboardRounded";
import GroupsRoundedIcon from "@mui/icons-material/GroupsRounded";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import BugReportRoundedIcon from "@mui/icons-material/BugReportRounded";
import LibraryBooksRoundedIcon from "@mui/icons-material/LibraryBooksRounded";
import SettingsRoundedIcon from "@mui/icons-material/SettingsRounded";
import BuildRoundedIcon from "@mui/icons-material/BuildRounded";

/* =====================================================
   DASHBOARD CARD
===================================================== */

function DashboardCard({ item, onClick }) {
  return (
    <Box
      onClick={onClick}
      sx={{
        position: "relative",
        overflow: "hidden",
        bgcolor: "#fff",
        borderRadius: "16px",
        p: {
          xs: 1.25,
          sm: 1.5,
        },
        height: {
          xs: 140,
          sm: 148,
        },
        cursor: "pointer",
        border: "1px solid #e5e7eb",
        transition: "all .25s ease",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",

        "&:hover": {
          transform: "translateY(-4px)",
          boxShadow: "0 12px 28px rgba(0,0,0,0.12)",
          borderColor: item.color,
        },

        "&::before": {
          content: '""',
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: 4,
          background: item.color,
        },
      }}
    >
      <Box
        sx={{
          width: { xs: 40, sm: 44 },
          height: { xs: 40, sm: 44 },
          borderRadius: "14px",
          bgcolor: `${item.color}15`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",

          "& svg": {
            fontSize: {
              xs: 20,
              sm: 24,
            },
          },
        }}
      >
        {item.icon}
      </Box>

      <Box sx={{ flexGrow: 1 }}>
        <Typography
          sx={{
            mt: 1.25,
            fontWeight: 700,
            fontSize: {
              xs: 13.5,
              sm: 14.5,
            },
            color: "#0f172a",
            lineHeight: 1.3,
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
          }}
        >
          {item.label}
        </Typography>

        <Typography
          sx={{
            mt: 0.5,
            fontSize: 12,
            color: "#64748b",
            lineHeight: 1.4,
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
          }}
        >
          {item.description}
        </Typography>
      </Box>

      <Box
        sx={{
          mt: 1,
          display: "flex",
          justifyContent: "flex-end",
        }}
      >
        <Box
          sx={{
            width: 28,
            height: 28,
            borderRadius: "10px",
            bgcolor: "#f1f5f9",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#64748b",
            fontSize: 13,
            transition: ".2s",

            ".dashboard-card:hover &": {
              bgcolor: item.color,
              color: "#fff",
            },
          }}
        >
          →
        </Box>
      </Box>
    </Box>
  );
}

/* =====================================================
   DASHBOARD
   THEO TÀI KHOẢN ĐĂNG NHẬP
===================================================== */

export default function Dashboard({ isLoggedIn }) {
  const { username } = useContext(ConfigContext);
  
  // ================= ĐẶT TÊN TAB TRÌNH DUYỆT =================
  useEffect(() => {
    document.title = "Dashboard";
  }, []);

  // Chưa đăng nhập hoặc chưa có tài khoản
  if (!isLoggedIn || !username) {
    return <Navigate to="/login" replace />;
  }

  // MỞ CHỨC NĂNG TRONG TAB MỚI
  const openPageInNewTab = (path) => {
    window.open(path, "_blank", "noopener,noreferrer");
  };

  const cards = [
    {
      label: "Phòng thi trực tuyến",
      description: "Làm bài kiểm tra và thi trực tuyến",
      path: "/hocsinh",
      icon: <SchoolRoundedIcon sx={{ fontSize: 24, color: "#1976d2" }} />,
      color: "#1976d2",
    },
    {
      label: "Tiến trình kiểm tra",
      description: "Tra cứu kết quả kiểm tra và ôn tập của học sinh theo lớp",
      path: "/giaovien",
      icon: <AnalyticsRoundedIcon sx={{ fontSize: 24, color: "#2e7d32" }} />,
      color: "#2e7d32",
    },
    {
      label: "Kết quả KTĐK",
      description: "Tra cứu và tổng hợp kết quả kiểm tra định kỳ, ôn tập",
      path: "/ketqua",
      icon: <LeaderboardRoundedIcon sx={{ fontSize: 24, color: "#9c27b0" }} />,
      color: "#9c27b0",
    },
    {
      label: "Công cụ hỗ trợ",
      description: "Đồng hồ đếm ngược và bốc thăm chọn học sinh ngẫu nhiên",
      path: "/tools",
      icon: <BuildRoundedIcon sx={{ fontSize: 24, color: "#7b1fa2" }} />,
      color: "#7b1fa2",
    },
    {
      label: "Danh sách HS",
      description: "Thêm, sửa, xóa học sinh và quản lý dữ liệu lớp học",
      path: "/danhsach",
      icon: <GroupsRoundedIcon sx={{ fontSize: 24, color: "#00796b" }} />,
      color: "#00796b",
    },
    {
      label: "Soạn đề",
      description: "Tạo đề thi và quản lý ngân hàng câu hỏi",
      path: "/tracnghiem-gv",
      icon: <AutoAwesomeRoundedIcon sx={{ fontSize: 24, color: "#c2185b" }} />,
      color: "#c2185b",
    },
    /*{
      label: "Test đề",
      description: "Kiểm tra thử đề thi trước khi sử dụng",
      path: "/tracnghiem-test",
      icon: <BugReportRoundedIcon sx={{ fontSize: 24, color: "#6a1b9a" }} />,
      color: "#6a1b9a",
    },*/
    {
      label: "Đề thi",
      description: "Chọn đề thi và đề ôn tập từ ngân hàng đề",
      path: "/de-thi",
      icon: <LibraryBooksRoundedIcon sx={{ fontSize: 24, color: "#ef6c00" }} />,
      color: "#ef6c00",
    },
    {
      label: "Cài đặt hệ thống",
      description: "Quản trị và cấu hình hệ thống",
      path: "/quan-tri",
      icon: <SettingsRoundedIcon sx={{ fontSize: 24, color: "#455a64" }} />,
      color: "#455a64",
    },
  ];

  return (
    <Box
      sx={{
        minHeight: "100vh",
        bgcolor: "#f4f6f8",
        p: { xs: 2, md: 3 },
      }}
    >
      <Box
        sx={{
          maxWidth: 1120,
          mx: "auto",
        }}
      >
        {/* TITLE */}

        <Typography
          variant="h6"
          fontWeight={700}
          mb={3}
          sx={{
            color: "#0f172a",
            fontFamily:
              '"Segoe UI","Arial","Helvetica","Noto Sans","sans-serif"',
          }}
        >
          CHỨC NĂNG CHÍNH
        </Typography>

        {/* GRID */}

        <Box
          sx={{
            display: "grid",
            gap: 1.75,
            gridTemplateColumns: {
              xs: "repeat(2, minmax(0, 1fr))",
              sm: "repeat(3, minmax(0, 1fr))",
              md: "repeat(4, minmax(0, 1fr))",
              lg: "repeat(5, minmax(0, 1fr))",
            },
          }}
        >
          {cards.map((item) => (
            <Box
              key={item.path}
              className="dashboard-card"
            >
              <DashboardCard
                item={item}
                onClick={() => openPageInNewTab(item.path)}
              />
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  );
}