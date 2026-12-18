import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useAccess } from '../../context/AccessContext.jsx';
import { useWorlds } from '../../hooks/useWorlds.js';
import { useShowPro } from '../../hooks/useShowPro.js';
import { useExamMode } from '../../hooks/useExamMode.js';
import { getLastWorld } from '../../utils/world.js';

// The desktop side panel for pages outside the Learn page (e.g. Exam mode). Same look and items as the panel in
// LearnDashboard: Home, Learn, Exam (Science world only), Ranks, Plans / Pro, More, and Continue Learning.

const Icon = ({ d, fill = false, className = '' }) => (
  <svg className={`w-6 h-6 ${className}`} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke={fill ? 'none' : 'currentColor'} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);
const ICONS = {
  home: <Icon d={<><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" /></>} />,
  learn: <Icon d={<><circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="2" /></>} />,
  exam: <Icon d={<><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><path d="M9 15l2 2 4-4" /></>} />,
  ranks: <Icon d={<><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" /><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" /><path d="M4 22h16" /><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" /><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" /><rect x="6" y="4" width="12" height="10" rx="2" /></>} />,
  more: <Icon d={<><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="18" x2="21" y2="18" /></>} />,
};
const ProIcon = ({ active }) => (
  <Icon fill className={active ? 'text-white' : 'text-amber-500'} d={<path d="M5 16L3 5l5.5 5L12 4l3.5 6L21 5l-2 11H5zm14 3c0 .6-.4 1-1 1H6c-.6 0-1-.4-1-1v-1h14v1z" />} />
);

const Item = ({ active, onClick, icon, children }) => (
  <a
    href="#"
    onClick={(e) => { e.preventDefault(); onClick(); }}
    className={`flex items-center gap-3 py-2 px-3.5 rounded-xl text-base font-bold transition-colors ${active ? 'bg-[#2563EB] text-white shadow-md' : 'text-gray-600 hover:bg-blue-50'}`}
  >
    {icon}{children}
  </a>
);

export default function DesktopSideNav() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { user } = useAuth();
  const { access } = useAccess() || {};
  const { gitaLive } = useWorlds();
  const showPro = useShowPro();
  const exam = useExamMode();
  const world = getLastWorld(user);
  const isExam = pathname === '/exam' || pathname.startsWith('/exam/');

  return (
    <nav className="hidden md:flex md:w-60 md:h-screen md:sticky md:top-0 p-4 space-y-1.5 border-r border-blue-200 flex-col justify-start shrink-0 bg-white shadow-lg z-10 overflow-y-auto">
      <div className="mb-3 px-1">
        <img src="https://res.cloudinary.com/imq5966f/image/upload/f_auto,q_auto,w_400,c_limit/v1791543780/img-to-link/bihseec7aigbmau4amnd.png" alt="HoshiYaar Logo" className="h-10 w-auto" />
      </div>
      <Item onClick={() => navigate('/home')} icon={ICONS.home}><span>Home</span></Item>
      <Item onClick={() => navigate(world === 'sst' ? '/sst' : gitaLive ? (world === 'gita' ? '/gita' : '/science') : '/learn')} icon={ICONS.learn}><span>Learn</span></Item>
      {exam.visible && !['gita', 'sst'].includes(world) && <Item active={isExam} onClick={() => navigate('/exam')} icon={ICONS.exam}><span>Exam</span></Item>}
      <Item onClick={() => navigate('/ranks')} icon={ICONS.ranks}><span>Ranks</span></Item>
      {gitaLive
        ? <Item onClick={() => navigate('/plans')} icon={<ProIcon />}><span>Plans</span></Item>
        : showPro && (
          <Item onClick={() => navigate('/subscription')} icon={<ProIcon />}>
            <div className="flex items-center justify-between flex-1">
              <span>Pro</span>
              {access?.hasPass && <span className="text-[9.5px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-yellow-500 text-white">VIP</span>}
            </div>
          </Item>
        )}
      <Item onClick={() => navigate('/more')} icon={ICONS.more}><span>More</span></Item>

      <div className="mt-auto pt-3 border-t border-blue-100">
        <p className="text-xs font-bold text-gray-500 leading-tight mb-2 px-1">
          Welcome back,<br />
          <span className="text-blue-700 font-black text-sm">{user?.name?.split(' ')[0] || user?.username || 'Student'}! 👋</span>
        </p>
        <button
          type="button"
          onClick={() => navigate('/learn')}
          className="w-full py-2.5 px-3 bg-[#FFC107] hover:bg-[#FFD54F] text-gray-900 rounded-xl font-black text-sm shadow-[0_3px_0_0_#F57F17] active:translate-y-0.5 active:shadow-none flex items-center justify-center gap-2 transition-all"
        >
          <span className="w-4 h-4 bg-white rounded-full flex items-center justify-center shadow-sm"><span className="text-[#2563EB] text-[8px] ml-0.5">▶</span></span>
          Continue Learning
        </button>
      </div>
    </nav>
  );
}
