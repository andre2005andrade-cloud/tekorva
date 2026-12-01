import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

export const api = axios.create({ baseURL: API });

export async function getConfig() {
  const { data } = await api.get("/config");
  return data;
}

export async function sendContact(payload) {
  const { data } = await api.post("/contact", payload);
  return data;
}

export async function checkRepairStatus(payload) {
  const { data } = await api.post("/repair-status", payload);
  return data;
}

export async function rateRepair(payload) {
  const { data } = await api.post("/repair-status/rating", payload);
  return data;
}

export async function sendQuote(formData) {
  const { data } = await api.post("/quote", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}
