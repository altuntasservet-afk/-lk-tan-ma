import { useState, FormEvent } from 'react';
import { Loader2, Plus, X } from 'lucide-react';
import { VideoItem } from '../types/video';

interface AddVideoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onVideoAdded: (video: VideoItem) => void;
}

export function AddVideoModal({ isOpen, onClose, onVideoAdded }: AddVideoModalProps) {
  const [urlOrTopic, setUrlOrTopic] = useState('');
  const [notes, setNotes] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!urlOrTopic.trim()) {
      setError('Lütfen bir YouTube, TikTok, Instagram Reels bağlantısı veya video başlığı girin.');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/videos/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ urlOrTopic: urlOrTopic.trim(), notes: notes.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Video analiz edilirken bir sorun oluştu.');
      }

      onVideoAdded(data.video as VideoItem);
      setUrlOrTopic('');
      setNotes('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Video eklenemedi.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-video-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[#FAF9F6] border border-[#E5E0D8] rounded-xl p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="add-video-title" className="text-xl font-semibold text-[#1A1917]">
              Seçkiye Sosyal Medya Videosu Ekle
            </h2>
            <p className="mt-1 text-sm text-[#57534E]">
              Beğendiğiniz bir YouTube, TikTok, Instagram Reels veya Dailymotion bağlantısını
              yapıştırın; içerik ve Fransızca tanışma kalıpları otomatik çıkarılsın.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-[#E5E0D8] bg-white text-[#57534E] hover:text-[#1A1917]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="video-url-input"
              className="block text-xs font-semibold text-[#1A1917] mb-1.5"
            >
              Video Bağlantısı (URL) veya Başlık
            </label>
            <input
              id="video-url-input"
              type="text"
              value={urlOrTopic}
              onChange={(e) => setUrlOrTopic(e.target.value)}
              placeholder="Örn: https://www.youtube.com/watch?v=... veya TikTok linki"
              className="w-full h-11 px-3.5 text-sm bg-white border border-[#E5E0D8] rounded-lg text-[#1A1917] placeholder:text-[#9A948B] focus:outline-none focus:border-[#1D3557]"
            />
          </div>

          <div>
            <label
              htmlFor="video-notes-input"
              className="block text-xs font-semibold text-[#1A1917] mb-1.5"
            >
              Odak Notu (İsteğe Bağlı)
            </label>
            <textarea
              id="video-notes-input"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Örn: Kafede yeni tanışma, yavaş telaffuzlu A1 videosu"
              className="w-full p-3 text-sm bg-white border border-[#E5E0D8] rounded-lg text-[#1A1917] placeholder:text-[#9A948B] focus:outline-none focus:border-[#1D3557]"
            />
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-[#C84B31]/10 border border-[#C84B31]/30 text-xs font-medium text-[#9B2C16]">
              {error}
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 text-xs font-medium text-[#57534E] bg-white border border-[#E5E0D8] rounded-lg hover:bg-[#F3F1EC] transition-colors"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="h-10 px-5 inline-flex items-center gap-2 text-xs font-semibold text-white bg-[#C84B31] rounded-lg hover:bg-[#B23F27] disabled:opacity-60 transition-colors"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>İnceleniyor...</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  <span>Analiz Et ve Ekle</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
