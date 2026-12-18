import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import curriculumService from '../../services/curriculumService';
import http from '../../services/apiClient.js';
import { artFor, HomeTag, HOME_TAG_PRESETS, HOME_TAG_STYLES, CHAPTER_EMOJI_CHOICES } from '../layout/home/ChaptersGrid.jsx';

// Admin → Content: the Gita world sits beside the classes (its chapters belong to no class)
const GITA_CLASS = '__gita__';

// Each section loads on its own, so one heavy or broken section can't stop the panel opening
const ContentEditor = lazy(() => import('./ContentEditor'));
const BlogManager = lazy(() => import('./BlogManager'));
const SystemSettingsManager = lazy(() => import('./SystemSettingsManager'));
const UserAnalytics = lazy(() => import('./UserAnalytics'));
// Exam mode question bank per chapter (the older exam setup, ExamManager.jsx, is no longer used by the app)
const ExamQuestionsManager = lazy(() => import('./ExamQuestionsManager'));
const ExamRules = lazy(() => import('./ExamRules'));
const ExamResultsAdmin = lazy(() => import('./ExamResultsAdmin'));
const NotificationAnalytics = lazy(() => import('./NotificationAnalytics'));
const WhatsappCampaigns = lazy(() => import('./WhatsappCampaigns'));
const CloudinaryUsage = lazy(() => import('./CloudinaryUsage'));
const PaymentManager = lazy(() => import('./PaymentManager'));
const GlyphManager = lazy(() => import('./GlyphManager'));
const ReportManager = lazy(() => import('./ReportManager'));
const AudioVoiceManager = lazy(() => import('./AudioVoiceManager'));
const CharacterImageManager = lazy(() => import('./CharacterImageManager'));
const HomeArtManager = lazy(() => import('./HomeArtManager'));

// Admin sections, in tab order. `slug` is the address: /admin/<slug>
const SECTIONS = [
  { id: 'curriculum', slug: 'curriculum', icon: '📚', label: 'Content' },
  { id: 'payments', slug: 'payments', icon: '💳', label: 'Payments & Pro' },
  { id: 'analytics', slug: 'analytics', icon: '📊', label: 'User Analytics' },
  { id: 'glyphs', slug: 'glyphs', icon: '🎨', label: 'Glyph Library' },
  { id: 'exams', slug: 'exams', icon: '📝', label: 'Exams' },
  { id: 'reports', slug: 'reports', icon: '🚩', label: 'Reported Issues' },
  { id: 'audio_voice', slug: 'audio-voice', icon: '🎙️', label: 'Audio & Voice' },
  { id: 'character_images', slug: 'character-images', icon: '🧑‍🎨', label: 'Character Images' },
  { id: 'home_art', slug: 'home-pictures', icon: '🖼️', label: 'Home Pictures' },
  { id: 'settings', slug: 'settings', icon: '⚙️', label: 'System Settings' },
  { id: 'blogs', slug: 'blogs', icon: '✍️', label: 'Blog' },
  { id: 'notification_analytics', slug: 'notifications', icon: '🔔', label: 'Notifications' },
  { id: 'whatsapp_campaigns', slug: 'whatsapp', icon: '💬', label: 'WhatsApp Campaigns' },
  { id: 'cloudinary_usage', slug: 'cloudinary', icon: '☁️', label: 'Cloudinary Usage' },
];
const sectionBySlug = (slug) => SECTIONS.find(sec => sec.slug === slug) || null;

// Catches a crash inside one section and offers a retry, instead of a blank admin panel
class SectionBoundary extends React.Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error) { console.error('[Admin] Section failed:', error); }
  render() {
    if (!this.state.error) return this.props.children;
    const chunkFailed = /dynamically imported module|Loading chunk|Failed to fetch/i.test(String(this.state.error?.message || ''));
    return (
      <div className="max-w-3xl mx-auto my-10 p-6 rounded-2xl bg-rose-50 border border-rose-200 text-center">
        <p className="font-black text-rose-800">This section couldn't load.</p>
        <p className="text-sm text-rose-700 mt-1">{chunkFailed ? 'A newer version of the admin panel is available.' : String(this.state.error?.message || 'Unexpected error')}</p>
        <button
          onClick={() => (chunkFailed ? window.location.reload() : this.setState({ error: null }))}
          className="mt-4 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold"
        >
          {chunkFailed ? 'Reload' : 'Retry'}
        </button>
      </div>
    );
  }
}

const SectionLoading = () => (
  <div className="py-16 flex items-center justify-center gap-3 text-sm font-bold text-slate-500">
    <span className="w-5 h-5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
    Loading…
  </div>
);

const UnitEditRow = ({ unit, onUpdateUnit }) => {
  const [title, setTitle] = useState(unit.title || '');
  const [headerBgUrl, setHeaderBgUrl] = useState(unit.headerBgUrl || '');
  const [timelineBgUrl, setTimelineBgUrl] = useState(unit.timelineBgUrl || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setTitle(unit.title || '');
    setHeaderBgUrl(unit.headerBgUrl || '');
    setTimelineBgUrl(unit.timelineBgUrl || '');
  }, [unit]);

  const handleSave = async () => {
    try {
      setSaving(true);
      await onUpdateUnit(unit._id, { title, headerBgUrl, timelineBgUrl });
      alert('Unit updated successfully!');
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="border border-gray-200 rounded-lg p-4 bg-gray-50 flex flex-col md:flex-row gap-4 items-end mb-3 last:mb-0">
      <div className="flex-1">
        <label className="block text-xs font-bold text-gray-600 mb-1">Unit Title</label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
        />
      </div>
      <div className="flex-1">
        <label className="block text-xs font-bold text-gray-600 mb-1">Header Background URL</label>
        <input
          type="text"
          value={headerBgUrl}
          onChange={(e) => setHeaderBgUrl(e.target.value)}
          placeholder="e.g. Image URL or pattern"
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
        />
      </div>
      <div className="flex-1">
        <label className="block text-xs font-bold text-gray-600 mb-1">Timeline Background URL</label>
        <input
          type="text"
          value={timelineBgUrl}
          onChange={(e) => setTimelineBgUrl(e.target.value)}
          placeholder="e.g. Image URL or pattern"
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
        />
      </div>
      <button
        onClick={handleSave}
        disabled={saving}
        className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-md shadow focus:outline-none transition-colors"
      >
        {saving ? 'Saving...' : 'Save Unit'}
      </button>
    </div>
  );
};

const MAP_STYLES = [
  { value: 'auto', label: 'Auto', hint: 'Path view for chapters with 5+ units' },
  { value: 'path', label: 'Path (Duolingo)', hint: 'Winding path of lesson bubbles' },
  { value: 'classic', label: 'Classic', hint: 'Unit cards with timeline backgrounds' },
];

// Lesson map layout and the full-page background shown behind the path view
const ChapterDisplayCard = ({ chapter, onSaved }) => {
  const [mapStyle, setMapStyle] = useState(chapter.mapStyle || 'auto');
  const [bgUrl, setBgUrl] = useState(chapter.backgroundImage || '');
  const [youngExplorers, setYoungExplorers] = useState(Boolean(chapter.youngExplorers));
  const [homePin, setHomePin] = useState(chapter.homePin ? String(chapter.homePin) : '');
  const [homePinAll, setHomePinAll] = useState(Boolean(chapter.homePinAll));
  const [iconEmoji, setIconEmoji] = useState(chapter.iconEmoji || '');
  const [tagText, setTagText] = useState(chapter.homeTag?.text || '');
  const [tagColor, setTagColor] = useState(chapter.homeTag?.color || 'amber');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    setMapStyle(chapter.mapStyle || 'auto');
    setBgUrl(chapter.backgroundImage || '');
    setYoungExplorers(Boolean(chapter.youngExplorers));
    setHomePin(chapter.homePin ? String(chapter.homePin) : '');
    setHomePinAll(Boolean(chapter.homePinAll));
    setIconEmoji(chapter.iconEmoji || '');
    setTagText(chapter.homeTag?.text || '');
    setTagColor(chapter.homeTag?.color || 'amber');
    setMsg('');
  }, [chapter._id, chapter.mapStyle, chapter.backgroundImage, chapter.youngExplorers, chapter.homePin, chapter.homePinAll, chapter.iconEmoji, chapter.homeTag?.text, chapter.homeTag?.color]);

  const save = async () => {
    try {
      setSaving(true);
      setMsg('');
      const res = await curriculumService.updateChapterDisplay(chapter._id, { mapStyle, backgroundImage: bgUrl.trim(), youngExplorers, homePin: homePin ? Number(homePin) : null, homePinAll: Boolean(homePin) && homePinAll, iconEmoji: iconEmoji.trim(), iconUrl: '', homeTag: tagText.trim() ? { text: tagText.trim(), color: tagColor } : null });
      onSaved(res.data);
      setMsg('Saved. Students see it the next time they open the chapter.');
    } catch (err) {
      setMsg(err.response?.data?.message || 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 mb-6">
      <h2 className="text-xl font-semibold text-gray-800 mb-1">Chapter Settings: Map, Background, Icon, Home Tag, Young Explorers &amp; Home Screen</h2>
      <p className="text-xs text-gray-500 mb-4">{chapter.title}</p>
      <div className="flex flex-col lg:flex-row gap-5">
        <div className="lg:w-1/2">
          <label className="block text-xs font-bold text-gray-600 mb-2">Lesson map style</label>
          <div className="grid grid-cols-3 gap-2">
            {MAP_STYLES.map((s) => (
              <button
                key={s.value}
                type="button"
                onClick={() => setMapStyle(s.value)}
                className={`rounded-xl border-2 px-2 py-2.5 text-left transition-colors ${mapStyle === s.value ? 'border-indigo-600 bg-indigo-50' : 'border-gray-200 hover:border-gray-300'}`}
              >
                <span className="block text-sm font-bold text-gray-800">{s.label}</span>
                <span className="block text-[11px] text-gray-500 leading-snug mt-0.5">{s.hint}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="lg:w-1/2">
          <label className="block text-xs font-bold text-gray-600 mb-2">Page background image URL (path view)</label>
          <div className="flex gap-3 items-start">
            <input
              type="text"
              value={bgUrl}
              onChange={(e) => setBgUrl(e.target.value)}
              placeholder="https://res.cloudinary.com/... (leave empty for the default)"
              className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            {bgUrl.trim() && (
              <img src={bgUrl.trim()} alt="" className="w-12 h-20 object-cover rounded-md border border-gray-200 shrink-0" />
            )}
          </div>
          <p className="text-[11px] text-gray-500 mt-1">One image for the whole page; it stays in place while lessons scroll. A tall (portrait) image works best.</p>
        </div>
      </div>
      <label className="mt-4 flex items-start gap-3 rounded-xl border-2 border-gray-200 px-3 py-2.5 cursor-pointer hover:border-gray-300">
        <input
          type="checkbox"
          checked={youngExplorers}
          onChange={(e) => setYoungExplorers(e.target.checked)}
          className="mt-0.5 h-4 w-4 accent-indigo-600"
        />
        <span>
          <span className="block text-sm font-bold text-gray-800">Show in Young Explorers</span>
          <span className="block text-[11px] text-gray-500 leading-snug">Lists this chapter in the All Chapters panel's Young Explorers space, for students of every class. Only shows once the chapter is published.</span>
        </span>
      </label>
      <div className="mt-4 flex items-start gap-4 rounded-xl border-2 border-gray-200 px-3 py-3">
        <span className="w-16 h-16 rounded-2xl bg-slate-50 border-2 border-slate-200 flex items-center justify-center text-4xl shrink-0">
          {iconEmoji.trim() || artFor(chapter.title)}
        </span>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-bold text-gray-800">Chapter icon</span>
            <span className={`text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded ${iconEmoji.trim() ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-500'}`}>
              {iconEmoji.trim() ? 'Chosen' : 'Default (from the title)'}
            </span>
            <span className="text-[11px] text-gray-500">Shown in All Chapters and on the home screen.</span>
          </div>
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setIconEmoji('')}
              title="Pick automatically from the chapter title"
              className={`h-9 px-2 rounded-lg border-2 text-[11px] font-bold ${!iconEmoji.trim() ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-gray-200 text-gray-500 hover:border-gray-300'}`}
            >
              Default
            </button>
            {CHAPTER_EMOJI_CHOICES.map((e) => (
              <button
                key={e}
                type="button"
                onClick={() => setIconEmoji(e)}
                className={`w-9 h-9 rounded-lg border-2 text-xl flex items-center justify-center ${iconEmoji.trim() === e ? 'border-indigo-600 bg-indigo-50' : 'border-transparent hover:border-gray-200 hover:bg-slate-50'}`}
              >
                {e}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor={`chapter-icon-${chapter._id}`} className="text-[11px] font-semibold text-gray-600">Or type / paste any emoji:</label>
            <input
              id={`chapter-icon-${chapter._id}`}
              value={iconEmoji}
              onChange={(e) => setIconEmoji(e.target.value.replace(/[A-Za-z0-9]/g, '').slice(0, 16))}
              placeholder="🙂"
              className="w-20 text-center text-lg px-2 py-0.5 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
        </div>
      </div>
      <div className="mt-4 rounded-xl border-2 border-gray-200 px-3 py-3 space-y-2.5">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-bold text-gray-800">Home screen tag</span>
          <span className="text-[11px] text-gray-500">A small label on this chapter's card on the home screen.</span>
          {tagText.trim() && <span className="ml-auto text-[11px] font-semibold text-gray-500 flex items-center gap-1.5">Preview <HomeTag tag={{ text: tagText.trim(), color: tagColor }} /></span>}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setTagText('')}
            className={`rounded-full px-2.5 py-1 text-[11px] font-bold border ${!tagText.trim() ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-gray-200 text-gray-600 hover:border-gray-300'}`}
          >
            None
          </button>
          {HOME_TAG_PRESETS.map((t) => (
            <button
              key={t.text}
              type="button"
              onClick={() => { setTagText(t.text); setTagColor(t.color); }}
              className={`rounded-full p-0.5 border-2 ${tagText.trim() === t.text ? 'border-indigo-500' : 'border-transparent'}`}
              title={`Use "${t.text}"`}
            >
              <HomeTag tag={t} />
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            id={`home-tag-${chapter._id}`}
            value={tagText}
            maxLength={14}
            onChange={(e) => setTagText(e.target.value)}
            placeholder="Or type your own (max 14)"
            className="w-48 text-xs px-2.5 py-1.5 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
          <span className="text-[11px] font-semibold text-gray-500">Colour</span>
          {Object.keys(HOME_TAG_STYLES).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setTagColor(c)}
              aria-label={`${c} tag`}
              className={`w-6 h-6 rounded-full ${HOME_TAG_STYLES[c]} ${tagColor === c ? 'ring-2 ring-offset-2 ring-indigo-500' : ''}`}
            />
          ))}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border-2 border-gray-200 px-3 py-2.5">
        <label htmlFor={`home-pin-${chapter._id}`} className="text-sm font-bold text-gray-800">Home screen position</label>
        <select
          id={`home-pin-${chapter._id}`}
          value={homePin}
          onChange={(e) => setHomePin(e.target.value)}
          className="px-3 py-1.5 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500"
        >
          <option value="">Automatic</option>
          <option value="1">1st card</option>
          <option value="2">2nd card</option>
          <option value="3">3rd card</option>
          <option value="4">4th card</option>
        </select>
        {homePin && (
          <label className="flex items-center gap-2 text-sm font-bold text-gray-800 cursor-pointer">
            <input type="checkbox" checked={homePinAll} onChange={(e) => setHomePinAll(e.target.checked)} className="w-4 h-4 accent-indigo-600" />
            For every class
          </label>
        )}
        <span className="text-[11px] text-gray-500 leading-snug basis-full">
          The home screen shows 4 chapter cards. Pick a spot to always show this chapter there, for every student in this class. Tick "For every class" to show it in that spot for students of all classes (e.g. an AI chapter first for everyone); it then wins that spot over a class's own pinned chapter. Spots left on Automatic show the student's in-progress and next chapters. Pinning a spot frees it from any other chapter.
        </span>
      </div>
      <div className="flex items-center gap-3 mt-4">
        <button
          onClick={save}
          disabled={saving}
          className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-bold rounded-md shadow transition-colors"
        >
          {saving ? 'Saving...' : 'Save Chapter Settings'}
        </button>
        {msg && <span className="text-xs font-semibold text-gray-600">{msg}</span>}
      </div>
    </div>
  );
};

const AdminPanel = () => {
  const navigate = useNavigate();
  // The address is the state: /admin/<section>/<sub-tab>?board=&class=&subject=&chapter=&module=
  const params = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [sectionSlug = '', subTab = ''] = String(params['*'] || '').split('/');
  const activeSection = sectionBySlug(sectionSlug) || SECTIONS[0];
  const activeTab = activeSection.id;
  const [examsView, setExamsView] = useState('results');
  const setActiveTab = (id) => {
    const target = SECTIONS.find(sec => sec.id === id);
    if (!target) return;
    // Content and Exams share the chapter picker, so they keep its place in the address
    const keep = ['curriculum', 'exams'].includes(id) ? window.location.search : '';
    navigate(`/admin/${target.slug}${keep}`);
  };
  // Old or wrong addresses land on a real section
  useEffect(() => {
    if (!sectionBySlug(sectionSlug)) navigate(`/admin/${SECTIONS[0].slug}${window.location.search}`, { replace: true });
  }, [sectionSlug]);

  const [boards, setBoards] = useState([]);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [modules, setModules] = useState([]);
  
  // Content path picked so far, restored from the address after a refresh or a shared link
  const fromUrl = useRef({
    board: searchParams.get('board') || '',
    class: searchParams.get('class') || '',
    subject: searchParams.get('subject') || '',
    chapter: searchParams.get('chapter') || '',
    module: searchParams.get('module') || ''
  });
  const [selectedBoard, setSelectedBoard] = useState(fromUrl.current.board);
  const [selectedClass, setSelectedClass] = useState(fromUrl.current.class);
  const [selectedSubject, setSelectedSubject] = useState(fromUrl.current.subject);
  const [selectedChapter, setSelectedChapter] = useState(fromUrl.current.chapter);
  const [selectedModule, setSelectedModule] = useState(fromUrl.current.module);
  // While a level still matches what the address restored, its children are kept, not cleared
  const restoring = (level, value) => Boolean(value) && fromUrl.current[level] === value;

  useEffect(() => {
    if (!['curriculum', 'exams'].includes(activeTab)) return;
    const next = new URLSearchParams();
    if (selectedBoard) next.set('board', selectedBoard);
    if (selectedClass) next.set('class', selectedClass);
    if (selectedSubject) next.set('subject', selectedSubject);
    if (selectedChapter) next.set('chapter', selectedChapter);
    if (selectedModule && activeTab === 'curriculum') next.set('module', selectedModule);
    if (next.toString() !== searchParams.toString()) setSearchParams(next, { replace: true });
  }, [activeTab, selectedBoard, selectedClass, selectedSubject, selectedChapter, selectedModule]);
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Fetch boards on mount
  useEffect(() => {
    fetchBoards();
  }, []);

  const fetchBoards = async () => {
    try {
      setLoading(true);
      const response = await curriculumService.listBoards();
      setBoards(response.data || []);
    } catch (err) {
      setError('Failed to fetch boards');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch classes when board is selected
  useEffect(() => {
    if (selectedBoard) {
      if (restoring('board', selectedBoard)) { fetchClasses(); return; }
      setSelectedClass('');
      setSelectedSubject('');
      setSelectedChapter('');
      setSelectedModule('');
      setClasses([]);
      setSubjects([]);
      setChapters([]);
      setModules([]);
      fetchClasses();
    }
  }, [selectedBoard]);

  const fetchClasses = async () => {
    if (!selectedBoard) return;
    try {
      setLoading(true);
      const response = await curriculumService.listClasses(selectedBoard);
      setClasses(response.data || []);
    } catch (err) {
      setError('Failed to fetch classes');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch subjects when class is selected
  useEffect(() => {
    if (selectedBoard && selectedClass) {
      if (restoring('class', selectedClass)) { fetchSubjects(); return; }
      setSelectedSubject('');
      setSelectedChapter('');
      setSelectedModule('');
      setSubjects([]);
      setChapters([]);
      setModules([]);
      fetchSubjects();
    }
  }, [selectedBoard, selectedClass]);

  const fetchSubjects = async () => {
    if (!selectedBoard || !selectedClass) return;
    // The Gita world is one subject for every class
    if (selectedClass === GITA_CLASS) {
      setSubjects([{ _id: 'gita', name: 'Gita' }]);
      setSelectedSubject('Gita');
      return;
    }
    try {
      setLoading(true);
      const response = await curriculumService.listSubjects(selectedBoard, {
        params: { board: selectedBoard, classTitle: selectedClass }
      });
      setSubjects(response.data || []);
    } catch (err) {
      setError('Failed to fetch subjects');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch chapters when subject is selected
  useEffect(() => {
    if (selectedBoard && selectedSubject) {
      if (restoring('subject', selectedSubject)) { fetchChapters(); return; }
      setSelectedChapter('');
      setSelectedModule('');
      setChapters([]);
      setModules([]);
      fetchChapters();
    }
  }, [selectedBoard, selectedSubject]);

  const fetchChapters = async () => {
    if (!selectedBoard || !selectedSubject) return;
    try {
      setLoading(true);
      const response = selectedClass === GITA_CLASS
        ? await curriculumService.listWorldChapters('gita')
        : await curriculumService.listChapters(
          selectedBoard,
          selectedSubject,
          { classTitle: selectedClass, includeDrafts: true }
        );
      setChapters(response.data || []);
    } catch (err) {
      setError('Failed to fetch chapters');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const [units, setUnits] = useState([]);
  
  const handleToggleComingSoon = async () => {
    const chap = chapters.find(c => c._id === selectedChapter);
    if (!chap) return;
    try {
      setLoading(true);
      const res = await curriculumService.toggleChapterComingSoon(selectedChapter, !chap.comingSoon);
      setChapters(prev => prev.map(c => c._id === selectedChapter ? { ...c, comingSoon: Boolean(res.data.comingSoon) } : c));
    } catch (err) {
      setError('Failed to change Coming soon');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleTogglePublishChapter = async () => {
    if (!selectedChapter) return;
    const chap = chapters.find(c => c._id === selectedChapter);
    if (!chap) return;

    try {
      setLoading(true);
      const res = await curriculumService.toggleChapterPublishStatus(selectedChapter, !chap.isPublished);
      // Update local state without fetching again to avoid cache issues
      setChapters(prev => prev.map(c => c._id === selectedChapter ? { ...c, isPublished: res.data.isPublished } : c));
    } catch (err) {
      setError('Failed to toggle chapter publish status');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch modules and units when chapter is selected
  useEffect(() => {
    if (selectedChapter) {
      if (restoring('chapter', selectedChapter)) { fetchModules(); fetchUnits(); return; }
      setSelectedModule('');
      setModules([]);
      setUnits([]);
      fetchModules();
      fetchUnits();
    }
  }, [selectedChapter]);

  const fetchUnits = async () => {
    if (!selectedChapter) return;
    try {
      const response = await curriculumService.listUnits(selectedChapter, { bypassCache: true });
      setUnits(response.data || []);
    } catch (err) {
      console.error('Failed to fetch units', err);
    }
  };

  const handleUpdateUnit = async (unitId, updateData) => {
    try {
      await curriculumService.updateUnit(unitId, updateData);
      try {
        sessionStorage.removeItem(`unit_list_cache_v1__${selectedChapter}`);
      } catch (_) {}
      fetchUnits();
    } catch (err) {
      setError('Failed to update unit');
      console.error(err);
    }
  };

  const fetchModules = async () => {
    if (!selectedChapter) return;
    try {
      setLoading(true);
      const response = await curriculumService.listModules(selectedChapter, { bypassCache: true });
      setModules(response.data || []);
    } catch (err) {
      setError('Failed to fetch modules');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleBoardChange = (e) => {
    fromUrl.current = {};
    setSelectedBoard(e.target.value);
  };

  const handleClassChange = (e) => {
    fromUrl.current = {};
    setSelectedClass(e.target.value);
  };

  const handleSubjectChange = (e) => {
    fromUrl.current = {};
    setSelectedSubject(e.target.value);
  };

  const handleChapterChange = (e) => {
    fromUrl.current = {};
    setSelectedChapter(e.target.value);
  };

  const handleModuleChange = (e) => {
    fromUrl.current = {};
    setSelectedModule(e.target.value);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* ── Premium Tab Navigation Header ── */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          {/* Panel Title */}
          <div className="flex items-center justify-between py-4 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-sm">
                <span className="text-white text-sm font-black">A</span>
              </div>
              <div>
                <h1 className="text-base font-black text-slate-800 leading-tight">Hoshiyaar Admin</h1>
                <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Control Center</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-xs font-semibold text-slate-400 bg-slate-50 border border-slate-200 px-3 py-1 rounded-full hidden sm:block">
                Admin Mode
              </div>
              <button
                onClick={() => navigate('/home')}
                className="text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-4 py-2 rounded-lg shadow-sm transition-colors flex items-center gap-2"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /></svg>
                Go to Home
              </button>
            </div>
          </div>

          {/* Tab Bar: every section has its own address */}
          <div className="flex gap-1 pt-1 overflow-x-auto no-scrollbar">
            {SECTIONS.map((sec) => (
              <a
                key={sec.id}
                href={`/admin/${sec.slug}`}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; // new tab still works
                  e.preventDefault();
                  setActiveTab(sec.id);
                }}
                className={`flex items-center gap-2 px-4 py-3 text-sm font-bold border-b-2 whitespace-nowrap transition-all duration-200 focus:outline-none ${
                  activeTab === sec.id
                    ? 'border-indigo-600 text-indigo-700 bg-indigo-50/40'
                    : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50 hover:border-slate-300'
                }`}
              >
                <span className="text-base">{sec.icon}</span>
                <span>{sec.label}</span>
              </a>
            ))}
            <a
              href="https://hoshiyaar-image.netlify.app/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 px-4 py-3 text-sm font-bold border-b-2 whitespace-nowrap transition-all duration-200 focus:outline-none border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300"
            >
              <span className="text-base">🖼️</span>
              <span>Image Upload Link ↗</span>
            </a>
          </div>
        </div>
      </div>

      <SectionBoundary key={activeTab}>
      <Suspense fallback={<SectionLoading />}>
      {/* ── Tab Panel: Content Management & Exams ── */}
      {activeTab === 'exams' && (
        <div className="max-w-7xl mx-auto px-4 pt-8">
          {activeTab === 'exams' && (
            <div className="mb-6 flex gap-2" data-exams-view>
              {[['results', '📊 Results'], ['setup', '⚙️ Rules & questions']].map(([k, label]) => (
                <button key={k} type="button" onClick={() => setExamsView(k)}
                  className={`rounded-xl px-4 py-2 text-sm font-black ${examsView === k ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{label}</button>
              ))}
            </div>
          )}
          {examsView === 'results' && <ExamResultsAdmin />}
        </div>
      )}
      {(activeTab === 'curriculum' || (activeTab === 'exams' && examsView === 'setup')) && (
        <div className="max-w-7xl mx-auto py-8 px-4">
          {/* Exam rules: for every chapter (who sees exam mode, what free students get, limits) */}
          {activeTab === 'exams' && <ExamRules />}

          {error && (
            <div className="mb-4 p-4 bg-red-100 border border-red-400 text-red-700 rounded-xl text-sm font-medium">
              {error}
            </div>
          )}

          {/* Cascading Dropdowns */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 mb-6">
            <h2 className="text-xl font-bold text-gray-800 mb-4">Select Content Path</h2>

            <div className={`grid grid-cols-1 ${activeTab === 'curriculum' ? 'md:grid-cols-5' : 'md:grid-cols-4'} gap-4`}>
              {/* Board Dropdown */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Board</label>
                <select
                  value={selectedBoard}
                  onChange={handleBoardChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                  disabled={loading}
                >
                  <option value="">Select Board</option>
                  {boards.map((board) => (
                    <option key={board._id} value={board.name}>{board.name}</option>
                  ))}
                </select>
              </div>

              {/* Class Dropdown */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Class</label>
                <select
                  value={selectedClass}
                  onChange={handleClassChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                  disabled={!selectedBoard || loading}
                >
                  <option value="">Select Class</option>
                  {classes.map((cls) => (
                    <option key={cls._id} value={cls.name}>{cls.name}</option>
                  ))}
                  <option value={GITA_CLASS}>Gita (all classes)</option>
                </select>
              </div>

              {/* Subject Dropdown */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Subject</label>
                <select
                  value={selectedSubject}
                  onChange={handleSubjectChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                  disabled={!selectedBoard || !selectedClass || loading}
                >
                  <option value="">Select Subject</option>
                  {subjects.map((subject) => (
                    <option key={subject._id} value={subject.name}>{subject.name}</option>
                  ))}
                </select>
              </div>

              {/* Chapter Dropdown */}
              <div>
                <div className="flex justify-between items-end mb-2">
                  <label className="block text-sm font-medium text-gray-700">Chapter</label>
                  {selectedChapter && chapters.find(c => c._id === selectedChapter) && (
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${chapters.find(c => c._id === selectedChapter).isPublished ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                        {chapters.find(c => c._id === selectedChapter).isPublished ? 'Published' : 'Draft'}
                      </span>
                      <button 
                        onClick={handleTogglePublishChapter}
                        className="text-xs text-indigo-600 hover:text-indigo-800 underline"
                      >
                        {chapters.find(c => c._id === selectedChapter).isPublished ? 'Unpublish' : 'Publish'}
                      </button>
                      {chapters.find(c => c._id === selectedChapter).comingSoon && (
                        <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-orange-100 text-orange-700">Coming soon</span>
                      )}
                      <button
                        data-admin-coming-soon
                        onClick={handleToggleComingSoon}
                        title="Coming soon: students see the chapter with a Coming soon tag but cannot open it"
                        className="text-xs text-orange-600 hover:text-orange-800 underline"
                      >
                        {chapters.find(c => c._id === selectedChapter).comingSoon ? 'Make available' : 'Mark coming soon'}
                      </button>
                    </div>
                  )}
                </div>
                <select
                  value={selectedChapter}
                  onChange={handleChapterChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                  disabled={!selectedBoard || !selectedSubject || loading}
                >
                  <option value="">Select Chapter</option>
                  {chapters.map((chapter) => (
                    <option key={chapter._id} value={chapter._id}>{chapter.title}</option>
                  ))}
                </select>
              </div>

              {/* Module Dropdown */}
              {activeTab === 'curriculum' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Module</label>
                  <select
                    value={selectedModule}
                    onChange={handleModuleChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                    disabled={!selectedChapter || loading}
                  >
                    <option value="">Select Module</option>
                    {modules.map((module) => (
                      <option key={module._id} value={module._id}>{module.title}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          {selectedChapter && activeTab === 'curriculum' && chapters.find(c => c._id === selectedChapter) && (
            <ChapterDisplayCard
              chapter={chapters.find(c => c._id === selectedChapter)}
              onSaved={(saved) => setChapters(prev => prev.map(c => {
                if (c._id === saved._id) return { ...c, mapStyle: saved.mapStyle, backgroundImage: saved.backgroundImage, youngExplorers: saved.youngExplorers, homePin: saved.homePin ?? null, homePinAll: Boolean(saved.homePinAll), iconUrl: saved.iconUrl || null, iconEmoji: saved.iconEmoji || null, homeTag: saved.homeTag || null };
                // The server frees the spot from any other chapter in the class
                return saved.homePin && c.homePin === saved.homePin ? { ...c, homePin: null } : c;
              }))}
            />
          )}

          {/* Unit Management section when chapter is selected */}
          {selectedChapter && units.length > 0 && activeTab === 'curriculum' && (
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 mb-6">
              <h2 className="text-xl font-semibold text-gray-800 mb-4">Unit Image &amp; Background Settings</h2>
              <div className="grid grid-cols-1 gap-4">
                {units.map((unit) => (
                  <UnitEditRow key={unit._id} unit={unit} onUpdateUnit={handleUpdateUnit} />
                ))}
              </div>
            </div>
          )}

          {/* Content Editor */}
          {selectedModule && activeTab === 'curriculum' && (
            <ContentEditor
              moduleId={selectedModule}
              moduleTitle={modules.find(m => m._id === selectedModule)?.title || ''}
              boardTitle={selectedBoard}
              classTitle={selectedClass}
              subjectTitle={selectedSubject}
              chapterId={selectedChapter}
              chapterTitle={chapters.find(c => c._id === selectedChapter)?.title || ''}
            />
          )}

          {/* Exam Manager */}
          {selectedChapter && activeTab === 'exams' && (
            <div className="mt-8 border-t border-slate-200 pt-8">
              <h2 className="text-2xl font-black text-slate-800 mb-4 px-2">Exam questions</h2>
              <ExamQuestionsManager 
                chapterId={selectedChapter}
                chapterTitle={chapters.find(c => c._id === selectedChapter)?.title || ''}
              />
            </div>
          )}
        </div>
      )}

      {/* ── Tab Panel: Blog Manager ── */}
      {activeTab === 'blogs' && (
        <div className="max-w-7xl mx-auto py-8 px-4">
          <div className="mb-6">
            <h2 className="text-2xl font-black text-slate-800">Blog Management</h2>
            <p className="text-sm text-slate-500 font-medium mt-1">
              Create, edit, and manage articles for the Hoshiyaar blog.
            </p>
          </div>
          <BlogManager />
        </div>
      )}

      {/* ── Tab Panel: System Settings ── */}
      {activeTab === 'settings' && (
        <div className="max-w-7xl mx-auto py-8 px-4">
          <div className="mb-6">
            <h2 className="text-2xl font-black text-slate-800">System Settings</h2>
            <p className="text-sm text-slate-500 font-medium mt-1">
              Configure global app settings like homepage videos and carousel slides.
            </p>
          </div>
          <SystemSettingsManager />
        </div>
      )}

      {/* ── Tab Panel: Payments & Subscriptions ── */}
      {activeTab === 'payments' && (
        <div className="max-w-7xl mx-auto py-8 px-4">
          <PaymentManager subTab={subTab} onSubTab={(sub) => navigate(`/admin/payments/${sub}`)} />
        </div>
      )}

      {/* ── Tab Panel: User Analytics & Tracking ── */}
      {activeTab === 'analytics' && (
        <div className="max-w-7xl mx-auto py-8 px-4">
          <div className="mb-6">
            <h2 className="text-2xl font-black text-slate-800">User Analytics &amp; Tracking</h2>
            <p className="text-sm text-slate-500 font-medium mt-1">
              Comprehensive student progress, active session durations, accuracy rates, and engagement metrics across all users.
            </p>
          </div>
          <UserAnalytics />
        </div>
      )}

      {/* ── Tab Panel: Notification Analytics ── */}
      {activeTab === 'notification_analytics' && (
        <div className="max-w-7xl mx-auto py-8 px-4">
          <NotificationAnalytics />
        </div>
      )}

      {activeTab === 'whatsapp_campaigns' && (
        <div className="max-w-7xl mx-auto py-8 px-4">
          <WhatsappCampaigns />
        </div>
      )}

      {activeTab === 'cloudinary_usage' && (
        <div className="max-w-7xl mx-auto py-8 px-4">
          <CloudinaryUsage />
        </div>
      )}

      {/* ── Tab Panel: Reported Issues ── */}
      {activeTab === 'reports' && (
        <div className="max-w-7xl mx-auto py-8 px-4">
          <ReportManager />
        </div>
      )}

      {/* ── Tab Panel: Audio & Voice Studio ── */}
      {activeTab === 'audio_voice' && (
        <div className="max-w-7xl mx-auto py-8 px-4">
          <AudioVoiceManager />
        </div>
      )}

      {/* ── Tab Panel: Character Images ── */}
      {activeTab === 'character_images' && (
        <div className="max-w-7xl mx-auto py-8 px-4">
          <CharacterImageManager />
        </div>
      )}

      {/* ── Tab Panel: Home Pictures ── */}
      {activeTab === 'home_art' && (
        <div className="max-w-7xl mx-auto py-8 px-4">
          <HomeArtManager />
        </div>
      )}

      {/* ── Tab Panel: Glyph Library ── */}
      {activeTab === 'glyphs' && (
        <div className="max-w-7xl mx-auto py-8 px-4">
          <GlyphManager />
        </div>
      )}
      </Suspense>
      </SectionBoundary>
    </div>
  );
};

export default AdminPanel;

