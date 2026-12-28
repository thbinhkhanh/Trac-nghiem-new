
import { doc, setDoc, getDoc } from "firebase/firestore";

// =========================================
// CHUẨN HÓA LOẠI ĐỀ
// =========================================

const normalizeExamType = (value) => {
  const key = String(value || "")
    .trim()
    .replace(/\s+/g, "")
    .toLowerCase();

  const aliases = {
    kiemtrabaicu: "kiemtrabaicu",
    ktbc: "kiemtrabaicu",

    phieuhoc: "phieuhoctap",
    phieuhoctap: "phieuhoctap",
    pht: "phieuhoctap",

    bt: "baitap",
    baitap: "baitap",
    baitaptuan: "baitap",

    danhgia: "danhgia",
    danhgiatuan: "danhgia",

    ktdk: "kiemtra",
    kiemtra: "kiemtra",
    kiemtradinhki: "kiemtra",

    ontap: "ontap",

    "treasure-map": "treasure-map",
    ditimkhobau: "treasure-map",

    "knowledge-arena": "knowledge-arena",
    dautruongtrithuc: "knowledge-arena",
  };

  return aliases[key] || "baitap";
};

// =========================================
// XÁC ĐỊNH DẠNG HOẠT ĐỘNG
// =========================================

const getActivityType = (config = {}, configData = {}) => {
  const examType = normalizeExamType(
    configData?.loaiKiemTra || config?.loaiKiemTra
  );

  const activityMap = {
    kiemtrabaicu: "KIEMTRA_BAICU",
    phieuhoctap: "PHIEU_HOCTAP",
    kiemtra: "KIEM_TRA_DINH_KI",
    ontap: "ON_TAP",
    danhgia: "DANH_GIA_TUAN",
    baitap: "BAI_TAP_TUAN",
    "treasure-map": "DI_TIM_KHO_BAU",
    "knowledge-arena": "DAU_TRUONG_TRI_THUC",
  };

  return activityMap[examType] || "BAI_TAP_TUAN";
};

export const handleSubmitQuiz = async ({
  studentName,
  studentClass,
  studentId,
  studentInfo,
  studentResult,
  setStudentResult,
  setSnackbar,
  setSaving,
  setSubmitted,
  setOpenAlertDialog,
  setUnansweredQuestions,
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
    if (studentName === "Test") {
      setSnackbar({
        open: true,
        message: "Đây là trang test",
        severity: "info",
      });
      return;
    }

    // =========================================
    // 1. LẤY TÀI KHOẢN ĐĂNG NHẬP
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
    // 2. KIỂM TRA THÔNG TIN HỌC SINH
    // =========================================

    if (!studentClass || !studentName || !studentId) {
      setSnackbar({
        open: true,
        message: "Thiếu thông tin học sinh!",
        severity: "info",
      });
      return;
    }

    const namHoc = String(
      config?.namHoc ||
        configData?.namHoc ||
        "2026-2027"
    ).replace(/_/g, "-");

    const activityType = getActivityType(config, configData);

    const classKey = String(studentClass)
      .trim()
      .replace(/\./g, "_");

    const subjectKey =
      config?.mon === "Công nghệ" ||
      configData?.mon === "Công nghệ"
        ? "CongNghe"
        : "TinHoc";

    const hocKiConfig =
      configData?.hocKy || config?.hocKy || "UNKNOWN";

    const rawHocKiKey =
      typeof mapHocKyToDocKey === "function"
        ? mapHocKyToDocKey(hocKiConfig)
        : hocKiConfig;

    const hocKiKey =
      rawHocKiKey && String(rawHocKiKey).trim() !== ""
        ? String(rawHocKiKey).trim()
        : "CHUNG";

    // =========================================
    // 3. KIỂM TRA CÂU CHƯA TRẢ LỜI
    // =========================================

    const unanswered = questions.filter((q) => {
      const a = answers[q.id];

      if (q.type === "single") {
        return a === undefined || a === null || a === "";
      }

      if (q.type === "multiple") {
        return !Array.isArray(a) || a.length === 0;
      }

      if (q.type === "image") {
        const isSingle =
          Array.isArray(q.correct) && q.correct.length === 1;

        if (isSingle) {
          return a === undefined || a === null || a.length === 0;
        }

        return !Array.isArray(a) || a.length === 0;
      }

      if (q.type === "truefalse") {
        return !Array.isArray(a) || a.length !== q.options.length;
      }

      if (q.type === "fillblank") {
        return !Array.isArray(a) || a.some((v) => !v);
      }

      return false;
    });

    if (unanswered.length > 0) {
      setUnansweredQuestions(
        unanswered.map(
          (q) => questions.findIndex((item) => item.id === q.id) + 1
        )
      );

      setOpenAlertDialog(true);
      return;
    }

    // =========================================
    // 4. BẮT ĐẦU TÍNH ĐIỂM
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
        const defaultOrder = q.options.map((_, idx) => idx);

        const userOrder =
          Array.isArray(rawAnswer) && rawAnswer.length > 0
            ? rawAnswer
            : defaultOrder;

        const userTexts = userOrder.map((idx) => q.options[idx]);

        const correctTexts = Array.isArray(q.correctTexts)
          ? q.correctTexts
          : [];

        const isCorrect =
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
          userArray.every((val, i) => val === correctArray[i]);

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
    // 5. TÍNH ĐIỂM THANG 10
    // RIÊNG KTĐK GIỮ NGUYÊN ĐIỂM GỐC
    // =========================================

    const maxScore = questions.reduce(
      (sum, q) => sum + (q.score ?? 1),
      0
    );

    const diemThang10 =
      maxScore > 0
        ? Number(((total / maxScore) * 10).toFixed(1))
        : 0;

    // Chỉ tính phần trăm cho KTĐK
    const phanTram =
      maxScore > 0
        ? Math.round((total / maxScore) * 100)
        : 0;

    const diemLuu =
      activityType === "KIEM_TRA_DINH_KI"
        ? total
        : diemThang10;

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
        const userOrder =
          Array.isArray(rawAnswer) && rawAnswer.length > 0
            ? rawAnswer
            : q.options.map((_, i) => i);

        const userTexts = userOrder.map((i) => q.options[i]);

        const correctTexts = Array.isArray(q.correctTexts)
          ? q.correctTexts
          : [];

        isCorrect =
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
          userAnswers.length === correctAnswers.length &&
          correctAnswers.every(
            (c, i) =>
              String(userAnswers[i] || "").trim().toLowerCase() ===
              String(c.text || "").trim().toLowerCase()
          );
      }

      return count + (isCorrect ? 1 : 0);
    }, 0);

    // =========================================
    // 8. HIỂN THỊ KẾT QUẢ
    // =========================================

    setStudentResult({
      hoVaTen: capitalizeName(studentName),
      lop: studentClass,
      diem: diemLuu,
    });

    setSubmitted(true);
    setOpenResultDialog(true);

    // =========================================
    // 9. XUẤT PDF CHO KIỂM TRA ĐỊNH KÌ
    // =========================================

    if (activityType === "KIEM_TRA_DINH_KI" && exportQuizPDF) {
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
    // 10. ĐƯỜNG DẪN FIRESTORE
    // =========================================

    const hsRef = doc(
      db,
      "USERS",
      username,
      `DATA_${namHoc.replace(/-/g, "_")}`,
      activityType,
      "LOP",
      classKey,
      "HOCSINH",
      String(studentId)
    );

    // =========================================
    // 11. DỮ LIỆU CHUNG
    // =========================================

    const studentBaseData = {
      hoVaTen: capitalizeName(studentName),
      lop: studentClass,
      mon: config?.mon || configData?.mon || "",
    };

    const resultText =
      activityType === "KIEM_TRA_DINH_KI"
        ? null
        : diemThang10 >= 8
        ? "Hoàn thành tốt"
        : diemThang10 >= 5
        ? "Hoàn thành"
        : "Chưa hoàn thành";

    // =========================================
    // 12. DỮ LIỆU THEO TỪNG DẠNG HOẠT ĐỘNG
    // =========================================

    let activityData = {};

    // -----------------------------------------
    // KIỂM TRA ĐỊNH KỲ - GIỮ NGUYÊN
    // -----------------------------------------

    if (activityType === "KIEM_TRA_DINH_KI") {
      activityData = {
        ktdk: {
          [hocKiKey]: {
            lyThuyet: total,
            ngayKiemTra,
            thoiGianLamBai: durationStr,
          },
        },
      };
    }

    // -----------------------------------------
    // ÔN TẬP
    // -----------------------------------------

    else if (activityType === "ON_TAP") {
      const hocKy = String(
        configData?.hocKy || config?.hocKy || ""
      ).trim();

      const hocKiMap = {
        "Giữa kỳ I": "GKI",
        "Cuối kỳ I": "CKI",
        "Giữa kỳ II": "GKII",
        "Cuối năm": "CN",
        GKI: "GKI",
        CKI: "CKI",
        GKII: "GKII",
        CN: "CN",
      };

      const hocKiKey = hocKiMap[hocKy];

      if (!hocKiKey) {
        throw new Error(
          `Không xác định được học kỳ: ${hocKy || "chưa có cấu hình"}`
        );
      }

      // Đọc số lần làm trước đó
      const oldSnap = await getDoc(hsRef);

      const oldData = oldSnap.exists()
        ? oldSnap.data()
        : {};

      const soLanLamCu =
        Number(
          oldData?.[subjectKey]?.[hocKiKey]?.soLanLam
        ) || 0;

      // Lưu kết quả mới và tăng số lần làm
      activityData = {
        [hocKiKey]: {
          diem: diemThang10,
          ngayLam: ngayKiemTra,
          thoiGianLamBai: durationStr,
          soLanLam: soLanLamCu + 1,
        },
      };
    }

    // -----------------------------------------
    // BÀI TẬP TUẦN
    // -----------------------------------------

    else if (activityType === "BAI_TAP_TUAN") {
      const weekNumber = Number(
        selectedWeek || configData?.tuan || config?.tuan || 0
      );

      if (!weekNumber) {
        throw new Error(
          "Không xác định được tuần học của bài tập tuần!"
        );
      }

      activityData = {
        dgtx: {
          [`tuan_${weekNumber}`]: {
            diem: diemThang10,
            thoiGianLamBai: durationStr,
            ngayLam: ngayKiemTra,
          },
        },
      };
    }

    // -----------------------------------------
    // PHIẾU HỌC TẬP
    // -----------------------------------------

    /*else if (activityType === "PHIEU_HOCTAP") {
      const weekNumber = Number(
        selectedWeek || configData?.tuan || config?.tuan || 0
      );

      if (!weekNumber) {
        throw new Error(
          "Không xác định được tuần học của phiếu học tập!"
        );
      }

      activityData = {
        pht: {
          [`tuan_${weekNumber}`]: {
            diem: diemThang10,
            thoiGianLamBai: durationStr,
            ngayLam: ngayKiemTra,
          },
        },
      };
    }*/

    // -----------------------------------------
    // KIỂM TRA BÀI CŨ
    // -----------------------------------------

    else if (activityType === "KIEMTRA_BAICU") {
      const weekNumber = Number(
        selectedWeek || configData?.tuan || config?.tuan || 0
      );

      if (!weekNumber) {
        throw new Error(
          "Không xác định được tuần học của kiểm tra bài cũ!"
        );
      }

      activityData = {
        ktbc: {
          [`tuan_${weekNumber}`]: {
            diem: diemThang10,
            thoiGianLamBai: durationStr,
            ngayLam: ngayKiemTra,
          },
        },
      };
    }

    // -----------------------------------------
    // ĐÁNH GIÁ TUẦN
    // -----------------------------------------

    else if (activityType === "DANH_GIA_TUAN") {
      const weekNumber = Number(
        selectedWeek || configData?.tuan || config?.tuan || 0
      );

      if (!weekNumber) {
        throw new Error(
          "Không xác định được tuần học của đánh giá tuần!"
        );
      }

      activityData = {
        dgtx: {
          [`tuan_${weekNumber}`]: {
            status: resultText,
            ngayLam: ngayKiemTra,
          },
        },
      };
    }

    // -----------------------------------------
    // ĐI TÌM KHO BÁU
    // -----------------------------------------

    /*else if (activityType === "DI_TIM_KHO_BAU") {
      activityData = {
        ditimkhobau: {
          ketQua: {
            diem: diemThang10,
            ngayLam: ngayKiemTra,
            thoiGianLamBai: durationStr,
          },
        },
      };
    }*/

    // -----------------------------------------
    // ĐẤU TRƯỜNG TRI THỨC
    // -----------------------------------------

    /*else if (activityType === "DAU_TRUONG_TRI_THUC") {
      activityData = {
        dautruongtrithuc: {
          ketQua: {
            diem: diemThang10,
            ngayLam: ngayKiemTra,
            thoiGianLamBai: durationStr,
          },
        },
      };
    }*/

    else {
      throw new Error(
        `Loại hoạt động không được hỗ trợ: ${activityType}`
      );
    }

    // =========================================
    // 13. LƯU FIRESTORE
    // =========================================

    await setDoc(
      hsRef,
      {
        ...studentBaseData,
        [subjectKey]: activityData,
      },
      { merge: true }
    );

    // =========================================
    // 14. THÔNG BÁO THÀNH CÔNG
    // =========================================

    setSnackbar({
      open: true,
      message: "Đã lưu kết quả thành công!",
      severity: "success",
    });

  } catch (err) {
    console.error("❌ Lỗi khi lưu điểm:", err);

    setSnackbar({
      open: true,
      message: err.message || "Có lỗi xảy ra khi lưu kết quả!",
      severity: "error",
    });
  } finally {
    setSaving(false);
  }
};
