import React, { useState, useEffect } from 'react';
import { birdService, feedService, vaccinationService, eggService, birdSalesService, huskService, expenseService, batchService } from '../services/api';
import { useBatch } from '../context/BatchContext';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatDate } from '../utils/format';

function InputForms() {
  const { selectedBatchId, getSelectedBatch } = useBatch();
  const { token } = useAuth();
  const [activeForm, setActiveForm] = useState('birds');
  const [message, setMessage] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [batches, setBatches] = useState([]);
  const [selectedBatch, setSelectedBatch] = useState('');

  const checkBatchSelected = (formName) => {
    if (!selectedBatchId) {
      showMessage('Please select a batch first from the top dropdown', 'error');
      return false;
    }
    return true;
  };

  const loadBatches = async () => {
    try {
      const data = await batchService.getAll();
      setBatches(data);
    } catch (error) {
      console.error('Error loading batches:', error);
    }
  };

  useEffect(() => {
    loadBatches();
  }, [token]);

  useEffect(() => {
    if (selectedBatchId) {
      setBirdForm(prev => ({ ...prev, batch_id: selectedBatchId }));
      setFeedForm(prev => ({ ...prev, batch_id: selectedBatchId }));
      setTreatmentForm(prev => ({ ...prev, batch_id: selectedBatchId }));
      setEggForm(prev => ({ ...prev, batch_id: selectedBatchId }));
      setSalesForm(prev => ({ ...prev, batch_id: selectedBatchId }));
      setHuskForm(prev => ({ ...prev, batch_id: selectedBatchId }));
      setExpenseForm(prev => ({ ...prev, batch_id: selectedBatchId }));
      setSelectedBatch(selectedBatchId);
    }
  }, [selectedBatchId]);

  const [birdForm, setBirdForm] = useState({
    batch_id: '',
    record_date: new Date().toISOString().split('T')[0],
    total_birds: '',
    birds_added: '',
    birds_dead: '',
    birds_sick: '',
    notes: ''
  });

  const [feedForm, setFeedForm] = useState({
    batch_id: '',
    feed_type: 'Layer Feed',
    quantity_kg: '',
    cost: '',
    feed_date: new Date().toISOString().split('T')[0],
    supplier: '',
    notes: ''
  });

  const [treatmentForm, setTreatmentForm] = useState({
    batch_id: '',
    name: '',
    cost: '',
    treatment_date: new Date().toISOString().split('T')[0],
    notes: ''
  });

  const [eggForm, setEggForm] = useState({
    batch_id: '',
    eggs_collected: '',
    eggs_sold: '',
    broken_eggs: '',
    trays_count: '',
    extra_eggs: '',
    price_per_egg: '',
    production_date: new Date().toISOString().split('T')[0],
    notes: ''
  });

  const [salesForm, setSalesForm] = useState({
    batch_id: '',
    number_sold: '',
    price_per_bird: '',
    sale_date: new Date().toISOString().split('T')[0],
    buyer_name: '',
    notes: ''
  });

  const [huskForm, setHuskForm] = useState({
    batch_id: '',
    quantity: '',
    cost: '',
    husks_date: new Date().toISOString().split('T')[0],
    notes: ''
  });

  const [expenseForm, setExpenseForm] = useState({
    batch_id: '',
    expense_type: 'electricity',
    description: '',
    amount: '',
    expense_date: new Date().toISOString().split('T')[0]
  });

  const [batchForm, setBatchForm] = useState({
    name: '',
    description: ''
  });

  const showMessage = (text, type = 'success') => {
    setMessage({ text, type });
    setTimeout(() => setMessage(null), 4000);
  };

  const EGGS_PER_TRAY = 30;

  const handleTrayChange = (traysValue, extraEggsValue) => {
    const trays = parseInt(traysValue) || 0;
    const extraEggs = Math.min(parseInt(extraEggsValue) || 0, 29);
    const totalEggs = (trays * EGGS_PER_TRAY) + extraEggs;
    setEggForm({ 
      ...eggForm, 
      trays_count: trays, 
      extra_eggs: extraEggs,
      eggs_collected: totalEggs || '' 
    });
  };

  const handleEggsChange = (value) => {
    const eggs = parseInt(value) || 0;
    const trays = Math.floor(eggs / EGGS_PER_TRAY);
    const extraEggs = eggs % EGGS_PER_TRAY;
    setEggForm({ 
      ...eggForm, 
      eggs_collected: value, 
      trays_count: trays,
      extra_eggs: extraEggs
    });
  };

  const handleBirdSubmit = async (e) => {
    e.preventDefault();
    if (!checkBatchSelected('birds')) return;
    setIsSubmitting(true);
    try {
      await birdService.create({
        batch_id: selectedBatchId,
        record_date: birdForm.record_date,
        total_birds: parseInt(birdForm.total_birds) || 0,
        birds_added: parseInt(birdForm.birds_added) || 0,
        birds_dead: parseInt(birdForm.birds_dead) || 0,
        birds_sick: parseInt(birdForm.birds_sick) || 0,
        notes: birdForm.notes || null
      });
      showMessage('Bird record added successfully!');
      setBirdForm({ 
        batch_id: '',
        record_date: new Date().toISOString().split('T')[0], 
        total_birds: '', 
        birds_added: '', 
        birds_dead: '', 
        birds_sick: '', 
        notes: '' 
      });
    } catch (error) {
      showMessage('Error: ' + error.message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFeedSubmit = async (e) => {
    e.preventDefault();
    if (!checkBatchSelected('feed')) return;
    setIsSubmitting(true);
    try {
      await feedService.create({
        batch_id: selectedBatchId,
        feed_type: feedForm.feed_type,
        quantity_kg: parseFloat(feedForm.quantity_kg),
        cost: parseFloat(feedForm.cost),
        feed_date: feedForm.feed_date,
        supplier: feedForm.supplier || null,
        notes: feedForm.notes || null
      });
      showMessage('Feed record added successfully!');
      setFeedForm({ 
        batch_id: '',
        feed_type: 'Layer Feed', 
        quantity_kg: '', 
        cost: '', 
        feed_date: new Date().toISOString().split('T')[0], 
        supplier: '', 
        notes: '' 
      });
    } catch (error) {
      showMessage('Error: ' + error.message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTreatmentSubmit = async (e) => {
    e.preventDefault();
    if (!checkBatchSelected('treatment')) return;
    setIsSubmitting(true);
    try {
      await vaccinationService.create({
        batch_id: selectedBatchId,
        name: treatmentForm.name,
        cost: parseFloat(treatmentForm.cost) || 0,
        treatment_date: treatmentForm.treatment_date,
        notes: treatmentForm.notes || null
      });
      showMessage('Treatment record added successfully!');
      setTreatmentForm({ 
        batch_id: '',
        name: '', 
        cost: '', 
        treatment_date: new Date().toISOString().split('T')[0], 
        notes: '' 
      });
    } catch (error) {
      showMessage('Error: ' + error.message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEggSubmit = async (e) => {
    e.preventDefault();
    if (!checkBatchSelected('egg')) return;
    setIsSubmitting(true);
    try {
      const trays = parseInt(eggForm.trays_count) || 0;
      const extra = parseInt(eggForm.extra_eggs) || 0;
      await eggService.create({
        batch_id: selectedBatchId,
        eggs_collected: parseInt(eggForm.eggs_collected) || 0,
        eggs_sold: parseInt(eggForm.eggs_sold) || 0,
        broken_eggs: parseInt(eggForm.broken_eggs) || 0,
        trays_count: trays,
        price_per_egg: parseFloat(eggForm.price_per_egg) || 0,
        production_date: eggForm.production_date,
        notes: eggForm.notes || null
      });
      showMessage('Egg production record added successfully!');
      setEggForm({ 
        batch_id: '',
        eggs_collected: '', 
        eggs_sold: '', 
        broken_eggs: '', 
        trays_count: '', 
        extra_eggs: '',
        price_per_egg: '', 
        production_date: new Date().toISOString().split('T')[0], 
        notes: '' 
      });
    } catch (error) {
      showMessage('Error: ' + error.message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSalesSubmit = async (e) => {
    e.preventDefault();
    if (!checkBatchSelected('sales')) return;
    setIsSubmitting(true);
    try {
      await birdSalesService.create({
        batch_id: selectedBatchId,
        number_sold: parseInt(salesForm.number_sold),
        price_per_bird: parseFloat(salesForm.price_per_bird),
        sale_date: salesForm.sale_date,
        buyer_name: salesForm.buyer_name || null,
        notes: salesForm.notes || null
      });
      showMessage('Bird sale record added successfully!');
      setSalesForm({ 
        batch_id: '',
        number_sold: '', 
        price_per_bird: '', 
        sale_date: new Date().toISOString().split('T')[0], 
        buyer_name: '', 
        notes: '' 
      });
    } catch (error) {
      showMessage('Error: ' + error.message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleHuskSubmit = async (e) => {
    e.preventDefault();
    if (!checkBatchSelected('husk')) return;
    setIsSubmitting(true);
    try {
      await huskService.create({
        batch_id: selectedBatchId,
        quantity: parseFloat(huskForm.quantity),
        cost: parseFloat(huskForm.cost),
        husks_date: huskForm.husks_date,
        notes: huskForm.notes || null
      });
      showMessage('Husk record added successfully!');
      setHuskForm({ 
        batch_id: '',
        quantity: '', 
        cost: '', 
        husks_date: new Date().toISOString().split('T')[0], 
        notes: '' 
      });
    } catch (error) {
      showMessage('Error: ' + error.message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleExpenseSubmit = async (e) => {
    e.preventDefault();
    if (!checkBatchSelected('expense')) return;
    setIsSubmitting(true);
    try {
      await expenseService.create({
        batch_id: selectedBatchId,
        expense_type: expenseForm.expense_type,
        description: expenseForm.description || null,
        amount: parseFloat(expenseForm.amount),
        expense_date: expenseForm.expense_date
      });
      showMessage('Expense record added successfully!');
      setExpenseForm({ 
        batch_id: '',
        expense_type: 'electricity', 
        description: '', 
        amount: '', 
        expense_date: new Date().toISOString().split('T')[0] 
      });
    } catch (error) {
      showMessage('Error: ' + error.message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBatchSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await batchService.create({
        name: batchForm.name,
        description: batchForm.description || null
      });
      showMessage('Batch created successfully!');
      setBatchForm({ name: '', description: '' });
      loadBatches();
    } catch (error) {
      showMessage('Error: ' + error.message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  React.useEffect(() => {
    if (activeForm === 'batch') {
      loadBatches();
    }
  }, [activeForm]);

  const forms = [
    { id: 'birds', label: 'Birds', icon: '🐔' },
    { id: 'feed', label: 'Feed', icon: '🌾' },
    { id: 'treatment', label: 'Treatment', icon: '💉' },
    { id: 'husks', label: 'Husks', icon: '🌬️' },
    { id: 'expense', label: 'Other Expense', icon: '📋' },
    { id: 'eggs', label: 'Eggs', icon: '🥚' },
    { id: 'sales', label: 'Sales', icon: '💰' },
    { id: 'batch', label: 'Batches', icon: '📦' }
  ];

  const selectedBatchInfo = getSelectedBatch();

  return (
    <div>
      {selectedBatchInfo && (
        <div className="batch-indicator">
          <span className="batch-indicator-label">Recording to:</span>
          <span className="batch-indicator-badge">{selectedBatchInfo.name}</span>
        </div>
      )}
      {!selectedBatchInfo && (
        <div className="batch-indicator batch-indicator-warning">
          <span className="batch-indicator-label">No batch selected</span>
          <span className="batch-indicator-badge">Select a batch above</span>
        </div>
      )}
      <div className="page-header">
        <h1>Input Forms</h1>
        <p>Enter your poultry farm data</p>
      </div>

      {message && (
        <div className={`message ${message.type}`}>
          {message.text}
        </div>
      )}

      <div className="form-tabs">
        {forms.map(f => (
          <button
            key={f.id}
            className={activeForm === f.id ? 'active' : ''}
            onClick={() => setActiveForm(f.id)}
          >
            <span>{f.icon}</span> {f.label}
          </button>
        ))}
      </div>

      <div className="form-container">
        {activeForm === 'birds' && (
          <form onSubmit={handleBirdSubmit}>
            <h3>🐔 Add Bird Record</h3>
            <div className="form-grid">
              <div className="form-group">
                <label>Record Date *</label>
                <input 
                  type="date" 
                  value={birdForm.record_date} 
                  onChange={e => setBirdForm({...birdForm, record_date: e.target.value})} 
                  required 
                />
              </div>
              <div className="form-group">
                <label>Total Birds</label>
                <input 
                  type="number" 
                  value={birdForm.total_birds} 
                  onChange={e => setBirdForm({...birdForm, total_birds: e.target.value})} 
                  placeholder="Current flock size"
                />
              </div>
              <div className="form-group">
                <label>Birds Added</label>
                <input 
                  type="number" 
                  value={birdForm.birds_added} 
                  onChange={e => setBirdForm({...birdForm, birds_added: e.target.value})} 
                  placeholder="New birds added"
                  min="0"
                />
              </div>
              <div className="form-group">
                <label>Birds Dead</label>
                <input 
                  type="number" 
                  value={birdForm.birds_dead} 
                  onChange={e => setBirdForm({...birdForm, birds_dead: e.target.value})} 
                  placeholder="Mortality count"
                  min="0"
                />
              </div>
              <div className="form-group">
                <label>Birds Sick</label>
                <input 
                  type="number" 
                  value={birdForm.birds_sick} 
                  onChange={e => setBirdForm({...birdForm, birds_sick: e.target.value})} 
                  placeholder="Sick birds"
                  min="0"
                />
              </div>
            </div>
            <div className="form-group">
              <label>Notes</label>
              <textarea 
                value={birdForm.notes} 
                onChange={e => setBirdForm({...birdForm, notes: e.target.value})} 
                placeholder="Any additional notes..."
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Bird Record'}
            </button>
          </form>
        )}

        {activeForm === 'feed' && (
          <form onSubmit={handleFeedSubmit}>
            <h3>🌾 Record Feed Purchase</h3>
            <div className="form-grid">
              <div className="form-group">
                <label>Feed Type *</label>
                <select 
                  value={feedForm.feed_type} 
                  onChange={e => setFeedForm({...feedForm, feed_type: e.target.value})}
                >
                  <option>Starter Feed</option>
                  <option>Grower Feed</option>
                  <option>Layer Feed</option>
                  <option>Broiler Feed</option>
                  <option>Mixed Grain</option>
                </select>
              </div>
              <div className="form-group">
                <label>Quantity (kg) *</label>
                <input 
                  type="number" 
                  step="0.1" 
                  value={feedForm.quantity_kg} 
                  onChange={e => setFeedForm({...feedForm, quantity_kg: e.target.value})} 
                  required 
                />
              </div>
              <div className="form-group">
                <label>Cost ($) *</label>
                <input 
                  type="number" 
                  step="0.01" 
                  value={feedForm.cost} 
                  onChange={e => setFeedForm({...feedForm, cost: e.target.value})} 
                  required 
                />
              </div>
              <div className="form-group">
                <label>Purchase Date *</label>
                <input 
                  type="date" 
                  value={feedForm.feed_date} 
                  onChange={e => setFeedForm({...feedForm, feed_date: e.target.value})} 
                  required 
                />
              </div>
              <div className="form-group">
                <label>Supplier</label>
                <input 
                  type="text" 
                  value={feedForm.supplier} 
                  onChange={e => setFeedForm({...feedForm, supplier: e.target.value})}
                  placeholder="Supplier name"
                />
              </div>
            </div>
            <div className="form-group">
              <label>Notes</label>
              <textarea 
                value={feedForm.notes} 
                onChange={e => setFeedForm({...feedForm, notes: e.target.value})}
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Feed Record'}
            </button>
          </form>
        )}

        {activeForm === 'treatment' && (
          <form onSubmit={handleTreatmentSubmit}>
            <h3>💉 Record Treatment</h3>
            <div className="form-grid">
              <div className="form-group">
                <label>Treatment Name *</label>
                <input 
                  type="text" 
                  value={treatmentForm.name} 
                  onChange={e => setTreatmentForm({...treatmentForm, name: e.target.value})} 
                  placeholder="e.g., Antibiotics, Dewormer"
                  required 
                />
              </div>
              <div className="form-group">
                <label>Cost ($)</label>
                <input 
                  type="number" 
                  step="0.01" 
                  value={treatmentForm.cost} 
                  onChange={e => setTreatmentForm({...treatmentForm, cost: e.target.value})} 
                />
              </div>
              <div className="form-group">
                <label>Date *</label>
                <input 
                  type="date" 
                  value={treatmentForm.treatment_date} 
                  onChange={e => setTreatmentForm({...treatmentForm, treatment_date: e.target.value})} 
                  required 
                />
              </div>
            </div>
            <div className="form-group">
              <label>Notes</label>
              <textarea 
                value={treatmentForm.notes} 
                onChange={e => setTreatmentForm({...treatmentForm, notes: e.target.value})}
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Treatment'}
            </button>
          </form>
        )}

        {activeForm === 'husks' && (
          <form onSubmit={handleHuskSubmit}>
            <h3>🌬️ Record Husks Input</h3>
            <div className="form-grid">
              <div className="form-group">
                <label>Quantity (kg) *</label>
                <input 
                  type="number" 
                  step="0.1" 
                  value={huskForm.quantity} 
                  onChange={e => setHuskForm({...huskForm, quantity: e.target.value})} 
                  placeholder="Husk quantity in kg"
                  min="0"
                  required 
                />
              </div>
              <div className="form-group">
                <label>Cost ($) *</label>
                <input 
                  type="number" 
                  step="0.01" 
                  value={huskForm.cost} 
                  onChange={e => setHuskForm({...huskForm, cost: e.target.value})} 
                  placeholder="Cost in dollars"
                  min="0"
                  required 
                />
              </div>
              <div className="form-group">
                <label>Date *</label>
                <input 
                  type="date" 
                  value={huskForm.husks_date} 
                  onChange={e => setHuskForm({...huskForm, husks_date: e.target.value})} 
                  required 
                />
              </div>
            </div>
            <div className="form-group">
              <label>Notes</label>
              <textarea 
                value={huskForm.notes} 
                onChange={e => setHuskForm({...huskForm, notes: e.target.value})}
                placeholder="Any additional notes..."
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Husk Record'}
            </button>
          </form>
        )}

        {activeForm === 'expense' && (
          <form onSubmit={handleExpenseSubmit}>
            <h3>📋 Record Other Expense</h3>
            <div className="form-grid">
              <div className="form-group">
                <label>Expense Type *</label>
                <select 
                  value={expenseForm.expense_type} 
                  onChange={e => setExpenseForm({...expenseForm, expense_type: e.target.value})}
                >
                  <option value="electricity">Electricity</option>
                  <option value="salary">Salary</option>
                  <option value="loss">Loss</option>
                  <option value="maintenance">Maintenance</option>
                  <option value="transport">Transport</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="form-group">
                <label>Amount ($) *</label>
                <input 
                  type="number" 
                  step="0.01" 
                  value={expenseForm.amount} 
                  onChange={e => setExpenseForm({...expenseForm, amount: e.target.value})} 
                  placeholder="Expense amount"
                  min="0"
                  required 
                />
              </div>
              <div className="form-group">
                <label>Date *</label>
                <input 
                  type="date" 
                  value={expenseForm.expense_date} 
                  onChange={e => setExpenseForm({...expenseForm, expense_date: e.target.value})} 
                  required 
                />
              </div>
            </div>
            <div className="form-group">
              <label>Description</label>
              <textarea 
                value={expenseForm.description} 
                onChange={e => setExpenseForm({...expenseForm, description: e.target.value})}
                placeholder="Description of the expense..."
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Expense'}
            </button>
          </form>
        )}

        {activeForm === 'eggs' && (
          <form onSubmit={handleEggSubmit}>
            <h3>🥚 Record Egg Production</h3>
            <div className="form-grid">
              <div className="form-group">
                <label>Eggs Collected * (or Trays →)</label>
                <input 
                  type="number" 
                  value={eggForm.eggs_collected} 
                  onChange={e => handleEggsChange(e.target.value)} 
                  placeholder="Total eggs collected"
                  min="0"
                  required
                />
              </div>
              <div className="form-group">
                <label>Eggs Sold</label>
                <input 
                  type="number" 
                  value={eggForm.eggs_sold} 
                  onChange={e => setEggForm({...eggForm, eggs_sold: e.target.value})} 
                  placeholder="Eggs sold"
                  min="0"
                />
              </div>
              <div className="form-group">
                <label>Broken Eggs</label>
                <input 
                  type="number" 
                  value={eggForm.broken_eggs} 
                  onChange={e => setEggForm({...eggForm, broken_eggs: e.target.value})} 
                  placeholder="Broken/damaged eggs"
                  min="0"
                />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Full Trays</label>
                  <input 
                    type="number" 
                    value={eggForm.trays_count} 
                    onChange={e => handleTrayChange(e.target.value, eggForm.extra_eggs)} 
                    placeholder="Trays (30 eggs each)"
                    min="0"
                  />
                </div>
                <div className="form-group">
                  <label>Extra Eggs</label>
                  <input 
                    type="number" 
                    value={eggForm.extra_eggs} 
                    onChange={e => handleTrayChange(eggForm.trays_count, e.target.value)} 
                    placeholder="0-29 eggs"
                    min="0"
                    max="29"
                  />
                </div>
              </div>
              <div className="form-group">
                <label>Price per Egg ($)</label>
                <input 
                  type="number" 
                  step="0.01" 
                  value={eggForm.price_per_egg} 
                  onChange={e => setEggForm({...eggForm, price_per_egg: e.target.value})} 
                />
              </div>
              <div className="form-group">
                <label>Production Date *</label>
                <input 
                  type="date" 
                  value={eggForm.production_date} 
                  onChange={e => setEggForm({...eggForm, production_date: e.target.value})} 
                  required 
                />
              </div>
            </div>
            <div className="form-group">
              <label>Notes</label>
              <textarea 
                value={eggForm.notes} 
                onChange={e => setEggForm({...eggForm, notes: e.target.value})}
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Egg Production'}
            </button>
          </form>
        )}

        {activeForm === 'sales' && (
          <form onSubmit={handleSalesSubmit}>
            <h3>💰 Record Bird Sale</h3>
            <div className="form-grid">
              <div className="form-group">
                <label>Number Sold *</label>
                <input 
                  type="number" 
                  value={salesForm.number_sold} 
                  onChange={e => setSalesForm({...salesForm, number_sold: e.target.value})} 
                  required 
                  min="1"
                />
              </div>
              <div className="form-group">
                <label>Price per Bird ($) *</label>
                <input 
                  type="number" 
                  step="0.01" 
                  value={salesForm.price_per_bird} 
                  onChange={e => setSalesForm({...salesForm, price_per_bird: e.target.value})} 
                  required 
                />
              </div>
              <div className="form-group">
                <label>Sale Date *</label>
                <input 
                  type="date" 
                  value={salesForm.sale_date} 
                  onChange={e => setSalesForm({...salesForm, sale_date: e.target.value})} 
                  required 
                />
              </div>
              <div className="form-group">
                <label>Buyer Name</label>
                <input 
                  type="text" 
                  value={salesForm.buyer_name} 
                  onChange={e => setSalesForm({...salesForm, buyer_name: e.target.value})}
                  placeholder="Customer name"
                />
              </div>
            </div>
            <div className="form-group">
              <label>Notes</label>
              <textarea 
                value={salesForm.notes} 
                onChange={e => setSalesForm({...salesForm, notes: e.target.value})}
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Bird Sale'}
            </button>
          </form>
        )}

        {activeForm === 'batch' && (
          <form onSubmit={handleBatchSubmit}>
            <h3>📦 Create Batch</h3>
            <div className="form-grid">
              <div className="form-group">
                <label>Batch Name *</label>
                <input 
                  type="text" 
                  value={batchForm.name} 
                  onChange={e => setBatchForm({...batchForm, name: e.target.value})}
                  placeholder="e.g., Batch 1, Batch 2"
                  required 
                />
              </div>
              <div className="form-group">
                <label>Description (Optional)</label>
                <input 
                  type="text" 
                  value={batchForm.description} 
                  onChange={e => setBatchForm({...batchForm, description: e.target.value})}
                  placeholder="Batch description"
                />
              </div>
            </div>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting ? 'Creating...' : 'Create Batch'}
            </button>

            <div className="batch-list">
              <h4>Existing Batches</h4>
              {batches.length === 0 ? (
                <p className="no-data">No batches yet</p>
              ) : (
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Description</th>
                      <th>Created</th>
                    </tr>
                  </thead>
                  <tbody>
                    {batches.map(batch => (
                      <tr key={batch.id}>
                        <td>{batch.name}</td>
                        <td>{batch.description || '-'}</td>
                        <td>{formatDate(batch.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default InputForms;
