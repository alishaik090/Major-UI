import axios from "axios";

const baseURL = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "") || "/api";

export const apiClient = axios.create({ baseURL, timeout: 100_000 });
