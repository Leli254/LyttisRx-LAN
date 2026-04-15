import axios from "axios";

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || "/api",
});

// REQUEST LOGGER (Crucial for debugging in the App/vConsole)
api.interceptors.request.use((config) => {
    const token = localStorage.getItem("access_token");
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    console.log(`🚀 [API REQUEST] ${config.method.toUpperCase()} ${config.url}`, config.data || "");
    return config;
}, (error) => {
    console.error("❌ [API REQUEST ERROR]", error);
    return Promise.reject(error);
});

// RESPONSE LOGGER
api.interceptors.response.use((response) => {
    console.log(`✅ [API RESPONSE] ${response.status} from ${response.config.url}`);
    return response.data;
}, (error) => {
    console.error(`🔥 [API ERROR] ${error.response?.status || 'NETWORK_ERROR'}:`, error.response?.data || error.message);
    return Promise.reject(error);
});

// --- EXPORTS (Used by your components) ---

export const apiGet = (url, params) => api.get(url, { params });
export const apiPost = (url, data) => api.post(url, data);
export const apiPut = (url, data) => api.put(url, data);
export const apiPatch = (url, data) => api.patch(url, data); // Added this to fix UserManagement build
export const apiDelete = (url) => api.delete(url);

export default api;