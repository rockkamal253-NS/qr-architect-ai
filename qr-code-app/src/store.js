import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import { mergeKnown, clearLegacyAvatars } from './constants.js';

/* ─────────────────────────────────────────────────────────────────────────
   DEFAULTS
   ───────────────────────────────────────────────────────────────────────── */

export const DEFAULT_INPUTS = {
  url: 'https://qr-architect.ai',
  text: '',
  socialName: '', socialBio: '', socialFacebook: '', socialWhatsapp: '',
  socialInstagram: '', socialTwitter: '', socialLinkedin: '', socialYoutube: '', socialAvatarUrl: '',
  email: '', subject: '', body: '',
  ssid: '', password: '', encryption: 'WPA', hidden: false,
  firstName: '', lastName: '', company: '', jobTitle: '',
  workPhone: '', cellPhone: '', website: '',
  street: '', city: '', state: '', zip: '', country: '',
  iosUrl: '', androidUrl: '',
  coin: 'bitcoin', address: '', amount: '',
  summary: '', location: '', description: '',
  eventStart: '', eventEnd: '', eventAllDay: false,
  utmSource: '', utmMedium: '', utmCampaign: '',
};

export const DEFAULT_DESIGN = {
  // Dark ink on white scans best; the corner dots carry one accent
  dotsColor: '#1c2230', dotsColor2: '#2540d9',
  isGradient: false, gradientType: 'linear', dotsType: 'rounded',
  cornersSquareColor: '#1c2230', cornersSquareType: 'extra-rounded',
  cornersDotColor: '#2540d9', cornersDotType: 'dot',
  backgroundColor: '#ffffff',
  margin: 24, size: 300,
  logoUrl: '', aiPrompt: '',
  // "Scan me" frame (included in every export)
  frameStyle: 'none', frameText: 'Scan me', framePosition: 'bottom',
  frameColor: '#1c2230', frameTextColor: '#ffffff', frameFont: 'sans',
};

export const TABS = [
  { id: 'url', label: 'Link', icon: 'Link' },
  { id: 'social', label: 'Social', icon: 'Layers' },
  { id: 'vcard', label: 'Contact', icon: 'UserSquare2' },
  { id: 'appstore', label: 'App', icon: 'Smartphone' },
  { id: 'email', label: 'Email', icon: 'Mail' },
  { id: 'wifi', label: 'Wi-Fi', icon: 'Wifi' },
  { id: 'crypto', label: 'Crypto', icon: 'Bitcoin' },
  { id: 'event', label: 'Event', icon: 'Calendar' },
  { id: 'text', label: 'Text', icon: 'Type' },
];

/* Never let a full localStorage (quota exceeded) or blocked storage break the
   app: zustand's persist middleware would otherwise throw on every state change. */
const safeLocalStorage = {
  getItem: (name) => { try { return localStorage.getItem(name); } catch { return null; } },
  setItem: (name, value) => {
    try {
      localStorage.setItem(name, value);
    } catch (e) {
      console.warn('Could not save settings to browser storage:', e?.name || e);
    }
  },
  removeItem: (name) => { try { localStorage.removeItem(name); } catch { /* ignore */ } },
};

// Remove avatars left behind by older versions (one copy was stored per edit)
clearLegacyAvatars();

/* ─────────────────────────────────────────────────────────────────────────
   STORE
   ───────────────────────────────────────────────────────────────────────── */

export const useStore = create(
  immer(
    persist(
      (set) => ({
        // State
        // First visit follows the device setting; after that the saved choice wins
        isDark: typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches === true,
        activeTab: 'url',
        inputs: { ...DEFAULT_INPUTS },
        design: { ...DEFAULT_DESIGN },
        history: [],
        stats: { totalGenerations: 0 },
        aiState: { status: 'idle', message: '', confidence: 0, key: null },

        // Actions
        setDark: (v) => set({ isDark: v }),
        toggleDark: () => set((state) => { state.isDark = !state.isDark; }),

        setTab: (tab) => set({ activeTab: tab }),

        setInput: (name, value) => set((state) => {
          state.inputs[name] = value;
        }),

        setInputs: (inputs) => set({ inputs }),

        setDesign: (name, value) => set((state) => {
          state.design[name] = value;
        }),

        setDesignObj: (design) => set({ design }),

        applyPreset: (preset) => set((state) => {
          state.design.dotsColor = preset.dots;
          state.design.dotsColor2 = preset.dots2;
          state.design.cornersSquareColor = preset.corners;
          state.design.cornersDotColor = preset.corners;
          state.design.backgroundColor = preset.bg;
          state.design.dotsType = preset.type;
          state.design.isGradient = preset.dots !== preset.dots2;
        }),

        applyAIPatch: (patch) => set((state) => {
          Object.assign(state.design, patch);
        }),

        setAIState: (aiState) => set({ aiState }),

        addHistory: (item) => set((state) => {
          state.history = [item, ...state.history.filter((h) => h.data !== item.data)].slice(0, 20);
        }),

        clearHistory: () => set({ history: [] }),

        restoreFromHistory: (item) => set((state) => {
          state.inputs = mergeKnown(DEFAULT_INPUTS, item.inputs);
          state.design = mergeKnown(DEFAULT_DESIGN, item.design);
          if (TABS.some((t) => t.id === item.tab)) state.activeTab = item.tab;
        }),

        incrementStats: () => set((state) => {
          state.stats.totalGenerations += 1;
        }),

        resetAll: () => {
          clearLegacyAvatars();
          set({
            inputs: { ...DEFAULT_INPUTS },
            design: { ...DEFAULT_DESIGN },
            activeTab: 'url',
          });
        },

        // Undo/Redo
        undoStack: [],
        redoStack: [],

        pushUndo: () => set((state) => {
          state.undoStack.push({
            inputs: { ...state.inputs },
            design: { ...state.design },
            activeTab: state.activeTab,
          });
          if (state.undoStack.length > 50) state.undoStack.shift();
          state.redoStack = [];
        }),

        undo: () => set((state) => {
          if (state.undoStack.length === 0) return;
          const current = {
            inputs: { ...state.inputs },
            design: { ...state.design },
            activeTab: state.activeTab,
          };
          const previous = state.undoStack.pop();
          state.redoStack.push(current);
          state.inputs = previous.inputs;
          state.design = previous.design;
          state.activeTab = previous.activeTab;
        }),

        redo: () => set((state) => {
          if (state.redoStack.length === 0) return;
          const current = {
            inputs: { ...state.inputs },
            design: { ...state.design },
            activeTab: state.activeTab,
          };
          const next = state.redoStack.pop();
          state.undoStack.push(current);
          state.inputs = next.inputs;
          state.design = next.design;
          state.activeTab = next.activeTab;
        }),
      }),
      {
        name: 'qr-architect-v2',
        storage: createJSONStorage(() => safeLocalStorage),
        // Fill in new default fields and drop removed ones (e.g. old uploaded avatars)
        merge: (persisted, current) => {
          const p = persisted || {};
          return {
            ...current,
            ...p,
            inputs: mergeKnown(DEFAULT_INPUTS, p.inputs),
            design: mergeKnown(DEFAULT_DESIGN, p.design),
            history: Array.isArray(p.history) ? p.history : [],
          };
        },
        partialize: (state) => ({
          isDark: state.isDark,
          activeTab: state.activeTab,
          // Wi-Fi password kept in memory only, never written to localStorage
          inputs: { ...state.inputs, password: '' },
          design: state.design,
          history: state.history.slice(0, 8),
          stats: state.stats,
        }),
      }
    )
  )
);
