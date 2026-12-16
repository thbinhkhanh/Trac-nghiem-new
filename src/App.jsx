
import React, {
  useContext,
  useEffect,
  useState,
} from "react";

import {
  Routes,
  Route,
  Navigate,
  Link,
  useLocation,
  useNavigate,
} from "react-router-dom";

import {
  AppBar,
  Toolbar,
  Button,
  Box,
  IconButton,
  Menu,
  Snackbar,
  Alert,
} from "@mui/material";

import { doc, setDoc } from "firebase/firestore";
import { db } from "./firebase";

// ================= IMPORT CÁC TRANG =================
import HocSinh from "./pages/HocSinh";
import Login from "./pages/Login";
import HocSinh_NhapTen from "./pages/HocSinh_NhapTen";
import Auth from "./pages/Auth";
import QuanTri from "./pages/QuanTri";
import GiaoVien_Kahoot from "./pages/GiaoVien_Kahoot";
import TongHopKQ from "./pages/TongHopKQ";
import ThongKe from "./pages/ThongKe";
import DanhSachHS from "./pages/DanhSachHS";
import TracNghiem from "./pages/TracNghiem";
import SoanDe from "./pages/SoanDe";
import DeThi from "./pages/DeThi";
import TracNghiemTest from "./pages/TracNghiem_Test";
import TracNghiem_OnTap from "./pages/TracNghiem_OnTap";
import Dashboard from "./pages/Dashboard";
import ChangePasswordDialog from "./dialog/ChangePasswordDialog";

import PhieuHocTap from "./pages/PhieuHocTap";
import TracNghiem_Game from "./pages/TracNghiem_Game";
import TracNghiem_DauTruong from "./pages/TracNghiem_DauTruong";
import Tools from "./pages/Tools";

// ================= IMPORT CONTEXT =================
import { StudentProvider } from "./context/StudentContext";

import {
  ConfigProvider,
  ConfigContext,
} from "./context/ConfigContext";

import { TracNghiemProvider } from "./context/TracNghiemContext";
import { StudentDataProvider } from "./context/StudentDataContext";
import { StudentKTDKProvider } from "./context/StudentKTDKContext";
import { AdminProvider } from "./context/AdminContext";
import { SelectedClassProvider } from "./context/SelectedClassContext";

// ================= IMPORT ICON =================
import LoginIcon from "@mui/icons-material/Login";
import LogoutIcon from "@mui/icons-material/Logout";
import AppsIcon from "@mui/icons-material/Apps";
import PersonIcon from "@mui/icons-material/Person";
import AdminPanelSettingsIcon from "@mui/icons-material/AdminPanelSettings";
import LockResetIcon from "@mui/icons-material/LockReset";

// =====================================================
// APP CONTENT
// =====================================================
function AppContent() {
  const location = useLocation();
  const navigate = useNavigate();

  const { config, setConfig } = useContext(ConfigContext);

  // =====================================================
  // STATE
  // =====================================================
  const [isStudentLoggedIn, setIsStudentLoggedIn] = useState(false);
  const [isTeacherLoggedIn, setIsTeacherLoggedIn] = useState(false);

  // Chỉ tài khoản giáo viên mới được xem là isLoggedIn
  const isLoggedIn = isTeacherLoggedIn;

  const [currentAccount, setCurrentAccount] = useState(null);
  const [loading, setLoading] = useState(true);

  // Xác định trang đích của học sinh
  // Phải đặt sau khai báo currentAccount
  const studentDestination =
    currentAccount?.loginType === "student"
      ? currentAccount?.studentDestination || "/hocsinh"
      : "/hocsinh";

  const [openLogo, setOpenLogo] = useState(false);

  const [openChangePw, setOpenChangePw] = useState(false);
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [pwError, setPwError] = useState("");

  const [anchorEl, setAnchorEl] = useState(null);
  const openMenu = Boolean(anchorEl);

  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "success",
  });

  // =====================================================
  // ĐĂNG NHẬP THÀNH CÔNG
  // =====================================================
  const completeLogin = async (profile, destination, loginType) => {
    if (!profile?.username) {
      setSnackbar({
        open: true,
        message: "Không xác định được tài khoản đăng nhập!",
        severity: "error",
      });
      return;
    }

    try {
      // Lưu loại tài khoản và trang đích
      const accountWithType = {
        ...profile,
        loginType,

        studentDestination:
          loginType === "student"
            ? destination
            : null,
      };

      localStorage.setItem("loggedIn", "true");

      localStorage.setItem(
        "account",
        JSON.stringify(accountWithType)
      );

      setCurrentAccount(accountWithType);

      setIsStudentLoggedIn(loginType === "student");
      setIsTeacherLoggedIn(loginType === "teacher");

      window.dispatchEvent(new Event("accountChanged"));

      navigate(destination, { replace: true });
    } catch (error) {
      console.error("Lỗi đăng nhập:", error);

      setSnackbar({
        open: true,
        message: "Không thể lưu thông tin đăng nhập!",
        severity: "error",
      });
    }
  };

  // =====================================================
  // LOGIN: ĐĂNG NHẬP BẰNG MÃ HỌC SINH
  // =====================================================
  const handleStudentLoginSuccess = (
    profile,
    choNhapTenHocSinh = false
  ) => {
    return completeLogin(
      profile,
      choNhapTenHocSinh
        ? "/hocsinh-dangnhap"
        : "/hocsinh",
      "student"
    );
  };

  // =====================================================
  // AUTH: ĐĂNG NHẬP TÀI KHOẢN GIÁO VIÊN
  // =====================================================
  const handleLoginSuccess = (profile) => {
    return completeLogin(
      profile,
      "/dashboard",
      "teacher"
    );
  };

  // =====================================================
  // TỰ ĐỘNG ĐẶT TÊN TAB THEO ĐƯỜNG DẪN
  // =====================================================
  useEffect(() => {
    const pageTitles = {
      "/": "Đăng nhập",
      "/login": "Đăng nhập",
      "/auth": "Đăng nhập",
      "/dashboard": "Dashboard",
      "/hocsinh": "Trắc nghiệm",
      "/hocsinh-dangnhap": "Đăng nhập học sinh",
      "/giaovien": "Tiến trình",
      "/ketqua": "Kết quả KTĐK",
      "/danhsach": "Danh sách HS",
      "/tracnghiem-gv": "Soạn đề",
      "/tracnghiem-test": "Test đề",
      "/de-thi": "Đề thi",
      "/quan-tri": "Hệ thống",
      "/in-phieu-danh-gia": "In phiếu ĐGHT",
      "/tools": "Tools",
      "/tracnghiem": "Trắc nghiệm",
      "/tracnghiem-ontap": "Ôn tập",
      "/tracnghiem-game": "Đi tìm kho báu",
      "/tracnghiem-dau-truong": "Đấu trường kiến thức",
      "/phieuhoc": "Phiếu học tập",
      "/thongke": "Thống kê",
      "/in-bang-tong-hop": "Bảng tổng hợp",
    };

    const path =
      location.pathname.replace(/\/+$/, "") || "/";

    document.title =
      pageTitles[path] || "Công cụ giảng dạy";
  }, [location.pathname]);

  // =====================================================
  // MENU
  // =====================================================
  const handleMenuOpen = (event) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  // =====================================================
  // LẤY TRẠNG THÁI ĐĂNG NHẬP BAN ĐẦU
  // =====================================================
  useEffect(() => {
    try {
      const account = JSON.parse(
        localStorage.getItem("account") || "{}"
      );

      const loggedIn =
        localStorage.getItem("loggedIn") === "true" &&
        Boolean(account?.username);

      // Tài khoản cũ chưa có loginType được xem là giáo viên
      const loginType = account?.loginType || "teacher";

      setIsStudentLoggedIn(
        loggedIn && loginType === "student"
      );

      setIsTeacherLoggedIn(
        loggedIn && loginType === "teacher"
      );

      setCurrentAccount(
        loggedIn ? account : null
      );
    } catch (error) {
      console.error(
        "Lỗi kiểm tra tài khoản:",
        error
      );

      setCurrentAccount(null);
      setIsStudentLoggedIn(false);
      setIsTeacherLoggedIn(false);
    } finally {
      setLoading(false);
    }
  }, []);

  // =====================================================
  // THEO DÕI THAY ĐỔI TÀI KHOẢN
  // =====================================================
  useEffect(() => {
    const handleAccountChange = () => {
      try {
        const account = JSON.parse(
          localStorage.getItem("account") || "{}"
        );

        const loggedIn =
          localStorage.getItem("loggedIn") === "true" &&
          Boolean(account?.username);

        const loginType = account?.loginType || "teacher";

        setIsStudentLoggedIn(
          loggedIn && loginType === "student"
        );

        setIsTeacherLoggedIn(
          loggedIn && loginType === "teacher"
        );

        setCurrentAccount(
          loggedIn ? account : null
        );
      } catch (error) {
        console.error(
          "Lỗi cập nhật tài khoản:",
          error
        );

        setCurrentAccount(null);
        setIsStudentLoggedIn(false);
        setIsTeacherLoggedIn(false);
      }
    };

    window.addEventListener(
      "storage",
      handleAccountChange
    );

    window.addEventListener(
      "accountChanged",
      handleAccountChange
    );

    return () => {
      window.removeEventListener(
        "storage",
        handleAccountChange
      );

      window.removeEventListener(
        "accountChanged",
        handleAccountChange
      );
    };
  }, []);

  // =====================================================
  // ĐĂNG XUẤT
  // =====================================================
  const handleLogout = () => {
    localStorage.removeItem("loggedIn");
    localStorage.removeItem("account");

    setIsStudentLoggedIn(false);
    setIsTeacherLoggedIn(false);
    setCurrentAccount(null);

    setAnchorEl(null);
    setOpenChangePw(false);

    setNewPw("");
    setConfirmPw("");
    setPwError("");

    // Thông báo cho các Context xóa dữ liệu tài khoản hiện tại
    window.dispatchEvent(
      new Event("accountChanged")
    );

    navigate("/login", {
      replace: true,
    });
  };

  // =====================================================
  // THAY ĐỔI HỌC KỲ
  // =====================================================
  const handleHocKyChange = (e) => {
    const hocKy = e.target.value;

    setConfig({
      hocKy,
    });
  };

  // =====================================================
  // ĐỔI MẬT KHẨU THEO TÀI KHOẢN
  // =====================================================
  const handleChangePassword = async () => {
    if (!newPw.trim()) {
      setPwError(
        "Mật khẩu mới không được để trống!"
      );
      return;
    }

    if (newPw !== confirmPw) {
      setPwError(
        "Mật khẩu nhập lại không khớp!"
      );
      return;
    }

    const username = currentAccount?.username;

    if (!username) {
      setPwError(
        "Không xác định được tài khoản đăng nhập!"
      );
      return;
    }

    setPwError("");

    try {
      await setDoc(
        doc(
          db,
          "USERS",
          username,
          "MATKHAU",
          "ADMIN"
        ),
        {
          pass: newPw,
        },
        {
          merge: true,
        }
      );

      setOpenChangePw(false);

      setSnackbar({
        open: true,
        message: "Đổi mật khẩu thành công!",
        severity: "success",
      });
    } catch (error) {
      console.error(
        "Lỗi lưu mật khẩu:",
        error
      );

      setSnackbar({
        open: true,
        message: "Lưu mật khẩu thất bại!",
        severity: "error",
      });
    }

    setNewPw("");
    setConfirmPw("");
  };

  // =====================================================
  // ĐÓNG THÔNG BÁO
  // =====================================================
  const handleCloseSnackbar = (event, reason) => {
    if (reason === "clickaway") return;

    setSnackbar((prev) => ({
      ...prev,
      open: false,
    }));
  };

  // =====================================================
  // LOADING
  // =====================================================
  if (loading) return null;

  // =====================================================
  // GIAO DIỆN
  // =====================================================
  return (
    <>
      <AppBar
        position="fixed"
        sx={{
          background: "#1976d2",
        }}
      >
        <Toolbar
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 1,
            minHeight: "48px !important",
            paddingTop: 0,
            paddingBottom: 0,
            overflowX: "auto",
            whiteSpace: "nowrap",
          }}
        >
          {/* LOGO + DASHBOARD */}
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1,
            }}
          >
            <Box
              component="img"
              src="/Logo.png"
              alt="Logo"
              onClick={() => setOpenLogo(true)}
              sx={{
                height: 34,
                flexShrink: 0,
                ml: { xs: -1, sm: -2 },
                mr: 1,
                cursor: "pointer",
              }}
            />

            <Button
              onClick={() =>
                navigate(
                  isLoggedIn
                    ? "/dashboard"
                    : "/login"
                )
              }
              sx={{
                color: "#fff",
                textTransform: "none",
                fontWeight: 500,
              }}
            >
              {isLoggedIn
                ? "DASHBOARD"
                : ""}
            </Button>
          </Box>

          {/* KHU VỰC TÀI KHOẢN */}
          {isLoggedIn ? (
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1,
              }}
            >
              {/* NĂM HỌC */}
              <Box
                sx={{
                  px: 1.5,
                  py: 0.4,
                  borderRadius: 999,
                  fontSize: 14,
                  bgcolor: "rgba(255,255,255,0.12)",
                  color: "#fff",
                  whiteSpace: "nowrap",
                }}
              >
                <Box
                  component="span"
                  sx={{
                    display: {
                      xs: "none",
                      sm: "inline",
                    },
                  }}
                >
                  Năm học:{" "}
                </Box>

                {config?.namHoc || "2026-2027"}
              </Box>

              {/* ICON TÀI KHOẢN */}
              <Box
                sx={{
                  width: 30,
                  height: 30,
                  borderRadius: "50%",
                  bgcolor:
                    String(currentAccount?.username || "")
                      .trim()
                      .toLowerCase() === "admin"
                      ? "#FFD700"
                      : "#E3F2FD",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  boxShadow:
                    String(currentAccount?.username || "")
                      .trim()
                      .toLowerCase() === "admin"
                      ? "0 2px 5px rgba(255,215,0,0.3)"
                      : "0 2px 5px rgba(25,118,210,0.12)",
                }}
                title={
                  currentAccount?.hoVaTen ||
                  currentAccount?.username ||
                  "Tài khoản"
                }
              >
                {String(currentAccount?.username || "")
                  .trim()
                  .toLowerCase() === "admin" ? (
                  <AdminPanelSettingsIcon
                    sx={{
                      color: "#5D4037",
                      fontSize: 19,
                    }}
                  />
                ) : (
                  <PersonIcon
                    sx={{
                      color: "#1976d2",
                      fontSize: 18,
                    }}
                  />
                )}
              </Box>

              {/* MENU */}
              <IconButton
                onClick={handleMenuOpen}
                sx={{
                  color: "#fff",
                }}
              >
                <AppsIcon />
              </IconButton>
            </Box>
          ) : (
            <Button
              component={Link}
              to="/auth"
              sx={{
                color: "#fff",
                ml: "auto",
                textDecoration: "none",
                "&:hover": {
                  color: "#fff",
                  textDecoration: "none",
                },
                "&:visited": {
                  color: "#fff",
                },
                display: "flex",
                alignItems: "center",
                gap: 1,
              }}
            >
              <LoginIcon
                sx={{
                  fontSize: 20,
                }}
              />
              Đăng nhập
            </Button>
          )}
        </Toolbar>
      </AppBar>

      {/* MENU TÀI KHOẢN */}
      <Menu
        anchorEl={anchorEl}
        open={openMenu}
        onClose={handleMenuClose}
        PaperProps={{
          sx: {
            width: 180,
            overflow: "hidden",
            boxShadow:
              "0 12px 35px rgba(0,0,0,0.18)",
            p: 0,
          },
        }}
      >
        {/* HEADER */}
        <Box
          sx={{
            px: 2,
            py: 1.5,
            bgcolor: "#fff",
            fontWeight: 600,
            fontSize: 14,
            borderBottom: "1px solid #eee",
            color: "#d32f2f",
          }}
        >
          {currentAccount?.hoVaTen ||
            currentAccount?.username ||
            "THÔNG TIN"}
        </Box>

        {/* ĐỔI MẬT KHẨU */}
        <Box
          onClick={() => {
            handleMenuClose();
            setOpenChangePw(true);
          }}
          sx={{
            px: 2,
            py: 1.5,
            cursor: "pointer",
            bgcolor: "#f5f7fa",
            transition: "0.2s",
            display: "flex",
            alignItems: "center",
            gap: 1,
            "&:hover": {
              bgcolor: "#e9eef5",
            },
          }}
        >
          <LockResetIcon
            sx={{
              fontSize: 18,
              color: "#1976d2",
            }}
          />
          Đổi mật khẩu
        </Box>

        <Box
          sx={{
            height: "1px",
            bgcolor: "#e5e7eb",
            mx: 1,
          }}
        />

        {/* ĐĂNG XUẤT */}
        <Box
          onClick={() => {
            handleMenuClose();
            handleLogout();
          }}
          sx={{
            px: 2,
            py: 1.5,
            cursor: "pointer",
            bgcolor: "#f5f7fa",
            transition: "0.2s",
            display: "flex",
            alignItems: "center",
            gap: 1,
            "&:hover": {
              bgcolor: "#e9eef5",
            },
          }}
        >
          <LogoutIcon
            sx={{
              fontSize: 18,
              color: "#d32f2f",
            }}
          />
          Đăng xuất
        </Box>
      </Menu>

      {/* DIALOG ĐỔI MẬT KHẨU */}
      <ChangePasswordDialog
        open={openChangePw}
        onClose={() => setOpenChangePw(false)}
        newPw={newPw}
        confirmPw={confirmPw}
        setNewPw={setNewPw}
        setConfirmPw={setConfirmPw}
        pwError={pwError}
        onSave={handleChangePassword}
      />

      {/* PHÓNG TO LOGO */}
      {openLogo && (
        <Box
          onClick={() => setOpenLogo(false)}
          sx={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            bgcolor: "rgba(0,0,0,0.6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 2000,
            cursor: "pointer",
          }}
        >
          <Box
            onClick={() => setOpenLogo(false)}
            sx={{
              width: "clamp(180px, 60vw, 320px)",
              height: "clamp(180px, 60vw, 320px)",
              bgcolor: "white",
              borderRadius: "16px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow:
                "0 10px 40px rgba(0,0,0,0.5)",
              animation: "zoomIn 0.3s ease",
            }}
          >
            <Box
              component="img"
              src="/Logo.png"
              alt="Logo lớn"
              sx={{
                maxWidth: "85%",
                maxHeight: "85%",
                objectFit: "contain",
              }}
            />
          </Box>
        </Box>
      )}

      {/* THÔNG BÁO */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={3500}
        onClose={handleCloseSnackbar}
        anchorOrigin={{
          vertical: "bottom",
          horizontal: "center",
        }}
      >
        <Alert
          onClose={handleCloseSnackbar}
          severity={snackbar.severity}
          variant="filled"
          sx={{
            width: "100%",
          }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>

      {/* NỘI DUNG CÁC TRANG */}
      <Box
        sx={{
          paddingTop: "44px",
        }}
      >
        <Routes>
          {/* ROOT */}
          <Route
            path="/"
            element={
              <Navigate
                to={
                  isStudentLoggedIn
                    ? studentDestination
                    : isTeacherLoggedIn
                    ? "/dashboard"
                    : "/login"
                }
                replace
              />
            }
          />

          {/* LOGIN LÀM BÀI */}
          <Route
            path="/login"
            element={
              isStudentLoggedIn ? (
                <Navigate
                  to={studentDestination}
                  replace
                />
              ) : isTeacherLoggedIn ? (
                <Navigate
                  to="/dashboard"
                  replace
                />
              ) : (
                <Login
                  onLogin={handleStudentLoginSuccess}
                />
              )
            }
          />

          {/* AUTH ĐĂNG NHẬP - ĐĂNG KÍ */}
          <Route
            path="/auth"
            element={
              isTeacherLoggedIn ? (
                <Navigate
                  to="/dashboard"
                  replace
                />
              ) : (
                <Auth
                  onLogin={handleLoginSuccess}
                />
              )
            }
          />

          {/* DASHBOARD */}
          <Route
            path="/dashboard"
            element={
              isLoggedIn ? (
                <Dashboard
                  isLoggedIn={isLoggedIn}
                />
              ) : (
                <Navigate
                  to="/login"
                  replace
                />
              )
            }
          />

          {/* TRANG HỌC SINH NHẬP TÊN */}
          <Route
            path="/hocsinh-dangnhap"
            element={
              isStudentLoggedIn || isTeacherLoggedIn ? (
                <HocSinh_NhapTen />
              ) : (
                <Navigate
                  to="/login"
                  replace
                />
              )
            }
          />

          {/* TRANG HỌC SINH MẶC ĐỊNH */}
          <Route
            path="/hocsinh"
            element={
              isStudentLoggedIn || isTeacherLoggedIn ? (
                <HocSinh />
              ) : (
                <Navigate
                  to="/login"
                  replace
                />
              )
            }
          />

          {/* CÁC TRANG CÔNG KHAI */}

          {/* TRẮC NGHIỆM */}
          <Route
            path="/tracnghiem"
            element={<TracNghiem />}
          />

          {/* PHIẾU HỌC TẬP */}
          <Route
            path="/phieuhoc"
            element={<PhieuHocTap />}
          />

          <Route
            path="/tracnghiem-ontap"
            element={<TracNghiem_OnTap />}
          />

          <Route
            path="/tracnghiem-game"
            element={<TracNghiem_Game />}
          />

          <Route
            path="/tracnghiem-dau-truong"
            element={<TracNghiem_DauTruong />}
          />

          {/* PRIVATE FUNCTIONS */}

          {/* TIẾN TRÌNH */}
          <Route
            path="/giaovien"
            element={
              isLoggedIn ? (
                <GiaoVien_Kahoot />
              ) : (
                <Navigate
                  to="/login"
                  replace
                />
              )
            }
          />

          {/* DANH SÁCH HỌC SINH */}
          <Route
            path="/danhsach"
            element={
              isLoggedIn ? (
                <DanhSachHS />
              ) : (
                <Navigate
                  to="/login"
                  replace
                />
              )
            }
          />

          {/* KẾT QUẢ */}
          <Route
            path="/ketqua"
            element={
              isLoggedIn ? (
                <TongHopKQ />
              ) : (
                <Navigate
                  to="/login"
                  replace
                />
              )
            }
          />

          {/* THỐNG KÊ */}
          <Route
            path="/thongke"
            element={
              isLoggedIn ? (
                <ThongKe />
              ) : (
                <Navigate
                  to="/login"
                  replace
                />
              )
            }
          />

          {/* SOẠN ĐỀ */}
          <Route
            path="/tracnghiem-gv"
            element={
              isLoggedIn ? (
                <SoanDe />
              ) : (
                <Navigate
                  to="/login"
                  replace
                />
              )
            }
          />

          {/* TEST ĐỀ */}
          <Route
            path="/tracnghiem-test"
            element={
              isLoggedIn ? (
                <TracNghiemTest />
              ) : (
                <Navigate
                  to="/login"
                  replace
                />
              )
            }
          />

          {/* ĐỀ THI */}
          <Route
            path="/de-thi"
            element={
              isLoggedIn ? (
                <DeThi />
              ) : (
                <Navigate
                  to="/login"
                  replace
                />
              )
            }
          />

          {/* QUẢN TRỊ */}
          <Route
            path="/quan-tri"
            element={
              isLoggedIn ? (
                <QuanTri />
              ) : (
                <Navigate
                  to="/login"
                  replace
                />
              )
            }
          />

          {/* TOOLS */}
          <Route
            path="/tools"
            element={<Tools />}
          />

          {/* ĐƯỜNG DẪN KHÔNG TỒN TẠI */}
          <Route
            path="*"
            element={
              <Navigate
                to={
                  isStudentLoggedIn
                    ? studentDestination
                    : isTeacherLoggedIn
                    ? "/dashboard"
                    : "/login"
                }
                replace
              />
            }
          />
        </Routes>
      </Box>
    </>
  );
}

// =====================================================
// APP ROOT
// =====================================================
export default function App() {
  return (
    <ConfigProvider>
      <SelectedClassProvider>
        <TracNghiemProvider>
          <StudentProvider>
            <StudentDataProvider>
              <StudentKTDKProvider>
                <AppContent />
              </StudentKTDKProvider>
            </StudentDataProvider>
          </StudentProvider>
        </TracNghiemProvider>
      </SelectedClassProvider>
    </ConfigProvider>
  );
}
