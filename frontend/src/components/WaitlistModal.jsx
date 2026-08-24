import React, { useState } from 'react';
import { X, Clock, Users, Sparkles, CheckCircle2 } from 'lucide-react';
import api from '../services/api';

export default function WaitlistModal({ event, categories, onClose, onSuccess }) {
  const [selectedCategory, setSelectedCategory] = useState(categories[0]?.id || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleJoin = async () => {
    if (!selectedCategory) return;
    setLoading(true);
    setError('');

    try {
      const res = await api.post('/waitlists/join', {
        eventId: event.id,
        categoryId: selectedCategory
      });
      onSuccess(res.data.message);
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to join waitlist.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
      <div className="relative w-full max-w-md p-6 glass-panel rounded-2xl border border-amber-500/30 shadow-2xl shadow-amber-950/50">
        
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-12 h-12 bg-amber-500/20 text-amber-400 rounded-2xl mb-3 border border-amber-500/30">
            <Clock className="w-6 h-6 animate-pulse" />
          </div>
          <h2 className="text-xl font-black text-white">Join Event Waitlist</h2>
          <p className="text-xs text-slate-400 mt-1">
            Get automatically notified & assigned a seat when someone cancels!
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-400 text-xs font-medium">
            {error}
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
              Select Seat Category
            </label>
            <div className="space-y-2">
              {categories.map(cat => (
                <label
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-all ${
                    selectedCategory === cat.id
                      ? 'bg-amber-500/15 border-amber-500 text-white'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className="w-3.5 h-3.5 rounded-full"
                      style={{ backgroundColor: cat.color || '#3b82f6' }}
                    />
                    <span className="text-sm font-bold">{cat.name}</span>
                  </div>
                  <span className="text-xs font-extrabold text-amber-400">₹{cat.basePrice}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-800 text-xs text-slate-400 leading-relaxed">
            <span className="font-bold text-amber-400">⚡ How Waitlist Works:</span> When a booking in this category is cancelled, you receive an instant email with a 5-minute reserved hold offer link to complete payment before it moves to the next person.
          </div>

          <button
            onClick={handleJoin}
            disabled={loading}
            className="w-full py-3 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white font-bold rounded-xl shadow-lg shadow-amber-600/30 transition-all text-sm disabled:opacity-50"
          >
            {loading ? 'Joining Queue...' : 'Confirm & Join Waitlist'}
          </button>
        </div>
      </div>
    </div>
  );
}
