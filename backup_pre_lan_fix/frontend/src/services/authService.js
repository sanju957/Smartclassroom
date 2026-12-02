import api from './api';

export const authService = {
  async login(credentials) {
    const data = await api.post('/auth/login', credentials);
    if (data?.access_token) {
      api.setToken(data.access_token);
    }
    return data;
  },

  async register(teacherData) {
    return api.post('/auth/register', teacherData);
  },

  async getProfile() {
    return api.get('/auth/me');
  },

  logout() {
    api.clearAuth();
    window.location.href = '/teacher/login';
  },

  isAuthenticated() {
    return !!api.getToken();
  },
};

export default authService;

