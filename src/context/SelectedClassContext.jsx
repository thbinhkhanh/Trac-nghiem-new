import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";

import {
  doc,
  getDoc,
  setDoc,
} from "firebase/firestore";

import { db } from "../firebase";
import { ConfigContext } from "./ConfigContext";

const SelectedClassContext = createContext();

const readCachedClasses = (key) => {
  if (!key) return [];
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const readCachedSelectedClass = (key) => {
  if (!key) return "";
  try {
    return String(localStorage.getItem(key) || "").trim();
  } catch {
    return "";
  }
};

export const SelectedClassProvider = ({ children }) => {
  const { config, username, configLoading } = useContext(ConfigContext);

  const normalizedUser = String(username || "").trim().toLowerCase();
  const namHoc = String(config?.namHoc || "2026-2027").replace(/_/g, "-");
  const namHocKey = namHoc.replace(/-/g, "_");

  // Mỗi tài khoản có dữ liệu lớp riêng
  const classesKey =
    normalizedUser && namHocKey
      ? `classes_${normalizedUser}_${namHocKey}`
      : "";
  const selectedKey =
    normalizedUser && namHocKey
      ? `selectedClass_${normalizedUser}_${namHocKey}`
      : "";

  const [classes, setClasses] = useState(() => readCachedClasses(classesKey));
  const [selectedClass, setSelectedClassState] = useState(() =>
    readCachedSelectedClass(selectedKey)
  );

  // =====================================================
  // LẤY DANH SÁCH LỚP THEO TÀI KHOẢN
  // USERS/{username}/DANHSACH_LOP/{namHocKey}
  // =====================================================

  useEffect(() => {
    if (!normalizedUser || !namHocKey) {
      setClasses([]);
      setSelectedClassState("");
      return;
    }

    // Hiển thị ngay từ cache localStorage trước khi gọi Firestore
    const cachedList = readCachedClasses(classesKey);
    const cachedSelected = readCachedSelectedClass(selectedKey);

    if (cachedList.length > 0) {
      setClasses(cachedList);
      setSelectedClassState(
        cachedSelected && cachedList.includes(cachedSelected)
          ? cachedSelected
          : cachedList[0]
      );
    }

    if (configLoading) {
      return;
    }

    let cancelled = false;

    const loadClasses = async () => {
      try {
        const ref = doc(
          db,
          "USERS",
          normalizedUser,
          "DANHSACH_LOP",
          namHocKey
        );

        const snap = await getDoc(ref);

        if (cancelled) return;

        if (!snap.exists()) {
          setClasses([]);
          setSelectedClassState("");
          localStorage.removeItem(classesKey);
          localStorage.removeItem(selectedKey);
          return;
        }

        const list = Array.isArray(snap.data()?.list)
          ? [...snap.data().list]
          : [];

        list.sort((a, b) =>
          String(a).localeCompare(String(b), "vi", {
            numeric: true,
          })
        );

        setClasses(list);
        localStorage.setItem(classesKey, JSON.stringify(list));

        const savedClass = readCachedSelectedClass(selectedKey);
        const configClass = String(config?.lop || "").trim();

        let nextClass = "";

        if (savedClass && list.includes(savedClass)) {
          nextClass = savedClass;
        } else if (configClass && list.includes(configClass)) {
          nextClass = configClass;
        } else {
          nextClass = list[0] || "";
        }

        setSelectedClassState(nextClass);
        localStorage.setItem(selectedKey, nextClass);
      } catch (error) {
        console.error("Lỗi lấy danh sách lớp:", error);

        if (!cancelled && cachedList.length === 0) {
          setClasses([]);
          setSelectedClassState("");
        }
      }
    };

    loadClasses();

    return () => {
      cancelled = true;
    };
  }, [normalizedUser, namHocKey, configLoading, classesKey, selectedKey, config?.lop]);

  // =====================================================
  // CHỌN LỚP (Cập nhật tức thì UI + cache, ghi nền Firestore)
  // =====================================================

  const setSelectedClass = useCallback(
    async (value) => {
      const className = String(value || "").trim();

      setSelectedClassState(className);

      if (selectedKey) {
        localStorage.setItem(selectedKey, className);
      }

      if (!normalizedUser) return;

      try {
        await setDoc(
          doc(db, "USERS", normalizedUser, "CONFIG", "config"),
          {
            lop: className,
          },
          { merge: true }
        );
      } catch (error) {
        console.error("Lỗi lưu lớp đang chọn:", error);
      }
    },
    [normalizedUser, selectedKey]
  );

  // =====================================================
  // CẬP NHẬT DANH SÁCH LỚP
  // =====================================================

  const updateClasses = useCallback(
    async (newList) => {
      const updated = [...new Set(newList)]
        .filter(Boolean)
        .sort((a, b) =>
          String(a).localeCompare(String(b), "vi", {
            numeric: true,
          })
        );

      setClasses(updated);

      if (classesKey) {
        localStorage.setItem(classesKey, JSON.stringify(updated));
      }

      if (!normalizedUser || !namHocKey) return;

      try {
        await setDoc(
          doc(
            db,
            "USERS",
            normalizedUser,
            "DANHSACH_LOP",
            namHocKey
          ),
          {
            list: updated,
          },
          { merge: true }
        );
      } catch (error) {
        console.error("Lỗi cập nhật danh sách lớp:", error);
      }
    },
    [normalizedUser, namHocKey, classesKey]
  );

  // =====================================================
  // THÊM LỚP
  // =====================================================

  const addClass = useCallback(
    async (classList) => {
      const newClasses = Array.isArray(classList)
        ? classList
        : [classList];

      const uniqueNew = newClasses
        .map((cls) => String(cls || "").trim())
        .filter((cls) => cls && !classes.includes(cls));

      if (uniqueNew.length === 0) return;

      const updated = [...classes, ...uniqueNew];

      await updateClasses(updated);
      await setSelectedClass(uniqueNew[0]);
    },
    [classes, updateClasses, setSelectedClass]
  );

  // =====================================================
  // XÓA LỚP
  // =====================================================

  const deleteClass = useCallback(
    async (className) => {
      if (!className) return;

      const updated = classes.filter((cls) => cls !== className);

      await updateClasses(updated);

      const nextClass = updated[0] || "";

      await setSelectedClass(nextClass);
    },
    [classes, updateClasses, setSelectedClass]
  );

  // =====================================================
  // PROVIDER
  // =====================================================

  return (
    <SelectedClassContext.Provider
      value={{
        classes,
        selectedClass,
        setSelectedClass,
        setClasses,
        updateClasses,
        addClass,
        deleteClass,
        namHoc,
        namHocKey,
      }}
    >
      {children}
    </SelectedClassContext.Provider>
  );
};

export const useSelectedClass = () =>
  useContext(SelectedClassContext);