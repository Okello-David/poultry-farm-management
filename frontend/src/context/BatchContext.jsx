import React, { createContext, useContext, useState, useEffect } from 'react';
import { batchService, settingsService } from '../services/api';
import { useAuth } from './AuthContext';

const BatchContext = createContext(null);

const STORAGE_KEY = 'selectedBatchId';

// Farm settings are read on nearly every page (eggs_per_tray for tray display,
// the thresholds for colouring figures) and change almost never, so they are
// loaded once here rather than by each page. Mirrors the schema defaults so a
// render before the fetch lands still shows sensible numbers.
const DEFAULT_SETTINGS = {
  eggs_per_tray: 30,
  mortality_threshold_pct: 5,
  sick_threshold_pct: 5,
  production_drop_threshold_pct: 20
};

export function BatchProvider({ children }) {
  const [batches, setBatches] = useState([]);
  const [selectedBatchId, setSelectedBatchId] = useState(null);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [batchMissing, setBatchMissing] = useState(false);
  const { token } = useAuth();

  useEffect(() => {
    if (token) {
      loadBatches();
      loadSettings();
    } else {
      // Without this the app sat on a loading spinner forever when logged out.
      setBatches([]);
      setSelectedBatchId(null);
      setLoading(false);
    }
  }, [token]);

  const loadSettings = async () => {
    try {
      setSettings({ ...DEFAULT_SETTINGS, ...(await settingsService.get()) });
    } catch (error) {
      console.error('Error loading settings:', error);
    }
  };

  const loadBatches = async () => {
    try {
      const data = await batchService.list();
      setBatches(data);

      const stored = localStorage.getItem(STORAGE_KEY);

      if (!stored) {
        // Nothing chosen yet. A farm with one open flock has nothing to choose
        // between, and leaving the selection empty is what left a new account
        // looking at "no flock selected" immediately after creating its first
        // one — every form still refusing to record anything.
        const open = data.filter(batch => batch.status !== 'closed');
        if (open.length === 1) selectBatch(open[0].id);
        return;
      }

      const storedId = Number(stored);
      if (data.some(batch => batch.id === storedId)) {
        setSelectedBatchId(storedId);
      } else {
        // The flock was deleted, or belongs to another account.
        localStorage.removeItem(STORAGE_KEY);
        setSelectedBatchId(null);
        setBatchMissing(true);
      }
    } catch (error) {
      console.error('Error loading flocks:', error);
    } finally {
      setLoading(false);
    }
  };

  const selectBatch = (batchId) => {
    const id = batchId ? Number(batchId) : null;
    setSelectedBatchId(id);
    if (id) {
      localStorage.setItem(STORAGE_KEY, String(id));
    } else {
      // Used to write the empty string, which read back as a truthy stored
      // value and then failed to match any flock.
      localStorage.removeItem(STORAGE_KEY);
    }
    setBatchMissing(false);
  };

  const clearBatchMissing = () => setBatchMissing(false);

  const getSelectedBatch = () =>
    batches.find(batch => batch.id === selectedBatchId) || null;

  // Spread into any list or report call. No selection means "all flocks",
  // which is a legitimate view rather than an error.
  const scope = selectedBatchId ? { batch_id: selectedBatchId } : {};

  return (
    <BatchContext.Provider value={{
      batches,
      selectedBatchId,
      selectBatch,
      scope,
      settings,
      loading,
      batchMissing,
      clearBatchMissing,
      getSelectedBatch,
      refreshBatches: loadBatches,
      refreshSettings: loadSettings
    }}>
      {children}
    </BatchContext.Provider>
  );
}

export function useBatch() {
  const context = useContext(BatchContext);
  if (!context) {
    throw new Error('useBatch must be used within a BatchProvider');
  }
  return context;
}
