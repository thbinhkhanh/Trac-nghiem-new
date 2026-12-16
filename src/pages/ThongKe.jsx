
import React, { useEffect, useState, useContext } from "react";

import {
  Box,
  Card,
  Typography,
  FormControl,
  Select,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  IconButton,
  Tooltip,
  useMediaQuery,
} from "@mui/material";

import DownloadIcon from "@mui/icons-material/Download";

import {
  collection,
  getDocs,
  doc,
  setDoc,
  onSnapshot,
} from "firebase/firestore";

import { db } from "../firebase";

import { ConfigContext } from "../context/ConfigContext";

import { exportThongKeExcel } from "../utils/exportThongKeExcel";

export default function ThongKe() {
  // ================= CONTEXT TÀI KHOẢN =================

  const {
    config,
    setConfig,
    username,
    configLoading,
  } = useContext(ConfigContext);

  const [rowsToRender, setRowsToRender] = useState([]);

  const [loading, setLoading] = useState(false);

  const isMobile = useMediaQuery("(max-width: 768px)");

  // ================= NĂM HỌC =================

  const namHoc = String(
    config?.namHoc || "2026-2027"
  ).replace(/_/g, "-");

  const namHocKey = namHoc.replace(/-/g, "_");

  // ================= ÁNH XẠ HỌC KỲ =================

  const mapTerm = {
    "Giữa kỳ I": "GKI",
    "Cuối kỳ I": "CKI",
    "Giữa kỳ II": "GKII",
    "Cuối năm": "CN",
  };

  // ================= FIRESTORE PATH =================

  const getConfigRef = () => {
    if (!username) return null;

    return doc(
      db,
      "USERS",
      username,
      "CONFIG",
      "config"
    );
  };

  const getClassListRef = () => {
    if (!username) return null;

    return collection(
      db,
      "USERS",
      username,
      `DANHSACH_${namHocKey}`
    );
  };

  const getScoreClassRef = (lop) => {
    if (!username || !lop) return null;

    const classKey = String(lop).replace(/\./g, "_");

    return collection(
      db,
      "USERS",
      username,
      `DATA_${namHocKey}`,
      classKey,
      "HOCSINH"
    );
  };

  // ================= LẮNG NGHE CONFIG REALTIME =================

  useEffect(() => {
    if (configLoading || !username) {
      return;
    }

    const configRef = getConfigRef();

    if (!configRef) return;

    const unsubscribe = onSnapshot(
      configRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();

          setConfig((prev) => ({
            ...prev,
            ...data,
            hocKy: data.hocKy || "Giữa kỳ I",
            mon: data.mon || "Tin học",
            namHoc: data.namHoc || "2026-2027",
          }));
        } else {
          setConfig((prev) => ({
            ...prev,
            hocKy: prev?.hocKy || "Giữa kỳ I",
            mon: prev?.mon || "Tin học",
            namHoc: prev?.namHoc || "2026-2027",
          }));
        }
      },
      (err) => {
        console.error(
          "❌ Lỗi lắng nghe CONFIG:",
          err
        );
      }
    );

    return () => unsubscribe();
  }, [username, configLoading, setConfig]);

  // ================= LẤY DỮ LIỆU THỐNG KÊ =================

  const fetchThongKeData = async (
    hocKy,
    mon,
    namHocValue
  ) => {
    if (
      !username ||
      !hocKy ||
      !mon ||
      !namHocValue
    ) {
      setRowsToRender([]);
      return;
    }

    const yearKey = String(namHocValue)
      .replace(/-/g, "_");

    const selectedTerm = mapTerm[hocKy];

    if (!selectedTerm) {
      setRowsToRender([]);
      return;
    }

    const subjectKey =
      mon === "Công nghệ"
        ? "CongNghe"
        : "TinHoc";

    setLoading(true);

    try {
      // ================= 1. LẤY DANH SÁCH LỚP =================

      const classSnap = await getDocs(
        collection(
          db,
          "USERS",
          username,
          `DANHSACH_${yearKey}`
        )
      );

      const classes = classSnap.docs
        .map((d) => d.data()?.lop || d.id)
        .filter(Boolean)
        .sort((a, b) => {
          const [aMajor, aMinor = "0"] =
            String(a).split(".");

          const [bMajor, bMinor = "0"] =
            String(b).split(".");

          return (
            parseInt(aMajor, 10) -
              parseInt(bMajor, 10) ||
            aMinor.localeCompare(
              bMinor,
              undefined,
              { numeric: true }
            )
          );
        });

      // ================= 2. ĐỌC ĐIỂM TẤT CẢ CÁC LỚP =================

      const classResults = await Promise.all(
        classes.map(async (lop) => {
          const classKey = String(lop).replace(
            /\./g,
            "_"
          );

          const hsSnap = await getDocs(
            collection(
              db,
              "USERS",
              username,
              `DATA_${yearKey}`,
              classKey,
              "HOCSINH"
            )
          );

          let tot = 0;
          let hoanThanh = 0;
          let chuaHoanThanh = 0;

          hsSnap.forEach((docSnap) => {
            const hs = docSnap.data();

            const ktdk =
              hs?.[subjectKey]?.ktdk?.[
                selectedTerm
              ];

            if (!ktdk) return;

            const mucDat = String(
              ktdk.mucDat || ""
            ).trim();

            if (mucDat === "T") {
              tot++;
            } else if (mucDat === "H") {
              hoanThanh++;
            } else if (mucDat) {
              chuaHoanThanh++;
            }
          });

          const tong =
            tot + hoanThanh + chuaHoanThanh;

          return {
            lop,
            khoi: String(lop).split(".")[0],
            tot,
            hoanThanh,
            chuaHoanThanh,

            totTL: tong
              ? ((tot / tong) * 100).toFixed(1)
              : "",

            hoanThanhTL: tong
              ? ((hoanThanh / tong) * 100).toFixed(1)
              : "",

            chuaHoanThanhTL: tong
              ? ((chuaHoanThanh / tong) * 100).toFixed(1)
              : "",
          };
        })
      );

      // ================= 3. GOM THEO KHỐI =================

      const grouped = {};

      classResults.forEach((c) => {
        if (!grouped[c.khoi]) {
          grouped[c.khoi] = [];
        }

        grouped[c.khoi].push(c);
      });

      const rows = [];

      Object.keys(grouped)
        .sort(
          (a, b) =>
            parseInt(a, 10) - parseInt(b, 10)
        )
        .forEach((khoi) => {
          let kTot = 0;
          let kH = 0;
          let kC = 0;
          let kTong = 0;

          grouped[khoi].forEach((c) => {
            kTot += c.tot;
            kH += c.hoanThanh;
            kC += c.chuaHoanThanh;

            kTong +=
              c.tot +
              c.hoanThanh +
              c.chuaHoanThanh;

            rows.push({
              type: "class",
              label: c.lop,
              khoi,
              ...c,
            });
          });

          rows.push({
            type: "khoi",
            label: `KHỐI ${khoi}`,
            khoi,

            tot: kTot,
            hoanThanh: kH,
            chuaHoanThanh: kC,

            totTL: kTong
              ? ((kTot / kTong) * 100).toFixed(1)
              : "",

            hoanThanhTL: kTong
              ? ((kH / kTong) * 100).toFixed(1)
              : "",

            chuaHoanThanhTL: kTong
              ? ((kC / kTong) * 100).toFixed(1)
              : "",
          });
        });

      // ================= 4. TỔNG KẾT TOÀN TRƯỜNG =================

      const total = rows
        .filter((r) => r.type === "khoi")
        .reduce(
          (acc, r) => {
            acc.tot += r.tot;
            acc.hoanThanh += r.hoanThanh;
            acc.chuaHoanThanh +=
              r.chuaHoanThanh;

            return acc;
          },
          {
            tot: 0,
            hoanThanh: 0,
            chuaHoanThanh: 0,
          }
        );

      const tongAll =
        total.tot +
        total.hoanThanh +
        total.chuaHoanThanh;

      setRowsToRender([
        ...rows,
        {
          type: "truong",
          label: "TRƯỜNG",
          ...total,

          totTL: tongAll
            ? (
                (total.tot / tongAll) *
                100
              ).toFixed(1)
            : "",

          hoanThanhTL: tongAll
            ? (
                (total.hoanThanh / tongAll) *
                100
              ).toFixed(1)
            : "",

          chuaHoanThanhTL: tongAll
            ? (
                (total.chuaHoanThanh / tongAll) *
                100
              ).toFixed(1)
            : "",
        },
      ]);
    } catch (err) {
      console.error(
        "❌ Lỗi khi thống kê:",
        err
      );

      setRowsToRender([]);
    } finally {
      setLoading(false);
    }
  };

  // ================= TỰ ĐỘNG LOAD THỐNG KÊ =================

  useEffect(() => {
    if (
      configLoading ||
      !username ||
      !config?.hocKy ||
      !config?.mon ||
      !config?.namHoc
    ) {
      setRowsToRender([]);
      return;
    }

    let cancelled = false;

    const loadData = async () => {
      await fetchThongKeData(
        config.hocKy,
        config.mon,
        config.namHoc
      );
    };

    loadData();

    return () => {
      cancelled = true;
    };
  }, [
    username,
    configLoading,
    config?.hocKy,
    config?.mon,
    config?.namHoc,
  ]);

  // ================= CHỌN MÔN =================

  const handleMonChange = async (e) => {
    const newMon = e.target.value;

    if (!username) return;

    const configRef = getConfigRef();

    if (!configRef) return;

    try {
      await setDoc(
        configRef,
        {
          mon: newMon,
        },
        {
          merge: true,
        }
      );

      setConfig((prev) => ({
        ...prev,
        mon: newMon,
      }));
    } catch (err) {
      console.error(
        "❌ Lỗi cập nhật môn:",
        err
      );
    }
  };

  // ================= RENDER BẢNG =================

  const renderRows = (rows) => {
    const khoiMap = {};

    rows.forEach((row) => {
      if (row.type === "class") {
        if (!khoiMap[row.khoi]) {
          khoiMap[row.khoi] = 0;
        }

        const total =
          (row.tot || 0) +
          (row.hoanThanh || 0) +
          (row.chuaHoanThanh || 0);

        khoiMap[row.khoi] += total;
      }
    });

    return rows
      .filter((row) => {
        if (row.type === "class") {
          const total =
            (row.tot || 0) +
            (row.hoanThanh || 0) +
            (row.chuaHoanThanh || 0);

          return total > 0;
        }

        if (row.type === "khoi") {
          return khoiMap[row.khoi] > 0;
        }

        return true;
      })
      .map((row, idx) => {
        const isKhoi = row.type === "khoi";
        const isTruong = row.type === "truong";

        const siSo =
          (row.tot || 0) +
          (row.hoanThanh || 0) +
          (row.chuaHoanThanh || 0);

        const display = (val) => {
          if (
            val === "" ||
            val === null ||
            val === undefined ||
            Number(val) === 0
          ) {
            return "";
          }

          return val;
        };

        const rowStyle = isTruong
          ? { backgroundColor: "#ffe5e5" }
          : isKhoi
          ? { backgroundColor: "#e0f0ff" }
          : {};

        const textColor = isKhoi
          ? "#1976d2"
          : isTruong
          ? "#d32f2f"
          : "inherit";

        const fontWeight =
          isKhoi || isTruong ? "bold" : 500;

        return (
          <TableRow
            key={`${row.label}-${idx}`}
            sx={rowStyle}
          >
            <TableCell
              align="center"
              sx={{
                fontWeight,
                color: textColor,
                borderRight: "1px solid #ccc",
              }}
            >
              {row.label}
            </TableCell>

            <TableCell
              align="center"
              sx={{ fontWeight }}
            >
              {display(siSo)}
            </TableCell>

            <TableCell
              align="center"
              sx={{ fontWeight }}
            >
              {display(row.tot)}
            </TableCell>

            <TableCell
              align="center"
              sx={{ fontWeight }}
            >
              {display(row.totTL)}
            </TableCell>

            <TableCell
              align="center"
              sx={{ fontWeight }}
            >
              {display(row.hoanThanh)}
            </TableCell>

            <TableCell
              align="center"
              sx={{ fontWeight }}
            >
              {display(row.hoanThanhTL)}
            </TableCell>

            <TableCell
              align="center"
              sx={{ fontWeight }}
            >
              {display(row.chuaHoanThanh)}
            </TableCell>

            <TableCell
              align="center"
              sx={{ fontWeight }}
            >
              {display(row.chuaHoanThanhTL)}
            </TableCell>
          </TableRow>
        );
      });
  };

  // ================= GIAO DIỆN =================

  return (
    <Box
      sx={{
        minHeight: "100vh",
        backgroundColor: "#e3f2fd",
        pt: 3,
      }}
    >
      <Card
        elevation={6}
        sx={{
          p: 4,
          borderRadius: 3,
          maxWidth: 800,
          mx: "auto",
          position: "relative",
        }}
      >
        {/* NÚT XUẤT EXCEL */}

        <Box
          sx={{
            position: "absolute",
            top: 12,
            left: 12,
          }}
        >
          <Tooltip title="Tải xuống Excel" arrow>
            <IconButton
              onClick={() =>
                exportThongKeExcel(
                  rowsToRender,
                  config
                )
              }
              disabled={!rowsToRender.length}
              sx={{
                color: "primary.main",
                bgcolor: "white",
                boxShadow: 2,
                "&:hover": {
                  bgcolor: "primary.light",
                  color: "white",
                },
              }}
            >
              <DownloadIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>

        {/* TIÊU ĐỀ */}

        <Typography
          variant="h5"
          fontWeight="bold"
          color="primary"
          gutterBottom
          sx={{
            textAlign: "center",
            mb: 2,
          }}
        >
          {`THỐNG KÊ ${
            config?.hocKy?.toUpperCase() || ""
          }`}
        </Typography>

        {/* CHỌN MÔN */}

        <Box
          sx={{
            textAlign: "center",
            mb: 2,
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            gap: 2,
            flexWrap: "wrap",
          }}
        >
          <Typography
            variant="body1"
            sx={{ fontWeight: "bold" }}
          >
            Môn:
          </Typography>

          <FormControl
            size="small"
            sx={{ minWidth: 120 }}
          >
            <Select
              value={config?.mon || "Tin học"}
              onChange={handleMonChange}
              disabled={!username || configLoading}
            >
              <MenuItem value="Tin học">
                Tin học
              </MenuItem>

              <MenuItem value="Công nghệ">
                Công nghệ
              </MenuItem>
            </Select>
          </FormControl>
        </Box>

        {/* BẢNG THỐNG KÊ */}

        <TableContainer component={Paper}>
          <Table
            size="small"
            sx={{ border: "1px solid #ccc" }}
          >
            <TableHead>
              <TableRow
                sx={{
                  backgroundColor: "#1976d2",
                  "& th": {
                    color: "white",
                    fontWeight: "bold",
                    textAlign: "center",
                    border: "1px solid #fff",
                  },
                }}
              >
                <TableCell rowSpan={2}>
                  KHỐI / LỚP
                </TableCell>

                <TableCell rowSpan={2}>
                  SĨ SỐ
                </TableCell>

                <TableCell colSpan={2}>
                  TỐT
                </TableCell>

                <TableCell colSpan={2}>
                  HT
                </TableCell>

                <TableCell colSpan={2}>
                  CHƯA HT
                </TableCell>
              </TableRow>

              <TableRow
                sx={{
                  backgroundColor: "#1976d2",
                  "& th": {
                    color: "white",
                    textAlign: "center",
                    border: "1px solid #fff",
                  },
                }}
              >
                <TableCell>SL</TableCell>
                <TableCell>TL</TableCell>
                <TableCell>SL</TableCell>
                <TableCell>TL</TableCell>
                <TableCell>SL</TableCell>
                <TableCell>TL</TableCell>
              </TableRow>
            </TableHead>

            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell
                    colSpan={8}
                    align="center"
                    sx={{ py: 3 }}
                  >
                    Đang tải dữ liệu...
                  </TableCell>
                </TableRow>
              ) : !username ? (
                <TableRow>
                  <TableCell
                    colSpan={8}
                    align="center"
                    sx={{ py: 3 }}
                  >
                    Chưa xác định tài khoản đăng nhập.
                  </TableCell>
                </TableRow>
              ) : (
                renderRows(rowsToRender)
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>
    </Box>
  );
}
