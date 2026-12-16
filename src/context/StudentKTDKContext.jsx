
import React, {
  createContext,
  useState,
  useEffect,
  useMemo,
  useCallback,
} from "react";

export const StudentKTDKContext = createContext();

// ============================================================
// LẤY TÀI KHOẢN ĐĂNG NHẬP
// ============================================================
const getCurrentUsername = () => {
  try {
    const account = JSON.parse(
      localStorage.getItem("account") || "{}"
    );

    return account?.username || "";
  } catch (error) {
    console.error("Lỗi đọc tài khoản:", error);
    return "";
  }
};

export const StudentKTDKProvider = ({ children }) => {
  const [username, setUsername] = useState(getCurrentUsername);

  const [studentsKTDK, setStudentsKTDK] = useState({});
  const [dgtxMucDat, setDgtxMucDatState] = useState({});

  const [loadingData, setLoadingData] = useState(true);

  // Cache riêng theo tài khoản
  const studentsStorageKey = username
    ? `studentsKTDK_${username}`
    : "";

  const dgtxStorageKey = username
    ? `dgtxMucDat_${username}`
    : "";

  // ============================================================
  // THEO DÕI TÀI KHOẢN ĐĂNG NHẬP
  // ============================================================
  useEffect(() => {
    const handleAccountChange = () => {
      setUsername(getCurrentUsername());
    };

    window.addEventListener(
      "accountChanged",
      handleAccountChange
    );

    window.addEventListener(
      "storage",
      handleAccountChange
    );

    return () => {
      window.removeEventListener(
        "accountChanged",
        handleAccountChange
      );

      window.removeEventListener(
        "storage",
        handleAccountChange
      );
    };
  }, []);

  // ============================================================
  // TẢI DỮ LIỆU THEO TÀI KHOẢN
  // ============================================================
  useEffect(() => {
    setLoadingData(true);

    if (!username) {
      setStudentsKTDK({});
      setDgtxMucDatState({});
      setLoadingData(false);
      return;
    }

    try {
      const storedStudents = localStorage.getItem(
        studentsStorageKey
      );

      const storedDgtx = localStorage.getItem(
        dgtxStorageKey
      );

      const parsedStudents = storedStudents
        ? JSON.parse(storedStudents)
        : {};

      const parsedDgtx = storedDgtx
        ? JSON.parse(storedDgtx)
        : {};

      setStudentsKTDK(
        parsedStudents &&
        typeof parsedStudents === "object" &&
        !Array.isArray(parsedStudents)
          ? parsedStudents
          : {}
      );

      setDgtxMucDatState(
        parsedDgtx &&
        typeof parsedDgtx === "object" &&
        !Array.isArray(parsedDgtx)
          ? parsedDgtx
          : {}
      );
    } catch (error) {
      console.error(
        "❌ Lỗi tải dữ liệu StudentKTDK:",
        error
      );

      setStudentsKTDK({});
      setDgtxMucDatState({});
    } finally {
      setLoadingData(false);
    }
  }, [
    username,
    studentsStorageKey,
    dgtxStorageKey,
  ]);

  // ============================================================
  // LƯU STUDENTSKTDK THEO TÀI KHOẢN
  // ============================================================
  useEffect(() => {
    if (!username || loadingData) return;

    try {
      localStorage.setItem(
        studentsStorageKey,
        JSON.stringify(studentsKTDK)
      );
    } catch (error) {
      console.error(
        "❌ Lỗi lưu studentsKTDK:",
        error
      );
    }
  }, [
    username,
    studentsStorageKey,
    studentsKTDK,
    loadingData,
  ]);

  // ============================================================
  // LƯU DGTXMUCDAT THEO TÀI KHOẢN
  // ============================================================
  useEffect(() => {
    if (!username || loadingData) return;

    try {
      localStorage.setItem(
        dgtxStorageKey,
        JSON.stringify(dgtxMucDat)
      );
    } catch (error) {
      console.error(
        "❌ Lỗi lưu dgtxMucDat:",
        error
      );
    }
  }, [
    username,
    dgtxStorageKey,
    dgtxMucDat,
    loadingData,
  ]);

  // ============================================================
  // LẤY DỮ LIỆU HỌC SINH THEO LỚP VÀ HỌC KỲ
  // ============================================================
  const getStudentsForClass = useCallback(
    (termDoc, classKey) => {
      return (
        studentsKTDK?.[termDoc]?.[classKey] || null
      );
    },
    [studentsKTDK]
  );

  // ============================================================
  // CẬP NHẬT DỮ LIỆU HỌC SINH
  // ============================================================
  const setStudentsForClass = (
    termDoc,
    classKey,
    students
  ) => {
    setStudentsKTDK((prev) => ({
      ...prev,
      [termDoc]: {
        ...prev[termDoc],
        [classKey]: students,
      },
    }));
  };

  // ============================================================
  // LẤY MỨC ĐẠT CỦA 1 HỌC SINH
  // ============================================================
  const getDgtxMucDat = useCallback(
    (
      namHocKey,
      classKey,
      subjectKey,
      termDoc,
      maDinhDanh
    ) => {
      return (
        dgtxMucDat?.[namHocKey]?.[classKey]?.[subjectKey]
          ?.[termDoc]?.[maDinhDanh] ?? null
      );
    },
    [dgtxMucDat]
  );

  // ============================================================
  // LƯU MỨC ĐẠT CỦA 1 HỌC SINH
  // ============================================================
  const setDgtxMucDat = (
    namHocKey,
    classKey,
    subjectKey,
    termDoc,
    maDinhDanh,
    mucDat
  ) => {
    setDgtxMucDatState((prev) => ({
      ...prev,
      [namHocKey]: {
        ...prev[namHocKey],
        [classKey]: {
          ...prev[namHocKey]?.[classKey],
          [subjectKey]: {
            ...prev[namHocKey]?.[classKey]?.[subjectKey],
            [termDoc]: {
              ...prev[namHocKey]?.[classKey]?.[subjectKey]
                ?.[termDoc],
              [maDinhDanh]: mucDat,
            },
          },
        },
      },
    }));
  };

  // ============================================================
  // LƯU MỨC ĐẠT CHO CẢ LỚP
  // ============================================================
  const setDgtxMucDatForClass = (
    namHocKey,
    classKey,
    subjectKey,
    termDoc,
    data
  ) => {
    setDgtxMucDatState((prev) => ({
      ...prev,
      [namHocKey]: {
        ...prev[namHocKey],
        [classKey]: {
          ...prev[namHocKey]?.[classKey],
          [subjectKey]: {
            ...prev[namHocKey]?.[classKey]?.[subjectKey],
            [termDoc]: {
              ...prev[namHocKey]?.[classKey]?.[subjectKey]
                ?.[termDoc],
              ...data,
            },
          },
        },
      },
    }));
  };

  // ============================================================
  // XÓA MỨC ĐẠT CỦA 1 HỌC SINH
  // ============================================================
  const removeDgtxMucDat = (
    namHocKey,
    classKey,
    subjectKey,
    termDoc,
    maDinhDanh
  ) => {
    setDgtxMucDatState((prev) => {
      const next = { ...prev };

      if (
        next?.[namHocKey]?.[classKey]?.[subjectKey]?.[termDoc]
      ) {
        const termData = {
          ...next[namHocKey][classKey][subjectKey][termDoc],
        };

        delete termData[maDinhDanh];

        next[namHocKey] = {
          ...next[namHocKey],
          [classKey]: {
            ...next[namHocKey][classKey],
            [subjectKey]: {
              ...next[namHocKey][classKey][subjectKey],
              [termDoc]: termData,
            },
          },
        };
      }

      return next;
    });
  };

  // ============================================================
  // CONTEXT VALUE
  // ============================================================
  const contextValue = useMemo(
    () => ({
      studentsKTDK,
      setStudentsKTDK,
      getStudentsForClass,
      setStudentsForClass,

      dgtxMucDat,
      getDgtxMucDat,
      setDgtxMucDat,
      setDgtxMucDatForClass,
      removeDgtxMucDat,

      username,
      loadingData,
    }),
    [
      studentsKTDK,
      dgtxMucDat,
      getStudentsForClass,
      getDgtxMucDat,
      username,
      loadingData,
    ]
  );

  return (
    <StudentKTDKContext.Provider value={contextValue}>
      {children}
    </StudentKTDKContext.Provider>
  );
};
