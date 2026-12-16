
import React from "react";
import { Box, Typography, Chip } from "@mui/material";

import SettingsIcon from "@mui/icons-material/Settings";
import PictureAsPdfRoundedIcon from "@mui/icons-material/PictureAsPdfRounded";

const WorksheetHeader = ({
  headerBoxRef,
  headerBackground,
  worksheetInfo,
  started,
  submitted,
  setOpenTimeDialog,
  handleExportPDF,
}) => {
  return (
    <Box
      ref={headerBoxRef}
      sx={{
        position: "relative",
        overflow: "hidden",
        isolation: "isolate",
        backgroundImage: headerBackground
          ? `linear-gradient(rgba(0, 65, 110, 0.25), rgba(0, 65, 110, 0.25)), url("${headerBackground}")`
          : "linear-gradient(120deg, #38bdf8 0%, #0288cc 50%, #0ea5e9 100%)",
        backgroundSize: headerBackground ? "cover" : "200% 200%",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
        animation: headerBackground
          ? "none"
          : "headerGradientMove 10s ease infinite",
        color: "#fff",
        textAlign: "center",
        px: { xs: 2, sm: 4 },
        py: { xs: 1.5, sm: 2.2 },
        height: { xs: 100, sm: 120 },
        minHeight: 0,
        boxSizing: "border-box",
        borderRadius: "14px",
        boxShadow: "0 5px 16px rgba(2, 136, 204, 0.2)",

        "@keyframes headerGradientMove": {
          "0%": { backgroundPosition: "0% 50%" },
          "50%": { backgroundPosition: "100% 50%" },
          "100%": { backgroundPosition: "0% 50%" },
        },

        "@keyframes headerTitleIn": {
          "0%": { opacity: 0, transform: "translateY(12px)" },
          "100%": { opacity: 1, transform: "translateY(0)" },
        },

        "@keyframes headerLineIn": {
          "0%": { opacity: 0, transform: "scaleX(0)" },
          "100%": { opacity: 1, transform: "scaleX(1)" },
        },

        "@keyframes headerDecorationFloat": {
          "0%, 100%": { transform: "translateY(0) rotate(0deg)" },
          "50%": { transform: "translateY(9px) rotate(5deg)" },
        },

        "@keyframes headerDiamond": {
          "0%, 100%": { transform: "rotate(45deg) scale(1)" },
          "50%": { transform: "rotate(135deg) scale(1.15)" },
        },

        "@media (prefers-reduced-motion: reduce)": {
          "& *": { animation: "none !important" },
        },
      }}
    >
      {/* NÚT CẤU HÌNH VÀ XUẤT PDF */}
      <Box
        sx={{
          position: "absolute",
          top: { xs: 6, sm: 10 },
          right: { xs: 6, sm: 12 },
          zIndex: 5,
          display: "flex",
          alignItems: "center",
          gap: 0.7,
        }}
      >
        <Chip
          icon={<SettingsIcon />}
          label="Cấu hình"
          clickable
          disabled={started && !submitted}
          onClick={() => setOpenTimeDialog(true)}
          sx={{
            height: { xs: 26, sm: 30 },
            fontSize: { xs: 9, sm: 11 },
            fontWeight: 800,
            color: "#fff",
            backgroundColor: "rgba(255,255,255,0.20)",
            border: "1px solid rgba(255,255,255,0.65)",
            borderRadius: "8px",
            "& .MuiChip-icon": {
              color: "#fff",
              fontSize: { xs: 14, sm: 16 },
              ml: 0.5,
            },
            "& .MuiChip-label": { px: 0.7 },
            "&:hover": {
              backgroundColor: "rgba(255,255,255,0.35)",
            },
          }}
        />

        <Chip
          icon={<PictureAsPdfRoundedIcon />}
          label="Xuất PDF"
          clickable
          onClick={handleExportPDF}
          sx={{
            height: { xs: 26, sm: 30 },
            fontSize: { xs: 9, sm: 11 },
            fontWeight: 800,
            color: "#fff",
            backgroundColor: "rgba(255,255,255,0.20)",
            border: "1px solid rgba(255,255,255,0.65)",
            borderRadius: "8px",
            "& .MuiChip-icon": {
              color: "#fff",
              fontSize: { xs: 14, sm: 16 },
              ml: 0.5,
            },
            "& .MuiChip-label": { px: 0.7 },
            "&:hover": {
              backgroundColor: "rgba(255,255,255,0.35)",
            },
          }}
        />
      </Box>

      {/* HOA VĂN GÓC TRÁI */}
      <Box
        sx={{
          position: "absolute",
          zIndex: -1,
          top: -65,
          left: -45,
          width: 190,
          height: 190,
          border: "2px solid rgba(255,255,255,0.20)",
          borderRadius: "50%",
          boxShadow:
            "0 0 0 18px rgba(255,255,255,0.07), 0 0 0 38px rgba(255,255,255,0.05)",
          animation: "headerDecorationFloat 7s ease-in-out infinite",
        }}
      />

      {/* HOA VĂN GÓC PHẢI */}
      <Box
        sx={{
          position: "absolute",
          zIndex: -1,
          top: -35,
          right: -25,
          width: 150,
          height: 150,
          transform: "rotate(35deg)",
          border: "2px solid rgba(255,255,255,0.20)",
          borderRadius: "28px",
          boxShadow: "0 0 0 16px rgba(255,255,255,0.06)",
          animation: "headerDecorationFloat 8s ease-in-out infinite",
          animationDelay: "0.5s",
        }}
      />

      {/* CÁC CHẤM TRANG TRÍ */}
      <Box
        sx={{
          position: "absolute",
          zIndex: -1,
          bottom: 18,
          left: { xs: 22, sm: 65 },
          width: 9,
          height: 9,
          borderRadius: "50%",
          backgroundColor: "#fef08a",
          boxShadow:
            "22px -14px 0 rgba(255,255,255,0.55), 44px 0 0 rgba(255,255,255,0.35)",
        }}
      />

      <Box
        sx={{
          position: "absolute",
          zIndex: -1,
          top: 25,
          right: { xs: 35, sm: 100 },
          width: 7,
          height: 7,
          borderRadius: "50%",
          backgroundColor: "#fde68a",
          boxShadow:
            "18px 15px 0 rgba(255,255,255,0.5), 35px -5px 0 rgba(255,255,255,0.3)",
        }}
      />

      {/* NỘI DUNG TIÊU ĐỀ */}
      <Box
        sx={{
          position: "relative",
          zIndex: 1,
          width: "100%",
        }}
      >
        <Typography
          sx={{
            fontSize: { xs: 17, sm: 24 },
            fontWeight: 900,
            letterSpacing: { xs: 0.2, sm: 0.6 },
            textTransform: "uppercase",
            lineHeight: 1.25,
            color: "#ffffff",
            textShadow: "0 2px 3px rgba(0,60,100,0.15)",
            animation: "headerTitleIn 800ms ease both",
            px: { xs: 0.5, sm: 8 },
            pt: { xs: 2, sm: 1 },
          }}
        >
          {worksheetInfo.title}
        </Typography>

        {/* DẢI TRANG TRÍ */}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 0.8,
            my: { xs: 0.8, sm: 1.1 },
            animation: "headerLineIn 900ms ease both",
            animationDelay: "200ms",
          }}
        >
          <Box
            sx={{
              width: 28,
              height: 2,
              backgroundColor: "rgba(255,255,255,0.65)",
              borderRadius: 2,
            }}
          />

          <Box
            sx={{
              width: 7,
              height: 7,
              backgroundColor: "#fde68a",
              transform: "rotate(45deg)",
              borderRadius: "2px",
              animation: "headerDiamond 3s ease-in-out infinite",
            }}
          />

          <Box
            sx={{
              width: 28,
              height: 2,
              backgroundColor: "rgba(255,255,255,0.65)",
              borderRadius: 2,
            }}
          />
        </Box>

        {/* TÊN BÀI HỌC */}
        {worksheetInfo.lessonTitle && (
          <Typography
            sx={{
              fontSize: { xs: 15, sm: 20 },
              fontWeight: 900,
              color: "#fff3b0",
              textTransform: "uppercase",
              lineHeight: 1.3,
              textShadow: "0 2px 3px rgba(0,60,100,0.18)",
              overflowWrap: "anywhere",
              animation: "headerTitleIn 900ms ease both",
              animationDelay: "300ms",
              px: 1,
            }}
          >
            {worksheetInfo.lessonTitle}
          </Typography>
        )}
      </Box>
    </Box>
  );
};

export default WorksheetHeader;
