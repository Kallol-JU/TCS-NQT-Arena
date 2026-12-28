import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate, NavLink } from 'react-router-dom';
import './index.css';
import Login from './pages/LoginPage';
import Dashboard from './pages/DashboardPage';
import Instructions from './pages/InstructionsPage';
import Exam from './pages/ExamPage';
import Result from './pages/ResultPage';
import Leaderboard from './pages/LeaderboardPage';

const navItem = ({ isActive }) =>
  `rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
    isActive
      ? 'bg-blue-50 text-blue-700'
      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
  }`;

const Page = ({ children }) =>
  localStorage.getItem('token') ? (
    <div className="min-h-screen bg-[#f6f8fb]">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-2 px-4 sm:px-6">
          <NavLink to="/" className="mr-auto flex items-center gap-2.5 text-slate-900">
            <span className="grid h-7 w-7 place-items-center rounded-md bg-blue-700 text-xs font-bold tracking-tight text-white">
              NQ
            </span>
            <span className="text-sm font-semibold tracking-tight">NQT Arena</span>
          </NavLink>
          <nav className="flex items-center gap-1">
            <NavLink to="/" end className={navItem}>Mocks</NavLink>
            <NavLink to="/leaderboard" className={navItem}>Leaderboard</NavLink>
          </nav>
          <div className="mx-1 h-5 w-px bg-slate-200" />
          <button
            className="btn btn-sm btn-ghost text-slate-600"
            onClick={() => {
              localStorage.removeItem('token');
              location.assign('/login');
            }}
          >
            Log out
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
    </div>
  ) : (
    <Navigate to="/login" />
  );

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<Page><Dashboard /></Page>} />
      <Route path="/instructions/:mockId" element={<Page><Instructions /></Page>} />
      <Route path="/exam/:id" element={<Exam />} />
      <Route path="/result/:id" element={<Page><Result /></Page>} />
      <Route path="/leaderboard" element={<Page><Leaderboard /></Page>} />
    </Routes>
  </BrowserRouter>,
);
