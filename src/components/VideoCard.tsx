import { useState } from 'react';
import { Bookmark, ExternalLink, Play, Volume2 } from 'lucide-react';
import { VideoItem } from '../types/video';
import { speakFrench } from '../utils/speech';

interface VideoCardProps {
  video: VideoItem;
  isSaved: boolean;
  onToggleSave: (id: string) => void;
  onOpen: (video: VideoItem) => void;
}

export function VideoCard({ video, isSaved, onToggleSave, onOpen }: VideoCardProps) {
  const [isInlinePlaying, setIsInlinePlaying] = useState(false);
  const [imgSrc, setImgSrc] = useState<string | undefined>(
    video.thumbnailUrl || video.thumbnailPath
  );

  const leadPhrase = video.keyPhrases[0];

  const handleImageError = () => {
    if (imgSrc !== video.thumbnailPath && video.thumbnailPath) {
      setImgSrc(video.thumbnailPath);
    } else {
      setImgSrc(undefined);
    }
  };

  return (
    <article className="group flex flex-col bg-white border border-[#E5E0D8] rounded-xl overflow-hidden transition-colors duration-200 hover:border-[#1D3557]/40">
      {/* Real playable video or cover */}
      <div className="relative aspect-video w-full overflow-hidden bg-[#1D3557]">
        {isInlinePlaying && video.embedId ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${video.embedId}?rel=0&autoplay=1`}
            title={video.title}
            className="w-full h-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <div
            onClick={() => (video.embedId ? setIsInlinePlaying(true) : onOpen(video))}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (video.embedId) {
                  setIsInlinePlaying(true);
                } else {
                  onOpen(video);
                }
              }
            }}
            aria-label={video.embedId ? `Videoyu oynat: ${video.title}` : `Videoyu aç: ${video.title}`}
            className="relative w-full h-full cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white"
          >
            {imgSrc ? (
              <>
                <img
                  src={imgSrc}
                  alt={video.title}
                  referrerPolicy="no-referrer"
                  onError={handleImageError}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
              </>
            ) : (
              <div className="w-full h-full p-5 flex flex-col justify-center bg-[#1D3557] text-[#FAF9F6]">
                {leadPhrase && (
                  <p className="font-serif italic text-lg leading-snug text-white line-clamp-2">
                    “{leadPhrase.french}”
                  </p>
                )}
              </div>
            )}

            {/* Centered Play Button for immediate clarity */}
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="w-12 h-12 rounded-full bg-[#C84B31] text-white inline-flex items-center justify-center shadow-lg transition-transform duration-200 group-hover:scale-105">
                <Play className="w-5 h-5 fill-current ml-0.5" />
              </span>
            </div>

            <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between text-white pointer-events-none">
              <span className="text-xs font-medium tracking-wide text-white/95 truncate max-w-[72%]">
                {video.creator}
              </span>
              <span className="font-mono text-xs tabular-nums text-white bg-black/65 px-2 py-0.5 rounded">
                {video.duration}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Card body */}
      <div className="flex flex-col flex-1 p-5">
        {/* Zero-pill metadata line with typographic separators */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#6B665E]">
          <span className="font-medium text-[#1D3557]">{video.platform}</span>
          <span aria-hidden="true">·</span>
          <span>{video.level}</span>
          <span aria-hidden="true">·</span>
          <span>{video.scenario}</span>
        </div>

        <h3 className="mt-2.5 text-lg font-semibold leading-snug text-[#1A1917] line-clamp-2">
          <button
            type="button"
            onClick={() => onOpen(video)}
            className="text-left hover:text-[#1D3557] transition-colors focus-visible:outline-none focus-visible:underline"
          >
            {video.title}
          </button>
        </h3>

        <p className="mt-2 text-sm leading-relaxed text-[#57534E] line-clamp-2">
          {video.summary}
        </p>

        {leadPhrase && (
          <div className="mt-4 pt-3 border-t border-[#EFECE6] flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#1A1917] truncate">
                {leadPhrase.french}
              </p>
              <p className="text-xs text-[#6B665E] truncate">{leadPhrase.turkish}</p>
            </div>
            <button
              type="button"
              onClick={() => speakFrench(leadPhrase.french, 0.9)}
              aria-label={`Telaffuzu dinle: ${leadPhrase.french}`}
              className="shrink-0 w-9 h-9 inline-flex items-center justify-center rounded-lg border border-[#E5E0D8] text-[#1D3557] hover:bg-[#F3F1EC] transition-colors"
            >
              <Volume2 className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Footer actions */}
        <div className="mt-auto pt-4 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onOpen(video)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1D3557] rounded-lg hover:bg-[#162844] transition-colors whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5" />
            <span>İncele & Kalıplar</span>
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onToggleSave(video.id)}
              aria-label={isSaved ? 'Kaydedilenlerden çıkar' : 'Videoyu kaydet'}
              className={`h-9 px-3 inline-flex items-center gap-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                isSaved
                  ? 'border-[#C84B31] text-[#C84B31] bg-[#C84B31]/5'
                  : 'border-[#E5E0D8] text-[#57534E] hover:text-[#1A1917] hover:bg-[#F3F1EC]'
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
              <span>{isSaved ? 'Kaydedildi' : 'Kaydet'}</span>
            </button>

            <a
              href={video.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${video.platform} üzerinde aç`}
              className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-[#E5E0D8] text-[#57534E] hover:text-[#1D3557] hover:bg-[#F3F1EC] transition-colors shrink-0"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}
