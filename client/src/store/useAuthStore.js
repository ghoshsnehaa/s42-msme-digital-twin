// ─────────────────────────────────────────────────────────────
//  src/store/useAuthStore.js
//  Zustand store for managing global authentication state.
// ─────────────────────────────────────────────────────────────
import { create } from 'zustand'
import { loginApi, registerApi, getMeApi } from '../services/auth.service'

const TOKEN_KEY = 's42_token'

export const useAuthStore = create((set, get) => ({
  user: null,
  token: localStorage.getItem(TOKEN_KEY) || null,
  isInitializing: true,
  isLoading: false,
  error: null,

  /**
   * Bootstraps auth state on app launch.
   * If a stored token exists, calls GET /auth/me to verify validity & fetch user.
   */
  initialize: async () => {
    const token = localStorage.getItem(TOKEN_KEY)

    if (!token) {
      set({ user: null, token: null, isInitializing: false })
      return
    }

    try {
      const data = await getMeApi()
      set({
        user: data.user,
        token,
        isInitializing: false,
        error: null,
      })
    } catch {
      // Token is invalid, expired, or user was deleted -> clear state
      get().logout()
      set({ isInitializing: false })
    }
  },

  /**
   * Logs in a user with email + password.
   * Stores the JWT token in localStorage under 's42_token'.
   */
  login: async (credentials) => {
    set({ isLoading: true, error: null })
    try {
      const data = await loginApi(credentials)
      localStorage.setItem(TOKEN_KEY, data.token)
      set({
        user: data.user,
        token: data.token,
        isLoading: false,
        error: null,
      })
      return true
    } catch (err) {
      const message = err.message || 'Failed to log in'
      set({ error: message, isLoading: false })
      return false
    }
  },

  /**
   * Registers a new user.
   * Does NOT auto-login because /register returns { user } without token.
   * Returns true on success so UI can navigate to /login.
   */
  register: async (formData) => {
    set({ isLoading: true, error: null })
    try {
      await registerApi(formData)
      set({ isLoading: false, error: null })
      return true
    } catch (err) {
      const message = err.message || 'Failed to register account'
      set({ error: message, isLoading: false })
      return false
    }
  },

  /**
   * Clears authentication state and removes JWT token from localStorage.
   */
  logout: () => {
    localStorage.removeItem(TOKEN_KEY)
    set({
      user: null,
      token: null,
      error: null,
    })
  },

  /**
   * Clears error state manually.
   */
  clearError: () => set({ error: null }),
}))
