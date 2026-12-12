import { SERVER_URL } from "../store/authStore";

export const getFileUrl = (filePath) => {
  if (!filePath) return "";

  if (typeof filePath === "object") {
    filePath =
      filePath.url ||
      filePath.path ||
      filePath.fileUrl ||
      filePath.documentUrl ||
      filePath.passportUrl ||
      filePath.previewUrl ||
      "";
  }

  if (!filePath) return "";
  
  // Clean up any double quotes if it was stringified
  filePath = String(filePath).replace(/^"|"$/g, "");

  if (/^(?:https?:\/\/|data:|blob:)/i.test(filePath)) {
    return filePath;
  }

  const baseUrl = String(SERVER_URL || "").trim().replace(/\/+$/, "");

  const normalizedPath = filePath.startsWith("/")
    ? filePath
    : `/${filePath}`;

  return baseUrl ? `${baseUrl}${normalizedPath}` : normalizedPath;
};
