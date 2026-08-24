import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Film, Music, Sparkles, MapPin, Calendar, Clock, Ticket, Users, Filter, ChevronRight } from 'lucide-react';
import api from '../services/api';

export default function HomePage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    fetchEvents();
  }, [selectedCategory]);

  const fetchEvents = async () => {
    setLoading(true);
    try {
      const params = {};
      if (selectedCategory !== 'All') params.category = selectedCategory;
      if (searchQuery) params.search = searchQuery;

      const res = await api.get('/events', { params });
      setEvents(res.data);
    } catch (err) {
      console.error('Failed to fetch events:', err);
    } fontally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchEvents();
  };

  const categories = [
    { name: 'All', icon: Sparkles },
    { name: 'Movie', icon: Film },
    { name: 'Concert', icon: Music },
    { name: 'Comedy', icon: Ticket },
    { name: 'Sports', icon: Users }
  ];

  return (
    <div className="min-h-screen bg-slate-950 pb-20">
      
      {/* Hero Section */}
      <section className="relative overflow-hidden pt-12 pb-20 bg-gradient-to-b from-indigo-950/40 via-slate-950 to-slate-950 border-b border-slate-900">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[350px] bg-indigo-600/15 blur-[120px] rounded-full pointer-events-none" />
        
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
          
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 text-xs font-bold mb-6">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>Instant Seat Hold Engine & Auto-Waitlist Active</span>
          </div>

          <h1 className="text-4xl sm:text-6xl font-black text-white tracking-tight max-w-4xl mx-auto leading-tight">
            Book Next-Gen Live <span className="bg-gradient-to-r from-indigo-400 via-purple-400 to-amber-400 bg-clip-text text-transparent">Movies & Concerts</span>
          </h1>

          <p className="mt-4 text-base sm:text-lg text-slate-400 max-w-2xl mx-auto font-medium">
            Visual seat maps, atomic seat hold concurrency, 10-minute hold TTL, and automatic waitlist reallocation with QR ticket delivery.
          </p>

          {/* Search & Filter Bar */}
          <form onSubmit={handleSearchSubmit} className="mt-10 max-w-2xl mx-auto flex items-center p-2 glass-panel rounded-2xl border border-slate-800 shadow-2xl shadow-indigo-950/50">
            <div className="relative flex-1 flex items-center">
              <Search className="w-5 h-5 text-slate-400 ml-3.5 absolute" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search movies, concerts, artists, or venues..."
                className="w-full pl-11 pr-4 py-3 bg-transparent text-sm text-white placeholder-slate-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="px-6 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold rounded-xl text-sm shadow-lg shadow-indigo-600/30 transition-all"
            >
              Search
            </button>
          </form>

          {/* Category Quick Filter Pills */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5">
            {categories.map(cat => {
              const Icon = cat.icon;
              const isActive = selectedCategory === cat.name;
              return (
                <button
                  key={cat.name}
                  onClick={() => setSelectedCategory(cat.name)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30 border border-indigo-500'
                      : 'bg-slate-900/80 text-slate-300 hover:text-white border border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{cat.name}</span>
                </button>
              );
            })}
          </div>

        </div>
      </section>

      {/* Events Listing Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-2xl font-extrabold text-white tracking-tight">
              {selectedCategory === 'All' ? 'Trending Events & Shows' : `${selectedCategory} Events`}
            </h2>
            <p className="text-xs text-slate-400 mt-1">Select an event to open the real-time visual seat map</p>
          </div>
          <span className="text-xs font-bold text-slate-500">{events.length} Shows Listed</span>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-96 glass-card rounded-2xl animate-pulse bg-slate-900/50" />
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="text-center py-16 glass-card rounded-3xl p-8 border border-slate-800">
            <Ticket className="w-12 h-12 text-slate-600 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-white">No Events Found</h3>
            <p className="text-xs text-slate-400 mt-1">Try resetting filters or search query.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {events.map(evt => (
              <div
                key={evt.id}
                onClick={() => navigate(`/events/${evt.id}`)}
                className="group glass-card rounded-2xl overflow-hidden cursor-pointer flex flex-col justify-between"
              >
                <div>
                  {/* Event Thumbnail */}
                  <div className="relative h-48 overflow-hidden bg-slate-900">
                    <img
                      src={evt.imageUrl}
                      alt={evt.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent" />
                    
                    <span className="absolute top-3 left-3 px-3 py-1 bg-slate-950/80 backdrop-blur-md text-indigo-300 text-[10px] font-extrabold uppercase rounded-lg border border-indigo-500/30">
                      {evt.category}
                    </span>

                    {evt.stats.isSoldOut ? (
                      <span className="absolute top-3 right-3 px-3 py-1 bg-rose-500 text-white text-[10px] font-extrabold uppercase rounded-lg shadow-md shadow-rose-500/30">
                        Waitlist Available
                      </span>
                    ) : (
                      <span className="absolute top-3 right-3 px-3 py-1 bg-emerald-500/20 text-emerald-400 text-[10px] font-extrabold uppercase rounded-lg border border-emerald-500/40">
                        {evt.stats.availableSeats} Seats Left
                      </span>
                    )}
                  </div>

                  {/* Card Content */}
                  <div className="p-5">
                    <h3 className="text-lg font-extrabold text-white group-hover:text-indigo-400 transition-colors line-clamp-1">
                      {evt.title}
                    </h3>
                    <p className="text-xs text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                      {evt.description}
                    </p>

                    <div className="mt-4 space-y-2 text-xs text-slate-300 font-medium">
                      <div className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-indigo-400" />
                        <span>{evt.venue.name} ({evt.venue.city})</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                        <span>{new Date(evt.eventDate).toLocaleString()}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card Footer */}
                <div className="p-5 pt-0 border-t border-slate-800/80 mt-4 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Tickets From</span>
                    <span className="text-base font-extrabold text-white">₹{evt.stats.minPrice}</span>
                  </div>

                  <button className="flex items-center gap-1 text-xs font-extrabold text-indigo-400 group-hover:text-indigo-300 transition-colors">
                    <span>{evt.stats.isSoldOut ? 'Join Waitlist' : 'Select Seats'}</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

              </div>
            ))}
          </div>
        )}
      </section>

    </div>
  );
}
