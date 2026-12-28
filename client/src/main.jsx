import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate, Link } from 'react-router-dom';
import './index.css';
import Login from './pages/LoginPage';
import Dashboard from './pages/DashboardPage';
import Instructions from './pages/InstructionsPage';
import Exam from './pages/ExamPage';
import Result from './pages/ResultPage';
import Leaderboard from './pages/LeaderboardPage';

const Page = ({ children }) => localStorage.getItem('token') ? (
  <div className="mx-auto max-w-4xl p-4 space-y-4">
    <nav className="flex gap-4 border-b border-[#999] pb-2"><b className="mr-auto">NQT Arena</b><Link to="/">Mocks</Link><Link to="/leaderboard">Leaderboard</Link>
      <button onClick={() => { localStorage.removeItem('token'); location.assign('/login'); }}>Log out</button></nav>
    {children}
  </div>) : <Navigate to="/login" />;

createRoot(document.getElementById('root')).render(<BrowserRouter><Routes>
  <Route path="/login" element={<Login />} />
  <Route path="/" element={<Page><Dashboard /></Page>} />
  <Route path="/instructions/:mockId" element={<Page><Instructions /></Page>} />
  <Route path="/exam/:id" element={<Exam />} />
  <Route path="/result/:id" element={<Page><Result /></Page>} />
  <Route path="/leaderboard" element={<Page><Leaderboard /></Page>} />
</Routes></BrowserRouter>);
