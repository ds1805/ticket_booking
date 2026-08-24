import React from 'react';
import { Armchair, CheckCircle2, Clock, Lock } from 'lucide-react';

export default function SeatMap({ seats, selectedSeatIds, onToggleSeat, currentUserId }) {
  if (!seats || seats.length === 0) {
    return (
      <div className="p-12 text-center text-slate-400 glass-card rounded-2xl">
        Loading seat map structure...
      </div>
    );
  }

  const rowsMap = {};
  seats.forEach(seat => {
    if (!rowsMap[seat.rowLabel]) {
      rowsMap[seat.rowLabel] = [];
    }
    rowsMap[seat.rowLabel].push(seat);
  });

  const rowLabels = Object.keys(rowsMap).sort();

  return (
    <div className="w-full flex flex-col items-center select-none">
      
      {/* Visual Curved Screen / Stage */}
      <div className="w-full max-w-2xl mb-10 text-center">
        <div className="screen-curve mb-3"></div>
        <p className="text-[11px] font-bold uppercase tracking-widest text-indigo-400/80">
          Screen / Stage Area
        </p>
      </div>

      {/* Seat Map Grid */}
      <div className="w-full overflow-x-auto pb-6">
        <div className="min-w-[600px] flex flex-col items-center gap-3">
          {rowLabels.map(rowLabel => {
            const rowSeats = rowsMap[rowLabel].sort((a, b) => a.colNumber - b.colNumber);

            return (
              <div key={rowLabel} className="flex items-center gap-3">
                {/* Left Row Label */}
                <span className="w-6 text-center text-xs font-bold text-slate-500 uppercase">
                  {rowLabel}
                </span>

                {/* Seats in Row */}
                <div className="flex items-center gap-2">
                  {rowSeats.map((seat, idx) => {
                    const isSelected = selectedSeatIds.includes(seat.id);
                    const isBooked = seat.status === 'BOOKED';
                    const isHeld = seat.status === 'HELD';
                    const isHeldByMe = isHeld && seat.heldByUserId === currentUserId;

                    let seatBg = 'bg-slate-900 border-slate-700 hover:border-slate-500 hover:bg-slate-800 text-slate-300';
                    
                    if (isBooked) {
                      seatBg = 'bg-slate-950 border-slate-900 text-slate-700 cursor-not-allowed opacity-40';
                    } else if (isHeldByMe) {
                      seatBg = 'bg-amber-500/20 border-amber-500 text-amber-300 shadow-md shadow-amber-500/20 animate-pulse';
                    } else if (isHeld) {
                      seatBg = 'bg-amber-950/60 border-amber-900 text-amber-600/70 cursor-not-allowed opacity-65';
                    } else if (isSelected) {
                      seatBg = 'bg-indigo-600 border-indigo-400 text-white shadow-lg shadow-indigo-500/40 scale-105';
                    }

                    return (
                      <React.Fragment key={seat.id}>
                        {idx === 5 && <div className="w-6" />}

                        <button
                          disabled={isBooked || (isHeld && !isHeldByMe)}
                          onClick={() => onToggleSeat(seat)}
                          title={`${seat.seatCode} (${seat.categoryName}) - ₹${seat.price}`}
                          className={`group relative w-10 h-10 rounded-xl border flex flex-col items-center justify-center font-bold text-xs transition-all duration-150 ${seatBg}`}
                        >
                          <span className="text-[11px] leading-none">{seat.colNumber}</span>

                          {!isBooked && !isHeld && !isSelected && (
                            <span
                              className="absolute top-1 w-1.5 h-1.5 rounded-full"
                              style={{ backgroundColor: seat.categoryColor || '#3b82f6' }}
                            />
                          )}

                          {isBooked && <Lock className="w-3 h-3 text-slate-700" />}
                          {isHeld && !isHeldByMe && <Clock className="w-3 h-3 text-amber-700" />}
                          {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-white" />}
                        </button>
                      </React.Fragment>
                    );
                  })}
                </div>

                {/* Right Row Label */}
                <span className="w-6 text-center text-xs font-bold text-slate-500 uppercase">
                  {rowLabel}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Seat Map Legend */}
      <div className="mt-8 flex flex-wrap items-center justify-center gap-6 p-4 glass-card rounded-2xl text-xs font-medium text-slate-300 border border-slate-800">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded-md bg-slate-900 border border-slate-700"></div>
          <span>Available</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded-md bg-indigo-600 border border-indigo-400"></div>
          <span className="text-indigo-300 font-bold">Selected</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded-md bg-amber-500/30 border border-amber-500"></div>
          <span className="text-amber-400">Held (TTL Expiry)</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded-md bg-slate-950 border border-slate-900 opacity-40"></div>
          <span className="text-slate-500">Booked</span>
        </div>
      </div>
    </div>
  );
}
