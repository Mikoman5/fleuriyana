// In-memory stand-in for @capacitor/local-notifications in tests: records what the
// app scheduled, and lets a test choose what the permission prompt answers.
type Pending = { id: number; title: string; body: string; schedule?: { at: Date }; extra?: unknown };

export const fake = {
  permission: 'prompt' as 'granted' | 'denied' | 'prompt',
  answer: 'granted' as 'granted' | 'denied',
  unsupported: false,
  pending: [] as Pending[],
  scheduleCalls: 0,
  reset() {
    this.permission = 'prompt';
    this.answer = 'granted';
    this.unsupported = false;
    this.pending = [];
    this.scheduleCalls = 0;
  },
};

const guard = () => {
  if (fake.unsupported) throw new Error('Notifications not supported in this browser.');
};

export const LocalNotifications = {
  async checkPermissions() {
    guard();
    return { display: fake.permission };
  },
  async requestPermissions() {
    guard();
    fake.permission = fake.answer;
    return { display: fake.permission };
  },
  async getPending() {
    return { notifications: fake.pending.map((n) => ({ ...n })) };
  },
  async cancel({ notifications }: { notifications: { id: number }[] }) {
    const ids = new Set(notifications.map((n) => n.id));
    fake.pending = fake.pending.filter((n) => !ids.has(n.id));
  },
  async schedule({ notifications }: { notifications: Pending[] }) {
    guard();
    fake.scheduleCalls += 1;
    fake.pending.push(...notifications);
    return { notifications: notifications.map((n) => ({ id: n.id })) };
  },
  async addListener() {
    return { remove: async () => {} };
  },
};
