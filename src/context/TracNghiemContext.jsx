
import React, {
  createContext,
  useContext,
  useState,
  useEffect,
} from "react";

const TracNghiemContext = createContext();

// =====================================================
// LẤY TÀI KHOẢN ĐĂNG NHẬP
// =====================================================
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

const defaultConfig = {
  hocKy: "",
  tuan: 1,
  selectedClass: "",
  selectedSubject: "",
  deTracNghiem: "",
};

export const TracNghiemProvider = ({ children }) => {
  const [username, setUsername] = useState(
    getCurrentUsername
  );

  const [config, setConfig] = useState({
    ...defaultConfig,
  });

  const [loadingConfig, setLoadingConfig] = useState(true);

  // Key lưu riêng theo tài khoản
  const storageKey = username
    ? `teacherConfig_${username}`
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
  // TẢI CONFIG THEO TÀI KHOẢN
  // =====================================================
  useEffect(() => {
    setLoadingConfig(true);

    if (!username) {
      setConfig({ ...defaultConfig });
      setLoadingConfig(false);
      return;
    }

    try {
      const stored = localStorage.getItem(storageKey);

      let parsed = {};

      if (stored) {
        parsed = JSON.parse(stored);
      }

      setConfig({
        ...defaultConfig,
        ...(parsed && typeof parsed === "object" ? parsed : {}),
      });
    } catch (error) {
      console.error(
        "❌ Lỗi tải teacherConfig:",
        error
      );

      setConfig({ ...defaultConfig });
    } finally {
      setLoadingConfig(false);
    }
  }, [username, storageKey]);

  // =====================================================
  // CẬP NHẬT CONFIG
  // =====================================================
  const updateConfig = (patch) => {
    if (!username) {
      console.error(
        "Không thể lưu teacherConfig: chưa đăng nhập."
      );
      return;
    }

    setConfig((prev) => {
      const next = {
        ...prev,
        ...patch,
      };

      try {
        localStorage.setItem(
          storageKey,
          JSON.stringify(next)
        );
      } catch (error) {
        console.error(
          "❌ Lỗi lưu teacherConfig:",
          error
        );
      }

      return next;
    });
  };

  return (
    <TracNghiemContext.Provider
      value={{
        config,
        updateConfig,
        username,
        loadingConfig,
      }}
    >
      {children}
    </TracNghiemContext.Provider>
  );
};

export const useTracNghiem = () => {
  const ctx = useContext(TracNghiemContext);

  if (!ctx) {
    throw new Error(
      "useTracNghiem must be used inside TracNghiemProvider"
    );
  }

  return ctx;
};
