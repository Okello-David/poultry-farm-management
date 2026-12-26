import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  birdEventService, healthService, eggService, saleService, costService,
  batchService, breedService, costCategoryService, contactService, analyticsService
} from '../services/api';
import { useBatch } from '../context/BatchContext';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatDate } from '../utils/format';

const today = () => new Date().toISOString().split('T')[0];

// Money is stored as whole shillings — the columns are INTEGER and UGX has no
// practical subunit. Rounding here rather than relying on the server keeps what
// the farmer typed and what gets saved the same number.
const shillings = (value) => Math.round(Number(value) || 0);
const count = (value) => parseInt(value, 10) || 0;

// Module scope so the tab list is the one source of valid tab ids, for the
// buttons and for the ?tab= link that the empty-state prompts point at.
const FORMS = [
  { id: 'birds', label: 'Birds', icon: '🐔' },
  { id: 'feed', label: 'Feed', icon: '🌾' },
  { id: 'treatment', label: 'Treatment', icon: '💉' },
  { id: 'husks', label: 'Husks', icon: '🌬️' },
  { id: 'expense', label: 'Other Expense', icon: '📋' },
  { id: 'eggs', label: 'Eggs', icon: '🥚' },
  { id: 'sales', label: 'Sales', icon: '💰' },
  { id: 'batch', label: 'Flocks', icon: '📦' }
];

const tabFromSearch = (search) => {
  const requested = new URLSearchParams(search).get('tab');
  return FORMS.some(form => form.id === requested) ? requested : null;
};

function InputForms() {
  const { selectedBatchId, getSelectedBatch, refreshBatches, settings } = useBatch();
  const { token } = useAuth();
  const location = useLocation();
  const [activeForm, setActiveForm] = useState(() => tabFromSearch(location.search) || 'birds');
  const [message, setMessage] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [batches, setBatches] = useState([]);
  const [breeds, setBreeds] = useState([]);
  const [categories, setCategories] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [flockSize, setFlockSize] = useState(null);

  const eggsPerTray = settings.eggs_per_tray || 30;

  const showMessage = (text, type = 'success') => {
    setMessage({ text, type });
    setTimeout(() => setMessage(null), 6000);
  };

  // Two different problems wearing one message. "Select a flock from the
  // dropdown above" is useless advice when no flock exists — there is no
  // dropdown then — and the selector is in the sidebar, which on a phone is
  // off-screen entirely, never "above".
  const requireBatch = () => {
    if (!selectedBatchId) {
      showMessage(
        batches.length === 0
          ? 'Create a flock first — open the Flocks tab.'
          : 'Pick a flock in the sidebar first',
        'error'
      );
      return false;
    }
    return true;
  };

  const loadReference = async () => {
    try {
      const [batchRows, breedRows, categoryRows, contactRows] = await Promise.all([
        batchService.list(),
        breedService.list(),
        costCategoryService.list(),
        contactService.list()
      ]);
      setBatches(batchRows);
      setBreeds(breedRows);
      setCategories(categoryRows);
      setContacts(contactRows);
    } catch (error) {
      console.error('Error loading reference data:', error);
    }
  };

  useEffect(() => {
    if (token) loadReference();
  }, [token]);

  // The state initialiser only runs on mount, so it misses the case that
  // matters most: someone already on this page clicking "Create your first
  // flock" in the sidebar.
  useEffect(() => {
    const requested = tabFromSearch(location.search);
    if (requested) setActiveForm(requested);
  }, [location.search]);

  // The Birds tab used to ask the farmer to type the current flock size, which
  // is what made every mortality figure wrong. It is derived now, so the form
  // shows it rather than asking for it.
  useEffect(() => {
    if (!selectedBatchId) {
      setFlockSize(null);
      return;
    }
    analyticsService.get({ batch_id: selectedBatchId })
      .then(data => setFlockSize(data.flock.current_birds))
      .catch(() => setFlockSize(null));
  }, [selectedBatchId, activeForm]);

  const categoriesOfKind = (...kinds) => categories.filter(c => kinds.includes(c.kind));
  const firstCategoryOfKind = (kind) => {
    const match = categories.find(c => c.kind === kind);
    return match ? match.id : '';
  };

  /**
   * Turns a typed supplier or buyer name into a contact id, creating the
   * contact if it is new. Free-text supplier names were why "what did I spend
   * with this supplier" could never be answered.
   */
  const resolveContact = async (name, kind) => {
    const typed = (name || '').trim();
    if (!typed) return null;

    const existing = contacts.find(c => c.name.toLowerCase() === typed.toLowerCase());
    if (existing) return existing.id;

    try {
      const created = await contactService.create({ name: typed, kind });
      setContacts(await contactService.list());
      return created.id;
    } catch (error) {
      // UNIQUE (farm_id, name) — someone else created it between the check and
      // the write. Re-read and use theirs.
      const refreshed = await contactService.list();
      setContacts(refreshed);
      const found = refreshed.find(c => c.name.toLowerCase() === typed.toLowerCase());
      return found ? found.id : null;
    }
  };

  // --- Form state -----------------------------------------------------------

  const [birdForm, setBirdForm] = useState({
    record_date: today(), birds_added: '', birds_dead: '', birds_culled: '',
    cause: '', birds_sick: '', symptoms: '', notes: ''
  });

  const [feedForm, setFeedForm] = useState({
    feed_type: 'Layer Feed', quantity_kg: '', cost: '',
    feed_date: today(), supplier: '', notes: ''
  });

  const [treatmentForm, setTreatmentForm] = useState({
    category_id: '', name: '', cost: '', treatment_date: today(), notes: ''
  });

  const [huskForm, setHuskForm] = useState({
    quantity: '', cost: '', husks_date: today(), notes: ''
  });

  const [expenseForm, setExpenseForm] = useState({
    category_id: '', description: '', amount: '',
    expense_date: today(), is_capital: false
  });

  const [eggForm, setEggForm] = useState({
    eggs_collected: '', trays_count: '', extra_eggs: '', broken_eggs: '',
    eggs_sold: '', sale_unit: 'egg', price_per_egg: '', amount_paid: '',
    fully_paid: true, buyer_name: '', production_date: today(), notes: ''
  });

  const [salesForm, setSalesForm] = useState({
    number_sold: '', price_per_bird: '', amount_paid: '', fully_paid: true,
    sale_date: today(), buyer_name: '', notes: ''
  });

  const [batchForm, setBatchForm] = useState({
    name: '', breed_id: '', start_date: today(), initial_count: '',
    age_at_start_days: '', acquisition_cost: '', description: ''
  });

  // Categories arrive after the first render, so the defaults are filled in
  // once they land.
  useEffect(() => {
    if (categories.length === 0) return;
    setTreatmentForm(f => f.category_id ? f : { ...f, category_id: firstCategoryOfKind('treatment') });
    setExpenseForm(f => f.category_id ? f : { ...f, category_id: firstCategoryOfKind('utilities') });
  }, [categories]);

  // --- Trays <-> eggs -------------------------------------------------------
  //
  // Farmers count in trays. These are display-only now: trays_count and
  // extra_eggs used to be stored columns, which meant three numbers that could
  // disagree about the same fact.

  const handleTrayChange = (traysValue, extraValue) => {
    const trays = count(traysValue);
    const extra = Math.min(count(extraValue), eggsPerTray - 1);
    setEggForm({
      ...eggForm,
      trays_count: traysValue === '' ? '' : trays,
      extra_eggs: extraValue === '' ? '' : extra,
      eggs_collected: (trays * eggsPerTray) + extra || ''
    });
  };

  const handleEggsChange = (value) => {
    const eggs = count(value);
    setEggForm({
      ...eggForm,
      eggs_collected: value,
      trays_count: Math.floor(eggs / eggsPerTray),
      extra_eggs: eggs % eggsPerTray
    });
  };

  // --- Submit handlers ------------------------------------------------------

  const submitting = async (fn) => {
    setIsSubmitting(true);
    try {
      await fn();
    } catch (error) {
      showMessage(error.message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  /**
   * The Birds tab writes to two tables: movements to bird_events and the sick
   * count to health_observations. They are separate requests, so each is
   * reported separately — "saved the deaths but not the sick count" is more
   * useful than one generic failure.
   */
  const handleBirdSubmit = (e) => {
    e.preventDefault();
    if (!requireBatch()) return;

    const added = count(birdForm.birds_added);
    const dead = count(birdForm.birds_dead);
    const culled = count(birdForm.birds_culled);
    const hasSick = birdForm.birds_sick !== '';

    if (!added && !dead && !culled && !hasSick) {
      showMessage('Enter at least one number before saving', 'error');
      return;
    }

    return submitting(async () => {
      const saved = [];
      const failed = [];

      const movements = [
        ['added', added, null],
        ['died', dead, birdForm.cause || null],
        ['culled', culled, birdForm.cause || null]
      ];

      for (const [event_type, quantity, cause] of movements) {
        if (quantity <= 0) continue;
        try {
          await birdEventService.create({
            batch_id: selectedBatchId,
            event_date: birdForm.record_date,
            event_type, quantity, cause,
            notes: birdForm.notes || null
          });
          saved.push(`${quantity} ${event_type}`);
        } catch (error) {
          failed.push(`${event_type}: ${error.message}`);
        }
      }

      if (hasSick) {
        try {
          await healthService.create({
            batch_id: selectedBatchId,
            observed_on: birdForm.record_date,
            sick_count: count(birdForm.birds_sick),
            symptoms: birdForm.symptoms || null,
            notes: birdForm.notes || null
          });
          saved.push(`${count(birdForm.birds_sick)} sick`);
        } catch (error) {
          failed.push(
            error.status === 409
              ? `sick count: already recorded for ${birdForm.record_date}`
              : `sick count: ${error.message}`
          );
        }
      }

      if (failed.length === 0) {
        showMessage(`Saved: ${saved.join(', ')}`);
        setBirdForm({
          record_date: today(), birds_added: '', birds_dead: '', birds_culled: '',
          cause: '', birds_sick: '', symptoms: '', notes: ''
        });
        const data = await analyticsService.get({ batch_id: selectedBatchId });
        setFlockSize(data.flock.current_birds);
      } else {
        showMessage(
          `${saved.length ? `Saved ${saved.join(', ')}. ` : ''}Failed — ${failed.join('; ')}`,
          'error'
        );
      }
    });
  };

  const handleFeedSubmit = (e) => {
    e.preventDefault();
    if (!requireBatch()) return;

    return submitting(async () => {
      const contact_id = await resolveContact(feedForm.supplier, 'supplier');
      await costService.create({
        batch_id: selectedBatchId,
        incurred_on: feedForm.feed_date,
        category_id: firstCategoryOfKind('feed'),
        description: feedForm.feed_type,
        quantity: Number(feedForm.quantity_kg) || null,
        // Required: the feed conversion metrics sum quantity only where the
        // unit is kg, so omitting it makes every feed figure read zero.
        unit: 'kg',
        amount: shillings(feedForm.cost),
        contact_id,
        notes: feedForm.notes || null
      });
      showMessage('Feed recorded');
      setFeedForm({
        feed_type: 'Layer Feed', quantity_kg: '', cost: '',
        feed_date: today(), supplier: '', notes: ''
      });
    });
  };

  const handleTreatmentSubmit = (e) => {
    e.preventDefault();
    if (!requireBatch()) return;

    return submitting(async () => {
      await costService.create({
        batch_id: selectedBatchId,
        incurred_on: treatmentForm.treatment_date,
        category_id: Number(treatmentForm.category_id),
        description: treatmentForm.name || null,
        amount: shillings(treatmentForm.cost),
        notes: treatmentForm.notes || null
      });
      showMessage('Treatment recorded');
      setTreatmentForm({
        category_id: firstCategoryOfKind('treatment'), name: '', cost: '',
        treatment_date: today(), notes: ''
      });
    });
  };

  const handleHuskSubmit = (e) => {
    e.preventDefault();
    if (!requireBatch()) return;

    return submitting(async () => {
      await costService.create({
        batch_id: selectedBatchId,
        incurred_on: huskForm.husks_date,
        category_id: firstCategoryOfKind('bedding'),
        quantity: Number(huskForm.quantity) || null,
        unit: 'kg',
        amount: shillings(huskForm.cost),
        notes: huskForm.notes || null
      });
      showMessage('Husks recorded');
      setHuskForm({ quantity: '', cost: '', husks_date: today(), notes: '' });
    });
  };

  const handleExpenseSubmit = (e) => {
    e.preventDefault();

    return submitting(async () => {
      await costService.create({
        // Farm-level by default: rent and a water pump belong to no one flock.
        batch_id: selectedBatchId || null,
        incurred_on: expenseForm.expense_date,
        category_id: Number(expenseForm.category_id),
        description: expenseForm.description || null,
        amount: shillings(expenseForm.amount),
        is_capital: expenseForm.is_capital ? 1 : 0
      });
      showMessage('Expense recorded');
      setExpenseForm({
        category_id: firstCategoryOfKind('utilities'), description: '',
        amount: '', expense_date: today(), is_capital: false
      });
    });
  };

  /**
   * The Eggs tab writes a collection and, when eggs were sold, a sale. Those
   * are two different business events — one collection can feed several sales
   * at different prices — which is why they are two rows now.
   */
  const handleEggSubmit = (e) => {
    e.preventDefault();
    if (!requireBatch()) return;

    return submitting(async () => {
      try {
        await eggService.create({
          batch_id: selectedBatchId,
          collected_on: eggForm.production_date,
          eggs_collected: count(eggForm.eggs_collected),
          eggs_broken: count(eggForm.broken_eggs),
          notes: eggForm.notes || null
        });
      } catch (error) {
        if (error.status === 409) {
          showMessage(
            `Eggs are already recorded for ${eggForm.production_date}. Open that record to change it.`,
            'error'
          );
          return;
        }
        throw error;
      }

      const sold = count(eggForm.eggs_sold);
      if (sold > 0) {
        const unitPrice = shillings(eggForm.price_per_egg);
        const contact_id = await resolveContact(eggForm.buyer_name, 'buyer');
        try {
          await saleService.create({
            batch_id: selectedBatchId,
            sale_date: eggForm.production_date,
            item_type: 'eggs',
            quantity: sold,
            unit: eggForm.sale_unit,
            unit_price: unitPrice,
            amount_paid: eggForm.fully_paid ? sold * unitPrice : shillings(eggForm.amount_paid),
            contact_id
          });
        } catch (error) {
          showMessage(`Collection saved, but the sale failed: ${error.message}`, 'error');
          return;
        }
      }

      showMessage(sold > 0 ? 'Collection and sale recorded' : 'Collection recorded');
      setEggForm({
        eggs_collected: '', trays_count: '', extra_eggs: '', broken_eggs: '',
        eggs_sold: '', sale_unit: 'egg', price_per_egg: '', amount_paid: '',
        fully_paid: true, buyer_name: '', production_date: today(), notes: ''
      });
    });
  };

  const handleSalesSubmit = (e) => {
    e.preventDefault();
    if (!requireBatch()) return;

    return submitting(async () => {
      const quantity = count(salesForm.number_sold);
      const unitPrice = shillings(salesForm.price_per_bird);
      const contact_id = await resolveContact(salesForm.buyer_name, 'buyer');

      await saleService.create({
        batch_id: selectedBatchId,
        sale_date: salesForm.sale_date,
        item_type: 'birds',
        quantity,
        unit: 'bird',
        unit_price: unitPrice,
        amount_paid: salesForm.fully_paid ? quantity * unitPrice : shillings(salesForm.amount_paid),
        contact_id,
        notes: salesForm.notes || null
      });

      showMessage('Bird sale recorded');
      setSalesForm({
        number_sold: '', price_per_bird: '', amount_paid: '', fully_paid: true,
        sale_date: today(), buyer_name: '', notes: ''
      });
      const data = await analyticsService.get({ batch_id: selectedBatchId });
      setFlockSize(data.flock.current_birds);
    });
  };

  const handleBatchSubmit = (e) => {
    e.preventDefault();

    return submitting(async () => {
      await batchService.create({
        name: batchForm.name,
        breed_id: batchForm.breed_id ? Number(batchForm.breed_id) : null,
        start_date: batchForm.start_date,
        initial_count: count(batchForm.initial_count),
        age_at_start_days: count(batchForm.age_at_start_days),
        acquisition_cost: shillings(batchForm.acquisition_cost),
        description: batchForm.description || null
      });
      showMessage('Flock created');
      setBatchForm({
        name: '', breed_id: '', start_date: today(), initial_count: '',
        age_at_start_days: '', acquisition_cost: '', description: ''
      });
      await loadReference();
      refreshBatches();
    });
  };

  const handleCloseBatch = (batch) => submitting(async () => {
    await batchService.update(batch.id, { status: 'closed', end_date: today() });
    showMessage(`${batch.name} closed`);
    await loadReference();
    refreshBatches();
  });

  const handleDeleteBatch = (batch) => submitting(async () => {
    try {
      await batchService.remove(batch.id);
      showMessage(`${batch.name} deleted`);
      await loadReference();
      refreshBatches();
    } catch (error) {
      showMessage(error.message, 'error');
    }
  });

  const selectedBatchInfo = getSelectedBatch();
  const contactList = (
    <datalist id="contact-names">
      {contacts.map(c => <option key={c.id} value={c.name} />)}
    </datalist>
  );

  return (
    <div>
      {contactList}
      {/* Not on the Flocks tab: demanding a flock selection on the very screen
          that creates flocks is what made this a dead end. */}
      {activeForm !== 'batch' && (
        selectedBatchInfo ? (
          <div className="batch-indicator">
            <span className="batch-indicator-label">Recording to:</span>
            <span className="batch-indicator-badge">{selectedBatchInfo.name}</span>
            {flockSize !== null && (
              <span className="batch-indicator-label">{flockSize} birds</span>
            )}
          </div>
        ) : batches.length === 0 ? (
          <div className="batch-indicator batch-indicator-warning">
            <span className="batch-indicator-label">No flocks yet</span>
            <button
              type="button"
              className="batch-indicator-badge batch-indicator-action"
              onClick={() => setActiveForm('batch')}
            >
              Create your first flock
            </button>
          </div>
        ) : (
          <div className="batch-indicator batch-indicator-warning">
            <span className="batch-indicator-label">No flock selected</span>
            <span className="batch-indicator-badge">Pick one in the sidebar</span>
          </div>
        )
      )}

      <div className="page-header">
        <h1>Input Forms</h1>
        <p>Enter your poultry farm data</p>
      </div>

      {message && <div className={`message ${message.type}`}>{message.text}</div>}

      <div className="form-tabs">
        {FORMS.map(f => (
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
            <h3>🐔 Record Bird Movements</h3>
            <p className="form-hint">
              {flockSize !== null
                ? `Current flock: ${flockSize} birds — worked out from the starting count and everything you have recorded.`
                : 'Select a flock to see its current size.'}
            </p>
            <div className="form-grid">
              <div className="form-group">
                <label>Date *</label>
                <input
                  type="date"
                  value={birdForm.record_date}
                  onChange={e => setBirdForm({ ...birdForm, record_date: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Birds Added</label>
                <input
                  type="number" min="0" value={birdForm.birds_added}
                  onChange={e => setBirdForm({ ...birdForm, birds_added: e.target.value })}
                  placeholder="New birds brought in"
                />
              </div>
              <div className="form-group">
                <label>Birds Died</label>
                <input
                  type="number" min="0" value={birdForm.birds_dead}
                  onChange={e => setBirdForm({ ...birdForm, birds_dead: e.target.value })}
                  placeholder="Deaths today"
                />
              </div>
              <div className="form-group">
                <label>Birds Culled</label>
                <input
                  type="number" min="0" value={birdForm.birds_culled}
                  onChange={e => setBirdForm({ ...birdForm, birds_culled: e.target.value })}
                  placeholder="Removed deliberately"
                />
              </div>
              <div className="form-group">
                <label>Cause</label>
                <input
                  type="text" value={birdForm.cause}
                  onChange={e => setBirdForm({ ...birdForm, cause: e.target.value })}
                  placeholder="e.g. heat stress, predator"
                />
              </div>
              <div className="form-group">
                <label>Birds Sick</label>
                <input
                  type="number" min="0" value={birdForm.birds_sick}
                  onChange={e => setBirdForm({ ...birdForm, birds_sick: e.target.value })}
                  placeholder="How many look ill today"
                />
              </div>
              <div className="form-group">
                <label>Symptoms</label>
                <input
                  type="text" value={birdForm.symptoms}
                  onChange={e => setBirdForm({ ...birdForm, symptoms: e.target.value })}
                  placeholder="What you noticed"
                />
              </div>
            </div>
            <p className="form-hint">
              Birds you sold go on the Sales tab — recording them here as well would count them twice.
            </p>
            <div className="form-group">
              <label>Notes</label>
              <textarea
                value={birdForm.notes}
                onChange={e => setBirdForm({ ...birdForm, notes: e.target.value })}
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Bird Record'}
            </button>
          </form>
        )}

        {activeForm === 'feed' && (
          <form onSubmit={handleFeedSubmit}>
            <h3>🌾 Add Feed Purchase</h3>
            <div className="form-grid">
              <div className="form-group">
                <label>Feed Type *</label>
                <select
                  value={feedForm.feed_type}
                  onChange={e => setFeedForm({ ...feedForm, feed_type: e.target.value })}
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
                  type="number" step="0.1" min="0.1" required
                  value={feedForm.quantity_kg}
                  onChange={e => setFeedForm({ ...feedForm, quantity_kg: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Cost (UGX) *</label>
                <input
                  type="number" step="1" min="0" required
                  value={feedForm.cost}
                  onChange={e => setFeedForm({ ...feedForm, cost: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Date *</label>
                <input
                  type="date" required value={feedForm.feed_date}
                  onChange={e => setFeedForm({ ...feedForm, feed_date: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Supplier</label>
                <input
                  type="text" list="contact-names" value={feedForm.supplier}
                  onChange={e => setFeedForm({ ...feedForm, supplier: e.target.value })}
                  placeholder="Who you bought from"
                />
              </div>
            </div>
            <div className="form-group">
              <label>Notes</label>
              <textarea
                value={feedForm.notes}
                onChange={e => setFeedForm({ ...feedForm, notes: e.target.value })}
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Feed Record'}
            </button>
          </form>
        )}

        {activeForm === 'treatment' && (
          <form onSubmit={handleTreatmentSubmit}>
            <h3>💉 Add Treatment</h3>
            <div className="form-grid">
              <div className="form-group">
                <label>Type *</label>
                <select
                  value={treatmentForm.category_id} required
                  onChange={e => setTreatmentForm({ ...treatmentForm, category_id: e.target.value })}
                >
                  <option value="">Select...</option>
                  {categoriesOfKind('treatment').map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Name / Product</label>
                <input
                  type="text" value={treatmentForm.name}
                  onChange={e => setTreatmentForm({ ...treatmentForm, name: e.target.value })}
                  placeholder="e.g. Newcastle vaccine"
                />
              </div>
              <div className="form-group">
                <label>Cost (UGX) *</label>
                <input
                  type="number" step="1" min="0" required
                  value={treatmentForm.cost}
                  onChange={e => setTreatmentForm({ ...treatmentForm, cost: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Date *</label>
                <input
                  type="date" required value={treatmentForm.treatment_date}
                  onChange={e => setTreatmentForm({ ...treatmentForm, treatment_date: e.target.value })}
                />
              </div>
            </div>
            <div className="form-group">
              <label>Notes</label>
              <textarea
                value={treatmentForm.notes}
                onChange={e => setTreatmentForm({ ...treatmentForm, notes: e.target.value })}
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Treatment'}
            </button>
          </form>
        )}

        {activeForm === 'husks' && (
          <form onSubmit={handleHuskSubmit}>
            <h3>🌬️ Add Husks / Bedding</h3>
            <div className="form-grid">
              <div className="form-group">
                <label>Quantity (kg) *</label>
                <input
                  type="number" step="0.1" min="0.1" required
                  value={huskForm.quantity}
                  onChange={e => setHuskForm({ ...huskForm, quantity: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Cost (UGX) *</label>
                <input
                  type="number" step="1" min="0" required
                  value={huskForm.cost}
                  onChange={e => setHuskForm({ ...huskForm, cost: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Date *</label>
                <input
                  type="date" required value={huskForm.husks_date}
                  onChange={e => setHuskForm({ ...huskForm, husks_date: e.target.value })}
                />
              </div>
            </div>
            <div className="form-group">
              <label>Notes</label>
              <textarea
                value={huskForm.notes}
                onChange={e => setHuskForm({ ...huskForm, notes: e.target.value })}
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Husk Record'}
            </button>
          </form>
        )}

        {activeForm === 'expense' && (
          <form onSubmit={handleExpenseSubmit}>
            <h3>📋 Add Other Expense</h3>
            <div className="form-grid">
              <div className="form-group">
                <label>Category *</label>
                <select
                  value={expenseForm.category_id} required
                  onChange={e => setExpenseForm({ ...expenseForm, category_id: e.target.value })}
                >
                  <option value="">Select...</option>
                  {categoriesOfKind('labour', 'utilities', 'transport', 'equipment', 'other').map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Description</label>
                <input
                  type="text" value={expenseForm.description}
                  onChange={e => setExpenseForm({ ...expenseForm, description: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Amount (UGX) *</label>
                <input
                  type="number" step="1" min="0" required
                  value={expenseForm.amount}
                  onChange={e => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Date *</label>
                <input
                  type="date" required value={expenseForm.expense_date}
                  onChange={e => setExpenseForm({ ...expenseForm, expense_date: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>
                  <input
                    type="checkbox" checked={expenseForm.is_capital}
                    onChange={e => setExpenseForm({ ...expenseForm, is_capital: e.target.checked })}
                  />
                  {' '}Equipment I will use for years
                </label>
              </div>
            </div>
            <p className="form-hint">
              Birds that died or went missing belong on the Birds tab, not here.
              {!selectedBatchId && ' With no flock selected this is recorded as a farm-wide cost.'}
            </p>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Expense'}
            </button>
          </form>
        )}

        {activeForm === 'eggs' && (
          <form onSubmit={handleEggSubmit}>
            <h3>🥚 Record Egg Collection</h3>
            <div className="form-grid">
              <div className="form-group">
                <label>Date *</label>
                <input
                  type="date" required value={eggForm.production_date}
                  onChange={e => setEggForm({ ...eggForm, production_date: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Trays ({eggsPerTray} eggs)</label>
                <input
                  type="number" min="0" value={eggForm.trays_count}
                  onChange={e => handleTrayChange(e.target.value, eggForm.extra_eggs)}
                />
              </div>
              <div className="form-group">
                <label>Extra Eggs</label>
                <input
                  type="number" min="0" max={eggsPerTray - 1} value={eggForm.extra_eggs}
                  onChange={e => handleTrayChange(eggForm.trays_count, e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>Total Eggs Collected *</label>
                <input
                  type="number" min="0" required value={eggForm.eggs_collected}
                  onChange={e => handleEggsChange(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>Broken Eggs</label>
                <input
                  type="number" min="0" value={eggForm.broken_eggs}
                  onChange={e => setEggForm({ ...eggForm, broken_eggs: e.target.value })}
                />
              </div>
            </div>

            <h4>Sold today (optional)</h4>
            <div className="form-grid">
              <div className="form-group">
                <label>Quantity Sold</label>
                <input
                  type="number" min="0" value={eggForm.eggs_sold}
                  onChange={e => setEggForm({ ...eggForm, eggs_sold: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Sold By</label>
                <select
                  value={eggForm.sale_unit}
                  onChange={e => setEggForm({ ...eggForm, sale_unit: e.target.value })}
                >
                  <option value="egg">Egg</option>
                  <option value="tray">Tray</option>
                </select>
              </div>
              <div className="form-group">
                <label>Price per {eggForm.sale_unit} (UGX)</label>
                <input
                  type="number" step="1" min="0" value={eggForm.price_per_egg}
                  onChange={e => setEggForm({ ...eggForm, price_per_egg: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Buyer</label>
                <input
                  type="text" list="contact-names" value={eggForm.buyer_name}
                  onChange={e => setEggForm({ ...eggForm, buyer_name: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>
                  <input
                    type="checkbox" checked={eggForm.fully_paid}
                    onChange={e => setEggForm({ ...eggForm, fully_paid: e.target.checked })}
                  />
                  {' '}Paid in full
                </label>
              </div>
              {!eggForm.fully_paid && (
                <div className="form-group">
                  <label>Amount Received (UGX)</label>
                  <input
                    type="number" step="1" min="0" value={eggForm.amount_paid}
                    onChange={e => setEggForm({ ...eggForm, amount_paid: e.target.value })}
                  />
                </div>
              )}
            </div>

            <div className="form-group">
              <label>Notes</label>
              <textarea
                value={eggForm.notes}
                onChange={e => setEggForm({ ...eggForm, notes: e.target.value })}
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Egg Record'}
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
                  type="number" min="1" required value={salesForm.number_sold}
                  onChange={e => setSalesForm({ ...salesForm, number_sold: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Price per Bird (UGX) *</label>
                <input
                  type="number" step="1" min="0" required value={salesForm.price_per_bird}
                  onChange={e => setSalesForm({ ...salesForm, price_per_bird: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Date *</label>
                <input
                  type="date" required value={salesForm.sale_date}
                  onChange={e => setSalesForm({ ...salesForm, sale_date: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Buyer</label>
                <input
                  type="text" list="contact-names" value={salesForm.buyer_name}
                  onChange={e => setSalesForm({ ...salesForm, buyer_name: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>
                  <input
                    type="checkbox" checked={salesForm.fully_paid}
                    onChange={e => setSalesForm({ ...salesForm, fully_paid: e.target.checked })}
                  />
                  {' '}Paid in full
                </label>
              </div>
              {!salesForm.fully_paid && (
                <div className="form-group">
                  <label>Amount Received (UGX)</label>
                  <input
                    type="number" step="1" min="0" value={salesForm.amount_paid}
                    onChange={e => setSalesForm({ ...salesForm, amount_paid: e.target.value })}
                  />
                </div>
              )}
            </div>
            <p className="form-hint">
              Selling birds reduces your flock count automatically — do not also record them as dead or lost.
            </p>
            <div className="form-group">
              <label>Notes</label>
              <textarea
                value={salesForm.notes}
                onChange={e => setSalesForm({ ...salesForm, notes: e.target.value })}
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Bird Sale'}
            </button>
          </form>
        )}

        {activeForm === 'batch' && (
          <form onSubmit={handleBatchSubmit}>
            <h3>📦 Create Flock</h3>
            <div className="form-grid">
              <div className="form-group">
                <label>Flock Name *</label>
                <input
                  type="text" required value={batchForm.name}
                  onChange={e => setBatchForm({ ...batchForm, name: e.target.value })}
                  placeholder="e.g. Layers 2026"
                />
              </div>
              <div className="form-group">
                <label>Breed (recommended)</label>
                <select
                  value={batchForm.breed_id}
                  onChange={e => setBatchForm({ ...batchForm, breed_id: e.target.value })}
                >
                  <option value="">Not sure</option>
                  {breeds.map(b => (
                    <option key={b.id} value={b.id}>{b.name} ({b.bird_type})</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Start Date *</label>
                <input
                  type="date" required value={batchForm.start_date}
                  onChange={e => setBatchForm({ ...batchForm, start_date: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>How many birds did you start with? *</label>
                <input
                  type="number" min="1" required value={batchForm.initial_count}
                  onChange={e => setBatchForm({ ...batchForm, initial_count: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Age on arrival (days)</label>
                <input
                  type="number" min="0" value={batchForm.age_at_start_days}
                  onChange={e => setBatchForm({ ...batchForm, age_at_start_days: e.target.value })}
                  placeholder="Point-of-lay pullets are about 112"
                />
              </div>
              <div className="form-group">
                <label>What the birds cost (UGX)</label>
                <input
                  type="number" step="1" min="0" value={batchForm.acquisition_cost}
                  onChange={e => setBatchForm({ ...batchForm, acquisition_cost: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Description</label>
                <input
                  type="text" value={batchForm.description}
                  onChange={e => setBatchForm({ ...batchForm, description: e.target.value })}
                />
              </div>
            </div>
            <p className="form-hint">
              The starting count is the denominator for every mortality figure, and the breed
              is what lets production be compared against what this bird should be doing at its age.
            </p>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting ? 'Creating...' : 'Create Flock'}
            </button>

            <div className="batch-list">
              <h4>Your Flocks</h4>
              {batches.length === 0 ? (
                <p className="no-data">No flocks yet</p>
              ) : (
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Breed</th>
                      <th>Started</th>
                      <th>Started With</th>
                      <th>Cost of Birds</th>
                      <th>Status</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {batches.map(batch => (
                      <tr key={batch.id}>
                        <td>{batch.name}</td>
                        <td>{batch.breed_name || '-'}</td>
                        <td>{formatDate(batch.start_date)}</td>
                        <td>{batch.initial_count}</td>
                        <td>{formatCurrency(batch.acquisition_cost)}</td>
                        <td>{batch.status}</td>
                        <td>
                          {batch.status === 'active' && (
                            <button
                              type="button" className="btn btn-small"
                              onClick={() => handleCloseBatch(batch)}
                              disabled={isSubmitting}
                            >
                              Close
                            </button>
                          )}
                          {' '}
                          <button
                            type="button" className="btn btn-small btn-danger"
                            onClick={() => handleDeleteBatch(batch)}
                            disabled={isSubmitting}
                          >
                            Delete
                          </button>
                        </td>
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
