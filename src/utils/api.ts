import {
  AnimalRecord,
  CropRecord,
  FeedFormulationRecord,
  FeedReportRecord,
  InventoryTransaction,
  NutritionRequirements,
  OptimizationResult,
  UserSessionInfo,
} from '../shared/types';

// Keep session token strictly in memory (never stored in localStorage or sessionStorage)
let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (inMemoryToken) {
    headers.Authorization = `Bearer ${inMemoryToken}`;
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data.error || `Request failed (${response.status})`) as Error & {
      shortages?: string[];
      status?: number;
    };
    err.shortages = data.shortages;
    err.status = response.status;
    throw err;
  }
  return data as T;
}

export const api = {
  authStatus: () =>
    apiFetch<{ demoModeEnabled: boolean; demoFormulatorId: string | null }>('/api/auth/status'),

  login: (formulatorId: string, password: string) =>
    apiFetch<{ token: string; user: UserSessionInfo }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ formulatorId, password }),
    }),

  register: (payload: {
    formulatorId: string;
    displayName: string;
    farmName: string;
    password: string;
  }) =>
    apiFetch<{ token: string; user: UserSessionInfo }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  loginDemo: () =>
    apiFetch<{ token: string; user: UserSessionInfo }>('/api/auth/demo', {
      method: 'POST',
    }),

  logout: () => apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  resetDemo: () => apiFetch<{ ok: boolean }>('/api/demo/reset', { method: 'POST' }),

  // Crops
  getCrops: () => apiFetch<{ crops: CropRecord[] }>('/api/crops'),
  createCrop: (payload: Partial<CropRecord>) =>
    apiFetch<{ crop: CropRecord }>('/api/crops', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateCrop: (id: string, payload: Partial<CropRecord>) =>
    apiFetch<{ crop: CropRecord }>(`/api/crops/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteCrop: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/crops/${id}`, { method: 'DELETE' }),

  readMoistureSensor: (payload: {
    cropId: string;
    mode: 'simulated' | 'hardware';
    probeReadingPct?: number;
  }) =>
    apiFetch<{
      cropId: string;
      cropName: string;
      mode: 'simulated_sensor' | 'hardware_sensor';
      isSimulated: boolean;
      measuredMoisturePct: number;
      dmPct: number;
      ambientTempC: number;
      readingPoints: number[];
      disclaimer: string;
      timestamp: string;
    }>('/api/sensor/moisture-reading', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Animals
  getAnimals: () => apiFetch<{ animals: AnimalRecord[] }>('/api/animals'),
  createAnimal: (payload: Partial<AnimalRecord>) =>
    apiFetch<{ animal: AnimalRecord }>('/api/animals', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateAnimal: (id: string, payload: Partial<AnimalRecord>) =>
    apiFetch<{ animal: AnimalRecord }>(`/api/animals/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteAnimal: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/animals/${id}`, { method: 'DELETE' }),

  // Optimizer & Formulations
  optimizeMixture: (payload: {
    animalId: string;
    selectedCropIds: string[];
    dailyBudgetInr: number;
    batchDays: number;
    accountExistingDiet: boolean;
  }) =>
    apiFetch<{
      animal: AnimalRecord;
      requirements: NutritionRequirements;
      result: OptimizationResult;
    }>('/api/formulations/optimize', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getFormulations: () =>
    apiFetch<{ formulations: FeedFormulationRecord[] }>('/api/formulations'),

  saveFormulation: (payload: {
    animalId: string;
    planName: string;
    budgetPerDayInr: number;
    batchDays: number;
    prepCostInr: number;
    transportCostInr: number;
    accountExistingDiet: boolean;
    selectedCropIds: string[];
    ration: FeedFormulationRecord['ration'];
    achieved: FeedFormulationRecord['achieved'];
    dailyFeedCostInr: number;
    batchFeedCostInr: number;
    warnings: string[];
  }) =>
    apiFetch<{ formulation: FeedFormulationRecord; report: FeedReportRecord }>(
      '/api/formulations',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  confirmPrepareBatch: (formulationId: string) =>
    apiFetch<{ formulation: FeedFormulationRecord }>(
      `/api/formulations/${formulationId}/confirm-prepare`,
      { method: 'POST' }
    ),

  deleteFormulation: (formulationId: string) =>
    apiFetch<{ ok: boolean }>(`/api/formulations/${formulationId}`, { method: 'DELETE' }),

  // Inventory
  getInventoryTransactions: () =>
    apiFetch<{ transactions: InventoryTransaction[] }>('/api/inventory/transactions'),

  deleteInventoryTransaction: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/inventory/transactions/${id}`, { method: 'DELETE' }),

  restockCrop: (payload: {
    cropId: string;
    addQtyKg: number;
    newPricePerKg?: number;
    note?: string;
  }) =>
    apiFetch<{ crop: CropRecord }>('/api/inventory/restock', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Reports
  getReports: () => apiFetch<{ reports: FeedReportRecord[] }>('/api/reports'),

  deleteReport: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/reports/${id}`, { method: 'DELETE' }),

  // NutriMix AI Assistant
  assistantChat: (payload: { message: string; language: 'en' | 'ta' | 'hi' }) =>
    apiFetch<{ reply: string; language: 'en' | 'ta' | 'hi' }>('/api/assistant/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
