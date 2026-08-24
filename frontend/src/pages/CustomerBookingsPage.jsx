import React, { useState, useEffect } from 'react';
import { Ticket, Calendar, MapPin, QrCode, XCircle, Clock, CheckCircle2, AlertCircle } from 'lucide-react';
import api from '../services/api';
import QRTicketModal from '../components/QRTicketModal';

export default function CustomerBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [waitlists, setWaitlists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [bRes, wRes] = await Promise.all([
        api.get('/bookings/my-bookings'),
        api.get('/waitlists/my-waitlists')
      ]);
      setBookings(bRes.data);
      setWaitlists(wRes.data);
    } catch (err) {
      console.error('Failed to fetch bookings:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCancelBooking = async (bookingId) => {
    if (!window.confirm('Are you sure you want to cancel this booking? Held waitlisted customers will be offered these seats.')) {
      return;
    }

    setCancellingId(bookingId);
    setMessage('');
    try {
      const res = await api.post(`/bookings/cancel/${bookingId}`);
      setMessage(res.data.message);
      fetchData();
    } catch (err) {
      setMessage(err.response?.data?.error || 'Failed to cancel booking.');
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header */}
        <div className="mb-10">
          <h1 className="text-3xl font-black text-white tracking-tight">My Ticket Passes & Waitlists</h1>
          <p className="text-xs text-slate-400 mt-1">Manage your active event tickets, QR entrance codes, and waitlist queues</p>
        </div>

        {message && (
          <div className="mb-6 p-4 bg-indigo-500/10 border border-indigo-500/30 rounded-2xl text-indigo-300 text-xs font-bold">
            {message}
          </div>
        )}

        {/* Section 1: Confirmed Tickets */}
        <div className="mb-14">
          <h2 className="text-xl font-extrabold text-white mb-6 flex items-center gap-2">
            <Ticket className="w-5 h-5 text-indigo-400" /> Confirmed Ticket Passes
          </h2>

          {loading ? (
            <div className="p-8 text-center text-slate-500">Loading tickets...</div>
          ) : bookings.length === 0 ? (
            <div className="p-12 text-center glass-card rounded-2xl border border-slate-800">
              <Ticket className="w-10 h-10 text-slate-600 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-300">No active bookings yet</p>
              <p className="text-xs text-slate-500 mt-1">Browse events to book seats.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {bookings.map(b => (
                <div
                  key={b.id}
                  className={`glass-card rounded-2xl p-6 border transition-all ${
                    b.status === 'CANCELLED' ? 'border-slate-800 opacity-60' : 'border-indigo-500/30'
                  }`}
                >
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <span className={`px-2.5 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                        b.status === 'CONFIRMED' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                      }`}>
                        {b.status}
                      </span>
                      <h3 className="text-lg font-black text-white mt-2 leading-snug">
                        {b.event.title}
                      </h3>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-slate-400 font-bold uppercase">Ref</p>
                      <p className="text-sm font-black text-amber-400">{b.bookingRef}</p>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs text-slate-300 font-medium mb-6">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-indigo-400" />
                      <span>{b.event.venueName} ({b.event.venueCity})</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-indigo-400" />
                      <span>{new Date(b.event.eventDate).toLocaleString()}</span>
                    </div>
                  </div>

                  <div className="p-4 bg-slate-900/90 rounded-xl border border-slate-800 mb-6 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-bold text-slate-400 uppercase">Seats</p>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {b.seats.map(s => (
                          <span key={s.seatCode} className="px-2 py-0.5 bg-indigo-600/30 text-indigo-300 rounded text-xs font-bold">
                            {s.seatCode}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-bold text-slate-400 uppercase">Total Paid</p>
                      <p className="text-base font-black text-emerald-400">₹{b.totalAmount.toFixed(2)}</p>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => setSelectedTicket(b)}
                      className="flex-1 py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/25 transition-all"
                    >
                      <QrCode className="w-4 h-4" /> View QR Pass
                    </button>
                    {b.status === 'CONFIRMED' && (
                      <button
                        onClick={() => handleCancelBooking(b.id)}
                        disabled={cancellingId === b.id}
                        className="py-2.5 px-4 bg-slate-900 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 font-bold rounded-xl text-xs border border-slate-800 hover:border-rose-500/40 transition-all"
                      >
                        {cancellingId === b.id ? 'Cancelling...' : 'Cancel Booking'}
                      </button>
                    )}
                  </div>

                </div>
              ))}
            </div>
          )}
        </div>

        {/* Section 2: Active Waitlist Subscriptions */}
        <div>
          <h2 className="text-xl font-extrabold text-white mb-6 flex items-center gap-2">
            <Clock className="w-5 h-5 text-amber-400" /> Active Waitlist Subscriptions
          </h2>

          {waitlists.length === 0 ? (
            <div className="p-8 text-center glass-card rounded-2xl border border-slate-800 text-xs text-slate-400">
              No active waitlist subscriptions.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {waitlists.map(w => (
                <div key={w.id} className="glass-card rounded-2xl p-5 border border-slate-800 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 border border-amber-500/30">
                      {w.status}
                    </span>
                    <h4 className="text-sm font-extrabold text-white mt-1.5">{w.event.title}</h4>
                    <p className="text-xs text-slate-400 mt-0.5">Category: {w.category.name}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 uppercase font-bold block">Queue Position</span>
                    <span className="text-xl font-black text-amber-400">#{w.queuePosition}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>

      {selectedTicket && (
        <QRTicketModal
          booking={selectedTicket}
          onClose={() => setSelectedTicket(null)}
        />
      )}
    </div>
  );
}
