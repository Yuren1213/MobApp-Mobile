
const BASE_URL = "http://192.168.100.181:5000/api";
export default { BASE_URL };


const RENDER_URL = "https://posbackend-3-r82w.onrender.com";
const RENDER_API_URL = `${RENDER_URL}:/api`;


export const API_URL = RENDER_API_URL; 


export const ENDPOINTS = {
  AUTH: `${API_URL}/auth`,
  PRODUCTS: `${API_URL}/product`,
  TEST: `${API_URL}/auth/test`,
  LOGIN: `${API_URL}/auth/login`,
  SETTINGS: `${API_URL}/settings`,
};
