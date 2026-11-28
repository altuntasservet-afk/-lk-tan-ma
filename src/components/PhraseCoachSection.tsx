import { useState, FormEvent } from 'react';
import { Loader2, Send, Volume2 } from 'lucide-react';
import { DialogueCoachFeedback } from '../types/video';
import { speakFrench } from '../utils/speech';

const PHRASE_STAGES = [
  {
    stage: '01. İlk Selamlaşma',
    items: [
      {
        french: 'Bonjour !',
        phonetic: '/bɔ̃.ʒuʁ/',
        turkish: 'Merhaba / İyi günler',
        context: 'Gündüz saatlerinde hem resmi hem samimi ortamlarda geçerlidir.',
      },
      {
        french: 'Bonsoir, comment allez-vous ?',
        phonetic: '/bɔ̃.swaʁ kɔ.mɑ̃.t‿a.le vu/',
        turkish: 'İyi akşamlar, nasılsınız?',
        context: 'Saat 18.00 sonrasında "Bonjour" yerine "Bonsoir" tercih edilir.',
      },
      {
        french: 'Salut, ça va ?',
        phonetic: '/sa.ly sa va/',
        turkish: 'Selam, nasıl gidiyor?',
        context: 'Akranlar, arkadaşlar ve genç sosyal ortamlar için uygundur.',
      },
    ],
  },
  {
    stage: '02. İsim, Şehir ve Meslek',
    items: [
      {
        french: 'Je m’appelle Deniz, et vous ?',
        phonetic: '/ʒə ma.pɛl de.niz e vu/',
        turkish: 'Benim adım Deniz, ya sizin?',
        context: 'Adınızı söyledikten sonra karşı tarafa sözü nazikçe bırakır.',
      },
      {
        french: 'Je viens de Turquie, j’habite à Istanbul.',
        phonetic: '/ʒə vjɛ̃ də tyʁ.ki ʒa.bit a is.tɑ̃.bul/',
        turkish: 'Türkiye’den geliyorum, İstanbul’da yaşıyorum.',
        context: 'Ülke ve şehir belirtmenin en doğal kalıbıdır.',
      },
      {
        french: 'Enchanté(e) de faire votre connaissance.',
        phonetic: '/ɑ̃.ʃɑ̃.te də fɛʁ vɔtʁ kɔ.nɛ.sɑ̃s/',
        turkish: 'Tanıştığımıza memnun oldum.',
        context: 'İlk tanışma anının en zarif kapanış cümlesidir.',
      },
    ],
  },
];

export function PhraseCoachSection() {
  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const [userSentence, setUserSentence] = useState(
    'Bonjour, je m’appelle Emre. Je viens d’Ankara et je suis ravi de vous rencontrer.'
  );
  const [contextRegister, setContextRegister] = useState<'samimi' | 'resmi'>('resmi');
  const [isLoading, setIsLoading] = useState(false);
  const [feedback, setFeedback] = useState<DialogueCoachFeedback | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handlePracticeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!userSentence.trim()) return;

    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/dialogue/practice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userSentence: userSentence.trim(),
          contextRegister,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Değerlendirme yapılamadı.');
      }
      setFeedback(data.feedback as DialogueCoachFeedback);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bir hata oluştu.');
    } finally {
      setIsLoading(false);
    }
  };

  const activeStage = PHRASE_STAGES[activeStageIdx];

  return (
    <section id="ifadeler" className="py-16 border-t border-[#E5E0D8]">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <p className="text-xs font-semibold tracking-wide text-[#C84B31]">
            Sesli Tanışma Rehberi
          </p>
          <h2 className="mt-1.5 text-2xl md:text-3xl font-semibold text-[#1A1917]">
            Videolarda En Sık Geçen Fransızca Tanışma Kalıpları
          </h2>
        </div>

        <div className="inline-flex items-center p-1 bg-[#EFECE6] rounded-lg self-start">
          {PHRASE_STAGES.map((group, idx) => (
            <button
              key={group.stage}
              type="button"
              onClick={() => setActiveStageIdx(idx)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeStageIdx === idx
                  ? 'bg-white text-[#1A1917] shadow-sm'
                  : 'text-[#57534E] hover:text-[#1A1917]'
              }`}
            >
              {group.stage}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left: Phrasebook */}
        <div className="lg:col-span-7 bg-white border border-[#E5E0D8] rounded-xl p-6 flex flex-col justify-between">
          <div className="divide-y divide-[#EFECE6]">
            {activeStage.items.map((item) => (
              <div
                key={item.french}
                className="py-4 first:pt-0 last:pb-0 flex items-start justify-between gap-4"
              >
                <div className="min-w-0">
                  <p className="font-serif text-lg font-medium text-[#1A1917]">
                    {item.french}
                  </p>
                  <p className="mt-0.5 font-mono text-xs text-[#6B665E]">{item.phonetic}</p>
                  <p className="mt-1.5 text-sm font-medium text-[#1D3557]">{item.turkish}</p>
                  <p className="mt-1 text-xs text-[#57534E]">{item.context}</p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => speakFrench(item.french, 1.0)}
                    className="h-9 px-3 inline-flex items-center gap-1.5 text-xs font-medium rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] text-[#1D3557] hover:bg-[#F3F1EC] transition-colors whitespace-nowrap"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>1x</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => speakFrench(item.french, 0.75)}
                    className="h-9 px-2.5 inline-flex items-center text-xs font-medium rounded-lg border border-[#E5E0D8] bg-white text-[#57534E] hover:text-[#1A1917] hover:bg-[#F3F1EC] transition-colors whitespace-nowrap"
                  >
                    0.75x
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Interactive Self-Intro Practice */}
        <div className="lg:col-span-5 bg-white border border-[#E5E0D8] rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-3 mb-3">
            <h3 className="text-lg font-semibold text-[#1A1917]">
              Tanışma Cümleni Kontrol Et
            </h3>
            <div className="inline-flex items-center p-0.5 bg-[#EFECE6] rounded-lg shrink-0">
              <button
                type="button"
                onClick={() => setContextRegister('samimi')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                  contextRegister === 'samimi'
                    ? 'bg-white text-[#1A1917] shadow-sm'
                    : 'text-[#57534E]'
                }`}
              >
                Samimi (Tu)
              </button>
              <button
                type="button"
                onClick={() => setContextRegister('resmi')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                  contextRegister === 'resmi'
                    ? 'bg-white text-[#1A1917] shadow-sm'
                    : 'text-[#57534E]'
                }`}
              >
                Resmi (Vous)
              </button>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-[#57534E] mb-4">
            Videolardan öğrendiğiniz kalıplarla kendi ilk tanışma cümlenizi yazın; doğallık ve
            hitap uyumu açısından anında kontrol edelim.
          </p>

          <form onSubmit={handlePracticeSubmit} className="space-y-3">
            <textarea
              rows={3}
              value={userSentence}
              onChange={(e) => setUserSentence(e.target.value)}
              placeholder="Fransızca tanışma cümlenizi yazın..."
              className="w-full p-3 text-sm bg-[#FAF9F6] border border-[#E5E0D8] rounded-lg text-[#1A1917] focus:outline-none focus:border-[#1D3557]"
            />

            <button
              type="submit"
              disabled={isLoading}
              className="w-full h-10 inline-flex items-center justify-center gap-2 px-4 text-xs font-semibold text-white bg-[#1D3557] rounded-lg hover:bg-[#162844] disabled:opacity-60 transition-colors"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>İnceleniyor...</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  <span>Cümleyi Değerlendir</span>
                </>
              )}
            </button>
          </form>

          {error && (
            <p className="mt-3 text-xs font-medium text-[#C84B31]">{error}</p>
          )}

          {feedback && (
            <div className="mt-4 pt-4 border-t border-[#EFECE6] space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs text-[#6B665E]">Doğal Hali</p>
                  <p className="font-serif text-base font-medium text-[#1A1917]">
                    {feedback.correctedFrench}
                  </p>
                  <p className="text-xs text-[#1D3557] mt-0.5">{feedback.turkishMeaning}</p>
                </div>
                <button
                  type="button"
                  onClick={() => speakFrench(feedback.correctedFrench, 0.9)}
                  aria-label="Düzeltilmiş cümleyi dinle"
                  className="shrink-0 w-9 h-9 inline-flex items-center justify-center rounded-lg border border-[#E5E0D8] text-[#1D3557] hover:bg-[#F3F1EC]"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-[#57534E] leading-relaxed">{feedback.registerNote}</p>
              <div className="p-3 rounded-lg bg-[#FAF9F6] border border-[#E5E0D8] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs text-[#6B665E]">Devam cümlesi önerisi</p>
                  <p className="text-xs font-medium text-[#1A1917] mt-0.5">
                    {feedback.suggestedNextLine}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => speakFrench(feedback.suggestedNextLine, 0.9)}
                  aria-label="Devam cümlesini dinle"
                  className="shrink-0 w-8 h-8 inline-flex items-center justify-center rounded-lg border border-[#E5E0D8] bg-white text-[#1D3557] hover:bg-[#F3F1EC]"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
