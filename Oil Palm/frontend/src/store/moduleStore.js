import { create } from 'zustand';
import axios from 'axios';

export const useModuleStore = create((set, get) => ({
  modules: [],
  isLoading: false,
  error: null,

  fetchModules: async () => {
    set({ isLoading: true });
    try {
      const response = await axios.get('/api/modules');
      set({ modules: response.data, isLoading: false });
    } catch (err) {
      set({ error: err.message, isLoading: false });
    }
  },

  isModuleEnabled: (moduleName) => {
    const mod = get().modules.find(m => m.name === moduleName);
    return mod ? !!mod.enabled : true; // Default to enabled if not found
  },

  updateModule: async (id, enabled) => {
    await axios.put(`/api/modules/${id}`, { enabled });
    const updatedModules = get().modules.map(m => 
      m.id === id ? { ...m, enabled: enabled ? 1 : 0 } : m
    );
    set({ modules: updatedModules });
  }
}));
