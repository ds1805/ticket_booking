import React from 'react';
import { X, QrCode, Calendar, MapPin, Ticket, Download, Printer, CheckCircle2 } from 'lucide-react';
import confetti from 'canvas-confetti';

export default function QRTicketModal({ booking, onClose }) {
  React.useEffect(() => {
    try {
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 }
      });
    } catch (e) {}
  }, []);

  if (!booking) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-fadeIn">
      <div className="relative w-full max-w-lg overflow-hidden glass-panel rounded-3xl border border-indigo-500/30 shadow-2xl shadow-indigo-950/80">
        
        {/* Header */}
        <div className="p-6 bg-gradient-to-r from-indigo-600 via-purple-600 to-amber-500 text-white text-center relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 text-white/80 hover:text-white bg-black/20 hover:bg-black/40 rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          
          <div className="inline-flex items-center justify-center w-12 h-12 bg-white/20 backdrop-blur-md rounded-2xl mb-3 shadow-inner">
            <CheckCircle2 className="w-7 h-7 text-white" />
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight">Booking Confirmed!</h2>
          <p className="text-xs text-indigo-100 mt-1 font-medium">Your ticket pass has been issued & emailed.</p>
        </div>

        {/* Ticket Body Pass Card */}
        <div className="p-6 sm:p-8 bg-slate-900">
          
          <div className="relative bg-slate-850 rounded-2xl border border-slate-700/80 overflow-hidden shadow-xl">
            
            <div className="p-6 border-b border-dashed border-slate-700">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20">
                    Verified Digital Ticket
                  </span>
                  <h3 className="text-xl font-black text-white mt-1.5 leading-tight">
                    {booking.eventTitle || booking.event?.title}
                  </h3>
                </div>
                <div className="text-right">
                  <p className="text-[10px] text-slate-400 font-bold uppercase">Booking Ref</p>
                  <p className="text-base font-extrabold text-amber-400 tracking-wider">
                    {booking.bookingRef}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-xs font-medium text-slate-300">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-indigo-400" />
                  <span>{new Date(booking.eventDate || booking.event?.eventDate).toLocaleString()}</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-indigo-400" />
                  <span>{booking.venueName || booking.event?.venueName}</span>
                </div>
              </div>
            </div>

            <div className="p-6 bg-slate-900/90 flex flex-col sm:flex-row items-center justify-between gap-6">
              <div>
                <div className="mb-3">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Assigned Seats</p>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {(booking.seats || []).map(seat => (
                      <span key={seat} className="px-2.5 py-1 bg-indigo-600/30 text-indigo-300 border border-indigo-500/40 rounded-lg text-xs font-black">
                        {seat}
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Price Paid</p>
                  <p className="text-lg font-black text-emerald-400">₹{booking.totalAmount?.toFixed(2)}</p>
                </div>
              </div>

              <div className="text-center p-3 bg-white rounded-xl shadow-lg border border-slate-200">
                <img
                  src={booking.qrCodeData}
                  alt="Ticket QR Code"
                  className="w-32 h-32 object-contain"
                />
                <p className="text-[9px] font-bold text-slate-800 uppercase tracking-wider mt-1">
                  Scan at Entrance
                </p>
              </div>
            </div>

          </div>

          <div className="mt-6 flex gap-3">
            <button
              onClick={handlePrint}
              className="flex-1 py-3 px-4 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl text-xs flex items-center justify-center gap-2 border border-slate-700 transition-all"
            >
              <Printer className="w-4 h-4 text-indigo-400" /> Print Ticket Pass
            </button>
            <button
              onClick={onClose}
              className="flex-1 py-3 px-4 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold rounded-xl text-xs transition-all shadow-lg shadow-indigo-600/30"
            >
              Done & Return
            </button>
          </div>

        </div>
      </div>
    </div>
  );
}
