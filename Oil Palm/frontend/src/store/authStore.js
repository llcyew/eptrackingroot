import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,

      login: (userData, token) => set({ 
        user: userData, 
        token: token, 
        isAuthenticated: true 
      }),

      logout: () => set({ 
        user: null, 
        token: null, 
        isAuthenticated: false 
      }),

      updateUser: (userData) => set({ user: userData }),

      canAccess: (moduleKey, action = 'view') => {
        const { user } = get();
        if (!user) return false;
        if (user.role === 'admin') return true;
        const modulePermissions = user.permissions?.[moduleKey];
        if (!modulePermissions) return false;
        return !!modulePermissions[action];
      },
    }),
    {
      name: 'palm-auth-storage',
    }
  )
);
