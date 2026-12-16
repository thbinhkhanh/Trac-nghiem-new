
import { doc, setDoc, getDoc } from "firebase/firestore";

// =========================================
// CHUẨN HÓA LOẠI ĐỀ
// NGUỒN CHÍNH: loaiKiemTra
// =========================================

const normalizeExamType = (value) => {
  const key = String(value || "")
    .trim()
    .replace(/\s+/g, "")
    .toLowerCase();

  const aliases = {
    // Kiểm tra bài cũ
    kiemtrabaicu: "kiemtrabaicu",
    ktbc: "kiemtrabaicu",

    // Phiếu học tập
    phieuhoc: "phieuhoctap",
    phieuhoctap: "phieuhoctap",
    pht: "phieuhoctap",

    // Bài tập tuần
    bt: "baitap",
    baitap: "baitap",
    baitaptuan: "baitap",

    // Đánh giá tuần
    danhgia: "danhgia",
    danhgiatuan: "danhgia",

    // Kiểm tra định kỳ
    ktdk: "kiemtra",
    kiemtra: "kiemtra",
    kiemtradinhki: "kiemtra",

    // Ôn tập
    ontap: "ontap",

    // Đi tìm kho báu
    "treasure-map": "treasure-map",
    ditimkhobau: "treasure-map",

    // Đấu trường tri thức
    "knowledge-arena": "knowledge-arena",
    dautruongtrithuc: "knowledge-arena",
  };

  return aliases[key] || "baitap";
};

// =========================================
// XÁC ĐỊNH DẠNG HOẠT ĐỘNG
// CHỈ DÙNG loaiKiemTra
// =========================================

const getActivityType = (config = {}, configData = {}) => {
  const examType = normalizeExamType(
    configData?.loaiKiemTra || config?.loaiKiemTra
  );

  const activityMap = {
    kiemtrabaicu: "KIEMTRA_BAICU",
    kiemtra: "KIEM_TRA_DINH_KI",
    ontap: "ON_TAP",
    danhgia: "DANH_GIA_TUAN",
    baitap: "BAI_TAP_TUAN",
  };

  return activityMap[examType] || "BAI_TAP_TUAN";
};

// =========================================
// TỰ ĐỘNG NỘP BÀI
// KHÔNG KIỂM TRA CÂU CHƯA LÀM
// =========================================

export const autoSubmitQuiz = async ({
  studentName,
  studentClass,
  studentId,
  studentInfo,
  studentResult,
  setStudentResult,
  setSnackbar,
  setSaving,
  setSubmitted,
  setOpenResultDialog,
  questions,
  answers,
  startTime,
  db,
  config,
  configData,
  selectedWeek,
  getQuestionMax,
  capitalizeName,
  mapHocKyToDocKey,
  formatTime,
  exportQuizPDF,
  username: usernameParam,
}) => {
  try {
    // =========================================
    // 1. KIỂM TRA TRANG TEST
    // =========================================

    if (studentName === "Test") {
      setSnackbar({
        open: true,
        message: "Đây là trang test",
        severity: "info",
      });
      return;
    }

    // =========================================
    // 2. LẤY TÀI KHOẢN ĐĂNG NHẬP
    // =========================================

    let username = usernameParam;

    if (!username) {
      try {
        const account = JSON.parse(
          localStorage.getItem("account") || "{}"
        );

        username = account?.username;
      } catch {
        username = "";
      }
    }

    if (!username) {
      setSnackbar({
        open: true,
        message: "Không xác định được tài khoản đăng nhập!",
        severity: "error",
      });
      return;
    }

    // =========================================
    // 3. KIỂM TRA THÔNG TIN HỌC SINH
    // =========================================

    if (!studentClass || !studentName || !studentId) {
      setSnackbar({
        open: true,
        message: "Thiếu thông tin học sinh!",
        severity: "info",
      });
      return;
    }

    // =========================================
    // 4. LẤY CẤU HÌNH
    // =========================================

    const namHoc = String(
      config?.namHoc ||
      configData?.namHoc ||
      "2026-2027"
    ).replace(/_/g, "-");

    const activityType = getActivityType(config, configData);

    const classKey = String(studentClass).replace(/\./g, "_");

    const subjectKey =
      config?.mon === "Công nghệ" ||
      configData?.mon === "Công nghệ"
        ? "CongNghe"
        : "TinHoc";

    const hocKiConfig =
      configData?.hocKy || config?.hocKy || "UNKNOWN";

    const hocKiKey = mapHocKyToDocKey(hocKiConfig);

    // =========================================
    // 5. BẮT ĐẦU TÍNH ĐIỂM
    // Không kiểm tra câu chưa làm
    // =========================================

    setSaving(true);

    let total = 0;

    questions.forEach((q) => {
      const rawAnswer = answers[q.id];

      if (q.type === "single") {
        const ua = Number(rawAnswer);

        if (
          Array.isArray(q.correct)
            ? q.correct.includes(ua)
            : q.correct === ua
        ) {
          total += q.score ?? 1;
        }

      } else if (q.type === "multiple" || q.type === "image") {
        const userSet = new Set(
          Array.isArray(rawAnswer) ? rawAnswer : []
        );

        const correctSet = new Set(
          Array.isArray(q.correct) ? q.correct : [q.correct]
        );

        if (
          userSet.size === correctSet.size &&
          [...correctSet].every((x) => userSet.has(x))
        ) {
          total += q.score ?? 1;
        }

      } else if (q.type === "sort") {
        const userOrder = Array.isArray(rawAnswer)
          ? rawAnswer
          : [];

        const userTexts = userOrder.map(
          (idx) => q.options[idx]
        );

        const correctTexts = Array.isArray(q.correctTexts)
          ? q.correctTexts
          : [];

        const isCorrect =
          userOrder.length > 0 &&
          userTexts.length === correctTexts.length &&
          userTexts.every((t, i) => t === correctTexts[i]);

        if (isCorrect) {
          total += q.score ?? 1;
        }

      } else if (q.type === "matching") {
        const correctArray = Array.isArray(q.correct)
          ? q.correct
          : [];

        const userArray = Array.isArray(rawAnswer)
          ? rawAnswer
          : [];

        const isCorrect =
          userArray.length > 0 &&
          userArray.length === correctArray.length &&
          userArray.every(
            (val, i) => val === correctArray[i]
          );

        if (isCorrect) {
          total += q.score ?? 1;
        }

      } else if (q.type === "truefalse") {
        const userArray = Array.isArray(rawAnswer)
          ? rawAnswer
          : [];

        const correctArray = Array.isArray(q.correct)
          ? q.correct
          : [];

        if (userArray.length === correctArray.length) {
          const isAllCorrect = userArray.every((val, i) => {
            const originalIdx = Array.isArray(q.initialOrder)
              ? q.initialOrder[i]
              : i;

            return val === correctArray[originalIdx];
          });

          if (isAllCorrect) {
            total += q.score ?? 1;
          }
        }

      } else if (q.type === "fillblank") {
        const userAnswers = Array.isArray(rawAnswer)
          ? rawAnswer
          : [];

        const correctAnswers = Array.isArray(q.options)
          ? q.options
          : [];

        if (userAnswers.length === correctAnswers.length) {
          const isAllCorrect = correctAnswers.every(
            (correct, i) => {
              if (
                !userAnswers[i] ||
                !correct ||
                typeof correct.text !== "string"
              ) {
                return false;
              }

              return (
                String(userAnswers[i]).trim().toLowerCase() ===
                correct.text.trim().toLowerCase()
              );
            }
          );

          if (isAllCorrect) {
            total += q.score ?? 1;
          }
        }
      }
    });

    // =========================================
    // 6. TÍNH THỜI GIAN
    // =========================================

    const durationSec = startTime
      ? Math.floor((Date.now() - startTime) / 1000)
      : 0;

    const durationStr = formatTime(durationSec);

    const ngayKiemTra = new Date().toLocaleDateString("vi-VN");

    // =========================================
    // 7. ĐẾM SỐ CÂU ĐÚNG
    // =========================================

    const totalQuestions = questions.length;

    const correctCount = questions.reduce((count, q) => {
      const rawAnswer = answers[q.id];

      let isCorrect = false;

      if (q.type === "single") {
        const ua = Number(rawAnswer);

        isCorrect = Array.isArray(q.correct)
          ? q.correct.includes(ua)
          : q.correct === ua;

      } else if (q.type === "multiple" || q.type === "image") {
        const userSet = new Set(
          Array.isArray(rawAnswer) ? rawAnswer : []
        );

        const correctSet = new Set(
          Array.isArray(q.correct) ? q.correct : [q.correct]
        );

        isCorrect =
          userSet.size === correctSet.size &&
          [...correctSet].every((x) => userSet.has(x));

      } else if (q.type === "sort") {
        const userOrder = Array.isArray(rawAnswer)
          ? rawAnswer
          : [];

        const userTexts = userOrder.map(
          (i) => q.options[i]
        );

        const correctTexts = Array.isArray(q.correctTexts)
          ? q.correctTexts
          : [];

        isCorrect =
          userOrder.length > 0 &&
          userTexts.length === correctTexts.length &&
          userTexts.every((t, i) => t === correctTexts[i]);

      } else if (q.type === "matching") {
        const userArray = Array.isArray(rawAnswer)
          ? rawAnswer
          : [];

        const correctArray = Array.isArray(q.correct)
          ? q.correct
          : [];

        isCorrect =
          userArray.length > 0 &&
          userArray.length === correctArray.length &&
          userArray.every((v, i) => v === correctArray[i]);

      } else if (q.type === "truefalse") {
        const userArray = Array.isArray(rawAnswer)
          ? rawAnswer
          : [];

        const correctArray = Array.isArray(q.correct)
          ? q.correct
          : [];

        isCorrect =
          userArray.length === correctArray.length &&
          userArray.every((val, i) => {
            const idx = Array.isArray(q.initialOrder)
              ? q.initialOrder[i]
              : i;

            return val === correctArray[idx];
          });

      } else if (q.type === "fillblank") {
        const userAnswers = Array.isArray(rawAnswer)
          ? rawAnswer
          : [];

        const correctAnswers = Array.isArray(q.options)
          ? q.options
          : [];

        isCorrect =
          userAnswers.length > 0 &&
          userAnswers.length === correctAnswers.length &&
          correctAnswers.every((c, i) =>
            String(userAnswers[i] || "").trim().toLowerCase() ===
            String(c.text || "").trim().toLowerCase()
          );
      }

      return count + (isCorrect ? 1 : 0);
    }, 0);

    // =========================================
    // 8. TÍNH PHẦN TRĂM
    // =========================================

    const maxScore = questions.reduce(
      (sum, q) => sum + (q.score ?? 1),
      0
    );

    const phanTram =
      maxScore > 0
        ? Math.round((total / maxScore) * 100)
        : 0;

    // =========================================
    // 9. HIỂN THỊ KẾT QUẢ
    // =========================================

    setStudentResult({
      hoVaTen: capitalizeName(studentName),
      lop: studentClass,
      diem: total,
      diemTN: phanTram,
    });

    setSubmitted(true);
    setOpenResultDialog(true);

    // =========================================
    // 10. XUẤT PDF CHO KIỂM TRA ĐỊNH KÌ
    // =========================================

    if (
      activityType === "KIEM_TRA_DINH_KI" &&
      exportQuizPDF
    ) {
      const hocKi = window.currentHocKi || "GKI";
      const monHoc = window.currentMonHoc || "Không rõ";

      const quizTitle =
        `KTĐK ${hocKi.toUpperCase()} - ${monHoc.toUpperCase()}`;

      exportQuizPDF(
        studentInfo,
        studentInfo?.className || studentClass,
        questions,
        answers,
        total,
        durationStr,
        quizTitle
      );
    }

    // =========================================
    // 11. ĐƯỜNG DẪN FIRESTORE
    // =========================================

    const hsRef = doc(
      db,
      "USERS",
      username,
      `DATA_${namHoc}`,
      activityType,
      classKey,
      "HOCSINH",
      studentId,
      "KETQUA",
      "DIEM"
    );

    const resultText =
      phanTram >= 75
        ? "Hoàn thành tốt"
        : phanTram >= 50
        ? "Hoàn thành"
        : "Chưa hoàn thành";

    const monHocData = {
      hoVaTen: capitalizeName(studentName),
      lop: studentClass,
      mon: config?.mon || configData?.mon || "",
      diem: total,
      diemTN: phanTram,
      soCau: totalQuestions,
      soCauDung: correctCount,
      ngayLam: ngayKiemTra,
      thoiGianLamBai: durationStr,
    };

    // =========================================
    // 12. LƯU KẾT QUẢ THEO 8 DẠNG HOẠT ĐỘNG
    // =========================================

    // KIỂM TRA ĐỊNH KÌ
    if (activityType === "KIEM_TRA_DINH_KI") {
      await setDoc(
        hsRef,
        {
          ...monHocData,
          [subjectKey]: {
            ktdk: {
              [hocKiKey]: {
                lyThuyet: total,
                lyThuyetPhanTram: phanTram,
                ngayKiemTra,
                thoiGianLamBai: durationStr,
              },
            },
          },
        },
        { merge: true }
      );
    }

    // ÔN TẬP - GIỮ ĐIỂM CAO NHẤT
    else if (activityType === "ON_TAP") {
      const snap = await getDoc(hsRef);
      const data = snap.exists() ? snap.data() : {};

      const current =
        data?.[subjectKey]?.ontap?.[hocKiKey] || {};

      const oldScore = current.lyThuyet ?? 0;
      const isHigh = total > oldScore;

      const base = {
        lyThuyet: isHigh ? total : oldScore,
        phanTram: isHigh
          ? phanTram
          : current.phanTram ?? phanTram,
        ngayLam: ngayKiemTra,
        thoiGianLamBai: isHigh
          ? durationStr
          : current.thoiGianLamBai ?? durationStr,
        soLanLam: (current.soLanLam ?? 0) + 1,
      };

      await setDoc(
        hsRef,
        {
          ...monHocData,
          [subjectKey]: {
            ontap: {
              [hocKiKey]: base,
            },
          },
        },
        { merge: true }
      );
    }

    // PHIẾU HỌC TẬP
    else if (activityType === "PHIEU_HOCTAP") {
      const weekNumber = Number(selectedWeek);

      if (!weekNumber) {
        throw new Error(
          "Không xác định được tuần học của phiếu học tập!"
        );
      }

      await setDoc(
        hsRef,
        {
          ...monHocData,
          [subjectKey]: {
            pht: {
              [`tuan_${weekNumber}`]: {
                TN_diem: phanTram,
                TN_status: resultText,
                thoiGianLamBai: durationStr,
                ngayLam: ngayKiemTra,
              },
            },
          },
        },
        { merge: true }
      );
    }

    // KIỂM TRA BÀI CŨ
    else if (activityType === "KIEMTRA_BAICU") {
      const weekNumber = Number(selectedWeek);

      if (!weekNumber) {
        throw new Error(
          "Không xác định được tuần học của kiểm tra bài cũ!"
        );
      }

      await setDoc(
        hsRef,
        {
          ...monHocData,
          [subjectKey]: {
            ktbc: {
              [`tuan_${weekNumber}`]: {
                TN_diem: phanTram,
                TN_status: resultText,
                thoiGianLamBai: durationStr,
                ngayLam: ngayKiemTra,
              },
            },
          },
        },
        { merge: true }
      );
    }

    // BÀI TẬP TUẦN
    else if (activityType === "BAI_TAP_TUAN") {
      const weekNumber = Number(selectedWeek);

      if (!weekNumber) {
        throw new Error(
          "Không xác định được tuần học của bài tập tuần!"
        );
      }

      await setDoc(
        hsRef,
        {
          ...monHocData,
          [subjectKey]: {
            dgtx: {
              [`tuan_${weekNumber}`]: {
                TN_diem: phanTram,
                TN_status: resultText,
                thoiGianLamBai: durationStr,
                ngayLam: ngayKiemTra,
              },
            },
          },
        },
        { merge: true }
      );
    }

    // ĐÁNH GIÁ TUẦN
    else if (activityType === "DANH_GIA_TUAN") {
      const weekNumber = Number(selectedWeek);

      if (!weekNumber) {
        throw new Error(
          "Không xác định được tuần học của đánh giá tuần!"
        );
      }

      await setDoc(
        hsRef,
        {
          ...monHocData,
          [subjectKey]: {
            dgtx: {
              [`tuan_${weekNumber}`]: {
                status: resultText,
                ngayLam: ngayKiemTra,
              },
            },
          },
        },
        { merge: true }
      );
    }

    // ĐI TÌM KHO BÁU
    else if (activityType === "DI_TIM_KHO_BAU") {
      await setDoc(
        hsRef,
        {
          ...monHocData,
          loaiHoatDong: "Đi tìm kho báu",
          ketQua: {
            diem: total,
            diemTN: phanTram,
            soCau: totalQuestions,
            soCauDung: correctCount,
            ngayLam: ngayKiemTra,
            thoiGianLamBai: durationStr,
          },
        },
        { merge: true }
      );
    }

    // ĐẤU TRƯỜNG TRI THỨC
    else if (activityType === "DAU_TRUONG_TRI_THUC") {
      await setDoc(
        hsRef,
        {
          ...monHocData,
          loaiHoatDong: "Đấu trường tri thức",
          ketQua: {
            diem: total,
            diemTN: phanTram,
            soCau: totalQuestions,
            soCauDung: correctCount,
            ngayLam: ngayKiemTra,
            thoiGianLamBai: durationStr,
          },
        },
        { merge: true }
      );
    }

    // =========================================
    // 13. THÔNG BÁO THÀNH CÔNG
    // =========================================

    setSnackbar({
      open: true,
      message: "Tự động nộp bài và lưu kết quả thành công!",
      severity: "success",
    });

  } catch (err) {
    console.error("❌ Lỗi khi tự động nộp bài:", err);

    setSnackbar({
      open: true,
      message: err.message || "Có lỗi xảy ra khi tự động nộp bài!",
      severity: "error",
    });

  } finally {
    setSaving(false);
  }
};
