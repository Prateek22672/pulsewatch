import { Link, Route, Routes } from 'react-router-dom';
import Dashboard from './pages/Dashboard.jsx';
import MonitorDetail from './pages/MonitorDetail.jsx';

export default function App() {
  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand">PulseWatch</Link>
        <span className="muted">API uptime and latency monitor</span>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/monitors/:id" element={<MonitorDetail />} />
          <Route path="*" element={<p>Page not found. <Link to="/">Back to dashboard</Link></p>} />
        </Routes>
      </main>
    </>
  );
}
