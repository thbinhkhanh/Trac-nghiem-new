
import { getDoc, doc } from "firebase/firestore";

/**
 * TẠO TÊN COLLECTION THEO TÀI KHOẢN VÀ NĂM HỌC
 */
const getYearKey = (namHoc) => {
  const year = String(namHoc || "").replace(/_/g, "-");
  const [start, end] = year.split("-");

  if (!start || !end) {
    throw new Error("Năm học không hợp lệ");
  }

  return `${start}-${end}`;
};

export const getOnTapCollection = (namHoc) =>
  `DE_ONTAP_${getYearKey(namHoc)}`;

export const getExamBankCollection = (namHoc) =>
  `NGANHANG_DE_${getYearKey(namHoc)}`;

/**
 * CHECK TRÙNG ĐỀ ÔN TẬP
 */
export const checkDuplicateOnTap = async (
  db,
  username,
  selectedYear,
  docId
) => {
  if (!username) {
    throw new Error("Vui lòng đăng nhập!");
  }

  const collectionName = getOnTapCollection(selectedYear);

  const snap = await getDoc(
    doc(db, "USERS", username, collectionName, docId)
  );

  return snap.exists();
};

/**
 * CHUẨN HÓA ID ÔN TẬP
 */
export const normalizeOnTapId = (
  selectedExams,
  selectedYear,
  formatExamTitle
) => {
  if (!selectedExams?.length) {
    throw new Error("Chưa chọn đề nào");
  }

  const raw = formatExamTitle(
    selectedExams[0].tenDe || selectedExams[0].id
  );

  const match = raw.match(
    /(Tin học|Công nghệ)\s*(\d+)(?:\s*-\s*(CKI|CKII|CN))?/i
  );

  if (!match) {
    throw new Error("Không parse được tên đề");
  }

  const [, subject, classNum, partRaw] = match;
  const part = partRaw || "";

  const [start, end] = getYearKey(selectedYear).split("-");

  const yearKey = `${start.slice(-2)}-${end.slice(-2)}`;

  return `quiz_Lớp ${classNum}_${subject}${
    part ? `_${part}` : ""
  }_${yearKey}`;
};

/**
 * TẠO ĐỀ ÔN TẬP
 */
export const createOnTapExam = async ({
  selectedExams,
  db,
  username,
  selectedYear,
  formatExamTitle,
}) => {
  if (!username) {
    throw new Error("Vui lòng đăng nhập!");
  }

  if (!selectedExams || selectedExams.length === 0) {
    throw new Error("Chưa chọn đề nào");
  }

  const bankCollection = getExamBankCollection(selectedYear);

  let mergedQuestions = [];

  for (const ex of selectedExams) {
    const snap = await getDoc(
      doc(db, "USERS", username, bankCollection, ex.id)
    );

    if (!snap.exists()) continue;

    const data = snap.data();

    const questions = (data.questions || []).map((q, qIndex) => {
      const base = {
        id: `${ex.id}_${q.id || qIndex}`,
        question: q.question || "",
        questionImage: q.questionImage || "",
        type: q.type || "single",
        sortType: q.sortType || "shuffle",
        score: q.score || 0.5,
        correct: Array.isArray(q.correct)
          ? [...q.correct]
          : q.correct !== undefined
          ? [q.correct]
          : [],
        sourceExamId: ex.id,
      };

      if (q.type === "matching") {
        return {
          ...base,
          type: "matching",
          pairs: q.pairs || [],
          columnRatio: q.columnRatio || {
            left: 1,
            right: 1,
          },
        };
      }

      return {
        ...base,
        option: q.option || "",
        fillBlank: q.fillBlank || q.option || "",
        options: (q.options || []).map((opt) => ({
          text: opt?.text || "",
          image: opt?.image || "",
          formats: {
            image: opt?.formats?.image || "",
          },
        })),
      };
    });

    mergedQuestions.push(...questions);
  }

  const firstExam = selectedExams[0];

  const raw = formatExamTitle(
    firstExam.tenDe || firstExam.id
  );

  const match = raw.match(
    /(Tin học|Công nghệ)\s*(\d+)(?:\s*-\s*(CKI|CKII|CN))?/i
  );

  if (!match) {
    throw new Error("Không parse được tên đề để tạo ID");
  }

  const [, subject, classNum, partRaw] = match;
  const part = partRaw || "";

  const [start, end] = getYearKey(selectedYear).split("-");
  const yearKey = `${start.slice(-2)}-${end.slice(-2)}`;

  const docId = `quiz_Lớp ${classNum}_${subject}${
    part ? `_${part}` : ""
  }_${yearKey}`;

  const docData = {
    examType: "ontap",
    class: firstExam.class || "",
    title: "Ôn tập",
    schoolYear: selectedYear,
    yearKey,
    sourceExams: selectedExams.map((e) => e.id),
    questions: mergedQuestions,
    subject: firstExam.subject || "",
    semester: firstExam.semester || "",
    totalQuestions: mergedQuestions.length,
    createdAt: new Date(),
  };

  return { docId, docData };
};
