import React, { useState, useContext } from "react";
import {
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  LinearProgress,
  Stack,
  Typography,
  Snackbar,
  Alert,
  Divider,
  Card
} from "@mui/material";
import BackupIcon from "@mui/icons-material/Backup";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../firebase";
import IconButton from "@mui/material/IconButton";
import CloseIcon from "@mui/icons-material/Close";
import { ConfigContext } from "../context/ConfigContext";

export default function BackupPage({ onClose }) {
  const { config } = useContext(ConfigContext);

  const namHocKey = (config?.namHoc || "2026-2027").replace(/-/g, "_");

  const BACKUP_KEYS = [
    // ===== HỌC SINH =====
    { key: `DATA_${namHocKey}`, label: "Kết quả KTĐK" },

    // ===== ĐỀ KIỂM TRA =====
    { key: "NGANHANG_DE", label: "Ngân hàng đề KTĐK" },
    { key: "DETHI", label: "Đề chọn thi" },
    { key: "BAITAP_TUAN", label: "Bài tập tuần" },

    // ===== LUYỆN TẬP =====
    { key: "TRACNGHIEM3", label: "Lớp 3 (CTST)" },
    { key: "TRACNGHIEM4", label: "Lớp 4 (CTST)" },
    { key: "TRACNGHIEM5", label: "Lớp 5 (CTST)" },

    { key: "TRACNGHIEM3_New", label: "Lớp 3 (KNTT)" },
    { key: "TRACNGHIEM4_New", label: "Lớp 4 (KNTT)" },
    { key: "TRACNGHIEM5_New", label: "Lớp 5 (KNTT)" },
  ];

  const [backupOptions, setBackupOptions] = useState(() => {
    const init = {};
    for (const item of BACKUP_KEYS) {
      init[item.key] = true;
    }

    return init;
  });

  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "success",
  });

  const toggleOption = (key) => {
    setBackupOptions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const exportBackupToJson = (data, backupOptions = {}) => {
    if (!data || Object.keys(data).length === 0) return;

    // tránh lỗi undefined
    const selectedCollections = Object.keys(backupOptions || {}).filter(
      (k) => backupOptions[k]
    );

    const collectionsName =
      selectedCollections.length === BACKUP_KEYS.length
        ? "full"
        : selectedCollections.join("_");

    const now = new Date();

    const pad = (n) => n.toString().padStart(2, "0");

    const dateStr = `${pad(now.getDate())}-${pad(now.getMonth() + 1)}-${now
      .getFullYear()
      .toString()
      .slice(-2)}`;

    const timeStr = `${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(
      now.getSeconds()
    )}`;

    const fileName = `Backup_ĐGHS (${dateStr} ${timeStr}).json`;

    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });

    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();

    URL.revokeObjectURL(url);
  };

  const fetchAllBackup = async (onProgress, selectedCollections) => {
    try {
      const backupData = {};
      if (!selectedCollections?.length) return {};

      let progressCount = 0;

      const DATA_KEY = `DATA_${namHocKey}`;

      // ========================
      // CHỈ GIỮ DATA + KHÁC
      // ========================
      const hasDATA = selectedCollections.includes(DATA_KEY);

      const otherCollections = selectedCollections.filter(
        (c) => c !== DATA_KEY
      );

      const DATA_WEIGHT = hasDATA ? 100 : 0;
      const OTHERS_WEIGHT = hasDATA ? 0 : 100;

      const otherStep =
        otherCollections.length > 0
          ? OTHERS_WEIGHT / otherCollections.length
          : 0;

      // ========================
      // 1. FETCH COLLECTION KHÁC
      // ========================
      for (const colName of otherCollections) {
        const snap = await getDocs(collection(db, colName));

        if (!backupData[colName]) backupData[colName] = {};

        snap.forEach((d) => {
          backupData[colName][d.id] = d.data();
        });

        progressCount += otherStep;
        onProgress?.(Math.min(Math.round(progressCount), 99));
      }

      // ========================
      // 2. FETCH DATA (KTĐK)
      // ========================
      if (hasDATA) {
        backupData[DATA_KEY] = {};

        const classListSnap = await getDocs(
          collection(db, "DANHSACH_LOP")
        );

        const classDoc = classListSnap.docs.find(
          (d) => d.id === namHocKey
        );

        const classList = classDoc?.data()?.list || [];

        const perClassStep = DATA_WEIGHT / (classList.length || 1);

        for (const classId of classList) {
          const classKey = classId.replace(".", "_");

          const studentsSnap = await getDocs(
            collection(db, DATA_KEY, classKey, "HOCSINH")
          );

          backupData[DATA_KEY][classKey] = { HOCSINH: {} };

          studentsSnap.forEach((doc) => {
            backupData[DATA_KEY][classKey].HOCSINH[doc.id] = doc.data();
          });

          progressCount += perClassStep;
          onProgress?.(Math.round(progressCount));
        }
      }

      // ========================
      // 3. DONE
      // ========================
      onProgress?.(100);

      return backupData;
    } catch (err) {
      console.error("❌ Lỗi khi backup:", err);
      return {};
    }
  };

 const handleBackup = async () => {
    const VALID_KEYS = BACKUP_KEYS.map(k => k.key);

    const dataKey = `DATA_${namHocKey}`;

    let selected = Object.keys(backupOptions).filter(
      (k) => backupOptions[k] && VALID_KEYS.includes(k)
    );

    if (selected.length === 0) {
      setSnackbar({
        open: true,
        severity: "warning",
        message: "Vui lòng chọn ít nhất một dữ liệu để sao lưu",
      });
      return;
    }

    try {
      setLoading(true);
      setProgress(0);

      const data = await fetchAllBackup(setProgress, selected);

      // 🔥 export đúng dữ liệu đã chọn (đã include ONTAP nếu cần)
      const filteredOptions = Object.fromEntries(
        selected.map(k => [k, true])
      );

      exportBackupToJson(data, filteredOptions);

      setSnackbar({
        open: true,
        severity: "success",
        message: "✅ Sao lưu dữ liệu thành công",
      });

      onClose();
    } catch (err) {
      console.error(err);
      setSnackbar({
        open: true,
        severity: "error",
        message: "❌ Lỗi khi sao lưu dữ liệu",
      });
    } finally {
      setLoading(false);
      setProgress(0);
    }
  };

  const GROUPS = {
    HOCSINH: [
      `DATA_${namHocKey}`,
    ],
    DETHI: ["NGANHANG_DE", "DETHI", "BAITAP_TUAN"],
    TRACNGHIEM: [
      "TRACNGHIEM3",
      "TRACNGHIEM4",
      "TRACNGHIEM5",
      "TRACNGHIEM3_New",
      "TRACNGHIEM4_New",
      "TRACNGHIEM5_New",
    ],
  };

  const isGroupChecked = (groupKeys) =>
    groupKeys.every((k) => backupOptions[k]);

  const isGroupIndeterminate = (groupKeys) => {
    const checkedCount = groupKeys.filter((k) => backupOptions[k]).length;
    return checkedCount > 0 && checkedCount < groupKeys.length;
  };

  const toggleGroup = (groupKeys) => {
    const allChecked = isGroupChecked(groupKeys);

    const newState = {};
    groupKeys.forEach((k) => {
      newState[k] = !allChecked;
    });

    setBackupOptions((prev) => ({ ...prev, ...newState }));
  };



  return (
    <Box
      sx={{
        minHeight: "100vh",
        bgcolor: "#e3f2fd",
        display: "flex",
        justifyContent: "center",
        alignItems: "flex-start",
        //pt: 3,
      }}
    >
      {/* ===== CARD WRAPPER 900px ===== */}
      <Card
        elevation={6}
        sx={{
          width: "100%",
          maxWidth: 600,
          borderRadius: 3,
          overflow: "hidden",
        }}
      >
        {/* ===== HEADER ===== */}
        <Box
          sx={{
            px: 3,
            pr: 1.5, // 12px
            py: 1.4,
            background: "#1976d2",
            color: "#fff",
          }}
        >
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
          >
            <Typography sx={{ fontSize: 17, fontWeight: 700 }}>
              SAO LƯU DỮ LIỆU
            </Typography>

            <IconButton
              onClick={onClose}
              sx={{
                color: "#fff",
                bgcolor: "rgba(255,255,255,0.12)",
                border: "1px solid rgba(255,255,255,0.25)",
                "&:hover": {
                  bgcolor: "#fff",
                  color: "#ef4444",
                },
              }}
            >
              <CloseIcon />
            </IconButton>
          </Stack>
        </Box>

        {/* ===== CONTENT ===== */}
        <Box sx={{ bgcolor: "#f8fafc", p: 2 }}>
          <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
            <Stack flex={1} spacing={2}>
            
              {/* ===== HỌC SINH ===== */}
              <Box
                sx={{
                  p: 2,
                  borderRadius: 2,
                  bgcolor: "#fff",
                  border: "1px solid #e2e8f0",
                  flex: 1,
                  width: { xs: "100%", md: "auto" },
                }}
              >
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={isGroupChecked(GROUPS.HOCSINH)}
                      indeterminate={isGroupIndeterminate(GROUPS.HOCSINH)}
                      onChange={() => toggleGroup(GROUPS.HOCSINH)}
                    />
                  }
                  label={
                    <Typography fontWeight={700}>
                      Học sinh
                    </Typography>
                  }
                />

                <Box
                  sx={{
                    ml: 3,
                    mt: 1,
                    display: "flex",
                    flexDirection: "column", // ⭐ mobile luôn dọc
                    gap: 0.5,
                  }}
                >
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={backupOptions[`DATA_${namHocKey}`]}
                        onChange={() =>
                          toggleOption(`DATA_${namHocKey}`)
                        }
                      />
                    }
                    label="Kết quả đánh giá"
                  />
                </Box>
              </Box>

              {/* ===== ĐỀ KIỂM TRA ===== */}
              <Box
                sx={{
                  p: 2,
                  borderRadius: 2,
                  bgcolor: "#fff",
                  border: "1px solid #e2e8f0",
                  flex: 1,
                  width: { xs: "100%", md: "auto" },
                }}
              >
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={isGroupChecked(GROUPS.DETHI)}
                      indeterminate={isGroupIndeterminate(GROUPS.DETHI)}
                      onChange={() => toggleGroup(GROUPS.DETHI)}
                    />
                  }
                  label={<Typography fontWeight={700}>Đề kiểm tra</Typography>}
                />

                <Box
                  sx={{
                    ml: 3,
                    mt: 1,
                    display: "flex",
                    flexDirection: "column", // ⭐ mobile luôn dọc
                    gap: 0.5,
                  }}
                >
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={backupOptions["NGANHANG_DE"]}
                        onChange={() => toggleOption("NGANHANG_DE")}
                      />
                    }
                    label="Ngân hàng đề"
                  />

                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={backupOptions["DETHI"]}
                        onChange={() => toggleOption("DETHI")}
                      />
                    }
                    label="Đề thi"
                  />

                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={backupOptions["BAITAP_TUAN"]}
                        onChange={() => toggleOption("BAITAP_TUAN")}
                      />
                    }
                    label="Bài tập tuần"
                  />
                </Box>
              </Box>
            </Stack>

            {/* ===== LUYỆN TẬP ===== */}
            <Box
              sx={{
                p: 2,
                borderRadius: 2,
                bgcolor: "#fff",
                border: "1px solid #e2e8f0",
                flex: 1,
                width: { xs: "100%", md: "auto" },
              }}
            >
              <FormControlLabel
                control={
                  <Checkbox
                    checked={isGroupChecked(GROUPS.TRACNGHIEM)}
                    indeterminate={isGroupIndeterminate(GROUPS.TRACNGHIEM)}
                    onChange={() => toggleGroup(GROUPS.TRACNGHIEM)}
                  />
                }
                label={
                  <Typography fontWeight={700}>
                    Luyện tập tin học
                  </Typography>
                }
              />

              <Box
                sx={{
                  ml: 3,
                  mt: 1,
                  display: "flex",
                  flexDirection: "column", // ⭐ mobile luôn dọc
                  gap: 0.5,
                }}
              >
                {/* ===== CTST ===== */}
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={backupOptions["TRACNGHIEM3"]}
                      onChange={() => toggleOption("TRACNGHIEM3")}
                    />
                  }
                  label="Lớp 3 (CTST)"
                />

                <FormControlLabel
                  control={
                    <Checkbox
                      checked={backupOptions["TRACNGHIEM4"]}
                      onChange={() => toggleOption("TRACNGHIEM4")}
                    />
                  }
                  label="Lớp 4 (CTST)"
                />

                <FormControlLabel
                  control={
                    <Checkbox
                      checked={backupOptions["TRACNGHIEM5"]}
                      onChange={() => toggleOption("TRACNGHIEM5")}
                    />
                  }
                  label="Lớp 5 (CTST)"
                />

                {/* ===== KNTT ===== */}
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={backupOptions["TRACNGHIEM3_New"]}
                      onChange={() => toggleOption("TRACNGHIEM3_New")}
                    />
                  }
                  label="Lớp 3 (KNTT)"
                />

                <FormControlLabel
                  control={
                    <Checkbox
                      checked={backupOptions["TRACNGHIEM4_New"]}
                      onChange={() => toggleOption("TRACNGHIEM4_New")}
                    />
                  }
                  label="Lớp 4 (KNTT)"
                />

                <FormControlLabel
                  control={
                    <Checkbox
                      checked={backupOptions["TRACNGHIEM5_New"]}
                      onChange={() => toggleOption("TRACNGHIEM5_New")}
                    />
                  }
                  label="Lớp 5 (KNTT)"
                />
              </Box>
            </Box>
          </Stack>
        </Box>

        {/* ===== PROGRESS ===== */}
        {loading && (
          <Box
            sx={{
              px: 3,
              pb: 2,
              mt: 2, // ⭐ thêm ở đây
              display: "flex",
              justifyContent: "center",
            }}
          >
            <Box sx={{ width: { xs: "75%", md: "50%" } }}>
              <LinearProgress
                variant="determinate"
                value={progress}
                sx={{ height: 8, borderRadius: 10 }}
              />
              <Typography sx={{ mt: 1, textAlign: "center", fontSize: 13 }}>
                Đang sao lưu... {progress}%
              </Typography>
            </Box>
          </Box>
        )}

        {/* ===== ACTION ===== */}
        <Box
          sx={{
            px: 3,
            py: 2,
            borderTop: "1px solid #e2e8f0",
            bgcolor: "#fff",
          }}
        >
          <Stack direction="row" spacing={1.5} justifyContent="flex-end">
            <Button
              onClick={onClose}
              variant="outlined"
              sx={{
                minWidth: 110,
                height: 42,
                borderRadius: "12px",
                textTransform: "none",
                fontWeight: 600,
                borderColor: "#cbd5e1",
                color: "#475569",
                background: "#fff",
                "&:hover": {
                  borderColor: "#94a3b8",
                  background: "#f1f5f9",
                },
              }}
            >
              Hủy
            </Button>

            <Button
              variant="contained"
              startIcon={<BackupIcon />}
              onClick={handleBackup}
              disabled={loading}
              sx={{
                minWidth: 130,
                height: 42,
                borderRadius: "12px",
                textTransform: "none",
                fontWeight: 700,

                background: "linear-gradient(135deg, #3b82f6, #2563eb)",
                boxShadow: "0 10px 20px rgba(59,130,246,0.25)",

                "&:hover": {
                  background: "linear-gradient(135deg, #2563eb, #1d4ed8)",
                  boxShadow: "0 12px 24px rgba(37,99,235,0.35)",
                },

                "&.Mui-disabled": {
                  background: "#93c5fd",
                  color: "#fff",
                },
              }}
            >
              Sao lưu
            </Button>
          </Stack>
        </Box>

        {/* ===== SNACKBAR ===== */}
        <Snackbar
          open={snackbar.open}
          autoHideDuration={4000}
          onClose={() =>
            setSnackbar((s) => ({ ...s, open: false }))
          }
        >
          <Alert severity={snackbar.severity}>
            {snackbar.message}
          </Alert>
        </Snackbar>
      </Card>
    </Box>
  );
}
