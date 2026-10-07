// Stand-in for @capacitor/app in tests: lets a test press Android's Back button.
type Listener = () => void;
let backListeners: Listener[] = [];

export const appFake = {
  minimized: 0,
  pressBack() {
    backListeners.forEach((l) => l());
  },
  reset() {
    this.minimized = 0;
  },
};

export const App = {
  async addListener(event: string, listener: Listener) {
    if (event === 'backButton') backListeners.push(listener);
    return {
      remove: async () => {
        backListeners = backListeners.filter((l) => l !== listener);
      },
    };
  },
  async minimizeApp() {
    appFake.minimized += 1;
  },
};
