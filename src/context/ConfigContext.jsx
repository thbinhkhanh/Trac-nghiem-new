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
} from "firebase/firestore";

import { db } from "../firebase";

// =====================================================
// 1. KHAI BÁO CONTEXT
// =====================================================

export const ConfigContext = createContext();

export const SoanDeContext = ConfigContext;

// =====================================================
// 2. CÁC LOẠI HOẠT ĐỘNG HỢP LỆ
// =====================================================

export const ACTIVITY_OPTIONS = [
  {
    value: "kiemtrabaicu",
    label: "Kiểm tra bài cũ",
  },
  {
    value: "phieuhoctap",
    label: "Phiếu học tập",
  },
  {
    value: "baitap",
    label: "Bài tập tuần",
  },
  {
    value: "danhgia",
    label: "Đánh giá tuần",
  },
  {
    value: "kiemtra",
    label: "Kiểm tra định kì",
  },
  {
    value: "ontap",
    label: "Ôn tập",
  },
  {
    value: "treasure-map",
    label: "Đi tìm kho báu",
  },
  {
    value: "knowledge-arena",
    label: "Đấu trường tri thức",
  },
];

export const VALID_ACTIVITY_CODES = ACTIVITY_OPTIONS.map(
  (item) => item.value
);

// =====================================================
// 3. CẤU HÌNH MẶC ĐỊNH
// =====================================================

export const defaultConfig = {
  tuan: 1,
  mon: "Tin học",
  login: false,
  hocKy: "Giữa kỳ I",
  namHoc: "2026-2027",
  lop: "",

  loaiKiemTra: "kiemtra",

  giaoDien: "dang_nhap",
  timeLimit: 1,

  choXemDiem: false,
  choXemDapAn: false,
  xuatFileBaiLam: false,
  hienThiTenGanDay: false,
  khoaHeThong: false,
  choNhapTenHocSinh: false,
};

// =====================================================
// 4. LẤY TÀI KHOẢN ĐANG ĐĂNG NHẬP
// =====================================================

const getCurrentUsername = () => {
  try {
    const account = JSON.parse(
      localStorage.getItem("account") || "{}"
    );

    return String(account?.username || "")
      .trim()
      .toLowerCase();
  } catch (error) {
    console.error(
      "Không đọc được tài khoản đăng nhập:",
      error
    );

    return "";
  }
};

const getConfigCacheKey = (user) =>
  user ? `config_cache_${user}` : "";

const readCachedConfig = (user) => {
  if (!user) return null;
  try {
    const raw = localStorage.getItem(getConfigCacheKey(user));
    if (!raw) return null;
    return normalizeConfig(JSON.parse(raw));
  } catch {
    return null;
  }
};

const writeCachedConfig = (user, data) => {
  if (!user) return;
  try {
    localStorage.setItem(getConfigCacheKey(user), JSON.stringify(data));
  } catch {
    // Bỏ qua lỗi quota hoặc storage bị chặn
  }
};

// =====================================================
// 5. CHUYỂN MÃ HOẠT ĐỘNG CŨ SANG MÃ CHUẨN
// =====================================================

const ACTIVITY_ALIASES = {
  kiemtrabaicu: "kiemtrabaicu",
  phieuhoctap: "phieuhoctap",
  baitap: "baitap",
  danhgia: "danhgia",
  kiemtra: "kiemtra",
  ontap: "ontap",
  "treasure-map": "treasure-map",
  "knowledge-arena": "knowledge-arena",

  kiemTraBaiCu: "kiemtrabaicu",
  phieuHocTap: "phieuhoctap",
  baiTapTuan: "baitap",
  danhGiaTuan: "danhgia",
  kiemTraDinhKi: "kiemtra",
  onTap: "ontap",
  diTimKhoBau: "treasure-map",
  dauTruongTriThuc: "knowledge-arena",
};

export const normalizeActivityCode = (value) => {
  if (typeof value !== "string") {
    return "";
  }

  const normalized = value.trim();

  return ACTIVITY_ALIASES[normalized] || "";
};

// =====================================================
// 6. XÁC ĐỊNH LOẠI HOẠT ĐỘNG
// =====================================================

export const getCanonicalActivity = (data = {}) => {
  const activityFromConfig = normalizeActivityCode(
    data.loaiKiemTra
  );

  if (activityFromConfig) {
    return activityFromConfig;
  }

  const activityFromExamType = normalizeActivityCode(
    data.examType
  );

  if (activityFromExamType) {
    return activityFromExamType;
  }

  if (data.diTimKhoBau === true) {
    return "treasure-map";
  }

  if (data.dauTruongTriThuc === true) {
    return "knowledge-arena";
  }

  if (data.danhGiaTuan === true) {
    return "danhgia";
  }

  if (data.phieuHocTap === true) {
    return "phieuhoctap";
  }

  if (data.kiemTraBaiCu === true) {
    return "kiemtrabaicu";
  }

  if (data.baiTapTuan === true) {
    return "baitap";
  }

  if (data.kiemTraDinhKi === true) {
    return "kiemtra";
  }

  if (data.onTap === true) {
    return "ontap";
  }

  return "kiemtra";
};

// =====================================================
// 7. CHUẨN HÓA CONFIG
// =====================================================

export const normalizeConfig = (data = {}) => {
  const activityCode = getCanonicalActivity(data);

  return {
    ...defaultConfig,
    ...data,
    loaiKiemTra: activityCode,
  };
};

// =====================================================
// 8. CONFIG PROVIDER
// =====================================================

export const ConfigProvider = ({ children }) => {
  const initialUser = getCurrentUsername();
  const initialCached = readCachedConfig(initialUser);

  const [username, setUsername] = useState(initialUser);

  const [config, setConfigState] = useState(() =>
    initialCached ? initialCached : { ...defaultConfig }
  );

  // Tài khoản sở hữu cấu hình hiện tại
  const [configUsername, setConfigUsername] = useState(
    initialCached ? initialUser : ""
  );

  const [configLoading, setConfigLoading] = useState(
    initialUser ? !initialCached : false
  );

  // =====================================================
  // 8.1. THEO DÕI TÀI KHOẢN ĐĂNG NHẬP
  // =====================================================

  useEffect(() => {
    const handleAccountChange = () => {
      const currentUsername = getCurrentUsername();

      setUsername((previousUsername) => {
        if (previousUsername === currentUsername) {
          return previousUsername;
        }

        return currentUsername;
      });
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
  // 8.2. ĐỌC CONFIG RIÊNG THEO TÀI KHOẢN
  //
  // USERS/{username}/CONFIG/config
  //
  // MỖI TÀI KHOẢN CÓ CONFIG RIÊNG
  // =====================================================

  useEffect(() => {
    let isMounted = true;

    // Khi chưa có tài khoản
    if (!username) {
      setConfigState({
        ...defaultConfig,
      });

      setConfigUsername("");
      setConfigLoading(false);

      return () => {
        isMounted = false;
      };
    }

    // Đọc cache ngay khi đổi tài khoản để hiển thị tức thì
    const cached = readCachedConfig(username);
    if (cached) {
      setConfigState(cached);
      setConfigUsername(username);
      setConfigLoading(false);
    } else {
      setConfigState({
        ...defaultConfig,
      });
      setConfigUsername("");
      setConfigLoading(true);
    }

    // Đường dẫn CONFIG riêng của tài khoản hiện tại
    const configRef = doc(
      db,
      "USERS",
      username,
      "CONFIG",
      "config"
    );

    const unsubscribe = onSnapshot(
      configRef,

      (snapshot) => {
        if (!isMounted) return;

        try {
          const newConfig = snapshot.exists()
            ? normalizeConfig(snapshot.data())
            : { ...defaultConfig };

          // Gắn cấu hình với đúng tài khoản và lưu cache
          setConfigState(newConfig);
          setConfigUsername(username);
          setConfigLoading(false);
          writeCachedConfig(username, newConfig);
        } catch (error) {
          console.error(
            "Lỗi đọc cấu hình Firestore:",
            error
          );

          if (isMounted) {
            setConfigUsername(username);
            setConfigLoading(false);
          }
        }
      },

      (error) => {
        console.error(
          "Lỗi theo dõi cấu hình Firestore:",
          error
        );

        if (isMounted) {
          setConfigUsername(username);
          setConfigLoading(false);
        }
      }
    );

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [username]);

  // =====================================================
  // 8.3. CẬP NHẬT CONFIG TRONG CONTEXT
  //
  // CHỈ CẬP NHẬT STATE REACT + CACHE LOCAL
  // =====================================================

  const updateConfig = useCallback(
    (newValues) => {
      if (
        !username ||
        configUsername !== username ||
        configLoading
      ) {
        return false;
      }

      if (
        !newValues ||
        (typeof newValues !== "object" &&
          typeof newValues !== "function") ||
        Array.isArray(newValues)
      ) {
        return false;
      }

      setConfigState((previousConfig) => {
        const values =
          typeof newValues === "function"
            ? newValues(previousConfig)
            : newValues;

        if (
          !values ||
          typeof values !== "object" ||
          Array.isArray(values)
        ) {
          return previousConfig;
        }

        const mergedConfig = {
          ...previousConfig,
          ...values,
        };

        if (
          Object.prototype.hasOwnProperty.call(
            values,
            "loaiKiemTra"
          )
        ) {
          const activityCode = normalizeActivityCode(
            values.loaiKiemTra
          );

          if (!activityCode) {
            console.error(
              "Mã loaiKiemTra không hợp lệ:",
              values.loaiKiemTra
            );

            return previousConfig;
          }

          mergedConfig.loaiKiemTra = activityCode;
        }

        const normalized = normalizeConfig(mergedConfig);
        writeCachedConfig(username, normalized);
        return normalized;
      });

      return true;
    },
    [username, configUsername, configLoading]
  );

  // =====================================================
  // 8.4. RESET CONFIG RIÊNG CỦA TÀI KHOẢN HIỆN TẠI
  // =====================================================

  const resetConfig = useCallback(() => {
    if (
      !username ||
      configUsername !== username ||
      configLoading
    ) {
      return false;
    }

    const resetVal = { ...defaultConfig };
    setConfigState(resetVal);
    writeCachedConfig(username, resetVal);

    return true;
  }, [username, configUsername, configLoading]);

  // =====================================================
  // 9. CONTEXT VALUE
  // =====================================================

  const isCurrentAccountConfig =
    Boolean(username) &&
    configUsername === username;

  const contextValue = {
    config: isCurrentAccountConfig
      ? config
      : { ...defaultConfig },

    setConfig: updateConfig,
    updateConfig,
    resetConfig,

    username,
    configUsername,

    configLoading:
      configLoading || !isCurrentAccountConfig,
  };

  return (
    <ConfigContext.Provider value={contextValue}>
      {children}
    </ConfigContext.Provider>
  );
};

// =====================================================
// 10. CUSTOM HOOK
// =====================================================

export const useConfig = () => {
  return useContext(ConfigContext);
};