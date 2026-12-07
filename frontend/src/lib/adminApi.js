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
// kind: "quotes" | "contacts"
export const listRequests = (kind, status, q, stage) => {
  const params = {};
  if (stage && stage !== "all") params.stage = stage;
  if (status && status !== "all") params.status = status;
  if (q && q.trim()) params.q = q.trim();
  return admin.get(`/admin/${kind}`, { params }).then((r) => r.data);
};
export const changePassword = (current_password, new_password) =>
  admin.post("/auth/change-password", { current_password, new_password }).then((r) => r.data);
export const updateRequest = (kind, id, changes) => admin.patch(`/admin/${kind}/${id}`, changes).then((r) => r.data);
export const photoUrl = (id, index) => `${API}/admin/quotes/${id}/photos/${index}`;
export const getSummary = () => admin.get("/admin/summary").then((r) => r.data);
export const quotesExportUrl = `${API}/admin/quotes/export.xlsx`;
export const getRequest = (kind, id) => admin.get(`/admin/${kind}/${id}`).then((r) => r.data);

export const saveQuoteProposal = (id, proposal) => admin.put(`/admin/quotes/${id}/proposal`, proposal).then((r) => r.data);
