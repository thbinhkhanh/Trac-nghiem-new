
// src/dialog/OpenExamDialog.jsx

import React from "react";

import {
  Dialog,
  DialogContent,
  DialogActions,
  IconButton,
  Typography,
  Box,
  Button,
  Stack,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
} from "@mui/material";

import CloseIcon from "@mui/icons-material/Close";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import CircularProgress from "@mui/material/CircularProgress";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";

import { useConfig } from "../context/ConfigContext";

/* ===================== HELPERS ===================== */

// Chuẩn hóa tiếng Việt
const normalize = (value = "") =>
  String(value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .trim();

// Chuẩn hóa mã loại đề cũ sang mã mới
const normalizeExamType = (type = "") => {
  const aliases = {
    bt: "baitap",
    baitap: "baitap",
    baiTapTuan: "baitap",

    ktdk: "kiemtra",
    kiemtra: "kiemtra",
    kiemTraDinhKi: "kiemtra",

    phieuhoc: "phieuhoctap",
    phieuhocTap: "phieuhoctap",
    phieuhoctap: "phieuhoctap",
    phieuHocTap: "phieuhoctap",

    kiemtrabaicu: "kiemtrabaicu",
    kiemTraBaiCu: "kiemtrabaicu",

    ontap: "ontap",
    onTap: "ontap",

    "knowledge-arena": "knowledge-arena",
    dauTruongTriThuc: "knowledge-arena",

    "treasure-map": "treasure-map",
    diTimKhoBau: "treasure-map",
  };

  return aliases[type] || type;
};

// Lấy năm học từ tên collection
// GAME_2026-2027 -> 2026-2027
// DATA_2026_2027 -> 2026-2027
const getYearFromCollection = (collection = "") => {
  const match = collection.match(/_(\d{4})[-_](\d{4})$/);

  return match ? `${match[1]}-${match[2]}` : "";
};

// Kiểm tra collection có đúng năm học không
const isYearMatch = (doc, year) => {
  if (!year) return true;

  const collectionYear = getYearFromCollection(
    doc.collection
  );

  const documentYear = doc.namHoc || doc.schoolYear || "";

  return (
    collectionYear === year ||
    documentYear === year
  );
};

// Lấy số thứ tự tuần hoặc bài
const getNumber = (text = "") => {
  const match =
    text.match(/(tuần|bài)\s*(\d+)/i) ||
    text.match(/\d+/);

  return match
    ? parseInt(match[2] || match[0], 10)
    : 9999;
};

/* ===================== FORMAT TITLE ===================== */

// Format tên đề KTĐK
const formatExamTitle = (examName = "") => {
  if (!examName) return "";

  const name = examName.startsWith("quiz_")
    ? examName.slice(5)
    : examName;

  const parts = name.split("_");

  const classPart =
    parts.find((p) =>
      p.toLowerCase().includes("lớp")
    ) || "";

  const classNumber =
    classPart.match(/\d+/)?.[0] || "";

  const classIndex = parts.indexOf(classPart);

  let subjectPart = "";

  for (
    let i = classIndex + 1;
    i < parts.length;
    i++
  ) {
    const p = parts[i];

    if (
      !p.toLowerCase().includes("cki") &&
      !p.toLowerCase().includes("cn") &&
      !/\d{2}-\d{2}/.test(p)
    ) {
      subjectPart = p;
      break;
    }
  }

  let extraPart = "";

  for (
    let i = classIndex + 1;
    i < parts.length;
    i++
  ) {
    const p = parts[i];

    if (
      p.toLowerCase().includes("cki") ||
      p.toLowerCase() === "cn"
    ) {
      extraPart = p.toUpperCase();
      break;
    }
  }

  const match = examName.match(/\(([^)]+)\)/);
  const examLetter = match ? match[1] : "";

  return `${subjectPart} ${classNumber}${
    extraPart ? ` - ${extraPart}` : ""
  } ${examLetter ? `(${examLetter})` : ""}`.trim();
};

// Format tên đề Ôn tập
const formatOnTapTitle = (examName = "") => {
  if (!examName) return "";

  const name = examName.replace(/^quiz_/, "");
  const parts = name.split("_");

  const classPart =
    parts.find((p) => /^lớp\s*\d+/i.test(p)) || "";

  const classNumber = classPart.match(/\d+/)?.[0] || "";

  const classIndex = parts.indexOf(classPart);

  const subject = parts[classIndex + 1] || "";

  const examType = parts.find((p) =>
    /^(CKI|CKII|CN|GKI|GKII)$/i.test(p)
  );

  return `Ôn tập - ${subject} ${classNumber}${
    examType ? ` - ${examType.toUpperCase()}` : ""
  }`;
};

// Format tên đề Bài tập tuần
const formatBtTitle = (examName = "") => {
  if (!examName) return "";

  const name = examName.startsWith("quiz_")
    ? examName.slice(5)
    : examName;

  const parts = name.split("_");

  const classPart =
    parts.find((p) =>
      p.toLowerCase().includes("lớp")
    ) || "";

  const subjectPart =
    parts.find(
      (p) =>
        !p.toLowerCase().includes("lớp") &&
        !/\d+/.test(p)
    ) || "";

  const weekNumber = parts[parts.length - 1];

  const shortSubject =
    normalize(subjectPart).includes("cong")
      ? "CN"
      : "TH";

  return `${shortSubject} (tuần ${weekNumber})`;
};

// Tiêu đề GAME / ĐẤU TRƯỜNG
const getGameTitle = (doc) => {
  const name = (doc.id || "").replace(
    /^quiz_/,
    ""
  );

  const parts = name.split("_");

  const classPart =
    parts.find((p) =>
      /^lớp\s*\d+/i.test(p)
    ) || "";

  const classNumber =
    classPart.match(/\d+/)?.[0] || "";

  const classIndex = parts.indexOf(classPart);

  const subject = parts[classIndex + 1] || "";

  const week = parts[parts.length - 1];

  return ` ${subject} - Lớp ${classNumber} - Tuần ${week}`.trim();
};

/* ===================== CHECK COLLECTION ===================== */

// Nhận diện collection có hậu tố năm học
const isCollectionType = (collection = "", baseName = "") => {
  return (
    collection === baseName ||
    collection.startsWith(`${baseName}_`)
  );
};

// Kiểm tra loại đề theo mã chuẩn
const isDocMatchType = (item, type) => {
  const collection = item.collection || "";
  const normalizedType = normalizeExamType(type);

  switch (normalizedType) {
    case "baitap":
      return isCollectionType(
        collection,
        "BAITAP_TUAN"
      );

    case "kiemtra":
      return isCollectionType(
        collection,
        "NGANHANG_DE"
      );

    case "ontap":
      return isCollectionType(
        collection,
        "DE_ONTAP"
      );

    case "phieuhoctap":
      return isCollectionType(
        collection,
        "PHIEUHOCTAP"
      );

    case "kiemtrabaicu":
      return isCollectionType(
        collection,
        "KIEMTRA_BAICU"
      );

    case "knowledge-arena":
      return isCollectionType(
        collection,
        "DAUTRUONG"
      );

    case "treasure-map":
      return isCollectionType(
        collection,
        "GAME"
      );

    default:
      return false;
  }
};

/* ===================== COMPONENT ===================== */

const OpenExamDialog = ({
  open,
  onClose,
  dialogExamType,
  setDialogExamType,
  filterClass,
  setFilterClass,
  filterYear,
  setFilterYear,
  classes = [],
  loadingList,
  docList = [],
  selectedDoc,
  setSelectedDoc,
  handleOpenSelectedDoc,
  handleDeleteSelectedDoc,
  fetchQuizList,
}) => {
  const { config } = useConfig();

  const [filterSubject, setFilterSubject] =
    React.useState("tin");

  const currentExamType = normalizeExamType(
    dialogExamType
  );

  const hideYearFilter = [
    "kiemtrabaicu",
    "phieuhoctap",
    "baitap",
    "knowledge-arena",
    "treasure-map",
  ].includes(currentExamType);

  /* =====================
     NĂM HỌC
  ===================== */

  React.useEffect(() => {
    if (config?.namHoc) {
      setFilterYear(config.namHoc);
    }
  }, [config?.namHoc, setFilterYear]);

  const years = React.useMemo(() => {
    const currentYear = config?.namHoc || filterYear;

    const list = [
      "2025-2026",
      "2026-2027",
      "2027-2028",
      "2028-2029",
      "2029-2030",
    ];

    if (
      currentYear &&
      !list.includes(currentYear)
    ) {
      list.push(currentYear);
    }

    return [...new Set(list)].sort();
  }, [config?.namHoc, filterYear]);

  /* =====================
     TITLE
  ===================== */

  const getTitle = React.useCallback(
    (item) => {
      switch (currentExamType) {
        case "kiemtra":
          return formatExamTitle(item.id);

        case "ontap":
          return formatOnTapTitle(item.id);

        case "baitap":
          return formatBtTitle(item.id);

        case "knowledge-arena":
          return `Đấu trường kiến thức - ${getGameTitle(item)}`;

        case "treasure-map":
          return `Đi tìm kho báu - ${getGameTitle(item)}`;

        case "phieuhoctap": {
          const name = item.id.replace(/^quiz_/, "");
          const parts = name.split("_");

          const classPart =
            parts.find((p) => /^lớp\s*\d+/i.test(p)) || "";

          const classNumber = classPart.match(/\d+/)?.[0] || "";

          const classIndex = parts.indexOf(classPart);
          const subject = parts[classIndex + 1] || "";

          const week = parts.find(
            (p, index) =>
              index > classIndex + 1 &&
              /^\d+$/.test(p)
          );

          return `Phiếu học tập - ${subject} ${classNumber}${
            week ? ` - Tuần ${week}` : ""
          }`;
        }

        case "kiemtrabaicu": {
          const name = item.id.replace(/^quiz_/, "");
          const parts = name.split("_");

          const classPart =
            parts.find((p) => /^lớp\s*\d+/i.test(p)) || "";

          const classNumber = classPart.match(/\d+/)?.[0] || "";

          const classIndex = parts.indexOf(classPart);
          const subject = parts[classIndex + 1] || "";

          const week = parts.find(
            (p, index) =>
              index > classIndex + 1 &&
              /^\d+$/.test(p)
          );

          return `Kiểm tra bài cũ - ${subject} ${classNumber}${
            week ? ` - Tuần ${week}` : ""
          }`;
        }

        default:
          return item.id;
      }
    },
    [currentExamType]
  );

  /* =====================
     FILTER DOCUMENTS
  ===================== */

  const filteredDocs = React.useMemo(() => {
    if (!Array.isArray(docList)) return [];

    return docList
      .filter((item) =>
        isDocMatchType(item, currentExamType)
      )

      // Lọc lớp
      .filter((item) => {
        if (!filterClass) return true;

        return (
          (item.class || item.lop || "") ===
          filterClass
        );
      })

      // Lọc năm học
      .filter((item) =>
        isYearMatch(item, filterYear)
      )

      // Lọc môn cho bài tập tuần
      .filter((item) => {
        if (currentExamType !== "baitap") return true;

        if (
          !filterSubject ||
          filterSubject === "all"
        ) {
          return true;
        }

        const subject = normalize(
          item.subject || item.mon || ""
        );

        if (filterSubject === "tin") {
          return subject.includes("tin");
        }

        if (filterSubject === "congnghe") {
          return subject.includes("cong");
        }

        return true;
      })

      // Sắp xếp
      .sort((a, b) => {
        const titleA = getTitle(a);
        const titleB = getTitle(b);

        const normalizeA = normalize(titleA);
        const normalizeB = normalize(titleB);

        const getGroup = (title) => {
          if (
            title.includes("bai") ||
            title.includes("tuan")
          ) {
            return 1;
          }

          if (title.includes("on tap hoc ki")) {
            return 2;
          }

          if (title.includes("on tap cuoi nam")) {
            return 3;
          }

          return 4;
        };

        const groupA = getGroup(normalizeA);
        const groupB = getGroup(normalizeB);

        if (groupA !== groupB) {
          return groupA - groupB;
        }

        return (
          getNumber(titleA) -
          getNumber(titleB)
        );
      });
  }, [
    docList,
    currentExamType,
    filterClass,
    filterYear,
    filterSubject,
    getTitle,
  ]);

  /* =====================
     SELECT ITEM
  ===================== */

  const handleSelectDoc = (item) => {
    setSelectedDoc(item.id);
  };

  const handleOpenDoc = () => {
    if (!selectedDoc) return;

    handleOpenSelectedDoc(selectedDoc);
  };

  /* =====================
     CHANGE TYPE
  ===================== */

  const handleChangeExamType = (type) => {
    const normalizedType = normalizeExamType(type);

    setDialogExamType(normalizedType);
    setSelectedDoc("");

    fetchQuizList(
      normalizedType,
      filterYear,
      filterClass
    );
  };

  /* =====================
     DIALOG
  ===================== */

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      PaperProps={{
        sx: {
          height: "84vh",
          borderRadius: "16px",
          overflow: "hidden",
          background: "#f8fafc",
          boxShadow: "0 10px 35px rgba(0,0,0,0.12)",
          display: "flex",
          flexDirection: "column",
        },
      }}
    >
      {/* ================= HEADER ================= */}

      <Box
        sx={{
          px: 3,
          py: 1.6,
          background: "#1976d2",
          color: "#fff",
          flexShrink: 0,
        }}
      >
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
        >
          <Typography
            sx={{
              fontSize: 18,
              fontWeight: 700,
            }}
          >
            Danh sách đề kiểm tra
          </Typography>

          <IconButton
            onClick={onClose}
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

      {/* ================= FILTER ================= */}

      <Box
        sx={{
          px: 3,
          pt: 2.5,
          pb: 2,
          flexShrink: 0,
        }}
      >
        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={2}
          alignItems={{ md: "center" }}
          justifyContent="space-between"
        >
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={2}
            flexWrap="wrap"
          >
            {/* LOẠI ĐỀ */}

            <FormControl
              size="small"
              sx={{ minWidth: 160 }}
            >
              <InputLabel>Loại đề</InputLabel>

              <Select
                value={currentExamType}
                label="Loại đề"
                onChange={(e) =>
                  handleChangeExamType(e.target.value)
                }
                sx={{
                  bgcolor: "#fff",
                  borderRadius: "5px",
                  "& .MuiOutlinedInput-notchedOutline": {
                    borderColor: "#dbe2ea",
                  },
                  "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
                    borderColor: "#1976d2",
                    borderWidth: 2,
                  },
                }}
              >
                <MenuItem value="kiemtrabaicu">
                  Kiểm tra bài cũ
                </MenuItem>

                <MenuItem value="phieuhoctap">
                  Phiếu học tập
                </MenuItem>

                <MenuItem value="baitap">
                  Bài tập tuần
                </MenuItem>

                <MenuItem value="kiemtra">
                  KTĐK
                </MenuItem>

                <MenuItem value="ontap">
                  Ôn tập
                </MenuItem>

                <MenuItem value="knowledge-arena">
                  Đấu trường kiến thức
                </MenuItem>

                <MenuItem value="treasure-map">
                  Đi tìm kho báu
                </MenuItem>
              </Select>
            </FormControl>

            {/* LỚP */}

            <FormControl
              size="small"
              sx={{ minWidth: 120 }}
            >
              <InputLabel>Lớp</InputLabel>

              <Select
                value={filterClass}
                label="Lớp"
                onChange={(e) => {
                  const newClass = e.target.value;

                  setFilterClass(newClass);
                  setSelectedDoc("");

                  fetchQuizList(
                    currentExamType,
                    filterYear,
                    newClass
                  );
                }}
                sx={{
                  bgcolor: "#fff",
                  borderRadius: "5px",
                  "& .MuiOutlinedInput-notchedOutline": {
                    borderColor: "#dbe2ea",
                  },
                  "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
                    borderColor: "#1976d2",
                    borderWidth: 2,
                  },
                }}
              >
                {classes
                  .filter((lop) => {
                    const n = parseInt(
                      String(lop).replace(/\D/g, "")
                    );

                    return n >= 3 && n <= 5;
                  })
                  .map((lop) => (
                    <MenuItem
                      key={lop}
                      value={lop}
                    >
                      {lop}
                    </MenuItem>
                  ))}
              </Select>
            </FormControl>

            {/* NĂM HỌC */}

            {!hideYearFilter && (
              <FormControl
                size="small"
                sx={{ minWidth: 150 }}
              >
                <InputLabel>Năm học</InputLabel>

                <Select
                  value={filterYear}
                  label="Năm học"
                  onChange={(e) => {
                    const newYear = e.target.value;

                    setFilterYear(newYear);
                    setSelectedDoc("");

                    fetchQuizList(
                      currentExamType,
                      newYear,
                      filterClass
                    );
                  }}
                  sx={{
                    bgcolor: "#fff",
                    borderRadius: "5px",
                    "& .MuiOutlinedInput-notchedOutline": {
                      borderColor: "#dbe2ea",
                    },
                    "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
                      borderColor: "#1976d2",
                      borderWidth: 2,
                    },
                  }}
                >
                  {years.map((y) => (
                    <MenuItem key={y} value={y}>
                      {y}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}

            {/* MÔN */}

            {currentExamType === "baitap" && (
              <FormControl
                size="small"
                sx={{ minWidth: 120 }}
              >
                <InputLabel>Môn</InputLabel>

                <Select
                  value={filterSubject || "all"}
                  label="Môn"
                  onChange={(e) =>
                    setFilterSubject(e.target.value)
                  }
                  sx={{
                    bgcolor: "#fff",
                    borderRadius: "5px",
                    "& .MuiOutlinedInput-notchedOutline": {
                      borderColor: "#dbe2ea",
                    },
                    "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
                      borderColor: "#1976d2",
                      borderWidth: 2,
                    },
                  }}
                >
                  <MenuItem value="all">
                    Tất cả
                  </MenuItem>

                  <MenuItem value="tin">
                    Tin học
                  </MenuItem>

                  <MenuItem value="congnghe">
                    Công nghệ
                  </MenuItem>
                </Select>
              </FormControl>
            )}
          </Stack>

          {/* CHIP */}

          <Chip
            label={`${filteredDocs.length} đề`}
            sx={{
              bgcolor: "#e3f2fd",
              color: "#1976d2",
              fontWeight: 700,
              borderRadius: "5px",
            }}
          />
        </Stack>
      </Box>

      {/* ================= CONTENT ================= */}

      <DialogContent
        sx={{
          flex: 1,
          overflow: "hidden",
          px: 3,
          pt: 0,
          pb: 2,
        }}
      >
        <Box
          sx={{
            height: "100%",
            overflowY: "auto",
            borderRadius: "5px",
            bgcolor: "#fff",
            border: "1px solid #e2e8f0",
            p: 1.2,
            "&::-webkit-scrollbar": {
              width: 6,
            },
            "&::-webkit-scrollbar-thumb": {
              background: "#cbd5e1",
              borderRadius: 999,
            },
          }}
        >
          {loadingList ? (
            <Box
              sx={{
                height: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <CircularProgress />
            </Box>
          ) : !filteredDocs.length ? (
            <Box
              sx={{
                height: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexDirection: "column",
                color: "#94a3b8",
              }}
            >
              <DescriptionOutlinedIcon
                sx={{
                  fontSize: 52,
                  mb: 1,
                  opacity: 0.5,
                }}
              />

              <Typography fontWeight={600}>
                Không có đề nào
              </Typography>
            </Box>
          ) : (
            <Stack spacing={1}>
              {filteredDocs.map((item, index) => {
                const isSelected =
                  selectedDoc === item.id;

                return (
                  <Box
                    key={`${item.collection}_${item.id}_${index}`}
                    onClick={() =>
                      handleSelectDoc(item)
                    }
                    onDoubleClick={() =>
                      handleOpenSelectedDoc(item.id)
                    }
                    sx={{
                      p: 1.6,
                      borderRadius: "5px",
                      cursor: "pointer",
                      transition: ".18s",
                      border: isSelected
                        ? "2px solid #1976d2"
                        : "1px solid #e2e8f0",
                      bgcolor: isSelected
                        ? "#f0f7ff"
                        : "#fff",
                      "&:hover": {
                        bgcolor: "#f8fbff",
                        borderColor: "#90caf9",
                      },
                    }}
                  >
                    <Stack
                      direction="row"
                      alignItems="center"
                      spacing={1.5}
                    >
                      <Box sx={{ flex: 1 }}>
                        <Typography
                          sx={{
                            fontSize: 15,
                            fontWeight: 500,
                            color: "#1e293b",
                            lineHeight: 1.5,
                          }}
                        >
                          {getTitle(item)}
                        </Typography>

                        <Typography
                          sx={{
                            fontSize: 11,
                            color: "#94a3b8",
                            mt: 0.3,
                          }}
                        >
                          {item.namHoc ||
                            item.schoolYear ||
                            getYearFromCollection(item.collection)}
                        </Typography>
                      </Box>

                      <Box
                        sx={{
                          width: 18,
                          height: 18,
                          borderRadius: "50%",
                          border: isSelected
                            ? "5px solid #1976d2"
                            : "2px solid #cbd5e1",
                          transition: ".2s",
                          flexShrink: 0,
                        }}
                      />
                    </Stack>
                  </Box>
                );
              })}
            </Stack>
          )}
        </Box>
      </DialogContent>

      {/* ================= FOOTER ================= */}

      <DialogActions
        sx={{
          px: 3,
          pb: 3,
          pt: 1,
          justifyContent: "space-between",
          flexShrink: 0,
        }}
      >
        <Button
          onClick={onClose}
          sx={{
            textTransform: "none",
            color: "#64748b",
            fontWeight: 600,
          }}
        >
          Đóng
        </Button>

        <Stack
          direction="row"
          spacing={1.5}
        >
          <Button
            variant="outlined"
            color="error"
            disabled={!selectedDoc}
            onClick={handleDeleteSelectedDoc}
            startIcon={<DeleteOutlineIcon />}
            sx={{
              textTransform: "none",
              borderRadius: "12px",
              px: 2.5,
              fontWeight: 700,
            }}
          >
            Xóa đề
          </Button>

          <Button
            variant="contained"
            disabled={!selectedDoc}
            onClick={handleOpenDoc}
            sx={{
              textTransform: "none",
              borderRadius: "12px",
              px: 3,
              fontWeight: 700,
              boxShadow: "none",
            }}
          >
            Mở đề
          </Button>
        </Stack>
      </DialogActions>
    </Dialog>
  );
};

export default OpenExamDialog;
