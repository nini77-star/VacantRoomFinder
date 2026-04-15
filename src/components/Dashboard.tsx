import { Classroom, UserProfile } from '../types';
import { Search, Filter, MapPin, Users, Clock, CalendarCheck } from 'lucide-react';
import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import BookingModal from './BookingModal';

interface DashboardProps {
  classrooms: Classroom[];
  profile: UserProfile | null;
  onBookRoom: (room: Classroom, slot: string, courseName: string) => Promise<void>;
}

export default function Dashboard({ classrooms, profile, onBookRoom }: DashboardProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'vacant' | 'occupied'>('all');
  const [floorFilter, setFloorFilter] = useState<number | 'all'>('all');
  const [selectedRoom, setSelectedRoom] = useState<Classroom | null>(null);

  const filteredRooms = classrooms.filter(room => {
    const matchesSearch = room.roomNumber.toLowerCase().includes(search.toLowerCase()) || 
                         room.building.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = filter === 'all' || room.status === filter;
    const matchesFloor = floorFilter === 'all' || room.floor === floorFilter;
    return matchesSearch && matchesFilter && matchesFloor;
  });

  const vacantCount = classrooms.filter(r => r.status === 'vacant').length;
  const occupiedCount = classrooms.filter(r => r.status === 'occupied').length;

  const floors = Array.from(new Set(classrooms.map(r => r.floor))).sort((a, b) => a - b);

  return (
    <div className="space-y-12">
      {/* Hero Headline */}
      <div className="mb-16">
        <div className="text-[12px] uppercase tracking-[2px] text-muted font-semibold mb-4">
          {classrooms[0]?.building || 'Campus'} Status
        </div>
        <h1 className="text-[72px] font-light tracking-[-2px] leading-[1.1] max-w-[700px]">
          {classrooms[0]?.building || 'Campus'} occupancy is at <span className="text-muted">{Math.round((occupiedCount / (classrooms.length || 1)) * 100)}%</span> capacity today.
        </h1>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
        <div className="bg-white p-8 rounded-[24px] shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex flex-col justify-between h-[240px]">
          <div className="text-[12px] uppercase tracking-[1px] text-muted font-semibold">Total Classrooms</div>
          <div>
            <div className="text-[48px] font-light leading-none mb-2">{classrooms.length}</div>
            <div className="text-[14px] text-muted">Configured in system</div>
          </div>
          <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
            <div className="h-full bg-ink w-full"></div>
          </div>
        </div>
        <div className="bg-white p-8 rounded-[24px] shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex flex-col justify-between h-[240px]">
          <div className="text-[12px] uppercase tracking-[1px] text-muted font-semibold">Vacant Now</div>
          <div>
            <div className="text-[48px] font-light leading-none mb-2">{vacantCount}</div>
            <div className="text-[14px] text-muted">{vacantCount} of {classrooms.length} rooms free</div>
          </div>
          <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
            <div 
              className="h-full bg-ink transition-all duration-500" 
              style={{ width: `${(vacantCount / (classrooms.length || 1)) * 100}%` }}
            ></div>
          </div>
        </div>
        <div className="bg-white p-8 rounded-[24px] shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex flex-col justify-between h-[240px]">
          <div className="text-[12px] uppercase tracking-[1px] text-muted font-semibold">Occupied</div>
          <div>
            <div className="text-[48px] font-light leading-none mb-2">{occupiedCount}</div>
            <div className="text-[14px] text-muted">{occupiedCount} rooms in use</div>
          </div>
          <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
            <div 
              className="h-full bg-ink transition-all duration-500" 
              style={{ width: `${(occupiedCount / (classrooms.length || 1)) * 100}%` }}
            ></div>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="space-y-6 pt-8 border-t border-gray-200">
        <div className="flex flex-col sm:flex-row gap-6 justify-between items-center">
          <div className="relative w-full sm:w-96">
            <Search className="absolute left-0 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
            <input
              type="text"
              placeholder="Search building or room..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-7 pr-4 py-2 bg-transparent border-b border-gray-300 focus:outline-none focus:border-ink transition-all text-sm"
            />
          </div>
          <div className="flex gap-8 text-[12px] uppercase tracking-[1px] font-semibold">
            {(['all', 'vacant', 'occupied'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`transition-colors ${
                  filter === f ? 'text-ink underline underline-offset-8' : 'text-muted hover:text-ink'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {floors.length > 0 && (
          <div className="flex flex-wrap gap-4 text-[10px] uppercase tracking-[1px] font-bold text-muted">
            <span className="mr-2 self-center">Floor:</span>
            <button
              onClick={() => setFloorFilter('all')}
              className={`px-3 py-1 rounded-full border transition-all ${
                floorFilter === 'all' ? 'bg-ink border-ink text-white' : 'border-gray-200 hover:border-ink hover:text-ink'
              }`}
            >
              All
            </button>
            {floors.map(f => (
              <button
                key={f}
                onClick={() => setFloorFilter(f)}
                className={`px-3 py-1 rounded-full border transition-all ${
                  floorFilter === f ? 'bg-ink border-ink text-white' : 'border-gray-200 hover:border-ink hover:text-ink'
                }`}
              >
                {f === 0 ? 'G' : f}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Grid */}
      <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-3">
        {filteredRooms.map((room) => (
            <motion.button
              layout
              key={room.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              onClick={() => profile?.role === 'faculty' && setSelectedRoom(room)}
              className={`aspect-square rounded-lg flex flex-col items-center justify-center transition-all group relative ${
                room.status === 'vacant' 
                  ? 'bg-[#2ecc71]/10 border border-[#2ecc71]/30 hover:bg-[#2ecc71]/20' 
                  : 'bg-[#e74c3c]/10 border border-[#e74c3c]/30 hover:bg-[#e74c3c]/20'
              } ${profile?.role === 'faculty' ? 'cursor-pointer active:scale-95' : 'cursor-default'}`}
            >
              <div className={`w-2 h-2 rounded-full mb-1 ${
                room.status === 'vacant' ? 'bg-[#2ecc71]' : 'bg-[#e74c3c]'
              }`}></div>
              <span className={`text-[10px] font-bold tracking-tighter ${
                room.status === 'vacant' ? 'text-[#27ae60]' : 'text-[#c0392b]'
              }`}>
                {room.roomNumber}
              </span>

              {/* Tooltip on hover */}
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-ink text-white text-[9px] rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-10 pointer-events-none">
                Floor {room.floor} • {room.status} {profile?.role === 'faculty' && '• Click to Book'}
              </div>
            </motion.button>
        ))}
      </div>

      {filteredRooms.length === 0 && (
        <div className="text-center py-20">
          <p className="text-gray-400">No classrooms found matching your criteria.</p>
        </div>
      )}

      <AnimatePresence>
        {selectedRoom && profile && (
          <BookingModal
            room={selectedRoom}
            profile={profile}
            onClose={() => setSelectedRoom(null)}
            onBook={(slot, courseName) => onBookRoom(selectedRoom, slot, courseName)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
