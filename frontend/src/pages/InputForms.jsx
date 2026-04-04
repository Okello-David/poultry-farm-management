import React, { useState } from 'react';
import { birdService, feedService, vaccinationService, eggService, birdSalesService } from '../services/api';

function InputForms() {
  const [activeForm, setActiveForm] = useState('birds');
  const [message, setMessage] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [birdForm, setBirdForm] = useState({
    record_date: new Date().toISOString().split('T')[0],
    total_birds: '',
    birds_added: '',
    birds_dead: '',
    birds_sick: '',
    notes: ''
  });

  const [feedForm, setFeedForm] = useState({
    feed_type: 'Layer Feed',
    quantity_kg: '',
    cost: '',
    feed_date: new Date().toISOString().split('T')[0],
    supplier: '',
    notes: ''
  });

  const [vaxForm, setVaxForm] = useState({
    vaccine_name: '',
    cost: '',
    vaccination_date: new Date().toISOString().split('T')[0],
    administered_by: '',
    notes: ''
  });

  const [eggForm, setEggForm] = useState({
    collected: '',
    sold: '',
    price_per_egg: '',
    production_date: new Date().toISOString().split('T')[0],
    notes: ''
  });

  const [salesForm, setSalesForm] = useState({
    number_sold: '',
    price_per_bird: '',
    sale_date: new Date().toISOString().split('T')[0],
    buyer_name: '',
    notes: ''
  });

  const showMessage = (text, type = 'success') => {
    setMessage({ text, type });
    setTimeout(() => setMessage(null), 4000);
  };

  const handleBirdSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await birdService.create({
        record_date: birdForm.record_date,
        total_birds: parseInt(birdForm.total_birds) || 0,
        birds_added: parseInt(birdForm.birds_added) || 0,
        birds_dead: parseInt(birdForm.birds_dead) || 0,
        birds_sick: parseInt(birdForm.birds_sick) || 0,
        notes: birdForm.notes || null
      });
      showMessage('Bird record added successfully!');
      setBirdForm({ 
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
    setIsSubmitting(true);
    try {
      await feedService.create({
        feed_type: feedForm.feed_type,
        quantity_kg: parseFloat(feedForm.quantity_kg),
        cost: parseFloat(feedForm.cost),
        feed_date: feedForm.feed_date,
        supplier: feedForm.supplier || null,
        notes: feedForm.notes || null
      });
      showMessage('Feed record added successfully!');
      setFeedForm({ 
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

  const handleVaxSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await vaccinationService.create({
        vaccine_name: vaxForm.vaccine_name,
        cost: parseFloat(vaxForm.cost) || 0,
        vaccination_date: vaxForm.vaccination_date,
        administered_by: vaxForm.administered_by || null,
        notes: vaxForm.notes || null
      });
      showMessage('Vaccination record added successfully!');
      setVaxForm({ 
        vaccine_name: '', 
        cost: '', 
        vaccination_date: new Date().toISOString().split('T')[0], 
        administered_by: '', 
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
    setIsSubmitting(true);
    try {
      await eggService.create({
        collected: parseInt(eggForm.collected) || 0,
        sold: parseInt(eggForm.sold) || 0,
        price_per_egg: parseFloat(eggForm.price_per_egg) || 0,
        production_date: eggForm.production_date,
        notes: eggForm.notes || null
      });
      showMessage('Egg production record added successfully!');
      setEggForm({ 
        collected: '', 
        sold: '', 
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
    setIsSubmitting(true);
    try {
      await birdSalesService.create({
        number_sold: parseInt(salesForm.number_sold),
        price_per_bird: parseFloat(salesForm.price_per_bird),
        sale_date: salesForm.sale_date,
        buyer_name: salesForm.buyer_name || null,
        notes: salesForm.notes || null
      });
      showMessage('Bird sale record added successfully!');
      setSalesForm({ 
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

  const forms = [
    { id: 'birds', label: 'Bird Records', icon: '🐔' },
    { id: 'feed', label: 'Feed Usage', icon: '🌾' },
    { id: 'vaccination', label: 'Vaccinations', icon: '💉' },
    { id: 'eggs', label: 'Egg Production', icon: '🥚' },
    { id: 'sales', label: 'Bird Sales', icon: '💰' }
  ];

  return (
    <div>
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

        {activeForm === 'vaccination' && (
          <form onSubmit={handleVaxSubmit}>
            <h3>💉 Record Vaccination</h3>
            <div className="form-grid">
              <div className="form-group">
                <label>Vaccine Name *</label>
                <input 
                  type="text" 
                  value={vaxForm.vaccine_name} 
                  onChange={e => setVaxForm({...vaxForm, vaccine_name: e.target.value})} 
                  placeholder="e.g., Newcastle Disease Vaccine"
                  required 
                />
              </div>
              <div className="form-group">
                <label>Cost ($)</label>
                <input 
                  type="number" 
                  step="0.01" 
                  value={vaxForm.cost} 
                  onChange={e => setVaxForm({...vaxForm, cost: e.target.value})} 
                />
              </div>
              <div className="form-group">
                <label>Date *</label>
                <input 
                  type="date" 
                  value={vaxForm.vaccination_date} 
                  onChange={e => setVaxForm({...vaxForm, vaccination_date: e.target.value})} 
                  required 
                />
              </div>
              <div className="form-group">
                <label>Administered By</label>
                <input 
                  type="text" 
                  value={vaxForm.administered_by} 
                  onChange={e => setVaxForm({...vaxForm, administered_by: e.target.value})}
                  placeholder="Veterinarian name"
                />
              </div>
            </div>
            <div className="form-group">
              <label>Notes</label>
              <textarea 
                value={vaxForm.notes} 
                onChange={e => setVaxForm({...vaxForm, notes: e.target.value})}
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Vaccination'}
            </button>
          </form>
        )}

        {activeForm === 'eggs' && (
          <form onSubmit={handleEggSubmit}>
            <h3>🥚 Record Egg Production</h3>
            <div className="form-grid">
              <div className="form-group">
                <label>Eggs Collected *</label>
                <input 
                  type="number" 
                  value={eggForm.collected} 
                  onChange={e => setEggForm({...eggForm, collected: e.target.value})} 
                  placeholder="Total eggs collected"
                  min="0"
                  required
                />
              </div>
              <div className="form-group">
                <label>Eggs Sold</label>
                <input 
                  type="number" 
                  value={eggForm.sold} 
                  onChange={e => setEggForm({...eggForm, sold: e.target.value})} 
                  placeholder="Eggs sold"
                  min="0"
                />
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
      </div>
    </div>
  );
}

export default InputForms;
