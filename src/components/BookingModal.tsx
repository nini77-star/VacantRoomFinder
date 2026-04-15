import { useState } from 'react';
import { Classroom, TIME_SLOTS, UserProfile } from '../types';
import { X, Calendar, Clock, BookOpen, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface BookingModalProps {
  room: Classroom;
  profile: UserProfile;
  onClose: () => void;
  onBook: (slot: string, courseName: string) => Promise<void>;
}

export default function BookingModal({ room, profile, onClose, onBook }: BookingModalProps) {
  const [slot, setSlot] = useState(TIME_SLOTS[0]);
  const [courseName, setCourseName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseName.trim()) {
      setError('Please enter a course name');
      return;
    }
    setError('');
    setIsSubmitting(true);
    try {
      await onBook(slot, courseName);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to book room');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-white w-full max-w-md rounded-[32px] shadow-2xl overflow-hidden"
      >
        <div className="p-8">
          <div className="flex justify-between items-start mb-8">
            <div>
              <div className="text-[10px] uppercase tracking-[2px] text-muted font-bold mb-1">Room Booking</div>
              <h2 className="text-3xl font-bold tracking-tighter">Room {room.roomNumber}</h2>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <label className="text-[10px] uppercase tracking-[1px] text-muted font-bold flex items-center gap-2">
                <Clock className="w-3 h-3" /> Time Slot
              </label>
              <select
                value={slot}
                onChange={(e) => setSlot(e.target.value)}
                className="w-full py-3 bg-transparent border-b border-gray-200 focus:outline-none focus:border-ink transition-all text-sm appearance-none"
              >
                {TIME_SLOTS.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] uppercase tracking-[1px] text-muted font-bold flex items-center gap-2">
                <BookOpen className="w-3 h-3" /> Course Name
              </label>
              <input
                required
                type="text"
                value={courseName}
                onChange={(e) => setCourseName(e.target.value)}
                placeholder="e.g. Advanced Calculus"
                className="w-full py-3 bg-transparent border-b border-gray-200 focus:outline-none focus:border-ink transition-all text-sm"
              />
            </div>

            <div className="pt-4">
              <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-2xl mb-6">
                <Calendar className="w-4 h-4 text-muted" />
                <div className="text-[11px] text-muted">
                  Booking for <span className="text-ink font-bold">{new Date().toLocaleDateString()}</span>
                </div>
              </div>

              {error && <p className="text-red-500 text-[11px] font-medium mb-4">{error}</p>}

              <button
                disabled={isSubmitting}
                type="submit"
                className="w-full bg-ink text-white font-bold py-4 rounded-2xl text-[12px] uppercase tracking-[2px] transition-all hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Request Booking'}
              </button>
            </div>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
