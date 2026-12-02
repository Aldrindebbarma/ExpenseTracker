import axios from 'axios';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const API_URL_KEY = 'expenseflow_api_url';

export const getDefaultApiUrl = () => {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL.replace(/\/+$/, '');
  }

  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const host = window.location.hostname || 'localhost';
    return `http://${host}:5000/api`;
  }

  const hostUri =
    Constants.expoConfig?.hostUri ||
    Constants.manifest2?.extra?.expoGo?.debuggerHost ||
    Constants.manifest?.debuggerHost;

  if (hostUri) {
    const host = hostUri.split(':')[0];
    if (host) return `http://${host}:5000/api`;
  }

  return Platform.OS === 'android'
    ? 'http://10.0.2.2:5000/api'
    : 'http://localhost:5000/api';
};

const api = axios.create({
  baseURL: getDefaultApiUrl(),
  timeout: 10000,
});

export const initApiBaseUrl = async () => {
  const saved = await AsyncStorage.getItem(API_URL_KEY);
  const url = saved || getDefaultApiUrl();
  api.defaults.baseURL = url;
  return url;
};

export const setApiBaseUrl = async (url) => {
  const cleaned = (url || '').trim().replace(/\/+$/, '');
  if (cleaned) {
    await AsyncStorage.setItem(API_URL_KEY, cleaned);
    api.defaults.baseURL = cleaned;
    return cleaned;
  }
  await AsyncStorage.removeItem(API_URL_KEY);
  const fallback = getDefaultApiUrl();
  api.defaults.baseURL = fallback;
  return fallback;
};

export const getApiBaseUrl = () => api.defaults.baseURL || getDefaultApiUrl();

api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      await AsyncStorage.removeItem('token');
    }
    return Promise.reject(error);
  }
);

export default api;
