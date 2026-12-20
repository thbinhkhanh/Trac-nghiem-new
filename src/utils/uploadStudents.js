
import * as XLSX from "xlsx";
import { customAlphabet } from "nanoid";

import {
  doc,
  writeBatch,
  collection,
  getDocs,
  getDoc,
  setDoc,
} from "firebase/firestore";

/* =====================================================
   SINH MÃ HỌC SINH NGẪU NHIÊN - 10 CHỮ SỐ
===================================================== */

const generateStudentId = customAlphabet("0123456789", 10);

/* =====================================================
   UPLOAD HỌC SINH
===================================================== */

export const uploadStudents = async ({
  file,
  files,
  db,
  username,
  selectedClass,
  namHocKey,
  onProgress,
}) => {
  const LOG = "[UPLOAD HỌC SINH]";

  console.group(`${LOG} BẮT ĐẦU`);

  try {
    /* ================= 1. KIỂM TRA ĐẦU VÀO ================= */

    if (!username) {
      throw new Error("Vui lòng đăng nhập trước khi tải danh sách học sinh!");
    }

    if (!namHocKey) {
      throw new Error("namHocKey is undefined!");
    }

    const yearKey = String(namHocKey).replace(/_/g, "-");
    const studentCollection = `HOSO_HOCSINH_${yearKey}`;

    /* ================= 2. LẤY FILE ================= */

    const fileList = files
      ? Array.from(files)
      : file
      ? [file]
      : [];

    if (!fileList.length) {
      console.warn(`${LOG} Không có file để tải lên!`);
      return;
    }

    /* ================= 3. LẤY TÊN LỚP TỪ FILE ================= */

    const fileClasses = [
      ...new Set(
        fileList
          .map((f) =>
            (f.webkitRelativePath || f.name)
              .split("/")
              .pop()
              .replace(/\.[^/.]+$/, "")
              .trim()
          )
          .filter(Boolean)
      ),
    ];

    if (!fileClasses.length) {
      throw new Error("Không xác định được tên lớp từ file Excel!");
    }

    console.log("Danh sách lớp từ tên file:", fileClasses);

    /* ================= 4. GHI DANH SÁCH LỚP TRƯỚC ================= */

    const yearDocId = yearKey.replace(/-/g, "_");

    const classListRef = doc(
      db,
      "USERS",
      username,
      "DANHSACH_LOP",
      yearDocId
    );

    const classSnap = await getDoc(classListRef);

    const oldList = classSnap.exists()
      ? classSnap.data().list || []
      : [];

    const updatedList = [
      ...new Set([...oldList, ...fileClasses]),
    ].sort((a, b) =>
      a.localeCompare(b, "vi", { numeric: true })
    );

    await setDoc(
      classListRef,
      { list: updatedList },
      { merge: true }
    );

    console.log(
      `${LOG} ĐÃ GHI DANH SÁCH LỚP:`,
      updatedList
    );

    /* ================= 5. ĐỌC EXCEL SAU KHI GHI LỚP ================= */

    let allRows = [];

    const normalizeId = (id) =>
      String(id)
        .replace(/\.0$/, "")
        .trim()
        .replace(/\s+/g, "");

    const normalizeClass = (lop) =>
      String(lop)
        .trim()
        .replace(/\./g, "_");

    const makeKey = (lop, ma) =>
      `${normalizeClass(lop)}_${normalizeId(ma)}`;

    for (const f of fileList) {
      console.group(`${LOG} ĐỌC FILE: ${f.name}`);

      const path = f.webkitRelativePath || f.name;

      const fileClass = path
        .split("/")
        .pop()
        .replace(/\.[^/.]+$/, "")
        .trim();

      const lop = normalizeClass(fileClass);

      const workbook = XLSX.read(await f.arrayBuffer());

      const sheet = workbook.Sheets[workbook.SheetNames[0]];

      if (!sheet) {
        console.warn("File không có trang tính!");
        console.groupEnd();
        continue;
      }

      const rows = XLSX.utils.sheet_to_json(sheet, {
        defval: "",
      });

      if (!rows.length) {
        console.warn("File không có dữ liệu!");
        console.groupEnd();
        continue;
      }

      let validCount = 0;
      let invalidCount = 0;

      rows.forEach((item) => {
        let ma =
          item["Mã học sinh"] ||
          item["MÃ HỌC SINH"] ||
          item.maDinhDanh;

        if (!ma || !String(ma).trim()) {
          ma = generateStudentId();
        }

        const ten =
          item["Họ và tên"] ||
          item["HỌ VÀ TÊN"] ||
          item.hoVaTen;

        if (!ten || !String(ten).trim()) {
          invalidCount++;
          return;
        }

        allRows.push({
          ma: normalizeId(ma),
          ten,
          lop,
          stt:
            item.stt ||
            item["STT"] ||
            item["SỐ THỨ TỰ"] ||
            item["SO THU TU"],
        });

        validCount++;
      });

      console.log("Số học sinh hợp lệ:", validCount);
      console.log("Số dòng không hợp lệ:", invalidCount);

      console.groupEnd();
    }

    /* ================= 6. KIỂM TRA DỮ LIỆU ================= */

    if (!allRows.length) {
      throw new Error("Không tìm thấy học sinh hợp lệ trong Excel!");
    }

    /* ================= 7. SOURCE SET ================= */

    const sourceSet = new Set(
      allRows.map((r) => makeKey(r.lop, r.ma))
    );

    const classList = [
      ...new Set(allRows.map((r) => r.lop)),
    ];

    /* ================= 8. ĐỌC FIRESTORE ================= */

    const targetSet = new Set();

    for (const lop of classList) {
      const path =
        `USERS/${username}/${studentCollection}/${lop}/HOCSINH`;

      console.group(`${LOG} KIỂM TRA: ${path}`);

      try {
        const studentRef = collection(
          db,
          "USERS",
          username,
          studentCollection,
          lop,
          "HOCSINH"
        );

        const snap = await getDocs(studentRef);

        snap.forEach((studentDoc) => {
          targetSet.add(makeKey(lop, studentDoc.id));
        });
      } catch (error) {
        console.error("LỖI ĐỌC FIRESTORE:", {
          path,
          code: error.code,
          message: error.message,
          error,
        });

        throw error;
      }

      console.groupEnd();
    }

    /* ================= 9. SO SÁNH DỮ LIỆU ================= */

    const missingKeys = [
      ...sourceSet,
    ].filter((key) => !targetSet.has(key));

    if (!missingKeys.length) {
      console.warn(
        `${LOG} KHÔNG CÓ HỌC SINH MỚI - KHÔNG THỰC HIỆN GHI FIRESTORE!`
      );

      if (onProgress) onProgress(100);

      return;
    }

    /* ================= 10. LỌC HỌC SINH MỚI ================= */

    const missingKeySet = new Set(missingKeys);

    const missingStudents = [
      ...new Map(
        allRows
          .filter((row) =>
            missingKeySet.has(makeKey(row.lop, row.ma))
          )
          .map((row) => [
            makeKey(row.lop, row.ma),
            row,
          ])
      ).values(),
    ];

    /* ================= 11. GHI HỒ SƠ HỌC SINH ================= */

    const batchSize = 450;
    let done = 0;

    for (
      let i = 0;
      i < missingStudents.length;
      i += batchSize
    ) {
      const batch = writeBatch(db);

      const chunk = missingStudents.slice(
        i,
        i + batchSize
      );

      console.group(
        `${LOG} GHI BATCH ${Math.floor(i / batchSize) + 1}`
      );

      for (const { ma, ten, lop } of chunk) {
        const path =
          `USERS/${username}/${studentCollection}/${lop}/HOCSINH/${ma}`;

        console.log("GHI:", path);

        batch.set(
          doc(
            db,
            "USERS",
            username,
            studentCollection,
            lop,
            "HOCSINH",
            ma
          ),
          {
            hoVaTen: String(ten).trim().toUpperCase(),
            lop: lop.replace(/_/g, "."),
          }
        );
      }

      try {
        await batch.commit();
        done += chunk.length;
      } catch (error) {
        console.error("COMMIT THẤT BẠI:", {
          code: error.code,
          message: error.message,
          error,
        });

        throw error;
      }

      if (onProgress) {
        onProgress(
          Math.round((done / missingStudents.length) * 100)
        );
      }

      console.groupEnd();
    }

    /* ================= 12. KIỂM TRA SAU KHI GHI ================= */

    console.group(`${LOG} KIỂM TRA SAU KHI GHI`);

    const verifyResult = [];

    for (const lop of classList) {
      const path =
        `USERS/${username}/${studentCollection}/${lop}/HOCSINH`;

      const snap = await getDocs(
        collection(
          db,
          "USERS",
          username,
          studentCollection,
          lop,
          "HOCSINH"
        )
      );

      verifyResult.push({
        path,
        count: snap.size,
        empty: snap.empty,
      });
    }

    console.log("KẾT QUẢ KIỂM TRA:", verifyResult);

    console.groupEnd();
    console.groupEnd();

  } catch (error) {
    console.error(`${LOG} LỖI TOÀN BỘ QUÁ TRÌNH:`, {
      code: error.code,
      message: error.message,
      error,
    });

    console.groupEnd();

    throw error;
  }
};
