import React, { useState, useEffect } from 'react';
import { DollarSign, Ticket, Calendar, Plus, TrendingUp, Users, MapPin, X } from 'lucide-react';
import api from '../services/api';

export default function OrganiserDashboardPage() {
  const [analytics, setAnalytics] = useState(null);
  const [venues, setVenues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Movie');
  const [venueId, setVenueId] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('120');
  const [imageUrl, setImageUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [aRes, vRes] = await Promise.all([
        api.get('/events/organiser/summary'),
        api.get('/venues')
      ]);
      setAnalytics(aRes.data);
      setVenues(vRes.data);
      if (vRes.data.length > 0) setVenueId(vRes.data[0].id);
    } catch (err) {
      console.error('Organiser dashboard fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateEvent = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setMsg('');

    try {
      await api.post('/events', {
        title,
        description,
        category,
        venueId,
        eventDate,
        durationMinutes,
        imageUrl: imageUrl || 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=800&auto=format&fit=crop&q=80'
      });
      setMsg('Event created & seat map provisioned successfully!');
      setShowCreateModal(false);
      fetchData();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Failed to create event');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-10">
          <div>
            <h1 className="text-3xl font-black text-white tracking-tight">Organiser Studio</h1>
            <p className="text-xs text-slate-400 mt-1">Track event revenue, occupancy rates, and list new movies & concerts</p>
          </div>

          <button
            onClick={() => setShowCreateModal(true)}
            className="px-5 py-3 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 shadow-lg shadow-purple-600/30 transition-all"
          >
            <Plus className="w-4 h-4" /> Create New Event
          </button>
        </div>

        {/* Analytics KPIs */}
        {analytics && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-10">
            <div className="glass-card p-6 rounded-2xl border border-slate-800 flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center border border-emerald-500/20">
                <DollarSign className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Revenue</p>
                <p className="text-2xl font-black text-emerald-400 mt-0.5">₹{analytics.overallRevenue?.toFixed(2)}</p>
              </div>
            </div>

            <div className="glass-card p-6 rounded-2xl border border-slate-800 flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center border border-indigo-500/20">
                <Ticket className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Confirmed Bookings</p>
                <p className="text-2xl font-black text-indigo-300 mt-0.5">{analytics.overallBookings}</p>
              </div>
            </div>

            <div className="glass-card p-6 rounded-2xl border border-slate-800 flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-purple-500/10 text-purple-400 flex items-center justify-center border border-purple-500/20">
                <Calendar className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Active Event Listings</p>
                <p className="text-2xl font-black text-purple-300 mt-0.5">{analytics.totalEvents}</p>
              </div>
            </div>
          </div>
        )}

        {/* Event Performance Breakdown Table */}
        <div className="glass-panel rounded-3xl border border-slate-800 overflow-hidden">
          <div className="p-6 border-b border-slate-800">
            <h2 className="text-lg font-extrabold text-white">Event Performance Summary</h2>
          </div>

          {loading ? (
            <div className="p-8 text-center text-slate-500">Loading events analytics...</div>
          ) : analytics?.events.length === 0 ? (
            <div className="p-8 text-center text-slate-500">No events created yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-900/80 text-slate-400 uppercase font-bold border-b border-slate-800">
                    <th className="p-4">Event Title</th>
                    <th className="p-4">Venue</th>
                    <th className="p-4">Event Date</th>
                    <th className="p-4">Booked / Total</th>
                    <th className="p-4">Occupancy Rate</th>
                    <th className="p-4 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-medium">
                  {analytics?.events.map(evt => (
                    <tr key={evt.id} className="hover:bg-slate-900/50">
                      <td className="p-4 font-bold text-white">{evt.title}</td>
                      <td className="p-4 text-slate-300">{evt.venueName}</td>
                      <td className="p-4 text-slate-400">{new Date(evt.eventDate).toLocaleDateString()}</td>
                      <td className="p-4 text-slate-300">{evt.bookedSeatsCount} / {evt.totalSeats}</td>
                      <td className="p-4">
                        <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-bold border border-indigo-500/30">
                          {evt.occupancyRate}%
                        </span>
                      </td>
                      <td className="p-4 text-right font-black text-emerald-400">₹{evt.totalRevenue.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

      </div>

      {/* Create Event Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
          <div className="relative w-full max-w-lg p-6 sm:p-8 glass-panel rounded-3xl border border-slate-800 shadow-2xl">
            <button
              onClick={() => setShowCreateModal(false)}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>

            <h2 className="text-xl font-extrabold text-white mb-6">List New Event / Show</h2>

            <form onSubmit={handleCreateEvent} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-300 uppercase mb-1">Event Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Avatar 3 IMAX 3D"
                  className="w-full p-2.5 bg-slate-900 border border-slate-800 rounded-xl text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-300 uppercase mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full p-2.5 bg-slate-900 border border-slate-800 rounded-xl text-white"
                  >
                    <option value="Movie">Movie</option>
                    <option value="Concert">Concert</option>
                    <option value="Comedy">Comedy</option>
                    <option value="Sports">Sports</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-300 uppercase mb-1">Venue</label>
                  <select
                    value={venueId}
                    onChange={(e) => setVenueId(e.target.value)}
                    className="w-full p-2.5 bg-slate-900 border border-slate-800 rounded-xl text-white"
                  >
                    {venues.map(v => (
                      <option key={v.id} value={v.id}>{v.name} ({v.totalRows}x{v.totalCols} seats)</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-300 uppercase mb-1">Date & Time</label>
                <input
                  type="datetime-local"
                  required
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="w-full p-2.5 bg-slate-900 border border-slate-800 rounded-xl text-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-300 uppercase mb-1">Description</label>
                <textarea
                  rows="2"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Show synopsis or concert lineup details..."
                  className="w-full p-2.5 bg-slate-900 border border-slate-800 rounded-xl text-white"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-bold rounded-xl text-sm shadow-lg shadow-purple-600/30"
              >
                {submitting ? 'Provisioning Seats...' : 'Publish Event & Provision Seat Map'}
              </button>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
