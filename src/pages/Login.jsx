
import React, { useState } from "react";

import {
  Box,
  Typography,
  TextField,
  Button,
  Stack,
  Card,
  IconButton,
  Snackbar,
  Alert,
} from "@mui/material";

import CloseIcon from "@mui/icons-material/Close";

import { useNavigate } from "react-router-dom";

import {
  collection,
  query,
  where,
  getDocs,
  doc,
  getDoc,
} from "firebase/firestore";

import { db } from "../firebase";

export default function Login({ onLogin }) {
  const [password, setPassword] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "info",
  });

  const navigate = useNavigate();

  // =====================================================
  // ĐĂNG NHẬP BẰNG MÃ CONFIG
  // =====================================================

  const handleLogin = async () => {
    if (loggingIn) return;

    const loginCode = String(password || "")
      .trim()
      .toUpperCase();

    if (!loginCode) {
      setSnackbar({
        open: true,
        message: "Vui lòng nhập mã đăng nhập!",
        severity: "warning",
      });
      return;
    }

    if (loginCode.length !== 3) {
      setSnackbar({
        open: true,
        message: "Mã đăng nhập phải gồm 3 chữ cái!",
        severity: "warning",
      });
      return;
    }

    setLoggingIn(true);

    try {
      // 1. Tìm mã đăng nhập
      const configQuery = query(
        collection(db, "CONFIG"),
        where("code", "==", loginCode)
      );

      const configSnapshot = await getDocs(configQuery);

      if (configSnapshot.empty) {
        setSnackbar({
          open: true,
          message: "Mã đăng nhập không chính xác!",
          severity: "error",
        });
        return;
      }

      // 2. Lấy tài khoản
      const configData = configSnapshot.docs[0].data();

      const accountUsername = String(
        configData?.username || ""
      ).trim().toLowerCase();

      if (!accountUsername) {
        setSnackbar({
          open: true,
          message: "Mã đăng nhập chưa được cấu hình tài khoản!",
          severity: "error",
        });
        return;
      }

      // 3. Đọc cấu hình tài khoản
      const accountConfigRef = doc(
        db,
        "USERS",
        accountUsername,
        "CONFIG",
        "config"
      );

      const accountConfigSnap = await getDoc(accountConfigRef);

      const accountConfig = accountConfigSnap.exists()
        ? accountConfigSnap.data()
        : {};

      // 4. Tạo thông tin tài khoản
      const profile = {
        username: accountUsername,
        hoVaTen: configData?.hoVaTen || accountUsername,
      };

      if (typeof onLogin !== "function") {
        throw new Error(
          "Không tìm thấy hàm xử lý đăng nhập từ App.js!"
        );
      }

      // 5. Hoàn tất đăng nhập và chuyển trang theo cấu hình
      await onLogin(
        profile,
        accountConfig?.choNhapTenHocSinh === true
      );

    } catch (error) {
      console.error("Lỗi đăng nhập:", error);

      setSnackbar({
        open: true,
        message: "Lỗi khi đăng nhập. Vui lòng thử lại!",
        severity: "error",
      });
    } finally {
      setLoggingIn(false);
    }
  };



  // =====================================================
  // GIAO DIỆN
  // =====================================================

return (
  <Box
    sx={{
      minHeight: "calc(100dvh - 64px)",
      boxSizing: "border-box",
      background: "#f1f5f9",
      py: { xs: 2, sm: 2.5 },
      px: 2,
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      fontFamily: '"Roboto","Inter","Arial",sans-serif',
    }}
  >
    <Box sx={{ width: "100%", maxWidth: 420 }}>
      <Card
        elevation={0}
        sx={{
          borderRadius: "14px",
          overflow: "hidden",
          background: "#f8fafc",
          border: "1px solid #e2e8f0",
          boxShadow: "0 10px 35px rgba(0,0,0,0.12)",
          position: "relative",
        }}
      >
        {/* HEADER */}
        <Box
          sx={{
            px: 2.5,
            py: 1,
            background: "#1976d2",
            color: "#fff",
          }}
        >
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
          >
            <Typography
              sx={{
                fontSize: 16,
                fontWeight: 700,
              }}
            >
              Xác nhận mã truy cập
            </Typography>

            <IconButton
              size="small"
              onClick={() => navigate("/hocsinh")}
              sx={{
                color: "#fff",
                bgcolor: "rgba(255,255,255,0.12)",
                "&:hover": {
                  bgcolor: "rgba(255,255,255,0.22)",
                },
              }}
            >
              <CloseIcon />
            </IconButton>
          </Stack>
        </Box>

        {/* CONTENT */}
        <Box sx={{ px: 3, py: { xs: 2.5, sm: 3 } }}>
          <Stack spacing={2} alignItems="center">

            {/* ICON */}
            <Box
              sx={{
                width: 68,
                height: 68,
                borderRadius: "50%",
                bgcolor: "#e3f2fd",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 32,
                border: "4px solid #fff",
                boxShadow: "0 4px 15px rgba(25,118,210,0.15)",
              }}
            >
              🔐
            </Box>

            {/* TITLE */}
            <Box textAlign="center">
              <Typography
                sx={{
                  fontSize: 22,
                  fontWeight: 700,
                  color: "#1e293b",
                }}
              >
                Chào mừng em!
              </Typography>

              <Typography
                sx={{
                  fontSize: 13,
                  color: "#64748b",
                  mt: 0.5,
                  lineHeight: 1.5,
                }}
              >
                Nhập mã truy cập do giáo viên cung cấp để tiếp tục.
              </Typography>
            </Box>

            {/* HƯỚNG DẪN */}
            <Box
              sx={{
                width: "100%",
                p: 1.3,
                borderRadius: 2,
                bgcolor: "#eaf4ff",
                border: "1px solid #bfdbfe",
              }}
            >
              <Stack
                direction="row"
                spacing={1.2}
                alignItems="flex-start"
              >
                <Box sx={{ fontSize: 18, lineHeight: 1.3 }}>
                  💡
                </Box>

                <Box>
                  <Typography
                    sx={{
                      fontSize: 12,
                      fontWeight: 700,
                      color: "#1e40af",
                      mb: 0.3,
                    }}
                  >
                    Hướng dẫn
                  </Typography>

                  <Typography
                    sx={{
                      fontSize: 11.5,
                      color: "#475569",
                      lineHeight: 1.5,
                    }}
                  >
                    Mã gồm 3 chữ cái in hoa. Nhập chính xác mã để
                    chuyển đến bước chọn lớp và tên học sinh.
                  </Typography>
                </Box>
              </Stack>
            </Box>

            {/* MÃ TRUY CẬP */}
            <Box sx={{ width: "100%" }}>
              <TextField
                label="Mã truy cập"
                type="text"
                value={password}
                onChange={(e) =>
                  setPassword(
                    e.target.value
                      .toUpperCase()
                      .replace(/[^A-Z]/g, "")
                      .slice(0, 3)
                  )
                }
                fullWidth
                size="small"
                autoComplete="off"
                inputProps={{
                  maxLength: 3,
                  style: {
                    textAlign: "center",
                    fontWeight: 700,
                    fontSize: 19,
                    letterSpacing: 8,
                  },
                }}
                onKeyDown={(e) =>
                  e.key === "Enter" && handleLogin()
                }
                sx={{
                  "& .MuiOutlinedInput-root": {
                    bgcolor: "#fff",
                    borderRadius: "5px",
                    "& fieldset": {
                      borderColor: "#dbe2ea",
                    },
                    "&.Mui-focused fieldset": {
                      borderColor: "#1976d2",
                      borderWidth: 2,
                    },
                  },
                }}
              />
            </Box>

            {/* BUTTON */}
            <Button
              variant="contained"
              fullWidth
              onClick={handleLogin}
              disabled={loggingIn}
              sx={{
                textTransform: "none",
                borderRadius: "10px",
                py: 1,
                fontWeight: 700,
                fontSize: 14,
                boxShadow: "none",
                "&:hover": {
                  boxShadow: "none",
                },
              }}
            >
              {loggingIn ? "Đang xác nhận..." : "TIẾP TỤC"}
            </Button>

            {/* GHI CHÚ */}
            <Typography
              sx={{
                fontSize: 11,
                color: "#94a3b8",
                textAlign: "center",
                lineHeight: 1.5,
              }}
            >
              🔒 Mã truy cập giúp xác nhận em được phép tham gia bài học.
            </Typography>

          </Stack>
        </Box>
      </Card>
    </Box>

    {/* SNACKBAR */}
    <Snackbar
      open={snackbar.open}
      autoHideDuration={4000}
      onClose={() =>
        setSnackbar((s) => ({
          ...s,
          open: false,
        }))
      }
      anchorOrigin={{
        vertical: "bottom",
        horizontal: "right",
      }}
    >
      <Alert
        severity={snackbar.severity}
        variant="filled"
        onClose={() =>
          setSnackbar((s) => ({
            ...s,
            open: false,
          }))
        }
      >
        {snackbar.message}
      </Alert>
    </Snackbar>
  </Box>
);
}
