
import React, {
  createContext,
  useState,
  useEffect,
  useContext,
  useCallback,
} from "react";

import {
  doc,
  onSnapshot,
  setDoc,
} from "firebase/firestore";

import { db } from "../firebase";

export const AdminContext = createContext();

const defaultConfig = {
  hocKy: "Giữa kỳ I",
  namHoc: "2026-2027",
  lop: "",
  mon: "Tin học",
  pass: "",
  timeLimit: 1,

  // Chỉ sử dụng loaiKiemTra
  loaiKiemTra: "kiemtra",

  choXemDiem: false,
  choXemDapAn: false,
  xuatFileBaiLam: false,

  tuan: 1,
};

// Các trường hoạt động cũ không còn sử dụng
const LEGACY_FIELDS = [
  "baiTapTuan",
  "kiemTraDinhKi",
  "danhGiaTuan",
  "phieuHocTap",
  "kiemTraBaiCu",
  "diTimKhoBau",
  "dauTruongTriThuc",
  "onTap",
  "examType",
];

// Lấy tài khoản hiện tại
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

// Chuẩn hóa dữ liệu
const normalizeConfig = (data = {}) => {
  const result = {
    ...defaultConfig,
    ...data,
  };

  LEGACY_FIELDS.forEach((key) => {
    delete result[key];
  });

  return result;
};

export const AdminProvider = ({ children }) => {
  const [username, setUsername] = useState(getCurrentUsername);

  const [config, setConfigState] = useState({
    ...defaultConfig,
  });

  const [adminConfigLoading, setAdminConfigLoading] =
    useState(true);

  // ==========================================
  // THEO DÕI TÀI KHOẢN ĐĂNG NHẬP
  // ==========================================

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

  // ==========================================
  // ĐƯỜNG DẪN CONFIG CHUNG
  //
  // USERS/{username}/CONFIG/config
  // ==========================================

  const getConfigRef = useCallback(() => {
    if (!username) {
      throw new Error(
        "Không xác định được tài khoản đăng nhập!"
      );
    }

    return doc(
      db,
      "USERS",
      username,
      "CONFIG",
      "config"
    );
  }, [username]);

  // ==========================================
  // ĐỌC CONFIG THEO TÀI KHOẢN
  // ==========================================

  useEffect(() => {
    if (!username) {
      setConfigState({ ...defaultConfig });
      setAdminConfigLoading(false);
      return;
    }

    setAdminConfigLoading(true);

    const configRef = getConfigRef();

    let isMounted = true;

    const unsubscribe = onSnapshot(
      configRef,

      async (snapshot) => {
        try {
          if (!isMounted) return;

          if (!snapshot.exists()) {
            // Khởi tạo CONFIG nếu chưa tồn tại
            await setDoc(
              configRef,
              defaultConfig,
              { merge: true }
            );

            return;
          }

          const rawData = snapshot.data();

          const normalized = normalizeConfig(rawData);

          if (!isMounted) return;

          setConfigState(normalized);

          // --------------------------------------
          // XÓA TRƯỜNG CŨ KHỎI FIRESTORE
          // --------------------------------------

          const hasLegacyFields = LEGACY_FIELDS.some(
            (key) =>
              Object.prototype.hasOwnProperty.call(
                rawData,
                key
              )
          );

          if (hasLegacyFields) {
            const migrationData = {};

            LEGACY_FIELDS.forEach((key) => {
              migrationData[key] = null;
            });

            // Không dùng null để xóa trường Firestore.
            // Ghi lại dữ liệu chuẩn bằng setDoc merge.
            const cleanData = {
              ...normalized,
            };

            await setDoc(
              configRef,
              cleanData,
              { merge: true }
            );
          }
        } catch (error) {
          console.error(
            "Lỗi đọc cấu hình CONFIG:",
            error
          );
        } finally {
          if (isMounted) {
            setAdminConfigLoading(false);
          }
        }
      },

      (error) => {
        console.error(
          "Lỗi theo dõi CONFIG:",
          error
        );

        if (isMounted) {
          setAdminConfigLoading(false);
        }
      }
    );

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [username, getConfigRef]);

  // ==========================================
  // CẬP NHẬT CONFIG CHUNG
  // ==========================================

  const updateAdminConfig = useCallback(
    async (newValues) => {
      if (!username) {
        console.error(
          "Không thể lưu CONFIG: chưa đăng nhập."
        );
        return false;
      }

      try {
        const values =
          typeof newValues === "function"
            ? newValues(config)
            : newValues;

        if (
          !values ||
          typeof values !== "object" ||
          Array.isArray(values)
        ) {
          return false;
        }

        const filtered = { ...values };

        // Không ghi lại những trường cũ
        LEGACY_FIELDS.forEach((key) => {
          delete filtered[key];
        });

        if (Object.keys(filtered).length === 0) {
          return false;
        }

        // Cập nhật giao diện ngay
        setConfigState((prev) => ({
          ...prev,
          ...filtered,
        }));

        // Ghi vào CONFIG chung
        const configRef = getConfigRef();

        await setDoc(
          configRef,
          filtered,
          { merge: true }
        );

        return true;
      } catch (error) {
        console.error(
          "Lỗi cập nhật CONFIG:",
          error
        );

        return false;
      }
    },
    [username, config, getConfigRef]
  );

  return (
    <AdminContext.Provider
      value={{
        adminConfig: config,
        updateAdminConfig,
        adminConfigLoading,
        username,
      }}
    >
      {children}
    </AdminContext.Provider>
  );
};

export const useAdminConfig = () =>
  useContext(AdminContext);
