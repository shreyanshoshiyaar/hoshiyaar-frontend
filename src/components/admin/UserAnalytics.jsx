import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar
} from 'recharts';
import authService from '../../services/authService';
import paymentService from '../../services/paymentService.js';
import UserPaymentsPanel from './UserPaymentsPanel.jsx';

// Custom color palette for modern premium look
const CHART_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#3b82f6'];

// Helper to format active minutes
const formatDuration = (mins) => {
  if (mins === 0) return '0 mins';
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
};

// Helper for human-readable dates
// "10:30 pm · Today" / "9:15 pm · Yesterday" / "8:05 pm · 28 Dec", in India time
const IST = 'Asia/Kolkata';
const istDay = (d) => d.toLocaleDateString('en-CA', { timeZone: IST });
export const formatClockTime = (dateVal) => {
  if (!dateVal) return null;
  const d = new Date(dateVal);
  if (isNaN(d)) return null;
  const time = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: IST }).replace(/\s?(am|pm)$/i, (m) => ' ' + m.trim().toLowerCase());
  const today = istDay(new Date()), yest = istDay(new Date(Date.now() - 864e5)), day = istDay(d);
  const when = day === today ? 'Today' : day === yest ? 'Yesterday'
    : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: IST, ...(d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) });
  return { time, when };
};

const formatRelativeDate = (dateVal) => {
  if (!dateVal) return 'Never';
  const date = new Date(dateVal);
  const now = new Date();
  const diffMs = now - date;

  if (diffMs < 0 || isNaN(diffMs)) {
    return date.toLocaleDateString();
  }

  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;

  const diffHrs = Math.floor(diffMins / 60);
  if (diffHrs < 24) return `${diffHrs}h ago`;

  const diffDays = Math.floor(diffHrs / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;

  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

const UserProgressDetails = ({ chaptersProgress, whatsappNudges = {} }) => {
  const whatsappLogsBlock = (
    <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-4 shadow-inner mb-4">
      <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
        <span>💬 Automated WhatsApp Communication Logs</span>
      </h4>
      <div className="flex flex-wrap gap-3">
        <div className={`text-xs px-3 py-1.5 rounded-lg border ${whatsappNudges.noModule30mSent ? 'bg-green-50 text-green-700 border-green-200 font-bold' : 'bg-slate-50 text-slate-400 border-slate-200'}`}>
          0-Min Nudge: {whatsappNudges.noModule30mSent ? '✅ Sent' : 'Pending'}
        </div>
      </div>
    </div>
  );

  if (!chaptersProgress || chaptersProgress.length === 0) {
    return (
      <div className="space-y-4">
        <div className="text-sm text-gray-500 italic p-4 bg-gray-50 rounded-lg">
          No lesson progress or quiz activity has been logged yet for this student.
        </div>
        {whatsappLogsBlock}
      </div>
    );
  }


  return (
    <div>
      {whatsappLogsBlock}
      <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-4 shadow-inner">
        <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
          <span>📖 Detailed Learning & Performance Logs</span>
        </h4>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {chaptersProgress.map((ch, idx) => {
          const statsArray = ch.stats ? (ch.stats instanceof Map ? Array.from(ch.stats.entries()) : Object.entries(ch.stats)) : [];
          // Lesson names from the server (moduleTitles); a lesson since deleted keeps its id
          const nameOf = (id) => ch.moduleTitles?.[id] || id;
          const statName = (key) => { const m = String(key).match(/^Module ([0-9a-fA-F]{24})/); return m ? nameOf(m[1]) : key; };
          return (
            <div key={idx} className="bg-white rounded-xl border border-slate-100 p-4 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-start border-b border-slate-100 pb-2 mb-3">
                  <div>
                    <span className={`text-[10px] font-bold uppercase tracking-wider ${ch.world === 'gita' ? 'text-orange-600' : 'text-indigo-600'}`}>
                      {ch.subject || 'Science'}
                    </span>
                    <h5 className="text-sm font-extrabold text-slate-800">{ch.chapterTitle || `Chapter ${ch.chapter}`}</h5>
                  </div>
                  <div className="flex gap-1">
                    {ch.conceptCompleted && (
                      <span className="bg-green-50 text-green-700 border border-green-200 text-[10px] px-2 py-0.5 rounded-full font-bold">
                        Concept Done
                      </span>
                    )}
                    {ch.quizCompleted && (
                      <span className="bg-blue-50 text-blue-700 border border-blue-200 text-[10px] px-2 py-0.5 rounded-full font-bold">
                        Quiz Done
                      </span>
                    )}
                  </div>
                </div>

                {ch.completedModules && ch.completedModules.length > 0 && (
                  <div className="mb-3">
                    <span className="text-[9px] font-extrabold text-slate-400 tracking-wider block mb-1">
                      COMPLETED MODULES
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {ch.completedModules.map((modId, mIdx) => (
                        <span
                          key={mIdx}
                          className="bg-slate-100 text-slate-600 text-[10px] px-2 py-0.5 rounded-md font-medium border border-slate-200"
                        >
                          {nameOf(modId)}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {statsArray.length > 0 ? (
                  <div className="space-y-2 mt-2">
                    <span className="text-[9px] font-extrabold text-slate-400 tracking-wider block">
                      LESSON SCORES & ACCURACY
                    </span>
                    {statsArray.map(([lessonTitle, stat]) => {
                      const total = stat.correct + stat.wrong;
                      const acc = total > 0 ? Math.round((stat.correct / total) * 100) : 0;
                      return (
                        <div
                          key={lessonTitle}
                          className="text-xs bg-slate-50 p-2.5 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between border border-slate-100 gap-2"
                        >
                          <div className="font-semibold text-slate-700 truncate max-w-[200px]" title={lessonTitle}>
                            {statName(lessonTitle)}
                          </div>
                          <div className="flex items-center gap-3 self-end sm:self-auto font-mono text-[10px]">
                            <span className="text-slate-500">
                              Best: <strong className="text-indigo-600">{stat.bestScore}</strong>
                            </span>
                            <span className="flex items-center gap-1 font-bold">
                              <span className="text-green-600">✓{stat.correct}</span>
                              <span className="text-red-500">✗{stat.wrong}</span>
                            </span>
                            <span
                              className={`font-bold px-1.5 py-0.5 rounded-md text-[9px] ${
                                acc >= 80
                                  ? 'bg-green-100 text-green-800'
                                  : acc >= 50
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-red-100 text-red-800'
                              }`}
                            >
                              {acc}%
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-[11px] text-slate-400 italic mt-2">
                    No individual lesson performance logs.
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      
      </div>
    </div>
  );
};

const UserAnalytics = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [stats, setStats] = useState({});
  const [chartsData, setChartsData] = useState({
    gradeDistribution: [],
    schoolDistribution: [],
    activeTimeline: []
  });
  const [users, setUsers] = useState([]);
  const [expandedDay, setExpandedDay] = useState(null);

  // Edit School Modal state
  const [editingSchoolUser, setEditingSchoolUser] = useState(null);
  const [newSchoolName, setNewSchoolName] = useState('');
  const [schoolSuggestions, setSchoolSuggestions] = useState([]);
  const [updatingSchool, setUpdatingSchool] = useState(false);
  const [schoolUpdateError, setSchoolUpdateError] = useState('');

  // Edit Username Modal state
  const [editingUsernameUser, setEditingUsernameUser] = useState(null);
  const [newUsername, setNewUsername] = useState('');
  const [updatingUsername, setUpdatingUsername] = useState(false);
  const [usernameUpdateError, setUsernameUpdateError] = useState('');
  // Search & Filter state
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('all'); // all, registered, guest
  const [filterRole, setFilterRole] = useState('all'); // all, student, teacher
  const [filterGrade, setFilterGrade] = useState('all');
  const [filterSchool, setFilterSchool] = useState('all');
  const [filterAccuracy, setFilterAccuracy] = useState('all'); // all, high, med, low
  const [filterPlatform, setFilterPlatform] = useState('all'); // all, web, app

  // Role update feedback and loading state
  const [updatingRoleUserId, setUpdatingRoleUserId] = useState(null);
  const [roleUpdateNotification, setRoleUpdateNotification] = useState(null);

  // Export period state (all, today, yesterday, 7d, 30d, 90d, custom)
  const [exportPeriod, setExportPeriod] = useState('all');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');

  const [appliedFilters, setAppliedFilters] = useState({
    search: '',
    type: 'all',
    role: 'all',
    grade: 'all',
    school: 'all',
    accuracy: 'all',
    platform: 'all'
  });

  const applyFilters = () => {
    setAppliedFilters({
      search,
      type: filterType,
      role: filterRole,
      grade: filterGrade,
      school: filterSchool,
      accuracy: filterAccuracy,
      platform: filterPlatform
    });
    setCurrentPage(1);
  };

  // Expanded user detail rows map
  const [expandedUsers, setExpandedUsers] = useState({});
  // userId -> { passExpiresAt, passSource } for everyone with an active pass
  const [proUsers, setProUsers] = useState({});
  useEffect(() => {
    paymentService.getProUsers()
      .then((d) => setProUsers(d?.users || {}))
      .catch(() => {});
  }, []);

  // Sorting state
  const [sortField, setSortField] = useState('lastActive');
  const [sortDirection, setSortDirection] = useState('desc');

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // The table is paged, searched, filtered and sorted on the server: only the page on screen is loaded
  const [totalMatched, setTotalMatched] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [filterOptions, setFilterOptions] = useState({ schools: [], grades: [] });
  const [tableLoading, setTableLoading] = useState(false);
  const [builtAt, setBuiltAt] = useState('');
  const firstLoadRef = useRef(true);
  const queryParams = () => ({
    page: currentPage,
    pageSize: itemsPerPage,
    search: appliedFilters.search.trim(),
    type: appliedFilters.type,
    role: appliedFilters.role,
    grade: appliedFilters.grade,
    school: appliedFilters.school,
    accuracy: appliedFilters.accuracy,
    platform: appliedFilters.platform,
    sort: sortField,
    dir: sortDirection,
  });

  useEffect(() => {
    fetchAnalyticsData();
  }, [currentPage, appliedFilters, sortField, sortDirection]); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchAnalyticsData = async (forceRefresh = false) => {
    try {
      // The whole screen waits only the first time; after that just the table shows it is loading
      if (firstLoadRef.current) setLoading(true); else setTableLoading(true);
      setError('');
      const params = { ...queryParams(), ...(forceRefresh ? { refresh: 'true' } : {}) };
      const response = await authService.getUsersAnalytics({ params });
      if (response.data && response.data.success) {
        setStats(response.data.stats || {});
        setChartsData(response.data.chartsData || {});
        setUsers(response.data.users || []);
        setTotalMatched(response.data.total ?? (response.data.users || []).length);
        setTotalPages(response.data.pages || 1);
        if (response.data.page && response.data.page !== currentPage) setCurrentPage(response.data.page);
        setFilterOptions(response.data.options || { schools: [], grades: [] });
        setBuiltAt(response.data.builtAt || '');
        firstLoadRef.current = false;
      } else {
        setError('Failed to load tracking data');
      }
    } catch (err) {
      console.error('[UserAnalytics] fetch error:', err);
      if (err.code === 'ECONNABORTED' || err.message?.includes('timeout')) {
        setError('Connection timed out while loading user metrics. Please retry.');
      } else if (err.response?.status === 401 || err.response?.status === 403) {
        setError(err.response?.data?.message || 'Unauthorized: Please verify you are logged in with an admin account.');
      } else {
        setError(err.response?.data?.message || err.message || 'Server connection error. Please verify backend connectivity.');
      }
    } finally {
      setLoading(false);
      setTableLoading(false);
    }
  };
  const skipSchoolFetchRef = useRef(false);

  const openSchoolEditModal = (user) => {
    setEditingSchoolUser(user);
    setNewSchoolName(user.school && user.school !== 'Self Study / Individual' ? user.school : '');
    setSchoolSuggestions([]);
    setSchoolUpdateError('');
  };

  // Fetch school suggestions for autocomplete
  useEffect(() => {
    const fetchSuggestions = async () => {
      if (!editingSchoolUser || newSchoolName.trim().length < 2) {
        setSchoolSuggestions([]);
        return;
      }
      if (skipSchoolFetchRef.current) {
        skipSchoolFetchRef.current = false;
        return;
      }

      try {
        const response = await authService.getOlaSchoolSuggestions(newSchoolName);
        const predictions = response?.data?.predictions || [];
        const suggestions = predictions.map(p => p.description);
        setSchoolSuggestions(suggestions);
      } catch (error) {
        console.error('Failed to fetch school suggestions:', error);
      }
    };

    const timer = setTimeout(fetchSuggestions, 300);
    return () => clearTimeout(timer);
  }, [newSchoolName, editingSchoolUser]);

  const closeSchoolEditModal = () => {
    setEditingSchoolUser(null);
    setNewSchoolName('');
    setSchoolSuggestions([]);
    setSchoolUpdateError('');
  };

  const handleSchoolUpdate = async () => {
    if (!editingSchoolUser) return;
    
    try {
      setUpdatingSchool(true);
      setSchoolUpdateError('');
      const response = await authService.updateUserSchool(editingSchoolUser._id, newSchoolName);
      
      if (response.data && response.data.success) {
        // Update local users state
        setUsers(prevUsers => prevUsers.map(u => {
          if (u._id === editingSchoolUser._id) {
            return { ...u, school: response.data.user.school };
          }
          return u;
        }));
        closeSchoolEditModal();
      } else {
        setSchoolUpdateError('Failed to update school');
      }
    } catch (err) {
      console.error('Error updating school:', err);
      setSchoolUpdateError(err.response?.data?.message || 'Server connection error');
    } finally {
      setUpdatingSchool(false);
    }
  };

  const openUsernameEditModal = (user) => {
    setEditingUsernameUser(user);
    setNewUsername(user.username || '');
    setUsernameUpdateError('');
  };

  const closeUsernameEditModal = () => {
    setEditingUsernameUser(null);
    setNewUsername('');
    setUsernameUpdateError('');
  };

  const handleUsernameUpdate = async () => {
    if (!editingUsernameUser || !newUsername.trim()) return;
    
    try {
      setUpdatingUsername(true);
      setUsernameUpdateError('');
      // updateOnboarding route expects userId and whatever fields we want to update
      const response = await authService.updateOnboarding({ userId: editingUsernameUser._id, username: newUsername.trim() });
      
      // Update local users state
      setUsers(prevUsers => prevUsers.map(u => {
        if (u._id === editingUsernameUser._id) {
          return { ...u, username: newUsername.trim() };
        }
        return u;
      }));
      closeUsernameEditModal();
    } catch (err) {
      console.error('Error updating username:', err);
      setUsernameUpdateError(err.response?.data?.message || 'Server connection error');
    } finally {
      setUpdatingUsername(false);
    }
  };

  const handleRoleChange = async (targetUser, newRole) => {
    if (!targetUser || (targetUser.role || 'user') === newRole) return;
    const confirmMessage = newRole === 'teacher'
      ? `Assign TEACHER role to "${targetUser.username || targetUser.name || 'this user'}"? They will get teacher access to create classrooms and manage homework.`
      : `Revert "${targetUser.username || targetUser.name || 'this user'}" back to STUDENT role?`;

    if (!window.confirm(confirmMessage)) return;

    try {
      setUpdatingRoleUserId(targetUser._id);
      const res = await authService.updateUserRole(targetUser._id, newRole);
      if (res?.data?.success) {
        setUsers(prev => prev.map(u => u._id === targetUser._id ? { ...u, role: newRole } : u));
        setRoleUpdateNotification({
          type: 'success',
          message: `User ${targetUser.username || targetUser.name || ''} successfully assigned as ${newRole === 'teacher' ? '🧑‍🏫 Teacher' : '🎓 Student'}!`
        });
        setTimeout(() => setRoleUpdateNotification(null), 4500);
      }
    } catch (err) {
      console.error('Failed to update user role:', err);
      setRoleUpdateNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to update user role'
      });
      setTimeout(() => setRoleUpdateNotification(null), 4500);
    } finally {
      setUpdatingRoleUserId(null);
    }
  };

  // userId -> { chaptersProgress, whatsappNudges } (or { loading } / { error }), fetched when a row is opened
  const [progressById, setProgressById] = useState({});
  const handleToggleRow = (userId) => {
    const opening = !expandedUsers[userId];
    setExpandedUsers(prev => ({
      ...prev,
      [userId]: !prev[userId]
    }));
    if (opening && !progressById[userId]?.chaptersProgress) {
      setProgressById((p) => ({ ...p, [userId]: { loading: true } }));
      authService.getUserProgressDetail(userId)
        .then((r) => setProgressById((p) => ({ ...p, [userId]: { chaptersProgress: r.data?.chaptersProgress || [], whatsappNudges: r.data?.whatsappNudges || {} } })))
        .catch(() => setProgressById((p) => ({ ...p, [userId]: { error: true } })));
    }
  };

  const handleSort = (field) => {
    if (sortField === field) {
      setSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
    setCurrentPage(1);
  };

  // Filter choices (every school and class in the data), from the server
  const schoolOptions = filterOptions.schools || [];
  const gradeOptions = filterOptions.grades || [];
  // The page on screen (already searched, filtered, sorted and paged by the server)
  const paginatedUsers = users;

  // Every student matching the current search and filters, as CSV (built on the server)
  const downloadCSV = async () => {
    try {
      const { page, pageSize, ...filters } = queryParams();
      const res = await authService.getUsersAnalytics({ params: { ...filters, format: 'csv' }, responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data], { type: 'text/csv;charset=utf-8;' }));
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `hoshiyaar_users_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error('Failed to download the filtered CSV', err);
    }
  };

  const downloadTimelineCSV = () => {
    if (!chartsData.activeTimeline || !chartsData.activeTimeline.length) return;
    
    const headers = ['Date', 'New Signups', 'Active Users'];
    // Output backwards (most recent first) for CSV
    const sortedData = [...chartsData.activeTimeline].sort((a,b) => new Date(b.date) - new Date(a.date));
    
    const rows = sortedData.map(d => [
      d.date,
      d.signups || 0,
      d.activeUsers || 0
    ]);
    
    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `hoshiyaar_engagement_timeline_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const [downloadingUsers, setDownloadingUsers] = useState(false);

  const handleDownloadUsersCSV = async () => {
    try {
      setDownloadingUsers(true);
      const params = { period: exportPeriod };
      if (exportPeriod === 'custom') {
        if (customStartDate) params.startDate = customStartDate;
        if (customEndDate) params.endDate = customEndDate;
      }
      const res = await authService.downloadUsersCSV({ params });
      const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      const periodLabel = exportPeriod === 'all' ? 'all_time' : exportPeriod;
      link.setAttribute('download', `hoshiyaar_users_${periodLabel}_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error('Failed to download users CSV from backend', err);
      // Fallback: the filtered list as CSV from the server
      downloadCSV();
    } finally {
      setDownloadingUsers(false);
    }
  };

  const [downloadingSessions, setDownloadingSessions] = useState(false);

  const handleDownloadSessionsCSV = async () => {
    try {
      setDownloadingSessions(true);
      const params = { period: exportPeriod };
      if (exportPeriod === 'custom') {
        if (customStartDate) params.startDate = customStartDate;
        if (customEndDate) params.endDate = customEndDate;
      }
      const res = await authService.downloadSessionsCSV({ params });
      const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      const periodLabel = exportPeriod === 'all' ? 'all_time' : exportPeriod;
      link.setAttribute('download', `hoshiyaar_sessions_${periodLabel}_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error('Failed to download sessions CSV', err);
      alert('Failed to download sessions CSV. Please try again.');
    } finally {
      setDownloadingSessions(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-600 mb-4"></div>
        <p className="text-sm font-bold text-gray-500">Loading student analytics & usage metrics...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fadeIn">
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-800 rounded-xl font-medium text-sm">
          ⚠️ {error}
        </div>
      )}

      {/* 1. Aggregated Cards Metric Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
        {/* Total Users */}
        <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between">
          <div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-1">Total Users</span>
            <span className="text-3xl font-black text-slate-800">{stats.totalUsers || 0}</span>
          </div>
          <div className="text-[11px] text-slate-400 font-semibold mt-3 pt-2 border-t border-slate-50 flex justify-between">
            <span>👤 Active Accounts</span>
          </div>
        </div>

        {/* Guests vs Registered */}
        <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between">
          <div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-1">Registered Users</span>
            <span className="text-3xl font-black text-indigo-600">{stats.registeredCount || 0}</span>
          </div>
          <div className="text-[11px] text-slate-400 font-semibold mt-3 pt-2 border-t border-slate-50 flex justify-between">
            <span>Guests: {stats.guestsCount || 0}</span>
          </div>
        </div>

        {/* Avg Points */}
        <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between">
          <div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-1">Avg Points</span>
            <span className="text-3xl font-black text-amber-500">{stats.avgPoints || 0}</span>
          </div>
          <div className="text-[11px] text-slate-400 font-semibold mt-3 pt-2 border-t border-slate-50 flex justify-between">
            <span>⭐ Engagement Score</span>
          </div>
        </div>

        {/* Clustered Avg Time */}
        <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between">
          <div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-1">Avg Use Time</span>
            <span className="text-3xl font-black text-emerald-500">{formatDuration(stats.avgUseTime || 0)}</span>
          </div>
          <div className="text-[11px] text-slate-400 font-semibold mt-3 pt-2 border-t border-slate-50 flex justify-between">
            <span>⏱️ Active Session Total</span>
          </div>
        </div>

        {/* Avg Accuracy */}
        <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between">
          <div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-1">Avg Accuracy</span>
            <span className={`text-3xl font-black ${stats.avgAccuracy >= 75 ? 'text-green-500' : stats.avgAccuracy >= 50 ? 'text-amber-500' : 'text-red-500'}`}>
              {stats.avgAccuracy || 0}%
            </span>
          </div>
          <div className="text-[11px] text-slate-400 font-semibold mt-3 pt-2 border-t border-slate-50 flex justify-between">
            <span>🎯 Quiz Answer Rate</span>
          </div>
        </div>

        {/* Onboarding Rate */}
        <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between">
          <div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-1">Onboard Rate</span>
            <span className="text-3xl font-black text-purple-500">{stats.onboardingRate || 0}%</span>
          </div>
          <div className="text-[11px] text-slate-400 font-semibold mt-3 pt-2 border-t border-slate-50 flex justify-between">
            <span>🚀 Profile Complete</span>
          </div>
        </div>
      </div>

      {/* Insight cards: what students actually do (worked out on the server, refreshed with the rest) */}
      {(() => {
        const ins = stats.insights || {};
        const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
        const Card = ({ label, value, valueClass, pill, pillClass, foot }) => (
          <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between">
            <div>
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-1">{label}</span>
              <div className="flex items-baseline gap-2 flex-wrap">
                <span className={`text-3xl font-black ${valueClass}`}>{value}</span>
                {pill && <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${pillClass}`}>{pill}</span>}
              </div>
            </div>
            <div className="text-[11px] text-slate-400 font-semibold mt-3 pt-2 border-t border-slate-50">{foot}</div>
          </div>
        );
        const t = ins.today || {}, n = ins.newWeek || {}, l = ins.leads || {}, g = ins.gita || {}, e = ins.exam || {}, s = ins.sst || {};
        const sTr = s.trials || {}, sPa = s.pass || {};
        const sClasses = Object.entries(s.byClass || {}).sort((a, b) => String(a[0]).localeCompare(String(b[0]), undefined, { numeric: true })).map(([c, k]) => `Class ${c}: ${k}`).join(' · ');
        const er = e.reports || {};
        return (
          <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mt-2 mb-4">
            <Card
              label="Played today"
              value={`${t.played ?? 0} / ${t.opened ?? 0}`}
              valueClass="text-indigo-600"
              pill={`${pct(t.played, t.opened)}% of today's active`}
              pillClass="bg-indigo-50 text-indigo-700"
              foot="Started or played a lesson today · the rest only opened the app"
            />
            <Card
              label="New students (7 days)"
              value={n.signups ?? 0}
              valueClass="text-blue-600"
              pill={`${pct(n.startedLesson, n.signups)}% started a lesson`}
              pillClass={pct(n.startedLesson, n.signups) >= 60 ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'}
              foot={`${n.startedLesson ?? 0} of them played at least one lesson`}
            />
            <Card
              label="Gita players (7 days)"
              value={g.week ?? 0}
              valueClass="text-orange-600"
              pill={`${g.today ?? 0} today`}
              pillClass="bg-orange-50 text-orange-700"
              foot={`Played a Gita lesson · ${g.allTime ?? 0} all time`}
            />
            <Card
              label="Hot leads"
              value={l.count ?? 0}
              valueClass="text-rose-600"
              pill={`of ${l.endedRecently ?? 0} trials ended in 14 days`}
              pillClass="bg-rose-50 text-rose-700"
              foot="Trial over, no Pro, but opened the app again after it ended: offer them ₹99 now"
            />
          </div>

          {/* SST world */}
          <div className="flex items-center gap-2 mt-1 mb-2">
            <span className="text-sm font-black text-slate-700">🗺️ Social Science (SST)</span>
            <span className="text-[11px] font-semibold text-slate-400">last 7 days · students only</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-4" data-sst-insights>
            <Card
              label="SST players (7 days)"
              value={s.week ?? 0}
              valueClass="text-cyan-700"
              pill={`${s.today ?? 0} today`}
              pillClass="bg-cyan-50 text-cyan-800"
              foot={`Played an SST lesson · ${s.allTime ?? 0} all time${sClasses ? ` · ${sClasses}` : ''}`}
            />
            <Card
              label="SST trials started (7 days)"
              value={sTr.week ?? 0}
              valueClass="text-sky-600"
              pill={`${sTr.usedAll ?? 0} used all ${sTr.lessonCap ?? 10} lessons`}
              pillClass="bg-sky-50 text-sky-700"
              foot={`${sTr.total ?? 0} trials all time · ${sTr.endedNoPass ?? 0} ended without buying the SST Pass`}
            />
            <Card
              label="SST Pass sold"
              value={sPa.paid ?? 0}
              valueClass="text-emerald-600"
              pill={`${sPa.week ?? 0} in 7 days`}
              pillClass="bg-emerald-50 text-emerald-700"
              foot={`Paid on Play or the website · ${sPa.active ?? 0} active now · ${sPa.admin ?? 0} given by admin`}
            />
            <Card
              label="Most played SST chapter (7 days)"
              value={s.topChapter ? s.topChapter.count : 0}
              valueClass="text-indigo-600"
              pill={`of ${s.opensWeek ?? 0} lesson opens`}
              pillClass="bg-indigo-50 text-indigo-700"
              foot={s.topChapter ? `Class ${s.topChapter.className} · ${s.topChapter.title}` : 'No SST lessons played this week'}
            />
          </div>

          {/* Exam mode */}
          <div className="flex items-center gap-2 mt-1 mb-2">
            <span className="text-sm font-black text-slate-700">📝 Exam mode</span>
            <span className="text-[11px] font-semibold text-slate-400">last 7 days · only submitted exams count</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-4" data-exam-insights>
            <Card
              label="Exams taken (7 days)"
              value={e.week ?? 0}
              valueClass="text-teal-600"
              pill={`${e.today ?? 0} today`}
              pillClass="bg-teal-50 text-teal-700"
              foot={`by ${e.students ?? 0} ${e.students === 1 ? 'student' : 'students'} · ${e.allTime ?? 0} all time`}
            />
            <Card
              label="Average score (7 days)"
              value={`${e.avgPct ?? 0}%`}
              valueClass="text-violet-600"
              pill={`${pct(e.over60, e.week)}% scored 60%+`}
              pillClass="bg-violet-50 text-violet-700"
              foot={`${e.retakes ?? 0} were retakes${e.topChapter ? ` · most taken: ${e.topChapter.title} (${e.topChapter.count})` : ''}`}
            />
            <Card
              label="Left halfway (2 days)"
              value={e.halfway ?? 0}
              valueClass="text-amber-600"
              pill={`${pct(e.halfway, e.started2d)}% of ${e.started2d ?? 0} started`}
              pillClass={pct(e.halfway, e.started2d) > 40 ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'}
              foot="Started an exam but didn't submit it (started over 30 minutes ago)"
            />
            <Card
              label="Parent reports (7 days)"
              value={er.sent ?? 0}
              valueClass="text-emerald-600"
              pill={`of ${e.week ?? 0} exams`}
              pillClass={(er.failed || 0) > 0 ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}
              foot={`Sent on WhatsApp · ${er.failed ?? 0} failed · ${er.noNumber ?? 0} no number · ${(er.off ?? 0) + (er.pending ?? 0)} not sent (off or waiting)`}
            />
          </div>
          </>
        );
      })()}

      {/* 2. Visualizations and Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Active Usage & Signups Timeline */}
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm lg:col-span-7 flex flex-col">
          <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-black text-slate-800">Signups & Active Users Timeline</h3>
              <p className="text-xs text-slate-400 font-medium">Daily registration signups compared to student activity over the last 30 days.</p>
            </div>
            <button
                onClick={downloadTimelineCSV}
                className="text-[10px] font-bold text-slate-600 bg-slate-50 border border-slate-200 hover:bg-slate-100 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 shadow-sm whitespace-nowrap self-start sm:self-auto"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
                Export CSV
            </button>
          </div>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartsData.activeTimeline}>
                <defs>
                  <linearGradient id="colorSignups" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorActive" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis
                  dataKey="date"
                  tickFormatter={(val) => {
                    const parts = val.split('-');
                    return parts.length > 2 ? `${parts[2]}/${parts[1]}` : val;
                  }}
                  tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 600 }}
                />
                <YAxis tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 600 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'rgba(255, 255, 255, 0.95)',
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px'
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', fontWeight: 600 }} />
                <Area type="monotone" dataKey="signups" name="New Signups" stroke="#6366f1" strokeWidth={2.5} fillOpacity={1} fill="url(#colorSignups)" />
                <Area type="monotone" dataKey="activeUsers" name="Active Students" stroke="#10b981" strokeWidth={2.5} fillOpacity={1} fill="url(#colorActive)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          
          {/* Day by Day Data Table */}
          <div className="mt-6 border-t border-slate-100 pt-4">
            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Day by Day Data</h4>
            <div className="max-h-[350px] overflow-y-auto border border-slate-100 rounded-lg text-xs">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-slate-500 sticky top-0 z-10">
                  <tr>
                    <th className="py-2 px-4 font-semibold border-b border-slate-100">Date</th>
                    <th className="py-2 px-4 font-semibold border-b border-slate-100 text-center">New Signups</th>
                    <th className="py-2 px-4 font-semibold border-b border-slate-100 text-center">Active Users</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 text-slate-600">
                  {chartsData.activeTimeline && [...chartsData.activeTimeline].sort((a,b) => new Date(b.date) - new Date(a.date)).map((d, idx) => (
                    <React.Fragment key={idx}>
                      <tr 
                        className="hover:bg-slate-50/50 cursor-pointer"
                        onClick={() => setExpandedDay(expandedDay === d.date ? null : d.date)}
                      >
                        <td className="py-2 px-4 font-medium flex items-center gap-2">
                          <span className={`transform transition-transform text-[8px] text-slate-400 ${expandedDay === d.date ? 'rotate-90' : ''}`}>▶</span>
                          {d.date}
                        </td>
                        <td className="py-2 px-4 text-center">{d.signups || 0}</td>
                        <td className="py-2 px-4 text-center font-bold text-indigo-600">{d.activeUsers || 0}</td>
                      </tr>
                      {expandedDay === d.date && d.hourly && (
                        <tr>
                          <td colSpan="3" className="p-0">
                            <div className="bg-slate-50/80 p-4 border-b border-slate-100 shadow-inner">
                              <h5 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-3">Hourly Breakdown (IST)</h5>
                              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2">
                                {d.hourly.filter(h => h.signups > 0 || h.activeUsers > 0).map((h, i) => (
                                  <div key={i} className="bg-white border border-slate-200 rounded p-2 text-center shadow-sm hover:shadow-md transition-shadow">
                                    <div className="text-[11px] font-black text-slate-700 mb-1">{h.hour}</div>
                                    <div className="text-[10px] text-slate-500 flex justify-between px-1"><span>Signups:</span> <span className="font-bold text-slate-700">{h.signups}</span></div>
                                    <div className="text-[10px] text-slate-500 flex justify-between px-1"><span>Active:</span> <span className="font-bold text-indigo-600">{h.activeUsers}</span></div>
                                  </div>
                                ))}
                                {d.hourly.filter(h => h.signups > 0 || h.activeUsers > 0).length === 0 && (
                                  <div className="col-span-full text-[11px] text-slate-400 italic py-2">No active users or signups recorded on this date.</div>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Column: Distributions */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          {/* Grade Distribution */}
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex-1 flex flex-col justify-between">
            <div>
              <h3 className="text-lg font-black text-slate-800 mb-1">Class Levels</h3>
              <p className="text-xs text-slate-400 font-medium mb-4">Breakdown of student counts by class grade level.</p>
            </div>
            <div className="h-[200px] w-full flex items-center justify-center">
              {chartsData.gradeDistribution && chartsData.gradeDistribution.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={chartsData.gradeDistribution}
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {chartsData.gradeDistribution.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: '8px', fontSize: '11px' }} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <span className="text-sm italic text-gray-400">No grade data available.</span>
              )}
            </div>
            {/* Custom Legends */}
            <div className="mt-4 grid grid-cols-2 gap-2 text-[10px] font-bold text-slate-600 max-h-[120px] overflow-y-auto pb-2 pr-1">
              {chartsData.gradeDistribution?.map((entry, index) => (
                <div key={entry.name} className="flex items-center gap-1.5 truncate">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }}></span>
                  <span className="truncate">{entry.name} ({entry.value})</span>
                </div>
              ))}
            </div>
          </div>

          {/* Platform Distribution */}
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex-1 flex flex-col justify-between">
            <div>
              <h3 className="text-lg font-black text-slate-800 mb-1">Platform Distribution</h3>
              <p className="text-xs text-slate-400 font-medium mb-4">Breakdown of App vs Website users.</p>
            </div>
            <div className="h-[200px] w-full flex items-center justify-center">
              {chartsData.platformDistribution && chartsData.platformDistribution.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={chartsData.platformDistribution}
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {chartsData.platformDistribution.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={CHART_COLORS[(index + 3) % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: '8px', fontSize: '11px' }} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <span className="text-sm italic text-gray-400">No platform data available.</span>
              )}
            </div>
            {/* Custom Legends */}
            <div className="mt-4 grid grid-cols-2 gap-2 text-[10px] font-bold text-slate-600 max-h-[120px] overflow-y-auto pb-2 pr-1">
              {chartsData.platformDistribution?.map((entry, index) => (
                <div key={entry.name} className="flex items-center gap-1.5 truncate">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: CHART_COLORS[(index + 3) % CHART_COLORS.length] }}></span>
                  <span className="truncate">{entry.name} ({entry.value})</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Region Distribution (Full Width) */}
        <div className="lg:col-span-12 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="text-lg font-black text-slate-800 mb-1">Region Distribution</h3>
            <p className="text-xs text-slate-400 font-medium mb-4">Breakdown of users by geographical region.</p>
          </div>
          <div className="flex flex-col xl:flex-row items-center gap-4">
            <div className="h-[200px] w-full xl:w-1/3 flex items-center justify-center shrink-0">
              {chartsData.regionDistribution && chartsData.regionDistribution.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={chartsData.regionDistribution}
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {chartsData.regionDistribution.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={CHART_COLORS[(index + 5) % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: '8px', fontSize: '11px' }} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <span className="text-sm italic text-gray-400">No region data available.</span>
              )}
            </div>
            {/* Custom Legends */}
            <div className="w-full xl:w-2/3 grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2 text-[10px] font-bold text-slate-600 max-h-[200px] overflow-y-auto pb-2 pr-1">
              {chartsData.regionDistribution?.map((entry, index) => (
                <div key={entry.name} className="flex items-center gap-1.5 truncate">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: CHART_COLORS[(index + 5) % CHART_COLORS.length] }}></span>
                  <span className="truncate" title={entry.name}>{entry.name} ({entry.value})</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Top Schools */}
      <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
        <div className="mb-4">
          <h3 className="text-lg font-black text-slate-800">Top Schools & Academic Institutions</h3>
          <p className="text-xs text-slate-400 font-medium">Ranked list of schools by total student enrollment count and average score metrics.</p>
        </div>
        <div className="h-[220px] w-full">
          {chartsData.schoolDistribution && chartsData.schoolDistribution.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartsData.schoolDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 600 }} />
                <YAxis yAxisId="left" orientation="left" stroke="#6366f1" tick={{ fontSize: 10, fontWeight: 600 }} />
                <YAxis yAxisId="right" orientation="right" stroke="#10b981" tick={{ fontSize: 10, fontWeight: 600 }} />
                <Tooltip contentStyle={{ borderRadius: '12px', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '11px', fontWeight: 600 }} />
                <Bar yAxisId="left" dataKey="count" name="Student Count" fill="#6366f1" radius={[4, 4, 0, 0]} />
                <Bar yAxisId="right" dataKey="avgPoints" name="Avg Stars/Points" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center italic text-sm text-gray-400">
              No school distribution logs found.
            </div>
          )}
        </div>
      </div>

      {/* 3. Detailed User List & Searching */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        {/* Toolbar Header */}
        <div className="p-6 border-b border-slate-100 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-black text-slate-800">Student Logs & Individual Activity Tracking</h3>
              <p className="text-xs text-slate-400 font-medium">Comprehensive listing of all users, points milestones, active usage clustering and lesson progress.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
              <div className="text-xs font-bold text-slate-500 bg-slate-50 border border-slate-150 px-3 py-1.5 rounded-lg">
                Showing <strong className="text-slate-800">{totalMatched}</strong> of {stats.totalUsers || totalMatched} Students
                {tableLoading && <span className="ml-1.5 text-indigo-500">· loading…</span>}
              </div>

              {/* How fresh the numbers are (rebuilt in the background every ~10 min), and a manual rebuild */}
              {builtAt && (
                <button
                  type="button"
                  onClick={() => fetchAnalyticsData(true)}
                  disabled={tableLoading}
                  title="Rebuild the numbers now (takes a minute or two)"
                  className="text-xs font-bold text-slate-500 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-60 cursor-pointer"
                >
                  Updated {Math.max(0, Math.round((Date.now() - new Date(builtAt).getTime()) / 60000))} min ago · {tableLoading ? 'Loading…' : 'Refresh'}
                </button>
              )}

              {/* Export Period Selector */}
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-2 py-1 rounded-lg">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Export Period:</span>
                <select
                  value={exportPeriod}
                  onChange={(e) => setExportPeriod(e.target.value)}
                  className="text-xs font-semibold text-slate-700 bg-transparent border-0 focus:ring-0 outline-none cursor-pointer py-0.5"
                >
                  <option value="all">All Time</option>
                  <option value="today">Today (IST)</option>
                  <option value="yesterday">Yesterday (IST)</option>
                  <option value="7d">Last 7 Days</option>
                  <option value="30d">Last 30 Days</option>
                  <option value="90d">Last 90 Days</option>
                  <option value="custom">Custom Range</option>
                </select>
              </div>

              {/* Conditional Custom Date Range Pickers */}
              {exportPeriod === 'custom' && (
                <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 px-2 py-1 rounded-lg">
                  <input
                    type="date"
                    value={customStartDate}
                    onChange={(e) => setCustomStartDate(e.target.value)}
                    className="text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded px-1.5 py-0.5 outline-none focus:border-indigo-500"
                    title="Start Date"
                  />
                  <span className="text-xs text-slate-400 font-bold">to</span>
                  <input
                    type="date"
                    value={customEndDate}
                    onChange={(e) => setCustomEndDate(e.target.value)}
                    className="text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded px-1.5 py-0.5 outline-none focus:border-indigo-500"
                    title="End Date"
                  />
                </div>
              )}

              <button
                onClick={handleDownloadUsersCSV}
                disabled={downloadingUsers}
                className="text-[10px] font-bold text-slate-600 bg-slate-50 border border-slate-200 hover:bg-slate-100 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 shadow-sm whitespace-nowrap self-start sm:self-auto disabled:opacity-50"
                title={`Download users CSV for selected period (${exportPeriod})`}
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
                {downloadingUsers ? 'Exporting Users...' : 'Export Users CSV'}
              </button>
              <button
                onClick={handleDownloadSessionsCSV}
                disabled={downloadingSessions}
                className="text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 shadow-sm whitespace-nowrap self-start sm:self-auto disabled:opacity-50"
                title={`Download session-wise CSV for selected period (${exportPeriod})`}
              >
                <svg className="w-3.5 h-3.5 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                {downloadingSessions ? 'Exporting...' : 'Export Sessions CSV'}
              </button>
            </div>
          </div>

          {/* Search and Filters grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
            {/* Search Input */}
            <div className="relative">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search..."
                className="w-full pl-3 pr-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            {/* Role Filter */}
            <select
              value={filterRole}
              onChange={(e) => setFilterRole(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-medium"
            >
              <option value="all">All Roles</option>
              <option value="student">🎓 Students Only</option>
              <option value="teacher">🧑‍🏫 Teachers Only</option>
            </select>

            {/* User Type */}
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            >
              <option value="all">All User Types</option>
              <option value="registered">Registered Only</option>
              <option value="guest">Guest Only</option>
              <option value="pro">👑 Pro users ({Object.keys(proUsers).length})</option>
              <option value="free">Not Pro</option>
            </select>

            {/* Platform */}
            <select
              value={filterPlatform}
              onChange={(e) => setFilterPlatform(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            >
              <option value="all">All Platforms</option>
              <option value="web">Web Users</option>
              <option value="app">Mobile App</option>
            </select>

            {/* School */}
            <select
              value={filterSchool}
              onChange={(e) => setFilterSchool(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 truncate"
            >
              <option value="all">All Schools</option>
              <option value="Self Study / Individual">Individual / Self Study</option>
              {schoolOptions.map(sch => (
                <option key={sch} value={sch}>{sch}</option>
              ))}
            </select>

            {/* Grade Level */}
            <select
              value={filterGrade}
              onChange={(e) => setFilterGrade(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            >
              <option value="all">All Grades</option>
              {gradeOptions.map(gr => (
                <option key={gr} value={gr}>Class {gr}</option>
              ))}
              <option value="Not Specified">Not Specified</option>
            </select>

            {/* Accuracy Rate */}
            <select
              value={filterAccuracy}
              onChange={(e) => setFilterAccuracy(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            >
              <option value="all">All Accuracy</option>
              <option value="high">High (&ge;80%)</option>
              <option value="med">Medium (50-79%)</option>
              <option value="low">Low (&lt;50%)</option>
            </select>

            {/* Apply Button */}
            <button
              onClick={applyFilters}
              className="w-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold text-sm px-4 py-2 rounded-xl transition-all shadow-sm border border-[#7C3AED] cursor-pointer"
            >
              Apply Filters
            </button>
          </div>
        </div>

        {/* Role Update Feedback Banner */}
        {roleUpdateNotification && (
          <div className={`mx-6 mb-4 p-3.5 rounded-xl text-xs font-bold flex items-center justify-between border shadow-2xs ${
            roleUpdateNotification.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-red-50 text-red-800 border-red-200'
          }`}>
            <span className="flex items-center gap-2">
              <span>{roleUpdateNotification.type === 'success' ? '✅' : '⚠️'}</span>
              <span>{roleUpdateNotification.message}</span>
            </span>
            <button
              onClick={() => setRoleUpdateNotification(null)}
              className="text-slate-400 hover:text-slate-700 ml-4 px-2 py-0.5 rounded text-sm cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* Teacher Classrooms Quick Info */}
        {filterRole === 'teacher' && (
          <div className="mx-6 mb-4 p-3.5 bg-blue-50 border border-blue-200 rounded-xl flex items-center justify-between text-xs text-blue-900 font-bold shadow-2xs">
            <span className="flex items-center gap-2">
              <span>👨‍🏫</span>
              <span>Viewing all assigned teachers. For full classroom counts, codes, and enrolled student rosters, visit the <strong>Teacher Classrooms</strong> tab.</span>
            </span>
          </div>
        )}

        {/* Table Render */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-600 text-xs font-bold uppercase border-b border-slate-100">
                <th className="py-4 px-6 select-none cursor-pointer hover:bg-slate-100/50" onClick={() => handleSort('username')}>
                  Student Profile {sortField === 'username' ? (sortDirection === 'asc' ? '▴' : '▾') : ''}
                </th>
                <th className="py-4 px-4 text-center select-none cursor-pointer hover:bg-slate-100/50" onClick={() => handleSort('role')}>
                  Role / Access {sortField === 'role' ? (sortDirection === 'asc' ? '▴' : '▾') : ''}
                </th>
                <th className="py-4 px-5 select-none">Email</th>
                <th className="py-4 px-5 select-none">Phone</th>
                <th className="py-4 px-5 select-none text-center cursor-pointer hover:bg-slate-100/50" onClick={() => handleSort('platform')}>
                  Platform {sortField === 'platform' ? (sortDirection === 'asc' ? '▴' : '▾') : ''}
                </th>
                <th className="py-4 px-4 text-center select-none cursor-pointer hover:bg-slate-100/50" onClick={() => handleSort('lastSubject')} title="Subject of the last lesson they played">
                  Last Subject {sortField === 'lastSubject' ? (sortDirection === 'asc' ? '▴' : '▾') : ''}
                </th>
                <th className="py-4 px-5 select-none cursor-pointer hover:bg-slate-100/50" onClick={() => handleSort('createdAt')}>
                  Date Joined {sortField === 'createdAt' ? (sortDirection === 'asc' ? '▴' : '▾') : ''}
                </th>
                <th className="py-4 px-6 select-none cursor-pointer hover:bg-slate-100/50" onClick={() => handleSort('school')}>
                  School / Institution {sortField === 'school' ? (sortDirection === 'asc' ? '▴' : '▾') : ''}
                </th>
                <th className="py-4 px-5 select-none cursor-pointer hover:bg-slate-100/50" onClick={() => handleSort('region')}>
                  Region {sortField === 'region' ? (sortDirection === 'asc' ? '▴' : '▾') : ''}
                </th>
                <th className="py-4 px-4 text-center select-none cursor-pointer hover:bg-slate-100/50" onClick={() => handleSort('classLevel')}>
                  Class {sortField === 'classLevel' ? (sortDirection === 'asc' ? '▴' : '▾') : ''}
                </th>
                <th className="py-4 px-4 text-center select-none cursor-pointer hover:bg-slate-100/50" onClick={() => handleSort('totalPoints')}>
                  Stars/Points {sortField === 'totalPoints' ? (sortDirection === 'asc' ? '▴' : '▾') : ''}
                </th>
                <th className="py-4 px-4 text-center select-none cursor-pointer hover:bg-slate-100/50" onClick={() => handleSort('useTime')}>
                  Active Use Time {sortField === 'useTime' ? (sortDirection === 'asc' ? '▴' : '▾') : ''}
                </th>
                <th className="py-4 px-4 text-center select-none cursor-pointer hover:bg-slate-100/50" onClick={() => handleSort('accuracy')}>
                  Accuracy {sortField === 'accuracy' ? (sortDirection === 'asc' ? '▴' : '▾') : ''}
                </th>
                <th className="py-4 px-4 text-center select-none cursor-pointer hover:bg-slate-100/50" onClick={() => handleSort('activeDaysCount')}>
                  Days Visited {sortField === 'activeDaysCount' ? (sortDirection === 'asc' ? '▴' : '▾') : ''}
                </th>
                <th className="py-4 px-6 select-none cursor-pointer hover:bg-slate-100/50" onClick={() => handleSort('lastActive')}>
                  Last Active {sortField === 'lastActive' ? (sortDirection === 'asc' ? '▴' : '▾') : ''}
                </th>
                <th className="py-4 px-4 select-none cursor-pointer hover:bg-slate-100/50 whitespace-nowrap" onClick={() => handleSort('lastSessionMins')} title="Minutes the student was active in their latest session">
                  Last Session {sortField === 'lastSessionMins' ? (sortDirection === 'asc' ? '▴' : '▾') : ''}
                </th>
                <th className="py-4 px-4 text-center select-none cursor-pointer hover:bg-slate-100/50" onClick={() => handleSort('funnelStage')}>
                  Funnel Stage {sortField === 'funnelStage' ? (sortDirection === 'asc' ? '▴' : '▾') : ''}
                </th>
                <th className="py-4 px-6 text-center">Logs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {paginatedUsers.length > 0 ? (
                paginatedUsers.map((user) => {
                  const isExpanded = !!expandedUsers[user._id];
                  return (
                    <React.Fragment key={user._id}>
                      <tr className={`hover:bg-slate-50/50 transition-colors ${isExpanded ? 'bg-slate-50/20' : ''}`}>
                        {/* Name Profile */}
                        <td className="py-4 px-6">
                          <div className="flex flex-col group">
                            <div className="flex items-center gap-2">
                              <span className="font-extrabold text-slate-800 flex items-center gap-1.5">
                                {user.username}
                                {proUsers[user._id] && (
                                  <span
                                    className="bg-amber-100 text-amber-900 border border-amber-300 text-[9px] font-black px-1.5 py-0.5 rounded-full shrink-0"
                                    title={`Pro till ${new Date(proUsers[user._id].passExpiresAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}`}
                                  >
                                    👑 PRO
                                  </span>
                                )}
                                {user.role === 'teacher' ? (
                                  <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-black px-2 py-0.5 rounded-full shrink-0 flex items-center gap-1">
                                    <span>🧑‍🏫</span> Teacher
                                  </span>
                                ) : user.isGuest ? (
                                  <span className="bg-slate-100 text-slate-500 border border-slate-200 text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0">
                                    Guest
                                  </span>
                                ) : (
                                  <span className="bg-indigo-50 text-indigo-700 border border-indigo-200 text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0">
                                    Student
                                  </span>
                                )}
                              </span>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openUsernameEditModal(user);
                                }}
                                className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100 shrink-0"
                                title="Edit Username"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                                </svg>
                              </button>
                            </div>
                            <span className="text-xs text-slate-400 font-medium mt-1">Name: {user.name}</span>
                          </div>
                        </td>

                        {/* Role / Access Selection */}
                        <td className="py-4 px-4 whitespace-nowrap text-center">
                          <div className="inline-flex items-center gap-1.5">
                            <select
                              value={user.role === 'teacher' ? 'teacher' : 'user'}
                              onChange={(e) => handleRoleChange(user, e.target.value)}
                              disabled={updatingRoleUserId === user._id}
                              className={`text-xs font-black px-2.5 py-1.5 rounded-xl border transition-all cursor-pointer shadow-2xs ${
                                user.role === 'teacher'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                              } disabled:opacity-50`}
                              title={`Currently ${user.role === 'teacher' ? 'Teacher' : 'Student'}. Click to assign role.`}
                            >
                              <option value="user">🎓 Student</option>
                              <option value="teacher">🧑‍🏫 Teacher</option>
                            </select>
                            {updatingRoleUserId === user._id && (
                              <span className="w-3.5 h-3.5 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin shrink-0"></span>
                            )}
                          </div>
                        </td>

                        {/* Email */}
                        <td className="py-4 px-5">
                          {user.email ? (
                            <a
                              href={`mailto:${user.email}`}
                              className="flex items-center gap-1.5 text-indigo-600 font-semibold hover:underline truncate max-w-[180px]"
                              title={user.email}
                            >
                              <span>✉</span>
                              <span className="truncate">{user.email}</span>
                            </a>
                          ) : (
                            <span className="text-slate-300 font-medium italic">No email</span>
                          )}
                        </td>

                        {/* Phone */}
                        <td className="py-4 px-5">
                          {user.phone ? (
                            <a
                              href={`tel:${user.phone}`}
                              className="flex items-center gap-1.5 text-emerald-600 font-semibold hover:underline"
                            >
                              <span>📞</span>
                              <span>{user.phone}</span>
                            </a>
                          ) : user.pendingPhone ? (
                            <a
                              href={`tel:${user.pendingPhone}`}
                              className="flex flex-col text-slate-500 font-semibold hover:underline"
                              title="Entered at sign-up, not verified with OTP yet"
                            >
                              <span className="flex items-center gap-1.5"><span>📞</span><span>{user.pendingPhone}</span></span>
                              <span className="text-[10px] font-bold uppercase tracking-wide text-amber-600">Not verified</span>
                            </a>
                          ) : (
                            <span className="text-slate-300 font-medium italic">No phone</span>
                          )}
                        </td>

                        {/* Platform */}
                        <td className="py-4 px-5 text-center">
                          {user.platform === 'android' || user.platform === 'ios' ? (
                            <span className="bg-blue-50 text-blue-600 border border-blue-200 text-[10px] font-bold px-2 py-1 rounded-full uppercase whitespace-nowrap">
                              App ({user.platform})
                            </span>
                          ) : (
                            <span className="bg-purple-50 text-purple-600 border border-purple-200 text-[10px] font-bold px-2 py-1 rounded-full uppercase whitespace-nowrap">
                              Web
                            </span>
                          )}
                        </td>

                        {/* Last Subject: the subject of the last lesson played */}
                        <td className="py-4 px-4 text-center">
                          {(() => {
                            const S = {
                              science: { label: 'Science', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
                              sst: { label: 'SST', cls: 'bg-teal-50 text-teal-700 border-teal-200' },
                              gita: { label: 'Gita', cls: 'bg-orange-50 text-orange-700 border-orange-200' },
                            }[user.lastSubject];
                            return S
                              ? <span className={`inline-block px-2.5 py-1 rounded-full border text-[11px] font-bold whitespace-nowrap ${S.cls}`} title={user.lastSessionAt ? `Last lesson ${formatRelativeDate(user.lastSessionAt)}` : ''}>{S.label}</span>
                              : <span className="text-[11px] text-slate-400 font-medium" title="No lesson played yet">—</span>;
                          })()}
                        </td>

                        {/* Date Joined */}
                        <td className="py-4 px-5 whitespace-nowrap text-slate-500 font-medium">
                          {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'N/A'}
                        </td>

                        {/* School */}
                        <td className="py-4 px-6 font-semibold text-slate-600 flex items-center justify-between group h-[72px]">
                          <span className="truncate max-w-[120px]" title={user.school}>{user.school}</span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              openSchoolEditModal(user);
                            }}
                            className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100 shrink-0"
                            title="Edit School"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                            </svg>
                          </button>
                        </td>

                        {/* Region */}
                        <td className="py-4 px-5 font-semibold text-slate-600">
                          <div className="flex flex-col">
                            <span className="truncate max-w-[120px]" title={user.region}>{user.region || '—'}</span>
                            <span className="text-[10px] text-slate-400 truncate max-w-[120px]" title={user.city}>{user.city || ''}</span>
                          </div>
                        </td>

                        {/* Grade */}
                        <td className="py-4 px-4 text-center font-bold text-slate-700">
                          {user.classLevel === 'Not Specified' ? '—' : `Class ${user.classLevel}`}
                        </td>

                        {/* Points */}
                        <td className="py-4 px-4 text-center">
                          <span className="font-black text-amber-500 bg-amber-50 border border-amber-200/50 px-2.5 py-1 rounded-lg inline-block text-xs font-mono">
                            ⭐ {user.totalPoints}
                          </span>
                        </td>

                        {/* Use Time */}
                        <td className="py-4 px-4 text-center font-bold font-mono text-slate-600 text-xs">
                          {formatDuration(user.useTime)}
                        </td>

                        {/* Accuracy */}
                        <td className="py-4 px-4 text-center">
                          <span
                            className={`font-black font-mono text-xs px-2 py-1 rounded-lg border ${
                              user.useTime === 0
                                ? 'bg-slate-50 text-slate-400 border-slate-200/50'
                                : user.accuracy >= 80
                                ? 'bg-green-50 text-green-700 border-green-200/50'
                                : user.accuracy >= 50
                                ? 'bg-amber-50 text-amber-700 border-amber-200/50'
                                : 'bg-red-50 text-red-700 border-red-200/50'
                            }`}
                          >
                            {user.useTime === 0 ? 'N/A' : `${user.accuracy}%`}
                          </span>
                        </td>

                        {/* Days Visited */}
                        <td className="py-4 px-4 text-center font-bold text-slate-700">
                          {user.activeDaysCount || 1}
                        </td>

                        {/* Last Active */}
                        <td className="py-4 px-6">
                          <div className="flex flex-col">
                            {/* When the app was last opened (not the same as playing a lesson) */}
                            <span className="text-slate-500 font-semibold text-xs whitespace-nowrap" title="Last time the student opened the app">
                              Opened app {formatRelativeDate(user.lastActive)}
                            </span>
                            {(() => {
                              // A lesson counts for this visit if it was within 2 h before the last app open. Otherwise the
                              // old lesson is not shown: what they opened is (or that no lesson was started)
                              const opened = user.lastActive ? new Date(user.lastActive).getTime() : 0;
                              const lessonAt = user.lastSessionAt ? new Date(user.lastSessionAt).getTime() : 0;
                              const hasLesson = user.lastSessionLocation && user.lastSessionLocation !== 'N/A';
                              const playedThisVisit = hasLesson && lessonAt && lessonAt >= opened - 2 * 3600e3;
                              if (playedThisVisit) {
                                return (
                                  <span className="text-[11px] text-slate-400 font-medium truncate max-w-[220px]" title={`Last lesson played: ${user.lastSessionLocation}`}>
                                    Last lesson: {user.lastSessionLocation.replace(/^Chapter\s+\d+\s*:\s*/i, '')} · {formatRelativeDate(user.lastSessionAt)}
                                  </span>
                                );
                              }
                              const screenAt = user.lastScreenAt ? new Date(user.lastScreenAt).getTime() : 0;
                              if (user.lastScreen && screenAt >= opened - 2 * 3600e3) {
                                return (
                                  <span className="text-[11px] text-amber-600 font-semibold truncate max-w-[220px]" title={`Was on: ${user.lastScreen} · no lesson started`}>
                                    Opened: {user.lastScreen.replace(/^(Lesson map: )Chapter\s+\d+\s*:\s*/i, '$1')} · {formatRelativeDate(user.lastScreenAt)}
                                  </span>
                                );
                              }
                              return opened ? <span className="text-[11px] text-slate-400 font-medium">No lesson started</span> : null;
                            })()}
                          </div>
                        </td>

                        {/* Last Session: minutes active in their latest session */}
                        <td className="py-4 px-4 whitespace-nowrap" data-last-session>
                          {(() => {
                            if (!user.lastSessionMins) return <span className="text-xs text-slate-400">—</span>;
                            const t = formatClockTime(user.lastSessionEnd);
                            return (
                              <div className="flex flex-col leading-tight">
                                <span className="text-sm font-bold text-slate-800">{formatDuration(user.lastSessionMins)}</span>
                                {t && <span className="text-[11px] font-semibold text-slate-400">{t.when}</span>}
                              </div>
                            );
                          })()}
                        </td>

                        {/* Funnel Stage */}
                        <td className="py-4 px-4 text-center">
                          <span className="text-xs font-semibold text-slate-600 capitalize">
                            {(() => {
                              let stage = user.funnelStage ? user.funnelStage.replace(/_/g, ' ') : 'Signed Up';
                              if (stage.toLowerCase() === 'signed up') {
                                if (user.useTime > 0 || user.totalPoints > 0) {
                                  return 'Active Learner';
                                }
                                if (user.onboardingCompleted) {
                                  return 'Dashboard Reached';
                                }
                              }
                              return stage;
                            })()}
                          </span>
                        </td>

                        {/* Action Expand */}
                        <td className="py-4 px-6 text-center" style={{minWidth:'70px'}}>
                          <button
                            onClick={() => handleToggleRow(user._id)}
                            className={`p-1.5 rounded-lg border text-xs font-bold transition-all duration-300 ${
                              isExpanded
                                ? 'bg-slate-800 text-white border-slate-800'
                                : 'bg-white hover:bg-slate-50 text-slate-600 border-slate-200'
                            }`}
                            title="Toggle Performance logs"
                          >
                            {isExpanded ? 'Hide' : 'View'}
                          </button>
                        </td>
                      </tr>

                      {/* Expandable Progress Logs Sub-Row */}
                      {isExpanded && (
                        <tr>
                          <td colSpan={18} className="py-4 px-8 bg-slate-50/40 border-t border-b border-slate-100">
                            <UserPaymentsPanel userId={user._id} />
                            {progressById[user._id]?.loading ? (
                              <p className="text-xs font-semibold text-slate-400">Loading progress…</p>
                            ) : progressById[user._id]?.error ? (
                              <p className="text-xs font-semibold text-rose-600">Could not load this student's progress.</p>
                            ) : (
                              <UserProgressDetails chaptersProgress={progressById[user._id]?.chaptersProgress || []} whatsappNudges={progressById[user._id]?.whatsappNudges || {}} />
                            )}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={18} className="py-12 text-center text-slate-400 italic font-medium">
                    No students matched the search and filters query.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Toolbar */}
        {totalPages > 1 && (
          <div className="p-6 bg-slate-50 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Page {currentPage} of {totalPages}
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                className="px-4 py-2 border border-slate-200 rounded-xl bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-bold text-slate-600 transition-all duration-200"
              >
                Previous
              </button>
              <button
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                disabled={currentPage === totalPages}
                className="px-4 py-2 border border-slate-200 rounded-xl bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-bold text-slate-600 transition-all duration-200"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
      
      {/* Edit School Modal */}
      {editingSchoolUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl animate-fade-in-up">
            <div className="p-6 relative">
              <button 
                onClick={closeSchoolEditModal}
                className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors"
                title="Close"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
              <h3 className="text-xl font-bold text-slate-800 mb-2 pr-8">Edit School</h3>
              <p className="text-sm text-slate-500 mb-6">
                Updating school for user <strong className="text-slate-700">{editingSchoolUser.username}</strong>
              </p>
              
              <div className="space-y-4">
                <div className="relative">
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                    School Name
                  </label>
                  <input
                    type="text"
                    value={newSchoolName}
                    onChange={(e) => setNewSchoolName(e.target.value)}
                    placeholder="e.g. DPS RK Puram or leave blank for Self Study"
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-slate-700 font-medium"
                    autoFocus
                  />
                  {schoolSuggestions.length > 0 && (
                    <ul className="absolute z-50 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-60 overflow-y-auto">
                      {schoolSuggestions.map((suggestion, idx) => (
                        <li
                          key={idx}
                          className="px-4 py-2 hover:bg-indigo-50 cursor-pointer text-sm text-slate-700 font-medium transition-colors border-b border-slate-50 last:border-0"
                          onClick={() => {
                            skipSchoolFetchRef.current = true;
                            setNewSchoolName(suggestion);
                            setSchoolSuggestions([]);
                          }}
                        >
                          {suggestion}
                        </li>
                      ))}
                    </ul>
                  )}
                  {schoolUpdateError && (
                    <p className="text-red-500 text-xs font-medium mt-2 flex items-center gap-1">
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                      {schoolUpdateError}
                    </p>
                  )}
                </div>
              </div>
            </div>
            
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-3 rounded-b-2xl">
              <button
                onClick={closeSchoolEditModal}
                disabled={updatingSchool}
                className="px-5 py-2.5 text-sm font-bold text-slate-500 hover:text-slate-700 hover:bg-slate-200/50 rounded-xl transition-all disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleSchoolUpdate}
                disabled={updatingSchool}
                className="px-5 py-2.5 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-md shadow-indigo-600/20 transition-all flex items-center gap-2 disabled:opacity-70"
              >
                {updatingSchool ? (
                  <>
                    <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Saving...
                  </>
                ) : (
                  'Save Changes'
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Username Modal */}
      {editingUsernameUser && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm animate-fade-in-up">
            <div className="p-6 relative">
              <button 
                onClick={closeUsernameEditModal}
                className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors"
                title="Close"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
              <h3 className="text-xl font-bold text-slate-800 mb-2 pr-8">Edit Username</h3>
              <p className="text-sm text-slate-500 mb-6">
                Current username: <strong className="text-slate-700">{editingUsernameUser.username}</strong>
              </p>
              
              <div className="space-y-4">
                <div className="relative">
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                    New Username
                  </label>
                  <input
                    type="text"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="Enter new username"
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-slate-700 font-medium"
                    autoFocus
                  />
                  {usernameUpdateError && (
                    <p className="text-red-500 text-xs font-medium mt-2 flex items-center gap-1">
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                      {usernameUpdateError}
                    </p>
                  )}
                </div>
              </div>
            </div>
            
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-3 rounded-b-2xl">
              <button
                onClick={closeUsernameEditModal}
                disabled={updatingUsername}
                className="px-5 py-2.5 text-sm font-bold text-slate-500 hover:text-slate-700 hover:bg-slate-200/50 rounded-xl transition-all disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleUsernameUpdate}
                disabled={updatingUsername || !newUsername.trim()}
                className="px-5 py-2.5 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-md shadow-indigo-600/20 transition-all flex items-center gap-2 disabled:opacity-70"
              >
                {updatingUsername ? (
                  <>
                    <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Saving...
                  </>
                ) : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default UserAnalytics;
