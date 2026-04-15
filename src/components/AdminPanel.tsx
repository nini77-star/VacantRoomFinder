import React, { useState } from 'react';
import { Classroom, OperationType, Booking } from '../types';
import { collection, addDoc, updateDoc, deleteDoc, doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { handleFirestoreError } from '../lib/firestoreUtils';
import { Plus, Trash2, Edit2, Check, X, RefreshCw, AlertCircle, Database, Clock, User, BookOpen } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface AdminPanelProps {
  classrooms: Classroom[];
  bookings: Booking[];
}

export default function AdminPanel({ classrooms, bookings }: AdminPanelProps) {
  const [activeTab, setActiveTab] = useState<'rooms' | 'bookings'>('rooms');
  const [isAdding, setIsAdding] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [formData, setFormData] = useState({
    building: '',
    floor: 1,
    roomNumber: '',
    status: 'vacant' as 'vacant' | 'occupied'
  });

  const handleSeedData = async () => {
    if (!confirm('This will add 109 SJT classrooms. Continue?')) return;
    setIsSeeding(true);
    try {
      const batch = writeBatch(db);
      const sjtRooms: { building: string; floor: number; roomNumber: string; status: 'vacant' | 'occupied' }[] = [];
      
      const data = {
        0: ['G01', 'G02', 'G03', 'G04', 'G05', 'G07', 'G08', 'G10', 'G14', 'G16', 'G24'],
        1: ['101', '102', '103', '104', '105', '107', '108', '109', '112', '113', '114', '115', '118', '124', '125', '126', '127'],
        2: ['201', '202', '204', '205', '207A', '208', '211', '211A', '215', '221', '222', '223', '224'],
        3: ['301', '302', '303', '304', '305', '307', '308', '311', '311A', '315', '323', '324'],
        4: ['401', '402', '403', '404', '405', '407', '408', '409', '415', '421', '422', '423', '424'],
        5: ['501', '502', '503', '504', '505', '507', '508', '513', '514', '519', '521', '522'],
        6: ['601', '602', '602A', '603', '604', '606', '607', '617', '619', '626', '627'],
        7: ['701', '702', '703', '704', '706', '707', '709', '710', '711', '712', '715', '720', '721'],
        8: ['801', '802', '803', '807', '823', '824', '825']
      };

      Object.entries(data).forEach(([floor, rooms]) => {
        rooms.forEach(room => {
          sjtRooms.push({
            building: 'SJT',
            floor: parseInt(floor),
            roomNumber: room,
            status: Math.random() > 0.5 ? 'vacant' : 'occupied'
          });
        });
      });

      // Firestore batches are limited to 500 operations. 109 is fine.
      sjtRooms.forEach(room => {
        const newDocRef = doc(collection(db, 'classrooms'));
        batch.set(newDocRef, { ...room, lastUpdated: serverTimestamp() });
      });

      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'classrooms/batch');
    } finally {
      setIsSeeding(false);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, 'classrooms'), {
        ...formData,
        lastUpdated: serverTimestamp()
      });
      setIsAdding(false);
      setFormData({ building: '', floor: 1, roomNumber: '', status: 'vacant' });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'classrooms');
    }
  };

  const handleUpdateStatus = async (id: string, currentStatus: 'vacant' | 'occupied') => {
    try {
      const newStatus = currentStatus === 'vacant' ? 'occupied' : 'vacant';
      await updateDoc(doc(db, 'classrooms', id), {
        status: newStatus,
        lastUpdated: serverTimestamp()
      });
      
      // Log the change
      await addDoc(collection(db, 'occupancyLogs'), {
        classroomId: id,
        status: newStatus,
        timestamp: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `classrooms/${id}`);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this classroom?')) return;
    try {
      await deleteDoc(doc(db, 'classrooms', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `classrooms/${id}`);
    }
  };

  const handleApproveBooking = async (booking: Booking) => {
    try {
      await updateDoc(doc(db, 'bookings', booking.id), {
        status: 'approved'
      });
      
      // Also update the classroom status to occupied
      await updateDoc(doc(db, 'classrooms', booking.classroomId), {
        status: 'occupied',
        lastUpdated: serverTimestamp()
      });

      // Log the change
      await addDoc(collection(db, 'occupancyLogs'), {
        classroomId: booking.classroomId,
        status: 'occupied',
        timestamp: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `bookings/${booking.id}`);
    }
  };

  const handleRejectBooking = async (id: string) => {
    try {
      await updateDoc(doc(db, 'bookings', id), {
        status: 'rejected'
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `bookings/${id}`);
    }
  };

  const handleClearBookings = async () => {
    if (!confirm('This will delete ALL bookings and reset all classrooms to vacant. Continue?')) return;
    try {
      const batch = writeBatch(db);
      
      // Delete all bookings
      bookings.forEach(booking => {
        batch.delete(doc(db, 'bookings', booking.id));
      });

      // Reset all classrooms to vacant
      classrooms.forEach(room => {
        if (room.status === 'occupied') {
          batch.update(doc(db, 'classrooms', room.id), {
            status: 'vacant',
            lastUpdated: serverTimestamp()
          });
        }
      });

      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'bookings/clear');
    }
  };

  const pendingBookings = bookings.filter(b => b.status === 'pending');

  return (
    <div className="space-y-12">
      <div className="flex justify-between items-end mb-16">
        <div>
          <div className="text-[12px] uppercase tracking-[2px] text-muted font-semibold mb-4">Administration</div>
          <h1 className="text-[72px] font-light tracking-[-2px] leading-[1.1]">System Control</h1>
        </div>
        <div className="flex gap-8 text-[12px] uppercase tracking-[1px] font-bold mb-4">
          <button 
            onClick={() => setActiveTab('rooms')}
            className={`transition-all ${activeTab === 'rooms' ? 'text-ink border-b-2 border-ink pb-1' : 'text-muted hover:text-ink'}`}
          >
            Rooms
          </button>
          <button 
            onClick={() => setActiveTab('bookings')}
            className={`transition-all relative ${activeTab === 'bookings' ? 'text-ink border-b-2 border-ink pb-1' : 'text-muted hover:text-ink'}`}
          >
            Bookings
            {pendingBookings.length > 0 && (
              <span className="absolute -top-2 -right-4 w-4 h-4 bg-red-500 text-white text-[8px] rounded-full flex items-center justify-center">
                {pendingBookings.length}
              </span>
            )}
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {activeTab === 'rooms' ? (
          <motion.div
            key="rooms-tab"
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 10 }}
            className="space-y-12"
          >
            <div className="flex justify-between items-center">
              <div className="text-[12px] uppercase tracking-[2px] text-muted font-semibold">Room Management</div>
              <div className="flex gap-4">
                <button
                  onClick={handleSeedData}
                  disabled={isSeeding}
                  className="text-[12px] uppercase tracking-[1px] font-semibold text-muted hover:text-ink transition-colors disabled:opacity-50"
                >
                  {isSeeding ? 'Seeding...' : 'Seed Data'}
                </button>
                <button
                  onClick={() => setIsAdding(true)}
                  className="bg-ink text-white px-6 py-2 rounded-full text-[12px] uppercase tracking-[1px] font-semibold hover:opacity-90 transition-all"
                >
                  Add Room
                </button>
              </div>
            </div>

            {/* Add Form */}
            {isAdding && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white p-8 rounded-[24px] shadow-[0_2px_12px_rgba(0,0,0,0.03)]"
              >
                <div className="text-[12px] uppercase tracking-[1px] text-muted font-semibold mb-6">New Classroom Entry</div>
                <form onSubmit={handleAdd} className="grid grid-cols-1 md:grid-cols-4 gap-8">
                  <div className="space-y-2">
                    <label className="text-[10px] uppercase tracking-[1px] text-muted font-bold">Building</label>
                    <input
                      required
                      placeholder="e.g. Block A"
                      value={formData.building}
                      onChange={e => setFormData({...formData, building: e.target.value})}
                      className="w-full py-2 bg-transparent border-b border-gray-200 focus:outline-none focus:border-ink transition-all text-sm"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] uppercase tracking-[1px] text-muted font-bold">Floor</label>
                    <input
                      required
                      type="number"
                      value={formData.floor}
                      onChange={e => setFormData({...formData, floor: parseInt(e.target.value)})}
                      className="w-full py-2 bg-transparent border-b border-gray-200 focus:outline-none focus:border-ink transition-all text-sm"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] uppercase tracking-[1px] text-muted font-bold">Room Number</label>
                    <input
                      required
                      placeholder="e.g. 101"
                      value={formData.roomNumber}
                      onChange={e => setFormData({...formData, roomNumber: e.target.value})}
                      className="w-full py-2 bg-transparent border-b border-gray-200 focus:outline-none focus:border-ink transition-all text-sm"
                    />
                  </div>
                  <div className="flex gap-4 items-end">
                    <button type="submit" className="flex-1 bg-ink text-white rounded-full py-2 text-[12px] uppercase tracking-[1px] font-semibold">Save</button>
                    <button type="button" onClick={() => setIsAdding(false)} className="p-2 text-muted hover:text-ink transition-colors"><X className="w-5 h-5" /></button>
                  </div>
                </form>
              </motion.div>
            )}

            {/* Table View */}
            <div className="bg-white rounded-[24px] shadow-[0_2px_12px_rgba(0,0,0,0.03)] overflow-hidden">
              <div className="grid grid-cols-[1.5fr_1fr_1fr_1.5fr_0.5fr] p-8 border-b border-gray-50">
                <span className="text-[10px] uppercase tracking-[2px] text-muted font-bold">Building</span>
                <span className="text-[10px] uppercase tracking-[2px] text-muted font-bold">Floor</span>
                <span className="text-[10px] uppercase tracking-[2px] text-muted font-bold">Room</span>
                <span className="text-[10px] uppercase tracking-[2px] text-muted font-bold">Status</span>
                <span className="text-[10px] uppercase tracking-[2px] text-muted font-bold text-right">Action</span>
              </div>
              
              <div className="divide-y divide-gray-50">
                {classrooms.map((room) => (
                  <div key={room.id} className="grid grid-cols-[1.5fr_1fr_1fr_1.5fr_0.5fr] p-8 items-center hover:bg-gray-50 transition-colors group">
                    <span className="text-sm font-medium">{room.building}</span>
                    <span className="text-sm text-muted">{room.floor}</span>
                    <span className="text-sm font-mono tracking-tighter">R{room.roomNumber}</span>
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-2">
                        <div className={`w-1.5 h-1.5 rounded-full ${room.status === 'vacant' ? 'bg-[#2ecc71]' : 'bg-blue-400'}`}></div>
                        <span className="text-[12px] uppercase tracking-[1px] font-semibold">{room.status}</span>
                      </div>
                      <button 
                        onClick={() => handleUpdateStatus(room.id, room.status)}
                        className="text-[10px] uppercase tracking-[1px] font-bold text-muted hover:text-ink transition-colors"
                      >
                        Toggle
                      </button>
                    </div>
                    <div className="text-right">
                      <button 
                        onClick={() => handleDelete(room.id)}
                        className="text-muted hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"
                      >
                        <Trash2 className="w-4 h-4 ml-auto" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {classrooms.length === 0 && !isAdding && (
              <div className="text-center py-12 border-2 border-dashed border-gray-200 rounded-xl">
                <AlertCircle className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                <p className="text-gray-400 text-sm">No classrooms configured. Add your first room to start monitoring.</p>
              </div>
            )}
          </motion.div>
        ) : (
          <motion.div
            key="bookings-tab"
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            className="space-y-12"
          >
            <div className="flex justify-between items-center">
              <div className="text-[12px] uppercase tracking-[2px] text-muted font-semibold">Booking Management</div>
              <button
                onClick={handleClearBookings}
                className="text-[12px] uppercase tracking-[1px] font-semibold text-red-500 hover:text-red-600 transition-colors"
              >
                Clear All Bookings
              </button>
            </div>

            {/* Booking Requests Section */}
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <div className="text-[10px] uppercase tracking-[1px] text-muted font-bold">Pending Requests</div>
                <div className="bg-ink text-white px-3 py-1 rounded-full text-[10px] font-bold">{pendingBookings.length}</div>
              </div>

              {pendingBookings.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {pendingBookings.map((booking) => {
                    const room = classrooms.find(r => r.id === booking.classroomId);
                    return (
                      <motion.div 
                        key={booking.id}
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="bg-white p-6 rounded-[24px] shadow-[0_2px_12px_rgba(0,0,0,0.03)] border border-gray-50"
                      >
                        <div className="flex justify-between items-start mb-4">
                          <div>
                            <div className="text-[10px] uppercase tracking-[1px] text-muted font-bold mb-1">Room {room?.roomNumber || 'Unknown'}</div>
                            <div className="text-lg font-bold tracking-tight">{booking.courseName}</div>
                          </div>
                          <div className="flex gap-2">
                            <button 
                              onClick={() => handleApproveBooking(booking)}
                              className="p-2 bg-[#2ecc71]/10 text-[#2ecc71] rounded-full hover:bg-[#2ecc71] hover:text-white transition-all"
                              title="Approve"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => handleRejectBooking(booking.id)}
                              className="p-2 bg-[#e74c3c]/10 text-[#e74c3c] rounded-full hover:bg-[#e74c3c] hover:text-white transition-all"
                              title="Reject"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div className="flex items-center gap-2 text-[11px] text-muted">
                            <User className="w-3 h-3" />
                            <span>{booking.facultyName}</span>
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-muted">
                            <Clock className="w-3 h-3" />
                            <span>{booking.slot}</span>
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-muted col-span-2">
                            <Database className="w-3 h-3" />
                            <span>{booking.date}</span>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              ) : (
                <div className="bg-gray-50/50 border border-dashed border-gray-200 rounded-[24px] p-12 text-center">
                  <p className="text-muted text-sm">No pending booking requests.</p>
                </div>
              )}
            </div>

            {/* All Bookings List */}
            <div className="space-y-6">
              <div className="text-[10px] uppercase tracking-[1px] text-muted font-bold">Booking History</div>
              <div className="bg-white rounded-[24px] shadow-[0_2px_12px_rgba(0,0,0,0.03)] overflow-hidden">
                <div className="grid grid-cols-[1fr_1.5fr_1fr_1fr_1fr] p-8 border-b border-gray-50">
                  <span className="text-[10px] uppercase tracking-[2px] text-muted font-bold">Room</span>
                  <span className="text-[10px] uppercase tracking-[2px] text-muted font-bold">Course</span>
                  <span className="text-[10px] uppercase tracking-[2px] text-muted font-bold">Faculty</span>
                  <span className="text-[10px] uppercase tracking-[2px] text-muted font-bold">Slot</span>
                  <span className="text-[10px] uppercase tracking-[2px] text-muted font-bold">Status</span>
                </div>
                <div className="divide-y divide-gray-50">
                  {bookings.filter(b => b.status !== 'pending').map((booking) => {
                    const room = classrooms.find(r => r.id === booking.classroomId);
                    return (
                      <div key={booking.id} className="grid grid-cols-[1fr_1.5fr_1fr_1fr_1fr] p-8 items-center hover:bg-gray-50 transition-colors">
                        <span className="text-sm font-mono">R{room?.roomNumber || '??'}</span>
                        <span className="text-sm font-medium">{booking.courseName}</span>
                        <span className="text-sm text-muted">{booking.facultyName}</span>
                        <span className="text-sm text-muted">{booking.slot}</span>
                        <div>
                          <span className={`text-[10px] uppercase tracking-[1px] font-bold px-2 py-1 rounded-full ${
                            booking.status === 'approved' ? 'bg-[#2ecc71]/10 text-[#2ecc71]' : 'bg-[#e74c3c]/10 text-[#e74c3c]'
                          }`}>
                            {booking.status}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                  {bookings.filter(b => b.status !== 'pending').length === 0 && (
                    <div className="p-8 text-center text-muted text-sm italic">No history available.</div>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
