/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signOut, User, signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, getDoc, setDoc, onSnapshot, collection, query, orderBy, serverTimestamp } from 'firebase/firestore';
import { auth, db } from './lib/firebase';
import { UserProfile, Classroom, Booking } from './types';
import { LogIn, LogOut, LayoutDashboard, Settings, User as UserIcon, Loader2, ShieldCheck, GraduationCap, Briefcase } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Dashboard from './components/Dashboard';
import AdminPanel from './components/AdminPanel';

type LoginMode = 'student' | 'faculty' | 'admin';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'dashboard' | 'admin'>('dashboard');
  const [selectedBuilding, setSelectedBuilding] = useState<string | null>(null);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  
  // Login Form State
  const [loginMode, setLoginMode] = useState<LoginMode>('student');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [isSignUp, setIsSignUp] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        const profileRef = doc(db, 'users', firebaseUser.uid);
        const profileSnap = await getDoc(profileRef);
        
        if (profileSnap.exists()) {
          const existingProfile = profileSnap.data() as UserProfile;
          // Ensure these specific emails always have admin role
          if ((firebaseUser.email === 'nini007.who@gmail.com' || firebaseUser.email === 'admin@sjt.edu') && existingProfile.role !== 'admin') {
            existingProfile.role = 'admin';
            await setDoc(profileRef, existingProfile, { merge: true });
          }
          setProfile(existingProfile);
        } else {
          // This handles the first-time login for custom IDs
          // We extract the role from the email domain we mapped
          let role: 'admin' | 'student' | 'faculty' = 'student';
          if (firebaseUser.email?.endsWith('@faculty.sjt.edu')) role = 'faculty';
          else if (firebaseUser.email === 'nini007.who@gmail.com' || firebaseUser.email === 'admin@sjt.edu') role = 'admin';
          else if (firebaseUser.email?.endsWith('@student.sjt.edu')) role = 'student';

          const newProfile: UserProfile = {
            uid: firebaseUser.uid,
            name: firebaseUser.displayName || identifier || 'User',
            email: firebaseUser.email || '',
            role: role,
          };
          
          if (role === 'student' && identifier) newProfile.studentId = identifier;
          if (role === 'faculty' && identifier) newProfile.employeeId = identifier;

          await setDoc(profileRef, newProfile);
          setProfile(newProfile);
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, [identifier]);

  useEffect(() => {
    if (!user) return;

    const q = query(collection(db, 'classrooms'), orderBy('building'), orderBy('floor'), orderBy('roomNumber'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const rooms = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Classroom));
      setClassrooms(rooms);
    });

    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    if (!user) return;

    const q = query(collection(db, 'bookings'), orderBy('timestamp', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const bks = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Booking));
      setBookings(bks);
    });

    return () => unsubscribe();
  }, [user]);

  const handleCustomLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setIsAuthenticating(true);

    if (password.length < 6) {
      setAuthError('Password must be at least 6 characters.');
      setIsAuthenticating(false);
      return;
    }

    let email = identifier;
    if (loginMode === 'student') {
      email = `${identifier.trim().toUpperCase()}@student.sjt.edu`;
    } else if (loginMode === 'faculty') {
      email = `${identifier.trim().toUpperCase()}@faculty.sjt.edu`;
    } else {
      email = identifier.trim();
    }

    try {
      if (isSignUp) {
        await createUserWithEmailAndPassword(auth, email, password);
      } else {
        try {
          await signInWithEmailAndPassword(auth, email, password);
        } catch (loginErr: any) {
          // Auto-register if user not found during login attempt
          if (loginErr.code === 'auth/user-not-found' || loginErr.code === 'auth/invalid-credential') {
            await createUserWithEmailAndPassword(auth, email, password);
          } else {
            throw loginErr;
          }
        }
      }
    } catch (error: any) {
      console.log('Auth Error Code:', error.code);
      if (error.code === 'auth/wrong-password') {
        setAuthError('Incorrect password for this ID.');
      } else if (error.code === 'auth/email-already-in-use') {
        // If we get here during a login attempt, it means the password was wrong
        setAuthError('Incorrect password for this ID.');
      } else if (error.code === 'auth/weak-password') {
        setAuthError('Password must be at least 6 characters.');
      } else {
        setAuthError(error.message);
      }
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleLogout = () => signOut(auth);

  const handleBookRoom = async (room: Classroom, slot: string, courseName: string) => {
    if (!profile || profile.role !== 'faculty') return;

    const date = new Date().toISOString().split('T')[0];
    const bookingId = `${room.id}_${date}_${slot.replace(/[:\s-]/g, '')}`;
    const bookingRef = doc(db, 'bookings', bookingId);
    
    const bookingSnap = await getDoc(bookingRef);
    if (bookingSnap.exists()) {
      throw new Error('This slot is already booked for this room.');
    }

    const newBooking: Booking = {
      id: bookingId,
      classroomId: room.id,
      facultyId: profile.uid,
      facultyName: profile.name,
      slot: slot,
      date: date,
      courseName: courseName,
      status: 'pending',
      timestamp: serverTimestamp(),
    };

    await setDoc(bookingRef, newBooking);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-bg flex items-center justify-center">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
        >
          <Loader2 className="w-8 h-8 text-muted" />
        </motion.div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-bg flex flex-col items-center justify-center p-4">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full bg-white rounded-[32px] p-10 shadow-[0_4px_30px_rgba(0,0,0,0.05)] text-center"
        >
          <div className="font-bold text-xl tracking-tighter mb-8">SMART CLASSROOM</div>
          
          <div className="flex gap-4 mb-8 bg-gray-50 p-1 rounded-2xl">
            {(['student', 'faculty', 'admin'] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => {
                  setLoginMode(mode);
                  setAuthError('');
                  setIdentifier('');
                }}
                className={`flex-1 py-2 rounded-xl text-[11px] uppercase tracking-[1px] font-bold transition-all ${
                  loginMode === mode ? 'bg-white shadow-sm text-ink' : 'text-muted hover:text-ink'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <form onSubmit={handleCustomLogin} className="space-y-6 text-left">
            <div className="space-y-2">
              <label className="text-[10px] uppercase tracking-[1px] text-muted font-bold">
                {loginMode === 'student' ? 'Register Number' : loginMode === 'faculty' ? 'Employee ID' : 'Email Address'}
              </label>
              <input
                required
                type={loginMode === 'admin' ? 'email' : 'text'}
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder={loginMode === 'student' ? 'e.g. 21BCE1234' : loginMode === 'faculty' ? 'e.g. EMP9001' : 'admin@sjt.edu'}
                className="w-full py-3 bg-transparent border-b border-gray-200 focus:outline-none focus:border-ink transition-all text-sm"
              />
            </div>

            <div className="space-y-2">
              <label className="text-[10px] uppercase tracking-[1px] text-muted font-bold">Password</label>
              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full py-3 bg-transparent border-b border-gray-200 focus:outline-none focus:border-ink transition-all text-sm"
              />
            </div>

            {authError && (
              <p className="text-red-500 text-[11px] font-medium">{authError}</p>
            )}

            <button
              disabled={isAuthenticating}
              type="submit"
              className="w-full bg-ink text-white font-bold py-4 rounded-2xl text-[12px] uppercase tracking-[2px] transition-all hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {isAuthenticating ? <Loader2 className="w-4 h-4 animate-spin" /> : (isSignUp ? 'Create Account' : 'Login')}
            </button>
          </form>

          <div className="mt-6 text-center">
            <button 
              onClick={() => {
                setIsSignUp(!isSignUp);
                setAuthError('');
              }}
              className="text-[11px] font-bold text-muted hover:text-ink transition-colors uppercase tracking-[1px]"
            >
              {isSignUp ? 'Already have an account? Login' : "Don't have an account? Sign Up"}
            </button>
          </div>

          <div className="mt-10 pt-8 border-t border-gray-100">
            <div className="text-[10px] uppercase tracking-[1px] text-muted font-bold mb-4">Quick Access (Demo)</div>
            <div className="space-y-3 text-left">
              <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100">
                <div className="text-[9px] uppercase tracking-[1px] text-muted font-bold mb-3">Students</div>
                <div className="grid grid-cols-1 gap-2">
                  {[
                    { id: '23BCT0019', pass: 'Batman.dean77' },
                    { id: '23BCT0020', pass: 'Batman.dean77' },
                    { id: '23BCT0049', pass: 'Sejal77' },
                    { id: '23BAI0019', pass: 'Dina33' }
                  ].map(demo => (
                    <div key={demo.id} className="flex gap-2">
                      <button
                        onClick={() => {
                          setLoginMode('student');
                          setIdentifier(demo.id);
                          setPassword(demo.pass);
                          setTimeout(() => {
                            const form = document.querySelector('form');
                            form?.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
                          }, 10);
                        }}
                        className="flex-1 flex justify-between items-center p-3 bg-white rounded-xl border border-gray-100 hover:border-ink transition-all group"
                      >
                        <span className="text-[11px] font-mono font-bold">{demo.id}</span>
                        <span className="text-[10px] text-muted group-hover:text-ink transition-colors">Login →</span>
                      </button>
                      {authError && identifier === demo.id && (
                        <button
                          onClick={() => {
                            setIdentifier(demo.id + '_new');
                            setPassword(demo.pass);
                            setAuthError('');
                            setTimeout(() => {
                              const form = document.querySelector('form');
                              form?.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
                            }, 10);
                          }}
                          className="px-3 bg-red-50 text-red-600 rounded-xl text-[9px] font-bold uppercase tracking-[1px] hover:bg-red-100 transition-colors"
                          title="If password was changed, this creates a fresh demo account"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              
              <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100">
                <div className="text-[9px] uppercase tracking-[1px] text-muted font-bold mb-3">Faculty</div>
                <div className="grid grid-cols-1 gap-2">
                  {[
                    { id: 'EMP0192', pass: '123456' },
                    { id: 'EMP0018', pass: '135791' },
                    { id: 'EMP0872', pass: '246810' }
                  ].map(demo => (
                    <div key={demo.id} className="flex gap-2">
                      <button
                        onClick={() => {
                          setLoginMode('faculty');
                          setIdentifier(demo.id);
                          setPassword(demo.pass);
                          setTimeout(() => {
                            const form = document.querySelector('form');
                            form?.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
                          }, 10);
                        }}
                        className="flex-1 flex justify-between items-center p-3 bg-white rounded-xl border border-gray-100 hover:border-ink transition-all group"
                      >
                        <span className="text-[11px] font-mono font-bold">{demo.id}</span>
                        <span className="text-[10px] text-muted group-hover:text-ink transition-colors">Login →</span>
                      </button>
                      {authError && identifier === demo.id && (
                        <button
                          onClick={() => {
                            setIdentifier(demo.id + '_new');
                            setPassword(demo.pass);
                            setAuthError('');
                            setTimeout(() => {
                              const form = document.querySelector('form');
                              form?.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
                            }, 10);
                          }}
                          className="px-3 bg-red-50 text-red-600 rounded-xl text-[9px] font-bold uppercase tracking-[1px] hover:bg-red-100 transition-colors"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg text-ink font-sans">
      <div className="max-w-[1024px] mx-auto px-10 py-15 min-h-screen flex flex-col">
        {/* Navigation */}
        <nav className="flex justify-between items-center mb-20">
          <div 
            className="font-bold text-xl tracking-tighter cursor-pointer"
            onClick={() => {
              setView('dashboard');
              setSelectedBuilding(null);
            }}
          >
            SMART CLASSROOM
          </div>
          <div className="flex gap-8 text-sm font-medium text-muted">
            {selectedBuilding && (
              <button
                onClick={() => setView('dashboard')}
                className={`transition-colors ${view === 'dashboard' ? 'text-ink' : 'hover:text-ink'}`}
              >
                Dashboard
              </button>
            )}
            {profile?.role === 'admin' && (
              <button
                onClick={() => setView('admin')}
                className={`transition-colors ${view === 'admin' ? 'text-ink' : 'hover:text-ink'}`}
              >
                Admin
              </button>
            )}
          </div>
          <div className="flex items-center gap-8">
            <div className="text-[12px] uppercase tracking-[2px] text-muted font-semibold hidden md:block">
              {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }).toUpperCase()}
            </div>
            <button 
              onClick={handleLogout}
              className="text-sm font-medium text-muted hover:text-ink transition-colors"
            >
              Sign Out
            </button>
          </div>
        </nav>

        <main className="flex-1">
          <AnimatePresence mode="wait">
            {!selectedBuilding ? (
              <motion.div
                key="building-select"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="flex flex-col items-center justify-center py-20"
              >
                <h2 className="text-4xl font-bold tracking-tighter mb-12">Buildings</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-8">
                  <button
                    onClick={() => setSelectedBuilding('SJT')}
                    className="w-48 h-48 bg-ink text-white rounded-[32px] flex items-center justify-center text-4xl font-bold tracking-tighter hover:scale-105 transition-transform shadow-xl"
                  >
                    SJT
                  </button>
                  {/* Future buildings can be added here */}
                </div>
              </motion.div>
            ) : view === 'dashboard' ? (
              <motion.div
                key="dashboard"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
              >
                <Dashboard 
                  classrooms={classrooms.filter(r => r.building === selectedBuilding)} 
                  profile={profile}
                  onBookRoom={handleBookRoom}
                />
              </motion.div>
            ) : (
              <motion.div
                key="admin"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
              >
                <AdminPanel 
                  classrooms={classrooms} 
                  bookings={bookings}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        <footer className="mt-20 pt-6 border-t border-gray-200 flex justify-between items-center text-[12px] text-[#bbb]">
          <div>&copy; {new Date().getFullYear()} Smart Classroom System</div>
          <div className="flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 bg-[#2ecc71] rounded-full"></div>
            System Operational
          </div>
        </footer>
      </div>
    </div>
  );
}
