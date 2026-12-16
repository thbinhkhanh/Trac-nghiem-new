import React, {
  createContext,
  useState,
  useEffect,
  useCallback,
} from "react";

export const StudentContext = createContext();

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

export const StudentProvider = ({ children }) => {
  // Tài khoản hiện tại
  const [username, setUsername] = useState(getCurrentUsername);

  // Dữ liệu học sinh theo năm học/học kỳ và lớp: studentData[termDoc][classKey]
  const [studentData, setStudentData] = useState({});

  // Dữ liệu danh sách lớp
  const [classData, setClassData] = useState([]);

  const [loadingStudentData, setLoadingStudentData] =
    useState(true);

  // Key localStorage riêng cho từng tài khoản
  const studentStorageKey = username
    ? `studentData_${username}`
    : "";

  const classStorageKey = username
    ? `classData_${username}`
    : "";

  // =====================================================
  // THEO DÕI TÀI KHOẢN ĐĂNG NHẬP
  // =====================================================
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

  // =====================================================
  // TẢI DỮ LIỆU THEO TÀI KHOẢN
  // =====================================================
  useEffect(() => {
    setLoadingStudentData(true);

    if (!username) {
      setStudentData({});
      setClassData([]);
      setLoadingStudentData(false);
      return;
    }

    try {
      const storedStudent = localStorage.getItem(
        studentStorageKey
      );

      const storedClass = localStorage.getItem(
        classStorageKey
      );

      const parsedStudent = storedStudent
        ? JSON.parse(storedStudent)
        : {};

      const parsedClass = storedClass
        ? JSON.parse(storedClass)
        : [];

      setStudentData(
        parsedStudent &&
        typeof parsedStudent === "object" &&
        !Array.isArray(parsedStudent)
          ? parsedStudent
          : {}
      );

      setClassData(
        Array.isArray(parsedClass)
          ? parsedClass
          : []
      );
    } catch (error) {
      console.error(
        "❌ Lỗi tải dữ liệu học sinh:",
        error
      );

      setStudentData({});
      setClassData([]);
    } finally {
      setLoadingStudentData(false);
    }
  }, [
    username,
    studentStorageKey,
    classStorageKey,
  ]);

  // =====================================================
  // LƯU STUDENT DATA THEO TÀI KHOẢN
  // =====================================================
  useEffect(() => {
    if (!username || loadingStudentData) return;

    localStorage.setItem(
      studentStorageKey,
      JSON.stringify(studentData)
    );
  }, [
    username,
    studentStorageKey,
    studentData,
    loadingStudentData,
  ]);

  // =====================================================
  // LƯU CLASS DATA THEO TÀI KHOẢN
  // =====================================================
  useEffect(() => {
    if (!username || loadingStudentData) return;

    localStorage.setItem(
      classStorageKey,
      JSON.stringify(classData)
    );
  }, [
    username,
    classStorageKey,
    classData,
    loadingStudentData,
  ]);

  // =====================================================
  // LẤY DỮ LIỆU HỌC SINH THEO LỚP VÀ HỌC KỲ
  // =====================================================
  const getStudentsForClass = useCallback(
    (termDoc, classKey) => {
      return studentData?.[termDoc]?.[classKey] || null;
    },
    [studentData]
  );

  // =====================================================
  // CẬP NHẬT DỮ LIỆU HỌC SINH
  // =====================================================
  const setStudentsForClass = useCallback(
    (termDoc, classKey, students) => {
      setStudentData((prev) => ({
        ...prev,
        [termDoc]: {
          ...(prev?.[termDoc] || {}),
          [classKey]: students,
        },
      }));
    },
    []
  );

  // =====================================================
  // XÓA DỮ LIỆU CỦA MỘT LỚP TRONG TERM / NĂM HỌC
  // =====================================================
  const removeStudentsForClass = useCallback(
    (termDoc, classKey) => {
      setStudentData((prev) => {
        if (!prev?.[termDoc]?.[classKey]) return prev;

        const nextTerm = { ...prev[termDoc] };
        delete nextTerm[classKey];

        return {
          ...prev,
          [termDoc]: nextTerm,
        };
      });
    },
    []
  );

  // =====================================================
  // XÓA TOÀN BỘ CACHE HỌC SINH CỦA TÀI KHOẢN HIỆN TẠI
  // =====================================================
  const clearStudentData = useCallback(() => {
    setStudentData({});
    if (username && studentStorageKey) {
      localStorage.removeItem(studentStorageKey);
    }
  }, [username, studentStorageKey]);

  return (
    <StudentContext.Provider
      value={{
        studentData,
        setStudentData,

        classData,
        setClassData,

        getStudentsForClass,
        setStudentsForClass,
        removeStudentsForClass,
        clearStudentData,

        username,
        loadingStudentData,
      }}
    >
      {children}
    </StudentContext.Provider>
  );
};