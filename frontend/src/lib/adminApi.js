import axios from "axios";
import { API } from "./api";

const admin = axios.create({ baseURL: API, withCredentials: true });

export function formatApiError(detail) {
  if (detail == null) return "Ocorreu um erro. Tenta novamente.";
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map((e) => (e && typeof e.msg === "string" ? e.msg : "")).filter(Boolean).join(" ");
  if (typeof detail.msg === "string") return detail.msg;
  return String(detail);
}

export const adminLogin = (email, password) => admin.post("/auth/login", { email, password }).then((r) => r.data);
export const adminLogout = () => admin.post("/auth/logout").then((r) => r.data);
export const adminMe = () => admin.get("/auth/me").then((r) => r.data);
export const listQuotes = (status) =>
  admin.get("/admin/quotes", { params: status && status !== "all" ? { status } : {} }).then((r) => r.data);
export const setQuoteStatus = (id, status) => admin.patch(`/admin/quotes/${id}`, { status }).then((r) => r.data);
export const photoUrl = (id, index) => `${API}/admin/quotes/${id}/photos/${index}`;
