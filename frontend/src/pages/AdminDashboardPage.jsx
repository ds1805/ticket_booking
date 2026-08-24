import React, { useState, useEffect } from 'react';
import { Shield, Plus, Building, MapPin, Layers, CheckCircle2 } from 'lucide-react';
import api from '../services/api';

export default function AdminDashboardPage() {
  const [venues, setVenues] = useState([]);
  const [loading, setLoading] = useState(true);

  // Form State
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [totalRows, setTotalRows] = useState(8);
  const [totalCols, setTotalCols] = useState(10);
  
  const [categories, setCategories] = useState([
    { name: 'VIP Recliner', color: '#8b5cf6', basePrice: 450 },
    { name: 'Prime Club', color: '#3b82f6', basePrice: 320 },
    { name: 'Standard Executive', color: '#10b981', basePrice: 220 }
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    fetchVenues();
  }, []);

  const fetchVenues = async () => {
    setLoading(true);
    try {
      const res = await api.get('/venues');
      setVenues(res.data);
    } catch (err) {
      console.error('Failed to fetch venues:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCategoryChange = (index, field, value) => {
    const updated = [...categories];
    updated[index][field] = value;
    setCategories(updated);
  };

  const handleAddCategory = () => {
    setCategories([...categories, { name: 'Category ' + (categories.length + 1), color: '#ec4899', basePrice: 250 }]);
  };

  const handleCreateVenue = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setMsg('');

    try {
      await api.post('/venues', {
        name,
        city,
        address,
        totalRows: parseInt(totalRows),
        totalCols: parseInt(totalCols),
        categories
      });

      setMsg('Venue and interactive seat grid created successfully!');
      setName('');
      setCity('');
      setAddress('');
      fetchVenues();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Failed to create venue');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header */}
        <div className="mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-amber-500/10 text-amber-400 text-xs font-bold rounded-lg border border-amber-500/30 mb-2">
            <Shield className="w-3.5 h-3.5" /> Admin Control
          </div>
          <h1 className="text-3xl font-black text-white tracking-tight">Venue & Seat Grid Builder</h1>
          <p className="text-xs text-slate-400 mt-1">Design venue seating layouts, define category tiers, and auto-generate seat matrices</p>
        </div>

        {msg && (
          <div className="mb-6 p-4 bg-indigo-500/10 border border-indigo-500/30 rounded-2xl text-indigo-300 text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-indigo-400" />
            <span>{msg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Create Venue Form */}
          <div className="lg:col-span-1 glass-panel p-6 sm:p-8 rounded-3xl border border-slate-800">
            <h2 className="text-lg font-extrabold text-white mb-6">Create New Venue</h2>

            <form onSubmit={handleCreateVenue} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-300 uppercase mb-1">Venue Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Royal Opera House"
                  className="w-full p-2.5 bg-slate-900 border border-slate-800 rounded-xl text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-300 uppercase mb-1">City</label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Delhi"
                    className="w-full p-2.5 bg-slate-900 border border-slate-800 rounded-xl text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-300 uppercase mb-1">Address</label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Connaught Place"
                    className="w-full p-2.5 bg-slate-900 border border-slate-800 rounded-xl text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-300 uppercase mb-1">Total Rows</label>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    value={totalRows}
                    onChange={(e) => setTotalRows(e.target.value)}
                    className="w-full p-2.5 bg-slate-900 border border-slate-800 rounded-xl text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-300 uppercase mb-1">Seats per Row</label>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    value={totalCols}
                    onChange={(e) => setTotalCols(e.target.value)}
                    className="w-full p-2.5 bg-slate-900 border border-slate-800 rounded-xl text-white"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="font-bold text-slate-300 uppercase">Seat Categories</label>
                  <button
                    type="button"
                    onClick={handleAddCategory}
                    className="text-indigo-400 font-bold hover:underline"
                  >
                    + Add Tier
                  </button>
                </div>

                <div className="space-y-2">
                  {categories.map((cat, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="color"
                        value={cat.color}
                        onChange={(e) => handleCategoryChange(idx, 'color', e.target.value)}
                        className="w-8 h-8 rounded border-0 bg-transparent cursor-pointer"
                      />
                      <input
                        type="text"
                        value={cat.name}
                        onChange={(e) => handleCategoryChange(idx, 'name', e.target.value)}
                        className="flex-1 p-2 bg-slate-900 border border-slate-800 rounded-lg text-white"
                      />
                      <input
                        type="number"
                        value={cat.basePrice}
                        onChange={(e) => handleCategoryChange(idx, 'basePrice', e.target.value)}
                        className="w-20 p-2 bg-slate-900 border border-slate-800 rounded-lg text-white text-right"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 bg-gradient-to-r from-amber-500 to-orange-600 text-white font-bold rounded-xl text-sm shadow-lg shadow-amber-600/30"
              >
                {submitting ? 'Generating Seat Layout...' : `Build Venue (${totalRows * totalCols} Seats)`}
              </button>
            </form>
          </div>

          {/* Venues List */}
          <div className="lg:col-span-2 space-y-6">
            <h2 className="text-lg font-extrabold text-white">Existing Venues ({venues.length})</h2>

            {loading ? (
              <div className="text-slate-500">Loading venues...</div>
            ) : venues.length === 0 ? (
              <div className="glass-card p-8 text-center text-slate-400">No venues configured yet.</div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {venues.map(v => (
                  <div key={v.id} className="glass-card p-5 rounded-2xl border border-slate-800">
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="font-extrabold text-white text-base">{v.name}</h3>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300">
                        {v._count.venueSeats} Seats
                      </span>
                    </div>

                    <p className="text-xs text-slate-400 flex items-center gap-1.5 mb-4">
                      <MapPin className="w-3.5 h-3.5 text-indigo-400" />
                      {v.address}, {v.city}
                    </p>

                    <div className="p-3 bg-slate-900/90 rounded-xl border border-slate-800/80 text-xs">
                      <p className="text-[10px] font-bold text-slate-400 uppercase mb-2">Configured Tiers</p>
                      <div className="flex flex-wrap gap-2">
                        {v.categories.map(c => (
                          <div key={c.id} className="flex items-center gap-1.5 bg-slate-950 px-2 py-1 rounded border border-slate-800">
                            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                            <span className="font-bold text-slate-200">{c.name} (₹{c.basePrice})</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>

      </div>
    </div>
  );
}
