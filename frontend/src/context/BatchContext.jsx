import React, { createContext, useContext, useState, useEffect } from 'react';
import { batchService } from '../services/api';
import { useAuth } from './AuthContext';

const BatchContext = createContext(null);

export function BatchProvider({ children }) {
  const [batches, setBatches] = useState([]);
  const [selectedBatchId, setSelectedBatchId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [batchMissing, setBatchMissing] = useState(false);
  const { token } = useAuth();

  useEffect(() => {
    if (token) {
      loadBatches();
    }
  }, [token]);

  const loadBatches = async () => {
    try {
      const data = await batchService.getAll();
      setBatches(data);
      
      const storedBatchId = localStorage.getItem('selectedBatchId');
      if (storedBatchId) {
        const batchExists = data.find(b => b.id === parseInt(storedBatchId));
        if (batchExists) {
          setSelectedBatchId(storedBatchId);
        } else {
          localStorage.removeItem('selectedBatchId');
          setSelectedBatchId(null);
          setBatchMissing(true);
        }
      }
    } catch (error) {
      console.error('Error loading batches:', error);
    } finally {
      setLoading(false);
    }
  };

  const selectBatch = (batchId) => {
    setSelectedBatchId(batchId);
    localStorage.setItem('selectedBatchId', batchId || '');
    setBatchMissing(false);
  };

  const clearBatchMissing = () => {
    setBatchMissing(false);
  };

  const getSelectedBatch = () => {
    if (!selectedBatchId) return null;
    return batches.find(b => b.id === parseInt(selectedBatchId)) || null;
  };

  return (
    <BatchContext.Provider value={{ 
      batches, 
      selectedBatchId, 
      selectBatch, 
      loading,
      batchMissing,
      clearBatchMissing,
      getSelectedBatch,
      refreshBatches: loadBatches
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