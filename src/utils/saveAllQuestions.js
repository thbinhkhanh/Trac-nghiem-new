import {
  doc,
  setDoc,
  getDoc,
  serverTimestamp,
} from "firebase/firestore";

/* ================= CHUẨN HÓA LOẠI ĐỀ ================= */

const normalizeExamType = (value) => {
  const aliases = {
    // Kiểm tra bài cũ
    kiemtrabaicu: "kiemtrabaicu",
    kiemTraBaiCu: "kiemtrabaicu",

    // Phiếu học tập
    phieuhoc: "phieuhoctap",
    phieuhoctap: "phieuhoctap",
    phieuHocTap: "phieuhoctap",

    // Bài tập tuần
    bt: "baitap",
    baitap: "baitap",
    baiTapTuan: "baitap",

    // Đánh giá tuần
    danhgia: "danhgia",
    danhGiaTuan: "danhgia",

    // Kiểm tra định kỳ
    ktdk: "kiemtra",
    kiemtra: "kiemtra",
    kiemTraDinhKi: "kiemtra",

    // Ôn tập
    ontap: "ontap",
    onTap: "ontap",

    // Trò chơi
    "treasure-map": "treasure-map",
    diTimKhoBau: "treasure-map",

    "knowledge-arena": "knowledge-arena",
    dauTruongTriThuc: "knowledge-arena",

    // Luyện tập
    luyentap: "luyentap",
  };

  return aliases[value] || value || "baitap";
};

/* ================= HÀM LƯU TOÀN BỘ CÂU HỎI ================= */

export const saveAllQuestions = async ({
  questions,
  isQuestionValid,
  db,
  username,
  selectedClass,
  selectedSubject,
  semester,
  schoolYear,
  examLetter,
  examType,
  week,
  quizConfig,
  updateQuizConfig,
  setDeTuan,
  setSnackbar,
  setIsEditingNewDoc,
  lessonName,
}) => {
  try {
    /* =========================
       XÁC ĐỊNH TÀI KHOẢN
    ========================== */

    let currentUsername = username || "";

    if (!currentUsername) {
      try {
        const account = JSON.parse(
          localStorage.getItem("account") || "null"
        );

        currentUsername =
          account?.username ||
          account?.user?.username ||
          "";
      } catch {
        currentUsername =
          localStorage.getItem("account") || "";
      }
    }

    currentUsername = String(currentUsername).trim();

    if (!currentUsername) {
      throw new Error(
        "Không xác định được tài khoản đăng nhập. Vui lòng đăng nhập lại!"
      );
    }

    /* =========================
       ĐỌC CẤU HÌNH CỦA TÀI KHOẢN
    ========================== */

    const configRef = doc(
      db,
      "USERS",
      currentUsername,
      "CONFIG",
      "config"
    );

    let configData = {};

    try {
      const configSnap = await getDoc(configRef);

      if (configSnap.exists()) {
        configData = configSnap.data() || {};
      }
    } catch (err) {
      console.error("Lỗi đọc CONFIG:", err);
    }

    /* =========================
       CHUẨN HÓA LOẠI ĐỀ
    ========================== */

    const normalizedExamType = normalizeExamType(
      examType ||
      configData.loaiKiemTra ||
      configData.examType
    );

    /* =========================
       ĐỌC NĂM HỌC CỦA TÀI KHOẢN
    ========================== */

    const namHoc = String(
      configData.namHoc ||
      schoolYear ||
      localStorage.getItem("namHoc") ||
      ""
    )
      .replace(/[–—]/g, "-")
      .replace(/\s/g, "")
      .trim();

    if (!namHoc) {
      throw new Error(
        "Không tìm thấy năm học (namHoc) trong cấu hình tài khoản!"
      );
    }

    const yearHyphen = namHoc;

    const yearUnderscore = namHoc.replace(/-/g, "_");

    const getYearCollection = (name) =>
      `${name}_${yearHyphen}`;

    /* =========================
       TUẦN
    ========================== */

    const weekValue =
      typeof week !== "undefined" && week !== null
        ? week
        : quizConfig?.deTuan ??
          localStorage.getItem("deTuan") ??
          "1";

    /* =========================
       UPLOAD IMAGE
    ========================== */

    const uploadImage = async (file) => {
      if (!(file instanceof File)) return file;

      const formData = new FormData();

      formData.append("file", file);
      formData.append("upload_preset", "tracnghiem_upload");
      formData.append("folder", "questions");

      const response = await fetch(
        "https://api.cloudinary.com/v1_1/dxzpfljv4/image/upload",
        {
          method: "POST",
          body: formData,
        }
      );

      if (!response.ok) {
        const err = await response.text();

        throw new Error(
          "Upload hình thất bại: " + err
        );
      }

      const data = await response.json();

      return data.secure_url;
    };

    const isHttp = (v) =>
      typeof v === "string" &&
      v.startsWith("http");

    const toFileFromBase64 = async (
      dataUrl,
      name = "image.png"
    ) => {
      const res = await fetch(dataUrl);
      const blob = await res.blob();

      return new File([blob], name, {
        type: blob.type,
      });
    };

    /* =========================
       NORMALIZE IMAGE
    ========================== */

    const normalizeImage = async (img) => {
      if (!img) return "";

      if (img instanceof File) {
        return await uploadImage(img);
      }

      if (isHttp(img)) return img;

      if (
        typeof img === "string" &&
        img.startsWith("data:")
      ) {
        const file = await toFileFromBase64(img);

        return await uploadImage(file);
      }

      return img;
    };

    /* =========================
       NORMALIZE OPTIONS
    ========================== */

    const normalizeOptions = async (options = []) => {
      return Promise.all(
        options.map(async (opt) => {
          if (!opt) {
            return {
              text: "",
              image: "",
              formats: {},
            };
          }

          if (typeof opt === "string") {
            return {
              text: opt,
              image: "",
              formats: {},
            };
          }

          let text = opt.text || "";

          let image =
            opt.image ||
            opt.imagePreview ||
            "";

          if (opt.file instanceof File) {
            const url = await uploadImage(opt.file);

            return {
              text: url,
              image: "",
              formats: opt.formats || {},
            };
          }

          if (
            typeof image === "string" &&
            image.startsWith("data:")
          ) {
            image = await uploadImage(
              await toFileFromBase64(image)
            );
          }

          return {
            text,
            image,
            formats: opt.formats || {},
          };
        })
      );
    };

    /* =========================
       NORMALIZE MATCHING
    ========================== */

    const normalizeMatching = async (pairs = []) => {
      return Promise.all(
        pairs.map(async (p) => {
          const url = await normalizeImage(
            p?.leftImage?.file ||
              p?.leftImage?.url ||
              p?.leftImage ||
              ""
          );

          return {
            left: p.left || "",
            right: p.right || "",
            leftImage: {
              url,
              name: p.leftImage?.name || "",
            },
          };
        })
      );
    };

    /* =========================
       MAIN LOOP
       CHUẨN HÓA CÂU HỎI
    ========================== */

    const questionsToSave = [];

    for (let q of questions) {
      let updatedQ = {
        ...q,

        ...(q.type === "matching" &&
        !("columnRatio" in q)
          ? {
              columnRatio: {
                left: 1,
                right: 1,
              },
            }
          : {}),
      };

      // =========================
      // QUESTION IMAGE
      // =========================

      const questionImage = await normalizeImage(
        q.questionImage?.file ||
          q.questionImage?.url ||
          q.questionImage ||
          ""
      );

      updatedQ.questionImage = questionImage;

      if (q.type === "image") {
        updatedQ.image = questionImage;
      }

      // =========================
      // OPTIONS
      // =========================

      if (Array.isArray(q.options)) {
        updatedQ.options = await normalizeOptions(
          q.options
        );
      }

      // =========================
      // MATCHING
      // =========================

      if (q.type === "matching") {
        const rawPairs = Array.isArray(q.pairs)
          ? q.pairs
          : [];

        updatedQ.pairs = await Promise.all(
          rawPairs.map(async (p) => {
            const rawLeftImg =
              p?.leftImage?.file instanceof File
                ? p.leftImage.file
                : typeof p?.leftImage?.url === "string"
                ? p.leftImage.url
                : typeof p?.leftImage === "string"
                ? p.leftImage
                : "";

            const leftImg = await normalizeImage(
              rawLeftImg
            );

            return {
              left: p?.left || "",
              right: p?.right || "",

              leftImage: leftImg
                ? {
                    url: leftImg,
                    name: p?.leftImage?.name || "",
                  }
                : {
                    url: "",
                    name: "",
                  },
            };
          })
        );

        updatedQ.rightOptions = updatedQ.pairs.map(
          (p, idx) => ({
            text: p.right || "",
            image: "",
            formats: {
              image: "",
            },
            value: idx,
          })
        );

        updatedQ.correct = updatedQ.pairs.map(
          (_, i) => i
        );

        updatedQ.options = [];
        updatedQ.type = "matching";

        updatedQ.columnRatio = q.columnRatio || {
          left: 1,
          right: 2,
        };

        updatedQ.sortType = q.sortType || "fixed";

        if (q.id) {
          updatedQ.id = q.id;
        }
      }

      // =========================
      // SORT
      // =========================

      if (q.type === "sort") {
        updatedQ.options = (
          updatedQ.options || []
        ).map((opt) => ({
          text: (opt.text || "")
            .replace(/\s*\d+\s*<\/p>$/i, "</p>")
            .trim(),

          image: opt.image || "",
        }));

        updatedQ.correct =
          updatedQ.options.map((_, i) => i);

        delete updatedQ.correctTexts;
        delete updatedQ.initialSortOrder;
      }

      // =========================
      // SINGLE
      // =========================

      if (q.type === "single") {
        updatedQ.correct = q.correct?.length
          ? q.correct
          : [0];
      }

      // =========================
      // MULTIPLE
      // =========================

      if (q.type === "multiple") {
        const maxLen = Array.isArray(updatedQ.options)
          ? updatedQ.options.length
          : 0;

        updatedQ.correct = (
          Array.isArray(q.correct) ? q.correct : []
        )
          .map(Number)
          .filter(
            (idx) =>
              Number.isInteger(idx) &&
              idx >= 0 &&
              idx < maxLen
          );
      }

      // =========================
      // TRUE FALSE
      // =========================

      if (q.type === "truefalse") {
        updatedQ.correct =
          q.correct?.length === q.options?.length
            ? q.correct
            : (q.options || []).map(() => "");
      }

      // =========================
      // FILL BLANK
      // =========================

      if (q.type === "fillblank") {
        updatedQ = {
          ...updatedQ,

          id: q.id || `q_${Date.now()}`,
          type: "fillblank",

          option: q.option || "",
          question: q.question || "",

          image: updatedQ.questionImage || "",

          answers: [
            {
              option: q.option || "",
              correct: q.correct || [],
            },
          ],

          options: Array.isArray(q.options)
            ? q.options.map((opt) => ({
                text: opt.text || "",
                image: opt.image || "",
                formats: opt.formats || {},
              }))
            : [],

          correct: q.correct || [],
          score: q.score || 1,
        };

        delete updatedQ.image;
      }

      // =========================
      // FINAL PUSH
      // =========================

      questionsToSave.push(updatedQ);
    }

    /* =========================
       LOCAL STORAGE THEO TÀI KHOẢN
    ========================== */

    localStorage.setItem(
      `teacherQuiz_${currentUsername}`,
      JSON.stringify(questionsToSave)
    );

    localStorage.setItem(
      `teacherConfig_${currentUsername}`,
      JSON.stringify({
        selectedClass,
        selectedSubject,
        semester,
        namHoc,
      })
    );

    /* =========================
       VALIDATE
    ========================== */

    if (normalizedExamType === "luyentap") {
      if (!selectedClass) {
        throw new Error(
          "Vui lòng chọn lớp trước khi lưu"
        );
      }
    } else {
      if (!selectedClass || !selectedSubject) {
        throw new Error(
          "Vui lòng chọn lớp và môn trước khi lưu"
        );
      }
    }

    /* =========================
       DETERMINE COLLECTION
       TẤT CẢ COLLECTION DÙNG namHoc
    ========================== */

    let collectionName;
    let docId;

    // =========================
    // ĐI TÌM KHO BÁU
    // GAME_2026-2027
    // =========================

    if (normalizedExamType === "treasure-map") {
      collectionName = getYearCollection("GAME");

      docId = `quiz_${selectedClass}_${selectedSubject}_${weekValue}`;
    }

    // =========================
    // ĐẤU TRƯỜNG
    // DAUTRUONG_2026-2027
    // =========================

    else if (normalizedExamType === "knowledge-arena") {
      collectionName = getYearCollection("DAUTRUONG");

      docId = `quiz_${selectedClass}_${selectedSubject}_${weekValue}`;
    }

    // =========================
    // LUYỆN TẬP
    // TRACNGHIEM_2026-2027
    // =========================

    else if (normalizedExamType === "luyentap") {
      let docName =
        lessonName ||
        quizConfig?.deTracNghiem ||
        localStorage.getItem("deTracNghiemId");

      if (!docName) {
        docName = `Bài_${Date.now()}`;
      }

      collectionName = getYearCollection("TRACNGHIEM");

      docId = docName;
    }

    // =========================
    // ÔN TẬP
    // DE_ONTAP_2026-2027
    // =========================

    // =========================
    // ÔN TẬP
    // DE_ONTAP_2026-2027
    // =========================

    else if (normalizedExamType === "ontap") {
      const semesterMap = {
        "Giữa kỳ I": "GKI",
        "Cuối kỳ I": "CKI",
        "Giữa kỳ II": "GKII",
        "Cả năm": "CN",
        "Cuối năm": "CN",
      };

      const shortSchoolYear = (year) => {
        const parts = String(year || "").split("-");
        return parts.length === 2
          ? `${parts[0].slice(-2)}-${parts[1].slice(-2)}`
          : "";
      };

      collectionName = getYearCollection("DE_ONTAP");

      const semCode = semesterMap[semester] || "";
      const shortYear = shortSchoolYear(schoolYear || namHoc);

      const parts = ["quiz"];
      if (selectedClass) parts.push(String(selectedClass).trim());
      if (selectedSubject) parts.push(String(selectedSubject).trim());
      if (semCode) parts.push(semCode);
      if (shortYear) parts.push(shortYear);

      const builtDocId = parts.length > 1 ? parts.join("_") : "";

      const candidateId =
        quizConfig?.deOntap ||
        quizConfig?.deTracNghiem ||
        localStorage.getItem("deTracNghiemId") ||
        "";

      const matchesSelectedClass =
        !selectedClass ||
        String(candidateId).includes(selectedClass);

      const suffixMatch = String(candidateId).match(
        /\s*\(([A-Za-z0-9]+)\)\s*$/
      );
      const canReuseWithSuffix =
        suffixMatch &&
        builtDocId &&
        String(candidateId).startsWith(builtDocId);

      docId =
        (canReuseWithSuffix
          ? `${builtDocId} (${suffixMatch[1]})`
          : "") ||
        builtDocId ||
        (candidateId && matchesSelectedClass ? candidateId : "") ||
        lessonName ||
        `ONTAP_${Date.now()}`;
    }

    // =========================
    // PHIẾU HỌC TẬP
    // PHIEUHOCTAP_2026-2027
    // =========================

    else if (normalizedExamType === "phieuhoctap") {
      collectionName = getYearCollection("PHIEUHOCTAP");

      docId = `quiz_${selectedClass}_${selectedSubject}_${weekValue}`;
    }

    // =========================
    // KIỂM TRA BÀI CŨ
    // KIEMTRA_BAICU_2026-2027
    // =========================

    else if (normalizedExamType === "kiemtrabaicu") {
      collectionName = getYearCollection("KIEMTRA_BAICU");

      docId = `quiz_${selectedClass}_${selectedSubject}_${weekValue}`;
    }

    // =========================
    // KTĐK
    // NGANHANG_DE_2026-2027
    // =========================

    else if (normalizedExamType === "kiemtra") {
      collectionName = getYearCollection("NGANHANG_DE");

      const semesterMap = {
        "Giữa kỳ I": "GKI",
        "Cuối kỳ I": "CKI",
        "Giữa kỳ II": "GKII",
        "Cả năm": "CN",
      };

      const shortSchoolYear = (year) => {
        const parts = year.split("-");

        return parts.length === 2
          ? parts[0].slice(2) +
              "-" +
              parts[1].slice(2)
          : year;
      };

      docId = `quiz_${selectedClass}_${selectedSubject}_${semesterMap[semester]}_${shortSchoolYear(
        namHoc
      )} (${examLetter})`;
    }

    // =========================
    // BÀI TẬP TUẦN / ĐÁNH GIÁ TUẦN
    // BAITAP_TUAN_2026-2027
    // =========================

    else {
      collectionName = getYearCollection("BAITAP_TUAN");

      docId = `quiz_${selectedClass}_${selectedSubject}_${weekValue}`;
    }

    /* =========================
       SAVE FIRESTORE
       USERS/{username}/{collection}/{docId}
    ========================== */

    const quizRef = doc(
      db,
      "USERS",
      currentUsername,
      collectionName,
      docId
    );

    if (
      normalizedExamType === "treasure-map" ||
      normalizedExamType === "knowledge-arena"
    ) {
      await setDoc(quizRef, {
        lop: selectedClass,
        mon: selectedSubject,
        namHoc,
        questions: questionsToSave,
        tuan: Number(weekValue),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(quizRef, {
        class: selectedClass,
        subject: selectedSubject,
        semester,
        schoolYear: namHoc,
        namHoc,
        examLetter,
        week: weekValue,
        examType: normalizedExamType,

        ...(
          [
            "phieuhoctap",
            "kiemtrabaicu",
            "ontap",
          ].includes(normalizedExamType) && {
            lessonName: lessonName || "",
          }
        ),

        questions: questionsToSave,
        updatedAt: serverTimestamp(),
      });
    }

    /* =========================
       UPDATE CONFIG THEO TÀI KHOẢN
       CHỈ DÙNG loaiKiemTra
    ========================== */

    try {
      await setDoc(
        configRef,
        {
          namHoc,
          deTracNghiem: docId,
          deTuan: Number(weekValue),
          loaiKiemTra: normalizedExamType,
          collection: collectionName,
          updatedAt: serverTimestamp(),
        },
        {
          merge: true,
        }
      );
    } catch (err) {
      console.error(
        "Lỗi khi ghi CONFIG:",
        err
      );
    }

    /* =========================
       UPDATE QUIZ LIST
    ========================== */

    const newDoc = {
      id: docId,
      class: selectedClass,
      subject: selectedSubject,
      lop: selectedClass,
      mon: selectedSubject,
      semester,
      schoolYear: namHoc,
      namHoc,
      week: weekValue,
      tuan: Number(weekValue),
      examType: normalizedExamType,
      collection: collectionName,
      questions: questionsToSave,
    };

    setDeTuan(weekValue);

    localStorage.setItem(
      `deTuan_${currentUsername}`,
      weekValue
    );

    const currentList =
      quizConfig.quizList || [];

    const existed = currentList.some(
      (d) =>
        d.id === docId &&
        d.collection === collectionName
    );

    const updatedList = existed
      ? currentList.map((d) =>
          d.id === docId &&
          d.collection === collectionName
            ? newDoc
            : d
        )
      : [...currentList, newDoc];

    updateQuizConfig({
      quizList: updatedList,
      deTracNghiem: docId,
      examType: normalizedExamType,
      collection: collectionName,
      namHoc,
    });

    /* =========================
       SUCCESS
    ========================== */

    setSnackbar({
      open: true,
      message: "✅ Đã lưu thành công!",
      severity: "success",
    });

    setIsEditingNewDoc(false);

  } catch (err) {
    console.error(err);

    setSnackbar({
      open: true,
      message: `❌ Lỗi khi lưu đề: ${err.message}`,
      severity: "error",
    });
  }
};