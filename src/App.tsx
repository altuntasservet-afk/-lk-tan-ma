import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  ExternalLink,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  Volume2,
} from 'lucide-react';
import { AddVideoModal } from './components/AddVideoModal';
import { PhraseCoachSection } from './components/PhraseCoachSection';
import { VideoCard } from './components/VideoCard';
import { VideoTheaterModal } from './components/VideoTheaterModal';
import { CURATED_VIDEOS } from './data/curatedVideos';
import {
  GroundingSource,
  LevelType,
  LiveSearchResponse,
  PlatformType,
  ScenarioType,
  VideoItem,
} from './types/video';
import { speakFrench } from './utils/speech';

const STORAGE_SAVED_KEY = 'parlons_saved_video_ids_v2';
const STORAGE_ADDED_KEY = 'parlons_added_videos_v2';

const PLATFORMS: Array<'Tümü' | PlatformType> = [
  'Tümü',
  'YouTube',
  'YouTube Shorts',
  'Instagram Reels',
  'TikTok',
];

const SCENARIOS: Array<'Tümü' | ScenarioType> = [
  'Tümü',
  'Günlük Tanışma',
  'Sokak Röportajı',
  'Kafede & Sosyal',
  'İş & Resmi',
];

const LEVELS: Array<'Tümü' | LevelType> = ['Tümü', 'A1 Başlangıç', 'A2 Temel', 'B1 Orta'];

const QUICK_SEARCH_TOPICS = [
  'Kafede Fransızca ilk tanışma',
  'Paris sokak röportajı kendini tanıtma',
  'Fransızca tanışma YouTube Shorts',
  'İş görüşmesinde Fransızca tanışma',
];

export default function App() {
  const [customVideos, setCustomVideos] = useState<VideoItem[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_ADDED_KEY);
      return raw ? (JSON.parse(raw) as VideoItem[]) : [];
    } catch {
      return [];
    }
  });

  const [savedIds, setSavedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_SAVED_KEY);
      return raw ? (JSON.parse(raw) as string[]) : ['yt-ymPWksz-UUc'];
    } catch {
      return ['yt-ymPWksz-UUc'];
    }
  });

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [liveVideos, setLiveVideos] = useState<VideoItem[]>([]);
  const [groundingSources, setGroundingSources] = useState<GroundingSource[]>([]);
  const [searchSummary, setSearchSummary] = useState<string | null>(null);

  // Filter state
  const [selectedPlatform, setSelectedPlatform] = useState<'Tümü' | PlatformType>('Tümü');
  const [selectedScenario, setSelectedScenario] = useState<'Tümü' | ScenarioType>('Tümü');
  const [selectedLevel, setSelectedLevel] = useState<'Tümü' | LevelType>('Tümü');
  const [showSavedOnly, setShowSavedOnly] = useState(false);

  // Modals
  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SAVED_KEY, JSON.stringify(savedIds));
    } catch {
      // ignore storage quota errors
    }
  }, [savedIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ADDED_KEY, JSON.stringify(customVideos));
    } catch {
      // ignore storage quota errors
    }
  }, [customVideos]);

  const allLibraryVideos = useMemo(() => {
    // Combine custom/pinned live videos and curated editorial videos without duplicate IDs
    const seen = new Set<string>();
    const merged: VideoItem[] = [];
    for (const v of [...customVideos, ...CURATED_VIDEOS]) {
      if (!seen.has(v.id)) {
        seen.add(v.id);
        merged.push(v);
      }
    }
    return merged;
  }, [customVideos]);

  const filteredVideos = useMemo(() => {
    return allLibraryVideos.filter((v) => {
      if (showSavedOnly && !savedIds.includes(v.id)) return false;
      if (selectedPlatform !== 'Tümü' && v.platform !== selectedPlatform) return false;
      if (selectedScenario !== 'Tümü' && v.scenario !== selectedScenario) return false;
      if (selectedLevel !== 'Tümü' && v.level !== selectedLevel) return false;
      return true;
    });
  }, [allLibraryVideos, showSavedOnly, savedIds, selectedPlatform, selectedScenario, selectedLevel]);

  const savedVideosList = useMemo(() => {
    const combined = [...liveVideos, ...allLibraryVideos];
    const seen = new Set<string>();
    return combined.filter((v) => {
      if (!savedIds.includes(v.id) || seen.has(v.id)) return false;
      seen.add(v.id);
      return true;
    });
  }, [liveVideos, allLibraryVideos, savedIds]);

  const toggleSaveVideo = (id: string) => {
    const liveMatch = liveVideos.find((v) => v.id === id);
    if (liveMatch && !customVideos.some((c) => c.id === id)) {
      setCustomVideos((prev) => [liveMatch, ...prev]);
    }
    setSavedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [id, ...prev]
    );
  };

  const runLiveSearch = async (queryText: string) => {
    const trimmed = queryText.trim();
    if (!trimmed) return;

    setSearchQuery(trimmed);
    setIsSearching(true);
    setSearchError(null);

    try {
      const res = await fetch('/api/videos/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: trimmed,
          platform: selectedPlatform,
          scenario: selectedScenario,
          level: selectedLevel,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Video araması tamamlanamadı.');
      }

      const payload = data as LiveSearchResponse;
      setLiveVideos(payload.videos || []);
      setGroundingSources(payload.groundingSources || []);
      setSearchSummary(payload.searchSummary || null);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Arama sırasında bir hata oluştu.');
    } finally {
      setIsSearching(false);
    }
  };

  const handleSearchFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    runLiveSearch(searchQuery || 'Fransızca ilk tanışma');
  };

  const handleVideoAdded = (video: VideoItem) => {
    setCustomVideos((prev) => [video, ...prev]);
    setSavedIds((prev) => (prev.includes(video.id) ? prev : [video.id, ...prev]));
    setActiveVideo(video);
  };

  const resetFilters = () => {
    setSelectedPlatform('Tümü');
    setSelectedScenario('Tümü');
    setSelectedLevel('Tümü');
    setShowSavedOnly(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#1A1917]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-[#FAF9F6]/95 backdrop-blur-sm border-b border-[#E5E0D8]">
        <div className="max-w-[1280px] mx-auto px-6 md:px-10 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element wordmark */}
          <a
            href="#top"
            className="font-serif text-xl font-bold tracking-tight text-[#1A1917] whitespace-nowrap shrink-0"
          >
            Parlons
          </a>

          {/* Zone 2: 4 single-line nav links */}
          <nav
            aria-label="Ana gezinme"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#57534E]"
          >
            <a
              href="#canli-ara"
              className="hover:text-[#1A1917] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Canlı Ara
            </a>
            <a
              href="#secki"
              className="hover:text-[#1A1917] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Seçki
            </a>
            <a
              href="#ifadeler"
              className="hover:text-[#1A1917] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              İfadeler
            </a>
            <a
              href="#kaydedilenler"
              className="hover:text-[#1A1917] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Kaydedilenler
            </a>
          </nav>

          {/* Zone 3: 1 primary CTA */}
          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1D3557] rounded-lg hover:bg-[#162844] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Video Ekle</span>
          </button>
        </div>
      </header>

      <main id="top" className="flex-1 max-w-[1280px] w-full mx-auto px-6 md:px-10">
        {/* Split Hero Section */}
        <section id="canli-ara" className="py-10 md:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            {/* Left Typographic & Search Column */}
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-semibold tracking-wide text-[#C84B31]">
                Fransızca İlk Tanışma ve Konuşma Kürasyonu
              </p>

              <h1 className="mt-3 text-4xl md:text-5xl font-semibold tracking-tight leading-[1.12] text-[#1A1917]">
                Sosyal Medyadaki En İyi Fransızca Tanışma Videolarını Bulun
              </h1>

              <p className="mt-4 text-base leading-relaxed text-[#57534E] max-w-xl">
                YouTube, Instagram Reels, TikTok ve Dailymotion üzerinde yayınlanan kaliteli
                kendini tanıtma, sokak röportajı ve kafede tanışma videolarını tek yerden
                arayın; içindeki Fransızca kalıpları telaffuzuyla çalışın.
              </p>

              {/* Live Video Search Form */}
              <form onSubmit={handleSearchFormSubmit} className="mt-7">
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-[#6B665E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Örn: Paris sokak röportajı, kafede tanışma, A1..."
                      aria-label="Sosyal medyada Fransızca ilk tanışma videosu ara"
                      className="w-full h-12 pl-10 pr-4 text-sm bg-white border border-[#E5E0D8] rounded-lg text-[#1A1917] placeholder:text-[#8C857B] focus:outline-none focus:border-[#1D3557]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isSearching}
                    className="h-12 px-6 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white bg-[#C84B31] rounded-lg hover:bg-[#B23F27] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                  >
                    {isSearching ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Aranıyor...</span>
                      </>
                    ) : (
                      <span>Canlı Ara</span>
                    )}
                  </button>
                </div>

                {/* Quick search triggers */}
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#6B665E]">
                  <span className="font-medium text-[#1A1917]">Hızlı aramalar:</span>
                  {QUICK_SEARCH_TOPICS.map((topic) => (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => runLiveSearch(topic)}
                      className="hover:text-[#C84B31] underline underline-offset-4 decoration-[#D6CFC5] hover:decoration-[#C84B31] transition-colors text-left"
                    >
                      {topic}
                    </button>
                  ))}
                </div>
              </form>
            </div>

            {/* Right Visual Anchor */}
            <div className="lg:col-span-6">
              <div className="relative h-72 sm:h-96 lg:h-full min-h-[360px] w-full rounded-xl overflow-hidden border border-[#E5E0D8] bg-[#1D3557]">
                <img
                  src="/src/assets/images/hero_paris_cafe_1795814550680.jpg"
                  alt="Paris'te bir kafede ilk kez tanışıp sohbet eden iki kişi"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4 text-white">
                  <div className="max-w-md">
                    <p className="text-xs text-white/80">
                      Örnek İlk Tanışma · Kafede Sohbet
                    </p>
                    <p className="mt-1 font-serif italic text-lg md:text-xl leading-snug">
                      “Bonjour, moi c’est Claire ! Enchantée de faire votre connaissance.”
                    </p>
                    <p className="mt-1 text-xs text-white/85">
                      Merhaba, ben Claire! Tanıştığımıza memnun oldum.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      speakFrench(
                        'Bonjour, moi c’est Claire ! Enchantée de faire votre connaissance.',
                        0.9
                      )
                    }
                    aria-label="Örnek cümleyi dinle"
                    className="shrink-0 h-10 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold bg-white text-[#1A1917] rounded-lg hover:bg-[#FAF9F6] transition-colors whitespace-nowrap"
                  >
                    <Volume2 className="w-4 h-4 text-[#C84B31]" />
                    <span>Dinle</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Full-width 4-column editorial summary strip below Hero Split */}
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-8 border-t border-[#E5E0D8]">
            <div>
              <p className="text-sm font-semibold text-[#1A1917]">01. Çoklu Platform Taraması</p>
              <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
                YouTube, TikTok, Instagram Reels ve Dailymotion kaynaklarından gerçek videolar.
              </p>
            </div>
            <div>
              <p className="text-sm font-semibold text-[#1A1917]">02. A1–B1 Seviye Uyumu</p>
              <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
                Sokak dilinden resmi iş görüşmelerine kadar seviyeye göre ayrılmış örnekler.
              </p>
            </div>
            <div>
              <p className="text-sm font-semibold text-[#1A1917]">03. Telaffuz ve Fonetik</p>
              <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
                Her videodaki kilit cümleler için 1x ve 0.75x hızında Fransızca seslendirme.
              </p>
            </div>
            <div>
              <p className="text-sm font-semibold text-[#1A1917]">04. Kişisel Video Arşivi</p>
              <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
                Bulduğunuz sosyal medya bağlantılarını analiz edip kendi seçkinize ekleyin.
              </p>
            </div>
          </div>
        </section>

        {/* Live Search Results Section (appears when searching or results exist) */}
        {(isSearching || searchError || liveVideos.length > 0) && (
          <section className="py-10 border-t border-[#E5E0D8]">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
              <div>
                <p className="text-xs font-semibold text-[#C84B31]">
                  Canlı Web ve Sosyal Medya Taraması
                </p>
                <h2 className="mt-1 text-2xl font-semibold text-[#1A1917]">
                  “{searchQuery}” İçin Bulunan Videolar
                </h2>
                {searchSummary && (
                  <p className="mt-1 text-sm text-[#57534E] max-w-2xl">{searchSummary}</p>
                )}
              </div>

              {!isSearching && (
                <button
                  type="button"
                  onClick={() => {
                    setLiveVideos([]);
                    setGroundingSources([]);
                    setSearchSummary(null);
                    setSearchError(null);
                  }}
                  className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] bg-white border border-[#E5E0D8] rounded-lg hover:text-[#1A1917] hover:bg-[#F3F1EC] self-start sm:self-auto"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Arama Sonuçlarını Gizle</span>
                </button>
              )}
            </div>

            {isSearching && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[0, 1, 2].map((skeleton) => (
                  <div
                    key={skeleton}
                    className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4 animate-pulse"
                  >
                    <div className="aspect-[4/3] w-full bg-[#EFECE6] rounded-lg" />
                    <div className="h-3 w-1/2 bg-[#EFECE6] rounded" />
                    <div className="h-5 w-4/5 bg-[#EFECE6] rounded" />
                    <div className="h-10 w-full bg-[#EFECE6] rounded" />
                  </div>
                ))}
              </div>
            )}

            {searchError && (
              <div className="p-5 bg-white border border-[#C84B31]/40 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-[#9B2C16]">
                    Canlı arama tamamlanamadı
                  </p>
                  <p className="mt-1 text-xs text-[#57534E]">{searchError}</p>
                </div>
                <button
                  type="button"
                  onClick={() => runLiveSearch(searchQuery)}
                  className="h-9 px-4 text-xs font-semibold text-white bg-[#C84B31] rounded-lg hover:bg-[#B23F27] shrink-0"
                >
                  Tekrar Dene
                </button>
              </div>
            )}

            {!isSearching && liveVideos.length > 0 && (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {liveVideos.map((video) => (
                    <VideoCard
                      key={video.id}
                      video={video}
                      isSaved={savedIds.includes(video.id)}
                      onToggleSave={toggleSaveVideo}
                      onOpen={setActiveVideo}
                    />
                  ))}
                </div>

                {groundingSources.length > 0 && (
                  <div className="mt-6 p-5 bg-white border border-[#E5E0D8] rounded-xl">
                    <h3 className="text-sm font-semibold text-[#1A1917] font-sans">
                      Doğrulanan Kaynak Bağlantıları
                    </h3>
                    <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
                      {groundingSources.slice(0, 8).map((source, idx) => (
                        <a
                          key={`${source.uri}-${idx}`}
                          href={source.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs text-[#1D3557] hover:text-[#C84B31] hover:underline max-w-xs truncate"
                        >
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{source.title}</span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {/* Curated Library Section */}
        <section id="secki" className="py-12 border-t border-[#E5E0D8]">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-xs font-semibold tracking-wide text-[#1D3557]">
                Editör Seçkisi ve Video Kütüphanesi
              </p>
              <h2 className="mt-1.5 text-2xl md:text-3xl font-semibold text-[#1A1917]">
                İyi Hazırlanmış Fransızca Tanışma Videoları
              </h2>
            </div>
            <p className="text-xs font-mono tabular-nums text-[#6B665E]">
              {filteredVideos.length} video listeleniyor
            </p>
          </div>

          {/* Interactive Filter Controls */}
          <div className="p-4 bg-white border border-[#E5E0D8] rounded-xl mb-8 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Platform segmented tabs */}
              <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F3F1EC] rounded-lg">
                {PLATFORMS.map((platform) => (
                  <button
                    key={platform}
                    type="button"
                    onClick={() => setSelectedPlatform(platform)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      selectedPlatform === platform
                        ? 'bg-white text-[#1A1917] shadow-sm'
                        : 'text-[#57534E] hover:text-[#1A1917]'
                    }`}
                  >
                    {platform}
                  </button>
                ))}
              </div>

              {/* Saved toggle & Level selector */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 p-1 bg-[#F3F1EC] rounded-lg">
                  {LEVELS.map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setSelectedLevel(lvl)}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        selectedLevel === lvl
                          ? 'bg-white text-[#1A1917] shadow-sm'
                          : 'text-[#57534E] hover:text-[#1A1917]'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setShowSavedOnly((prev) => !prev)}
                  className={`h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    showSavedOnly
                      ? 'bg-[#C84B31] text-white border-[#C84B31]'
                      : 'bg-white text-[#57534E] border-[#E5E0D8] hover:text-[#1A1917]'
                  }`}
                >
                  <Bookmark className={`w-3.5 h-3.5 ${showSavedOnly ? 'fill-current' : ''}`} />
                  <span>Kaydedilenler ({savedIds.length})</span>
                </button>
              </div>
            </div>

            {/* Scenario filter strip */}
            <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#EFECE6]">
              <span className="text-xs font-medium text-[#6B665E] mr-1">Ortam:</span>
              {SCENARIOS.map((scenario) => (
                <button
                  key={scenario}
                  type="button"
                  onClick={() => setSelectedScenario(scenario)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    selectedScenario === scenario
                      ? 'bg-[#1D3557] text-white'
                      : 'bg-[#FAF9F6] text-[#57534E] border border-[#E5E0D8] hover:text-[#1A1917]'
                  }`}
                >
                  {scenario}
                </button>
              ))}
            </div>
          </div>

          {/* Video Grid */}
          {filteredVideos.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredVideos.map((video) => (
                <VideoCard
                  key={video.id}
                  video={video}
                  isSaved={savedIds.includes(video.id)}
                  onToggleSave={toggleSaveVideo}
                  onOpen={setActiveVideo}
                />
              ))}
            </div>
          ) : (
            <div className="py-14 px-6 bg-white border border-[#E5E0D8] rounded-xl text-center">
              <p className="font-serif text-xl text-[#1A1917]">
                Seçili filtrelere uygun video bulunamadı
              </p>
              <p className="mt-2 text-sm text-[#57534E]">
                Filtreleri sıfırlayabilir veya yukarıdaki canlı arama çubuğuyla sosyal medyadan
                yeni videolar arayabilirsiniz.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-5 h-10 px-5 inline-flex items-center gap-2 text-xs font-semibold text-white bg-[#1D3557] rounded-lg hover:bg-[#162844]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Filtreleri Sıfırla</span>
              </button>
            </div>
          )}
        </section>

        {/* Saved Watchlist Section */}
        <section id="kaydedilenler" className="py-12 border-t border-[#E5E0D8]">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-xs font-semibold tracking-wide text-[#1D3557]">
                Kişisel Çalışma Listeniz
              </p>
              <h2 className="mt-1.5 text-2xl font-semibold text-[#1A1917]">
                Kaydedilen Tanışma Videoları
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className="text-xs font-semibold text-[#C84B31] hover:underline underline-offset-4 self-start sm:self-auto"
            >
              + Yeni Sosyal Medya Videosu Ekle
            </button>
          </div>

          {savedVideosList.length > 0 ? (
            <div className="bg-white border border-[#E5E0D8] rounded-xl divide-y divide-[#EFECE6]">
              {savedVideosList.map((video) => (
                <div
                  key={video.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B665E]">
                      <span className="font-semibold text-[#1D3557]">{video.platform}</span>
                      <span aria-hidden="true">·</span>
                      <span>{video.creator}</span>
                      <span aria-hidden="true">·</span>
                      <span>{video.level}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{video.duration}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveVideo(video)}
                      className="mt-1 text-left font-serif text-lg font-medium text-[#1A1917] hover:text-[#1D3557] transition-colors"
                    >
                      {video.title}
                    </button>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setActiveVideo(video)}
                      className="h-9 px-3.5 text-xs font-semibold text-white bg-[#1D3557] rounded-lg hover:bg-[#162844] transition-colors whitespace-nowrap"
                    >
                      Aç & Çalış
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleSaveVideo(video.id)}
                      className="h-9 px-3 text-xs font-medium text-[#57534E] border border-[#E5E0D8] rounded-lg hover:text-[#C84B31] hover:border-[#C84B31]/40 transition-colors whitespace-nowrap"
                    >
                      Listeden Çıkar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-6 bg-white border border-[#E5E0D8] rounded-xl text-sm text-[#57534E]">
              Henüz kaydedilmiş videonuz yok. Beğendiğiniz videoların üzerindeki “Kaydet”
              düğmesine basarak burada kendi çalışma listenizi oluşturabilirsiniz.
            </div>
          )}
        </section>

        {/* Interactive Phrasebook & Introduction Coach */}
        <PhraseCoachSection />
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#E5E0D8] bg-white">
        <div className="max-w-[1280px] mx-auto px-6 md:px-10 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#6B665E]">
          <div>
            <span className="font-serif text-sm font-semibold text-[#1A1917]">Parlons</span>
            <span className="mx-2" aria-hidden="true">
              ·
            </span>
            <span>Fransızca İlk Tanışma Videoları Keşif ve Kürasyon Platformu</span>
          </div>
          <div className="flex items-center gap-5">
            <a href="#canli-ara" className="hover:text-[#1A1917] transition-colors">
              Canlı Ara
            </a>
            <a href="#secki" className="hover:text-[#1A1917] transition-colors">
              Seçki
            </a>
            <a href="#ifadeler" className="hover:text-[#1A1917] transition-colors">
              İfadeler
            </a>
          </div>
        </div>
      </footer>

      {/* Modals */}
      <VideoTheaterModal
        video={activeVideo}
        isSaved={activeVideo ? savedIds.includes(activeVideo.id) : false}
        onToggleSave={toggleSaveVideo}
        onClose={() => setActiveVideo(null)}
        onSearchRelated={(q) => runLiveSearch(q)}
      />

      <AddVideoModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onVideoAdded={handleVideoAdded}
      />
    </div>
  );
}
