import { useEffect, useState } from 'react';
import { Bookmark, ExternalLink, Search, Volume2, X } from 'lucide-react';
import { VideoItem } from '../types/video';
import { speakFrench, stopFrenchSpeech } from '../utils/speech';

interface VideoTheaterModalProps {
  video: VideoItem | null;
  isSaved: boolean;
  onToggleSave: (id: string) => void;
  onClose: () => void;
  onSearchRelated: (query: string) => void;
}

export function VideoTheaterModal({
  video,
  isSaved,
  onToggleSave,
  onClose,
  onSearchRelated,
}: VideoTheaterModalProps) {
  const [activePhraseIndex, setActivePhraseIndex] = useState<number | null>(null);
  const [slowMode, setSlowMode] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopFrenchSpeech();
        onClose();
      }
    };
    if (video) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [video, onClose]);

  useEffect(() => {
    return () => {
      stopFrenchSpeech();
    };
  }, [video?.id]);

  if (!video) return null;

  const handleSpeak = (text: string, idx: number) => {
    setActivePhraseIndex(idx);
    speakFrench(text, slowMode ? 0.75 : 1.0, () => {
      setActivePhraseIndex((current) => (current === idx ? null : current));
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 md:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="theater-modal-title"
      onClick={() => {
        stopFrenchSpeech();
        onClose();
      }}
    >
      <div
        className="w-full max-w-6xl bg-[#FAF9F6] border border-[#E5E0D8] rounded-xl overflow-hidden shadow-2xl my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 bg-white border-b border-[#E5E0D8]">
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
            <h2
              id="theater-modal-title"
              className="mt-1 text-xl md:text-2xl font-semibold text-[#1A1917] truncate"
            >
              {video.title}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onToggleSave(video.id)}
              className={`h-10 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                isSaved
                  ? 'border-[#C84B31] text-[#C84B31] bg-[#C84B31]/5'
                  : 'border-[#E5E0D8] text-[#1A1917] bg-white hover:bg-[#F3F1EC]'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
              <span>{isSaved ? 'Kaydedildi' : 'Kaydet'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                stopFrenchSpeech();
                onClose();
              }}
              aria-label="Pencereyi kapat"
              className="h-10 px-3 inline-flex items-center gap-1.5 text-xs font-medium rounded-lg border border-[#E5E0D8] bg-white text-[#1A1917] hover:bg-[#F3F1EC] transition-colors"
            >
              <X className="w-4 h-4" />
              <span className="hidden sm:inline">Kapat</span>
            </button>
          </div>
        </div>

        {/* Main split stage */}
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left video / dialogue stage */}
          <div className="lg:col-span-7 p-6 bg-white border-b lg:border-b-0 lg:border-r border-[#E5E0D8] flex flex-col gap-5">
            {video.embedId ? (
              <div className="aspect-video w-full rounded-lg overflow-hidden bg-black border border-[#E5E0D8]">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${video.embedId}?rel=0&autoplay=1`}
                  title={video.title}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            ) : (
              <div className="relative aspect-video w-full rounded-lg overflow-hidden bg-[#1D3557] border border-[#E5E0D8]">
                {(video.thumbnailUrl || video.thumbnailPath) ? (
                  <>
                    <img
                      src={video.thumbnailUrl || video.thumbnailPath}
                      alt={video.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/20" />
                  </>
                ) : null}
                <div className="absolute inset-0 p-6 flex flex-col justify-end text-white">
                  <p className="text-xs font-medium text-white/80">
                    {video.platform} · {video.creator}
                  </p>
                  <p className="mt-1 font-serif text-xl md:text-2xl leading-snug max-w-xl">
                    {video.title}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <a
                      href={video.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#C84B31] text-white rounded-lg hover:bg-[#B23F27] transition-colors whitespace-nowrap"
                    >
                      <ExternalLink className="w-4 h-4" />
                      {video.platform} Üzerinde Videoyu Aç
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSearchRelated(`${video.creator} Fransızca tanışma`);
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-white/15 backdrop-blur-sm text-white border border-white/25 rounded-lg hover:bg-white/25 transition-colors whitespace-nowrap"
                    >
                      <Search className="w-4 h-4" />
                      Doğrudan Video Bağlantısı Ara
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Editorial rationale & summary */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-lg bg-[#FAF9F6] border border-[#E5E0D8]">
                <h3 className="text-sm font-semibold text-[#1A1917] font-sans">
                  İçerik Özeti
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#57534E]">{video.summary}</p>
              </div>
              <div className="p-4 rounded-lg bg-[#FAF9F6] border border-[#E5E0D8]">
                <h3 className="text-sm font-semibold text-[#1A1917] font-sans">
                  Neden İyi Hazırlanmış?
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#57534E]">
                  {video.whyWellPrepared}
                </p>
              </div>
            </div>

            {/* Dialogue preview if present */}
            {video.dialoguePreview && video.dialoguePreview.length > 0 && (
              <div className="p-4 rounded-lg bg-[#FAF9F6] border border-[#E5E0D8]">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h3 className="text-sm font-semibold text-[#1A1917] font-sans">
                    Örnek Tanışma Diyaloğu
                  </h3>
                  <span className="text-xs text-[#6B665E]">Satıra tıklayarak dinleyin</span>
                </div>
                <div className="divide-y divide-[#E5E0D8]">
                  {video.dialoguePreview.map((line, i) => (
                    <div
                      key={i}
                      className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-medium text-[#1A1917]">
                          <span className="text-[#1D3557] font-semibold mr-2">
                            {line.speaker}:
                          </span>
                          {line.french}
                        </p>
                        <p className="mt-0.5 text-xs text-[#6B665E]">{line.turkish}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => speakFrench(line.french, slowMode ? 0.75 : 1.0)}
                        aria-label={`Diyaloğu dinle: ${line.french}`}
                        className="shrink-0 w-9 h-9 inline-flex items-center justify-center rounded-lg border border-[#E5E0D8] bg-white text-[#1D3557] hover:bg-[#F3F1EC] transition-colors"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right phrase deck */}
          <div className="lg:col-span-5 p-6 flex flex-col justify-between gap-5">
            <div>
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#E5E0D8]">
                <div>
                  <h3 className="text-base font-semibold text-[#1A1917] font-sans">
                    Videodan Anahtar İfadeler
                  </h3>
                  <p className="text-xs text-[#6B665E]">
                    Fransızca telaffuzunu normal veya yavaş hızda dinleyin
                  </p>
                </div>

                {/* Speed segmented control */}
                <div className="inline-flex items-center p-0.5 bg-[#EFECE6] rounded-lg shrink-0">
                  <button
                    type="button"
                    onClick={() => setSlowMode(false)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                      !slowMode ? 'bg-white text-[#1A1917] shadow-sm' : 'text-[#6B665E]'
                    }`}
                  >
                    1.0x
                  </button>
                  <button
                    type="button"
                    onClick={() => setSlowMode(true)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                      slowMode ? 'bg-white text-[#1A1917] shadow-sm' : 'text-[#6B665E]'
                    }`}
                  >
                    0.75x Yavaş
                  </button>
                </div>
              </div>

              <div className="mt-4 space-y-3">
                {video.keyPhrases.length > 0 ? (
                  video.keyPhrases.map((phrase, idx) => {
                    const isPlaying = activePhraseIndex === idx;
                    return (
                      <div
                        key={idx}
                        className={`p-4 rounded-lg border transition-colors ${
                          isPlaying
                            ? 'bg-white border-[#1D3557]'
                            : 'bg-white border-[#E5E0D8]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-serif text-base font-medium text-[#1A1917]">
                              {phrase.french}
                            </p>
                            {phrase.phonetic && (
                              <p className="mt-1 font-mono text-xs text-[#6B665E]">
                                {phrase.phonetic}
                              </p>
                            )}
                            <p className="mt-1.5 text-sm text-[#1D3557] font-medium">
                              {phrase.turkish}
                            </p>
                            {phrase.note && (
                              <p className="mt-2 text-xs leading-relaxed text-[#57534E]">
                                {phrase.note}
                              </p>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => handleSpeak(phrase.french, idx)}
                            className={`shrink-0 h-9 px-3 inline-flex items-center gap-1.5 text-xs font-medium rounded-lg border transition-colors ${
                              isPlaying
                                ? 'bg-[#1D3557] text-white border-[#1D3557]'
                                : 'bg-[#FAF9F6] text-[#1D3557] border-[#E5E0D8] hover:bg-[#F3F1EC]'
                            }`}
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>Dinle</span>
                          </button>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-sm text-[#6B665E] py-4">
                    Bu video için çıkarılmış özel kalıplar bulunmuyor; kaynak bağlantı üzerinden
                    tam içeriği izleyebilirsiniz.
                  </p>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-[#E5E0D8] flex items-center justify-between gap-3">
              <a
                href={video.url}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-10 inline-flex items-center justify-center gap-2 px-4 text-xs font-semibold text-white bg-[#1D3557] rounded-lg hover:bg-[#162844] transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                Orijinal Kaynağa Git ({video.platform})
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
