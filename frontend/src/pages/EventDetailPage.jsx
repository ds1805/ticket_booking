import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { MapPin, Calendar, Clock, Ticket, AlertTriangle, ShieldCheck, ArrowRight, Sparkles, CreditCard } from 'lucide-react';
import api from '../services/api';
import { socket } from '../services/socket';
import { useAuth } from '../context/AuthContext';
import SeatMap from '../components/SeatMap';
import SeatTimer from '../components/SeatTimer';
import WaitlistModal from '../components/WaitlistModal';
import QRTicketModal from '../components/QRTicketModal';

export default function EventDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();

  const [event, setEvent] = useState(null);
  const [seats, setSeats] = useState([]);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [heldSeatsState, setHeldSeatsState] = useState([]);
  const [holdExpiresAt, setHoldExpiresAt] = useState(null);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [holding, setHolding] = useState(false);
  const [paying, setPaying] = useState(false);

  const [showWaitlistModal, setShowWaitlistModal] = useState(false);
  const [completedBooking, setCompletedBooking] = useState(null);

  useEffect(() => {
    fetchEventDetails();
    fetchSeatMap();
    loadRazorpayScript();

    socket.emit('join_event', id);

    socket.on('seat_update', handleSocketSeatUpdate);
    socket.on('waitlist_update', handleSocketWaitlistUpdate);

    const claimWaitlistId = searchParams.get('claimWaitlist');
    if (claimWaitlistId && user) {
      handleClaimWaitlistOffer(claimWaitlistId);
    }

    return () => {
      socket.emit('leave_event', id);
      socket.off('seat_update');
      socket.off('waitlist_update');
    };
  }, [id, user]);

  const loadRazorpayScript = () => {
    if (!document.getElementById('razorpay-sdk')) {
      const script = document.createElement('script');
      script.id = 'razorpay-sdk';
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      document.body.appendChild(script);
    }
  };

  const fetchEventDetails = async () => {
    try {
      const res = await api.get(`/events/${id}`);
      setEvent(res.data);
    } catch (err) {
      setErrorMsg('Failed to load event details');
    }
  };

  const fetchSeatMap = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/seats/event/${id}`);
      setSeats(res.data);
    } catch (err) {
      setErrorMsg('Failed to load seat map');
    } finally {
      setLoading(false);
    }
  };

  const handleSocketSeatUpdate = ({ seats: updatedSeats }) => {
    setSeats(prevSeats => {
      const copy = [...prevSeats];
      updatedSeats.forEach(uSeat => {
        const idx = copy.findIndex(s => s.id === uSeat.id);
        if (idx !== -1) {
          copy[idx] = { ...copy[idx], ...uSeat };
        }
      });
      return copy;
    });
  };

  const handleSocketWaitlistUpdate = () => {
    fetchEventDetails();
  };

  const handleClaimWaitlistOffer = async (waitlistId) => {
    try {
      const res = await api.post('/waitlists/claim', { waitlistId });
      setSuccessMsg(res.data.message);
      setHoldExpiresAt(res.data.holdExpiresAt);
      fetchSeatMap();
    } catch (err) {
      setErrorMsg(err.response?.data?.error || 'Failed to claim waitlist offer');
    }
  };

  const handleToggleSeat = (seat) => {
    if (seat.status === 'BOOKED' || (seat.status === 'HELD' && seat.heldByUserId !== user?.id)) {
      return;
    }

    setSelectedSeats(prev => {
      const exists = prev.find(s => s.id === seat.id);
      if (exists) {
        return prev.filter(s => s.id !== seat.id);
      } else {
        return [...prev, seat];
      }
    });
  };

  const handleHoldSeats = async () => {
    if (!user) {
      setErrorMsg('Please sign in to place a seat hold');
      return;
    }
    if (selectedSeats.length === 0) return;

    setHolding(true);
    setErrorMsg('');
    try {
      const seatIds = selectedSeats.map(s => s.id);
      const res = await api.post('/seats/hold', {
        eventId: id,
        seatIds
      });

      setHeldSeatsState(res.data.seats);
      setHoldExpiresAt(res.data.holdExpiresAt);
      setSuccessMsg(res.data.message);
      fetchSeatMap();
    } catch (err) {
      setErrorMsg(err.response?.data?.error || 'Concurrency Conflict: Seat was just grabbed by another user.');
      setSelectedSeats([]);
      fetchSeatMap();
    } finally {
      setHolding(false);
    }
  };

  const handleRazorpayCheckout = async () => {
    if (!user) return;
    if (selectedSeats.length === 0) return;

    setPaying(true);
    setErrorMsg('');

    try {
      const seatIds = selectedSeats.map(s => s.id);

      const orderRes = await api.post('/bookings/create-razorpay-order', {
        eventId: id,
        seatIds
      });

      const { orderId, amount, currency, keyId, bookingRef } = orderRes.data;

      const options = {
        key: keyId,
        amount: amount,
        currency: currency || 'INR',
        name: 'EventHub Booking Engine',
        description: `Tickets for ${event.title} (${selectedSeats.map(s=>s.seatCode).join(', ')})`,
        image: 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=100&auto=format&fit=crop&q=80',
        order_id: orderId.startsWith('order_test_') ? undefined : orderId,
        handler: async function (response) {
          try {
            const verifyRes = await api.post('/bookings/verify-razorpay-payment', {
              razorpay_payment_id: response.razorpay_payment_id || `pay_${Date.now()}`,
              razorpay_order_id: response.razorpay_order_id || orderId,
              razorpay_signature: response.razorpay_signature,
              eventId: id,
              seatIds,
              bookingRef
            });

            setCompletedBooking(verifyRes.data.booking);
            setSelectedSeats([]);
            setHeldSeatsState([]);
            setHoldExpiresAt(null);
            fetchSeatMap();
          } catch (err) {
            setErrorMsg(err.response?.data?.error || 'Razorpay payment verification failed.');
          } finally {
            setPaying(false);
          }
        },
        prefill: {
          name: user.name,
          email: user.email,
          contact: '9999999999'
        },
        notes: {
          bookingRef
        },
        theme: {
          color: '#6366f1'
        },
        modal: {
          ondismiss: function () {
            setPaying(false);
          }
        }
      };

      if (window.Razorpay) {
        const rzp = new window.Razorpay(options);
        rzp.open();
      } else {
        const verifyRes = await api.post('/bookings/verify-razorpay-payment', {
          razorpay_payment_id: `pay_test_${Date.now()}`,
          razorpay_order_id: orderId,
          eventId: id,
          seatIds,
          bookingRef
        });
        setCompletedBooking(verifyRes.data.booking);
        setSelectedSeats([]);
        setHeldSeatsState([]);
        setHoldExpiresAt(null);
        fetchSeatMap();
        setPaying(false);
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.error || 'Razorpay order creation failed.');
      setPaying(false);
    }
  };

  const handleHoldExpired = () => {
    setErrorMsg('Seat hold expired! The seats have been released back to the general pool.');
    setSelectedSeats([]);
    setHeldSeatsState([]);
    setHoldExpiresAt(null);
    fetchSeatMap();
  };

  if (!event) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400">
        Loading event details...
      </div>
    );
  }

  const totalPrice = selectedSeats.reduce((acc, s) => acc + s.price, 0);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-32">
      
      {/* Event Header Banner */}
      <div className="relative py-10 bg-slate-900 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center gap-8">
          
          <img
            src={event.imageUrl}
            alt={event.title}
            className="w-full md:w-64 h-44 object-cover rounded-2xl border border-slate-700 shadow-xl"
          />

          <div className="flex-1">
            <span className="px-3 py-1 bg-indigo-500/10 text-indigo-400 text-xs font-extrabold uppercase rounded-lg border border-indigo-500/30">
              {event.category}
            </span>
            
            <h1 className="text-3xl sm:text-4xl font-black text-white mt-2 tracking-tight">
              {event.title}
            </h1>

            <div className="mt-4 flex flex-wrap items-center gap-6 text-xs font-semibold text-slate-300">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-indigo-400" />
                <span>{event.venue.name} ({event.venue.city})</span>
              </div>
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-indigo-400" />
                <span>{new Date(event.eventDate).toLocaleString()}</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-indigo-400" />
                <span>{event.durationMinutes} mins duration</span>
              </div>
            </div>
          </div>

          <button
            onClick={() => setShowWaitlistModal(true)}
            className="px-5 py-3 bg-amber-500/15 text-amber-400 border border-amber-500/40 hover:bg-amber-500/25 font-bold rounded-xl text-xs flex items-center gap-2 transition-all"
          >
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>Waitlist Queue ({event.waitlists?.length || 0})</span>
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6">
        {errorMsg && (
          <div className="p-4 bg-rose-500/10 border border-rose-500/30 rounded-2xl text-rose-400 text-xs font-bold flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-400 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
        {successMsg && (
          <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl text-emerald-400 text-xs font-bold flex items-center gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-400 flex-shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}
      </div>

      {/* Main Visual Seat Map Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        <div className="glass-panel p-6 sm:p-10 rounded-3xl border border-slate-800">
          
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-8">
            <div>
              <h2 className="text-xl font-extrabold text-white tracking-tight">Interactive Seat Selector</h2>
              <p className="text-xs text-slate-400 mt-1">Click available seats to select and hold. Real-time updates active.</p>
            </div>

            {holdExpiresAt && (
              <SeatTimer expiresAt={holdExpiresAt} onExpire={handleHoldExpired} />
            )}
          </div>

          <SeatMap
            seats={seats}
            selectedSeatIds={selectedSeats.map(s => s.id)}
            onToggleSeat={handleToggleSeat}
            currentUserId={user?.id}
          />
        </div>
      </div>

      {/* Sticky Bottom Booking & Razorpay Payment Bar */}
      {selectedSeats.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-30 glass-panel border-t border-indigo-500/30 p-4 sm:p-6 shadow-2xl animate-slideUp">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
            
            <div className="flex items-center gap-4">
              <div>
                <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest block">Selected Seats</span>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {selectedSeats.map(s => (
                    <span key={s.id} className="px-2.5 py-1 bg-indigo-600/30 text-indigo-300 border border-indigo-500/40 rounded-lg text-xs font-black">
                      {s.seatCode} (₹{s.price})
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-4 w-full sm:w-auto justify-end">
              <div className="text-right">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Total Amount</span>
                <span className="text-xl font-black text-emerald-400">₹{totalPrice.toFixed(2)}</span>
              </div>

              {!holdExpiresAt ? (
                <button
                  onClick={handleHoldSeats}
                  disabled={holding}
                  className="px-6 py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl text-xs uppercase tracking-wider shadow-lg shadow-amber-500/25 transition-all disabled:opacity-50"
                >
                  {holding ? 'Holding...' : 'Hold Seats (10m TTL)'}
                </button>
              ) : (
                <button
                  onClick={handleRazorpayCheckout}
                  disabled={paying}
                  className="px-8 py-3 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white font-extrabold rounded-xl text-xs uppercase tracking-wider shadow-xl shadow-indigo-600/30 transition-all flex items-center gap-2 disabled:opacity-50"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>{paying ? 'Opening Razorpay...' : 'Pay with Razorpay (Test Mode)'}</span>
                </button>
              )}
            </div>

          </div>
        </div>
      )}

      {/* Waitlist Modal */}
      {showWaitlistModal && (
        <WaitlistModal
          event={event}
          categories={event.venue?.categories || []}
          onClose={() => setShowWaitlistModal(false)}
          onSuccess={(msg) => setSuccessMsg(msg)}
        />
      )}

      {/* QR Code Ticket Modal */}
      {completedBooking && (
        <QRTicketModal
          booking={completedBooking}
          onClose={() => setCompletedBooking(null)}
        />
      )}

    </div>
  );
}
