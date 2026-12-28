import {
  doc,
  getDoc,
  collection,
  getDocs,
} from "firebase/firestore";

/* ===================== HELPERS ===================== */

// Lấy username từ localStorage
const getCurrentUsername = () => {
  try {
    const account = JSON.parse(
      localStorage.getItem("account") || "{}"
    );

    return account?.username || "";
  } catch (error) {
    console.error("Không đọc được tài khoản:", error);
    return "";
  }
};

// Chuẩn hóa năm học: 2026-2027
const normalizeYear = (namHoc = "") => {
  const match = String(namHoc).match(
    /(\d{4})[-_](\d{4})/
  );

  return match
    ? `${match[1]}-${match[2]}`
    : "";
};

// Tạo tên collection theo năm học
const getYearCollection = (baseName, namHoc) => {
  const year = normalizeYear(namHoc);

  return year ? `${baseName}_${year}` : "";
};

// Lấy số lớp
const getClassNumber = (classLabel = "") => {
  return String(classLabel).match(/\d+/)?.[0] || "";
};

// Chuẩn hóa chuỗi để so sánh
const normalizeText = (value = "") => {
  return String(value)
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
};

// Thông báo lỗi
const showNotFound = (setNotFoundMessage, message) => {
  setNotFoundMessage?.(message);
  return null;
};

// Kiểm tra document tồn tại
const checkExamDocument = async ({
  db,
  username,
  collectionName,
  docId,
}) => {
  if (!collectionName || !docId) {
    return null;
  }

  const examRef = doc(
    db,
    "USERS",
    username,
    collectionName,
    docId
  );

  const examSnap = await getDoc(examRef);

  if (!examSnap.exists()) {
    return null;
  }

  return {
    docId,
    collectionName,
    username,
  };
};

// Tìm document trong collection theo điều kiện
const findExamDocument = async ({
  db,
  username,
  collectionName,
  predicate,
}) => {
  const examCollection = collection(
    db,
    "USERS",
    username,
    collectionName
  );

  const snap = await getDocs(examCollection);

  return snap.docs.find(predicate) || null;
};

/* ===================== MAIN FUNCTION ===================== */

export const getQuizDocId = async ({
  db,
  username,
  configData = {},
  namHoc,
  classLabel,
  hocKiFromConfig,
  monHocFromConfig,
  studentInfo = {},
  setNotFoundMessage,
  examType,
}) => {
  try {
    /* =====================
1. KIỂM TRA TÀI KHOẢN
    ===================== */

    const currentUsername =
      username || getCurrentUsername();

    if (!currentUsername) {
      return showNotFound(
        setNotFoundMessage,
        "❌ Không xác định được tài khoản đăng nhập!"
      );
    }

    /* =====================
2. KIỂM TRA NĂM HỌC
    ===================== */

    const currentYear = normalizeYear(
      namHoc || configData.namHoc
    );

    if (!currentYear) {
      return showNotFound(
        setNotFoundMessage,
        "❌ Không xác định được năm học!"
      );
    }

    const yearKey = currentYear
      .split("-")
      .map((year) => year.slice(-2))
      .join("-");

    /* =====================
3. HỌC KỲ
    ===================== */

    const hocKiMap = {
      "Cuối kỳ I": "CKI",
      "Giữa kỳ I": "GKI",
      "Giữa kỳ II": "GKII",
      "Cuối năm": "CN",
    };

    const hocKiCode =
      hocKiMap[
        hocKiFromConfig || configData.hocKy
      ] || "";

    /* =====================
4. THÔNG TIN LỚP / MÔN / TUẦN
    ===================== */

    const classValue =
      studentInfo.className ||
      classLabel ||
      configData.lop ||
      "";

    const classNumber = getClassNumber(classValue);

    const subject = String(
      studentInfo.mon ||
      monHocFromConfig ||
      configData.mon ||
      ""
    ).trim();

    const week = Number(
      studentInfo.selectedWeek ||
      configData.deTuan ||
      configData.tuan ||
      0
    );

    const selectedDocId = String(
      configData.deTracNghiem || ""
    ).trim();

    const configuredCollection = String(
      configData.collection || ""
    ).trim();

    /* =====================
5. XÁC ĐỊNH LOẠI ĐỀ
    ===================== */

    const normalizedType = normalizeText(
      configData.loaiKiemTra ||
      examType ||
      ""
    );

      /* =====================
6. HÀM MỞ ĐỀ THEO COLLECTION
    ===================== */

    const openExam = async (
      baseName,
      docId,
      errorMessage
    ) => {
      // Ưu tiên collection được lưu trong CONFIG.
      // Nếu không có thì mới sử dụng collection mặc định theo năm học.
      const collectionName =
        configuredCollection ||
        getYearCollection(baseName, currentYear);

      if (!docId) {
        return showNotFound(
          setNotFoundMessage,
          errorMessage || "❌ Chưa xác định được mã đề!"
        );
      }

      const result = await checkExamDocument({
        db,
        username: currentUsername,
        collectionName,
        docId,
      });

      if (!result) {
        console.error("KHÔNG TÌM THẤY ĐỀ:", {
          username: currentUsername,
          collectionName,
          docId,
          path: `USERS/${currentUsername}/${collectionName}/${docId}`,
        });

        return showNotFound(
          setNotFoundMessage,
          `❌ Không tìm thấy đề: ${docId}`
        );
      }

      return result;
    };

    /* =====================
7. KIỂM TRA BÀI CŨ
       KIEMTRA_BAICU
    ===================== */

    if (
      normalizedType === "kiemtrabaicu" ||
      configData.kiemTraBaiCu === true
    ) {
      const collectionName =
        configuredCollection ||
        getYearCollection("KIEMTRA_BAICU", currentYear);

      const docId = selectedDocId;

      if (!docId) {
        return showNotFound(
          setNotFoundMessage,
          "❌ Chưa có mã đề kiểm tra bài cũ trong cấu hình!"
        );
      }

      const result = await checkExamDocument({
        db,
        username: currentUsername,
        collectionName,
        docId,
      });

      if (!result) {
        return showNotFound(
          setNotFoundMessage,
          `❌ Không tìm thấy đề kiểm tra bài cũ: ${docId}`
        );
      }

      return result;
    }

    /* =====================
8. BÀI TẬP TUẦN
       BAITAP_TUAN
    ===================== */

    if (
      normalizedType === "baitap" ||
      normalizedType === "baitaptuan" ||
      configData.baiTapTuan === true
    ) {
      const collectionName =
        configuredCollection ||
        getYearCollection("BAITAP_TUAN", currentYear);

      const docId = selectedDocId;

      if (!docId) {
        return showNotFound(
          setNotFoundMessage,
          "❌ Chưa có mã đề bài tập trong cấu hình!"
        );
      }

      const result = await checkExamDocument({
        db,
        username: currentUsername,
        collectionName,
        docId,
      });

      if (!result) {
        return showNotFound(
          setNotFoundMessage,
          `❌ Không tìm thấy bài tập: ${docId}`
        );
      }

      return result;
    }

    /* =====================
9. KIỂM TRA ĐỊNH KỲ
       DÙNG COLLECTION TRONG CONFIG
    ===================== */

      /* =====================
    9. KIỂM TRA ĐỊNH KỲ
      DÒ MÃ ĐỀ TRONG DETHI
      SAU ĐÓ MỞ ĐÚNG ĐỀ TRONG NGANHANG_DE
    ===================== */

    if (
  normalizedType === "kiemtra" ||
  normalizedType === "kiemtradinhki" ||
  configData.kiemTraDinhKi === true
) {
  // 1. Xác định khối từ lớp học sinh
  // Ví dụ: 2.5 -> 2, 3.2 -> 3, 4.8 -> 4, 5.1 -> 5
  if (!classNumber) {
    return showNotFound(
      setNotFoundMessage,
      "❌ Không xác định được khối lớp!"
    );
  }

  if (!subject || !hocKiCode) {
    return showNotFound(
      setNotFoundMessage,
      "❌ Thiếu thông tin môn học hoặc học kỳ!"
    );
  }

  // 2. Tạo tiền tố mã đề theo khối, môn, học kỳ, năm học
  // Ví dụ: quiz_Lớp 3_Tin học_CKI_26-27
  const examPrefix = [
    "quiz",
    `Lớp ${classNumber}`,
    subject,
    hocKiCode,
    yearKey,
  ].join("_");

  // 3. Collection chứa danh sách đề được chọn
  const danhSachDeCollection = getYearCollection(
    "DETHI",
    currentYear
  );

  // 4. Tìm document đề được chọn trong DETHI
  const selectedExam = await findExamDocument({
    db,
    username: currentUsername,
    collectionName: danhSachDeCollection,
    predicate: (item) =>
      item.id === examPrefix ||
      item.id.startsWith(`${examPrefix} (`),
  });

  if (!selectedExam) {
    return showNotFound(
      setNotFoundMessage,
      `❌ Không tìm thấy đề được chọn: ${examPrefix}`
    );
  }

  // 5. Lấy nguyên document ID, giữ cả hậu tố (A), (B)...
  const selectedExamId = selectedExam.id;

  // 6. Collection ngân hàng đề
  const nganHangCollection = getYearCollection(
    "NGANHANG_DE",
    currentYear
  );

  // 7. Kiểm tra đúng document ID trong ngân hàng đề
  const result = await checkExamDocument({
    db,
    username: currentUsername,
    collectionName: nganHangCollection,
    docId: selectedExamId,
  });

  if (!result) {
    return showNotFound(
      setNotFoundMessage,
      `❌ Đề ${selectedExamId} đã được chọn nhưng không tồn tại trong ngân hàng đề!`
    );
  }

  console.log("✅ Đã tìm thấy đề KTĐK:", {
    lop: classValue,
    khoi: classNumber,
    mon: subject,
    hocKy: hocKiCode,
    namHoc: currentYear,
    danhSachDeCollection,
    nganHangCollection,
    docId: selectedExamId,
  });

  // 8. Trả về đề trong NGANHANG_DE
  return result;
}

    /* =====================
10. ÔN TẬP
        DE_ONTAP_{namHoc}
     ===================== */

    if (
      normalizedType === "ontap" ||
      normalizedType === "on tap" ||
      configData.onTap === true
    ) {
      const ontapCollection =
        getYearCollection("DE_ONTAP", currentYear) ||
        configuredCollection;

      if (!ontapCollection) {
        return showNotFound(
          setNotFoundMessage,
          "❌ Không xác định được collection đề ôn tập!"
        );
      }

      const hocKiOnTapMap = {
        "Giữa kỳ I": "GKI",
        "Cuối kỳ I": "CKI",
        "Giữa kỳ II": "GKII",
        "Cả năm": "CN",
        "Cuối năm": "CN",
      };

      const rawHocKy =
        hocKiFromConfig ||
        configData.hocKy ||
        configData.semester ||
        "";

      const termCode =
        hocKiOnTapMap[String(rawHocKy).trim()] ||
        hocKiCode ||
        "";

      const normClass = classNumber
        ? normalizeText(`lop ${classNumber}`)
        : "";
      const normSubject = subject
        ? normalizeText(subject)
        : "";
      const normHocKi = termCode
        ? normalizeText(termCode)
        : "";
      const normYearKey = yearKey
        ? normalizeText(yearKey)
        : "";

      // Tên chuẩn theo các ô: Lớp + Môn + Học kỳ + Năm học rút gọn
      const builtParts = ["quiz"];
      if (classNumber) builtParts.push(`Lớp ${classNumber}`);
      if (subject) builtParts.push(subject);
      if (termCode) builtParts.push(termCode);
      if (yearKey) builtParts.push(yearKey);
      const exactOnTapDocId =
        builtParts.length > 1 ? builtParts.join("_") : "";

      let foundResult = null;

      // 1. Thử mở theo tên chuẩn ghép từ Lớp + Môn + Học kỳ + Năm
      if (exactOnTapDocId) {
        foundResult = await checkExamDocument({
          db,
          username: currentUsername,
          collectionName: ontapCollection,
          docId: exactOnTapDocId,
        });
      }

      // 2. Nếu chưa khớp chính xác, dò trong DE_ONTAP_{namHoc}
      if (!foundResult) {
        const snap = await getDocs(
          collection(db, "USERS", currentUsername, ontapCollection)
        );

        const filteredDocs = snap.docs.filter((item) => {
          const normId = normalizeText(item.id);
          const data = item.data() || {};
          const docClassNum = getClassNumber(
            data.class || data.lop || item.id
          );
          const docSubject = normalizeText(
            data.subject || data.mon || item.id
          );

          const okClass =
            !classNumber ||
            docClassNum === classNumber ||
            (normClass && normId.includes(normClass));

          const okSubject =
            !normSubject || docSubject.includes(normSubject);

          return okClass && okSubject;
        });

        const matchedDoc =
          (exactOnTapDocId
            ? filteredDocs.find((item) =>
                normalizeText(item.id).startsWith(
                  normalizeText(exactOnTapDocId)
                )
              )
            : null) ||
          filteredDocs.find((item) => {
            const normId = normalizeText(item.id);
            const data = item.data() || {};
            const okTerm = !normHocKi || normId.includes(normHocKi);
            const okYear =
              !normYearKey ||
              normId.includes(normYearKey) ||
              data.namHoc === currentYear ||
              data.schoolYear === currentYear;
            return okTerm && okYear;
          }) ||
          (selectedDocId
            ? filteredDocs.find((item) => item.id === selectedDocId)
            : null) ||
          filteredDocs[0] ||
          null;

        if (matchedDoc) {
          foundResult = {
            docId: matchedDoc.id,
            collectionName: ontapCollection,
            username: currentUsername,
          };
        }
      }

      if (!foundResult) {
        return showNotFound(
          setNotFoundMessage,
          `❌ Không tìm thấy đề ôn tập: ${
            exactOnTapDocId || selectedDocId || "(chưa rõ mã đề)"
          }`
        );
      }

      return foundResult;
    }

    /* =====================
11. PHIẾU HỌC TẬP
        PHIEUHOCTAP_{namHoc}
     ===================== */

    if (
      normalizedType === "phieuhoc" ||
      normalizedType === "phieuhoctap"
    ) {
      const docId =
        selectedDocId ||
        (
          classNumber && subject && week
            ? `quiz_Lớp ${classNumber}_${subject}_${week}`
            : ""
        );

      if (!docId) {
        return showNotFound(
          setNotFoundMessage,
          "❌ Không xác định được mã phiếu học tập!"
        );
      }

      return await openExam(
        "PHIEUHOCTAP",
        docId,
        `❌ Không tìm thấy phiếu học tập: ${docId}`
      );
    }

    /* =====================
12. ĐẤU TRƯỜNG KIẾN THỨC
        DAUTRUONG_{namHoc}
     ===================== */

    if (
      normalizedType === "knowledge-arena" ||
      normalizedType === "dautruong"
    ) {
      const docId =
        selectedDocId ||
        (
          classNumber && subject && week
            ? `quiz_Lớp ${classNumber}_${subject}_${week}`
            : ""
        );

      if (!docId) {
        return showNotFound(
          setNotFoundMessage,
          "❌ Không xác định được mã đề đấu trường!"
        );
      }

      return await openExam(
        "DAUTRUONG",
        docId,
        `❌ Không tìm thấy đề đấu trường: ${docId}`
      );
    }

    /* =====================
13. ĐI TÌM KHO BÁU
        GAME_{namHoc}
     ===================== */

    if (
      normalizedType === "treasure-map" ||
      normalizedType === "ditimkhobau"
    ) {
      const docId =
        selectedDocId ||
        (
          classNumber && subject && week
            ? `quiz_Lớp ${classNumber}_${subject}_${week}`
            : ""
        );

      if (!docId) {
        return showNotFound(
          setNotFoundMessage,
          "❌ Không xác định được mã đề trò chơi!"
        );
      }

      return await openExam(
        "GAME",
        docId,
        `❌ Không tìm thấy đề kho báu: ${docId}`
      );
    }

    /* =====================
14. CÁC LOẠI ĐỀ KHÁC
        DÙNG COLLECTION TRONG CONFIG
     ===================== */

    if (configuredCollection && selectedDocId) {
      return await openExam(
        configuredCollection,
        selectedDocId,
        `❌ Không tìm thấy đề trong ${configuredCollection}: ${selectedDocId}`
      );
    }

    /* =====================
15. KHÔNG XÁC ĐỊNH LOẠI ĐỀ
     ===================== */

    return showNotFound(
      setNotFoundMessage,
      `❌ Không xác định loại đề: ${
        normalizedType || "(trống)"
      }`
    );

  } catch (error) {
    console.error("Lỗi getQuizDocId:", error);

    return showNotFound(
      setNotFoundMessage,
      `❌ Lỗi tìm đề: ${
        error.message || "Không xác định"
      }`
    );
  }
};