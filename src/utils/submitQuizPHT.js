
import { doc, setDoc } from "firebase/firestore";

export const handleSubmitQuizPHT = async ({
  username: usernameParam,
  studentName,
  studentClass,
  studentId,
  studentInfo,
  setStudentResult,
  setSnackbar,
  setSaving,
  setSubmitted,
  questions,
  answers,
  startTime,
  durationStr,
  db,
  config,
  configData,
  selectedWeek,
  formatTime,
  capitalizeName,
  totalScore,
  maxTotalScore,
}) => {
  try {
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
      throw new Error(
        "Không xác định được tài khoản đăng nhập!"
      );
    }

    // =========================================
    // 2. KIỂM TRA HỌC SINH
    // =========================================

    if (!studentName || !studentClass || !studentId) {
      setSnackbar?.({
        open: true,
        message: "Thiếu thông tin học sinh!",
        severity: "warning",
      });
      return;
    }

    // =========================================
    // 3. KIỂM TRA CÂU HỎI
    // =========================================

    if (!Array.isArray(questions) || questions.length === 0) {
      throw new Error("Không có dữ liệu câu hỏi!");
    }

    // =========================================
    // 4. KIỂM TRA ĐIỂM
    // =========================================

    if (
      typeof totalScore !== "number" ||
      !Number.isFinite(totalScore) ||
      typeof maxTotalScore !== "number" ||
      !Number.isFinite(maxTotalScore) ||
      maxTotalScore <= 0
    ) {
      throw new Error("Không xác định được điểm bài làm!");
    }

    setSaving?.(true);

    // =========================================
    // 5. XÁC ĐỊNH NĂM HỌC
    // =========================================

    const namHoc = String(
      config?.namHoc ||
      configData?.namHoc ||
      "2026-2027"
    ).replace(/_/g, "-");

    const namHocKey = namHoc.replace(/-/g, "_");
    
    // =========================================
    // 6. XÁC ĐỊNH LỚP VÀ MÔN
    // =========================================

    const classKey = String(studentClass)
      .trim()
      .replace(/\./g, "_");

    const mon =
      config?.mon ||
      configData?.mon ||
      "";

    const subjectKey =
      mon === "Công nghệ"
        ? "CongNghe"
        : "TinHoc";

    // =========================================
    // 7. XÁC ĐỊNH TUẦN HỌC
    // =========================================

    const weekNumber = Number(
      selectedWeek ||
      configData?.tuan ||
      config?.tuan ||
      0
    );

    if (
      !Number.isInteger(weekNumber) ||
      weekNumber <= 0
    ) {
      throw new Error(
        "Không xác định được tuần học của phiếu học tập!"
      );
    }

    // =========================================
    // 8. TÍNH ĐIỂM
    // =========================================

    const diem10 =
      Math.ceil(
        ((totalScore / maxTotalScore) * 10) * 2 - 0.5
      ) / 2;

    const phanTram = Math.round(
      (totalScore / maxTotalScore) * 100
    );

    const resultText =
      phanTram >= 75
        ? "Hoàn thành tốt"
        : phanTram >= 50
          ? "Hoàn thành"
          : "Chưa hoàn thành";

    // =========================================
    // 9. THỜI GIAN LÀM BÀI
    // =========================================

    const thoiGianLamBai = durationStr || "00:00";

    const ngayLam = new Date().toLocaleDateString("vi-VN");

    // =========================================
    // 10. CẬP NHẬT KẾT QUẢ HIỂN THỊ
    // =========================================

    const tenHocSinh = capitalizeName
      ? capitalizeName(studentName)
      : studentName;

    setStudentResult?.({
      hoVaTen: tenHocSinh,
      lop: studentClass,
      diem: diem10,
      diemTN: phanTram,
    });

    // =========================================
    // 11. ĐƯỜNG DẪN FIRESTORE
    //
    // USERS/{username}/
    // DATA_{namHoc}/
    // PHIEU_HOCTAP/
    // LOP/{classKey}/
    // HOCSINH/{studentId}
    // =========================================

    

    const hsRef = doc(
      db,
      "USERS",
      username,
      `DATA_${namHocKey}`,
      "PHIEU_HOCTAP",
      "LOP",
      classKey,
      "HOCSINH",
      String(studentId)
    );

    // =========================================
    // 12. DỮ LIỆU CHUNG CỦA HỌC SINH
    // CHỈ CÓ 3 FIELD Ở CẤP NGOÀI
    // =========================================

    const studentBaseData = {
      hoVaTen: tenHocSinh,
      lop: studentClass,
      mon,
    };

    // =========================================
    // 13. DỮ LIỆU PHIẾU HỌC TẬP
    // =========================================

    const activityData = {
      pht: {
        [`tuan_${weekNumber}`]: {
          diem: diem10,
          thoiGianLamBai,
          ngayLam,
        },
      },
    };

    // =========================================
    // 14. LƯU FIRESTORE
    //
    // CẤP NGOÀI:
    // hoVaTen, lop, mon
    //
    // BÊN TRONG:
    // TinHoc hoặc CongNghe
    //   └── pht
    //        └── tuan_N
    // =========================================

    await setDoc(
      hsRef,
      {
        ...studentBaseData,
        [subjectKey]: activityData,
      },
      {
        merge: true,
      }
    );

    // =========================================
    // 15. HOÀN TẤT
    // =========================================

    setSubmitted?.(true);

    setSnackbar?.({
      open: true,
      message: "Đã lưu kết quả thành công!",
      severity: "success",
    });

  } catch (err) {
    console.error(
      "Lỗi khi lưu kết quả phiếu học tập:",
      err
    );

    setSnackbar?.({
      open: true,
      message:
        err.message || "Không lưu được phiếu học tập!",
      severity: "error",
    });

  } finally {
    setSaving?.(false);
  }
};
