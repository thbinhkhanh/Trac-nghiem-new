
import React, { useEffect, useState } from "react";

import {
  Dialog,
  DialogContent,
  Box,
  Typography,
  IconButton,
  Button,
  Stack,
  Chip,
} from "@mui/material";

import {
  doc,
  setDoc,
  getDoc,
  serverTimestamp,
} from "firebase/firestore";

import { db } from "../firebase";

import CloseIcon from "@mui/icons-material/Close";
import ImageRoundedIcon from "@mui/icons-material/ImageRounded";

// =============================================
// CẤU HÌNH
// =============================================

const DEFAULT_BACKGROUND = "";

// =============================================
// LẤY TÀI KHOẢN ĐANG ĐĂNG NHẬP
// =============================================

const getConfigRef = () => {
  try {
    const currentUser = JSON.parse(
      localStorage.getItem("tools_user") || "null"
    );

    const username = String(
      currentUser?.username || ""
    )
      .trim()
      .toLowerCase();

    if (!username) {
      throw new Error("Không tìm thấy tài khoản đang đăng nhập!");
    }

    return doc(
      db,
      "USERS",
      username,
      "CONFIG",
      "config"
    );
  } catch (error) {
    console.error("Lỗi lấy tài khoản:", error);
    throw error;
  }
};

const BACKGROUNDS = [
  { label: "Mặc định", value: "" },
  ...Array.from({ length: 13 }, (_, index) => ({
    label: `Hình nền ${index + 1}`,
    value: `/header-background-${index + 1}.png`,
  })),
];

// =============================================
// COMPONENT
// =============================================

export default function BackgroundPHT_Dialog({
  open,
  onClose,
  headerBackground = DEFAULT_BACKGROUND,
  onChangeBackground,
}) {
  const [selectedBackground, setSelectedBackground] =
    useState(headerBackground);

  const [savingBackground, setSavingBackground] =
    useState(false);

  const [loading, setLoading] = useState(false);

  // =============================================
  // ĐỌC CẤU HÌNH HÌNH NỀN
  // =============================================

  useEffect(() => {
    if (!open) return;

    let active = true;

    const loadSettings = async () => {
      try {
        setLoading(true);

        const configRef = getConfigRef();
        const configSnap = await getDoc(configRef);

        if (!active) return;

        if (configSnap.exists()) {
          const data = configSnap.data();

          const background =
            data.headerBackground ?? DEFAULT_BACKGROUND;

          setSelectedBackground(background);
          onChangeBackground?.(background);
        } else {
          setSelectedBackground(DEFAULT_BACKGROUND);
          onChangeBackground?.(DEFAULT_BACKGROUND);
        }
      } catch (error) {
        console.error(
          "Lỗi tải cấu hình phiếu học tập:",
          error
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadSettings();

    return () => {
      active = false;
    };
  }, [open, onChangeBackground]);

  // =============================================
  // ĐỒNG BỘ HÌNH NỀN
  // =============================================

  useEffect(() => {
    if (open) {
      setSelectedBackground(headerBackground);
    }
  }, [open, headerBackground]);

  // =============================================
  // CHỌN VÀ LƯU HÌNH NỀN
  // =============================================

  const handleSelectBackground = async (image) => {
    if (
      savingBackground ||
      image === selectedBackground
    ) {
      return;
    }

    try {
      setSavingBackground(true);

      const configRef = getConfigRef();

      await setDoc(
        configRef,
        {
          headerBackground: image,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      setSelectedBackground(image);

      // Cập nhật hình nền ngay trên phiếu học tập
      onChangeBackground?.(image);
    } catch (error) {
      console.error("Lỗi lưu hình nền:", error);
      alert("Không thể lưu hình nền!");
    } finally {
      setSavingBackground(false);
    }
  };

  // =============================================
  // ĐÓNG DIALOG
  // =============================================

  const handleClose = (event, reason) => {
    if (reason === "backdropClick") return;

    onClose?.();
  };

  // =============================================
  // GIAO DIỆN
  // =============================================

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="md"
      fullWidth
      PaperProps={{
        sx: {
          width: { xs: "calc(100% - 16px)", sm: "100%" },
          maxWidth: { xs: "none", sm: "650px" },
          m: { xs: "8px", sm: 3 },
          borderRadius: 3,
          overflow: "hidden",
          bgcolor: "#ffffff",
          boxShadow: "none",
        },
      }}
    >
      {/* HEADER */}
      <Box
        sx={{
          px: { xs: 2, sm: 2.5 },
          py: 1.5,
          color: "#ffffff",
          background: "linear-gradient(135deg,#1d4ed8,#0891b2)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Stack
          direction="row"
          alignItems="center"
          spacing={1.2}
        >
          <Box
            sx={{
              width: 38,
              height: 38,
              borderRadius: 2,
              display: "grid",
              placeItems: "center",
              bgcolor: "rgba(255,255,255,.2)",
            }}
          >
            <ImageRoundedIcon sx={{ fontSize: 25 }} />
          </Box>

          <Box>
            <Typography fontWeight={900} fontSize={16}>
              TÙY CHỈNH GIAO DIỆN
            </Typography>

            <Typography
              fontSize={11}
              sx={{ opacity: 0.85 }}
            >
              Tùy chỉnh hình nền phiếu học tập
            </Typography>
          </Box>
        </Stack>

        <IconButton
          onClick={handleClose}
          size="small"
          sx={{
            color: "#ffffff",
            "&:hover": {
              bgcolor: "rgba(255,255,255,.15)",
            },
          }}
        >
          <CloseIcon />
        </IconButton>
      </Box>

      <DialogContent
        sx={{
          px: { xs: 2, sm: 2.5 },
          py: 2,
          bgcolor: "#ffffff",
        }}
      >
        {/* TIÊU ĐỀ HÌNH NỀN */}
        <Stack
          direction="row"
          alignItems="center"
          spacing={1}
          mb={1.5}
        >
          <ImageRoundedIcon
            color="primary"
            sx={{ fontSize: 21 }}
          />

          <Typography
            fontWeight={900}
            fontSize={14}
            color="primary.dark"
          >
            CHỌN HÌNH NỀN
          </Typography>
        </Stack>

        {/* LƯỚI HÌNH NỀN */}
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "repeat(2, minmax(0, 1fr))",
              md: "repeat(4, minmax(0, 1fr))",
            },
            gap: { xs: 0.8, sm: 1 },
          }}
        >
          {BACKGROUNDS.map((background) => {
            const selected =
              selectedBackground === background.value;

            return (
              <Box
                key={background.label}
                onClick={() =>
                  handleSelectBackground(background.value)
                }
                sx={{
                  cursor: savingBackground
                    ? "wait"
                    : "pointer",
                  opacity: savingBackground ? 0.65 : 1,
                  borderRadius: 2,
                  overflow: "hidden",
                  border: selected
                    ? "2px solid #2563eb"
                    : "1px solid #cbd5e1",
                  bgcolor: selected ? "#eff6ff" : "#fff",
                  transition: "all 0.2s",
                  minWidth: 0,
                  "&:hover": {
                    borderColor: "#2563eb",
                    transform: "translateY(-2px)",
                  },
                }}
              >
                {/* ẢNH XEM TRƯỚC */}
                <Box
                  sx={{
                    height: { xs: 60, sm: 75 },
                    width: "100%",
                    overflow: "hidden",
                    bgcolor: "#e2e8f0",
                    position: "relative",
                  }}
                >
                  {background.value ? (
                    <Box
                      component="img"
                      src={background.value}
                      alt={background.label}
                      onError={(event) => {
                        console.error(
                          "Lỗi tải ảnh:",
                          background.value
                        );

                        event.currentTarget.style.display =
                          "none";
                      }}
                      sx={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                        display: "block",
                      }}
                    />
                  ) : (
                    <Box
                      sx={{
                        width: "100%",
                        height: "100%",
                        background:
                          "linear-gradient(120deg, #38bdf8 0%, #0288cc 50%, #0ea5e9 100%)",
                      }}
                    />
                  )}
                </Box>

                <Box
                  sx={{
                    px: 0.8,
                    py: 0.6,
                    display: "flex",
                    flexDirection: "column",
                    gap: 0.3,
                  }}
                >
                  <Box
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 0.4,
                    }}
                  >
                    <Typography
                      fontSize={11}
                      fontWeight={800}
                      color={
                        selected
                          ? "primary.main"
                          : "text.primary"
                      }
                      noWrap
                    >
                      {background.label}
                    </Typography>

                    {selected && (
                      <Chip
                        label="Đang chọn"
                        color="primary"
                        size="small"
                        sx={{
                          height: 18,
                          fontSize: 9,
                          fontWeight: 800,
                          "& .MuiChip-label": {
                            px: 0.7,
                          },
                        }}
                      />
                    )}
                  </Box>

                  <Typography
                    fontSize={9}
                    color="text.secondary"
                    noWrap
                    title={
                      background.value || "Nền mặc định"
                    }
                  >
                    {background.value || "Nền mặc định"}
                  </Typography>
                </Box>
              </Box>
            );
          })}
        </Box>

        {/* TRẠNG THÁI */}
        {loading && (
          <Typography
            fontSize={11}
            color="text.secondary"
            textAlign="center"
            sx={{ mt: 1.5 }}
          >
            Đang tải cấu hình...
          </Typography>
        )}

        {savingBackground && (
          <Typography
            fontSize={11}
            color="primary.main"
            textAlign="center"
            sx={{ mt: 1.5 }}
          >
            Đang lưu hình nền...
          </Typography>
        )}
      </DialogContent>
    </Dialog>
  );
}
