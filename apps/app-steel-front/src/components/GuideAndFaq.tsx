import { BookOpen, HelpCircle, Keyboard, Shield, Swords } from 'lucide-react';

interface GuideAndFaqProps {
  readonly mode: 'howto' | 'faq';
}

const MATCHUP_ROWS: ReadonlyArray<{
  readonly enemy: string;
  readonly feature: string;
  readonly counter: string;
}> = [
  {
    enemy: '스키터링 · 브루드 캐리어',
    feature: '고속 물량 · 격파 시 2기 분열',
    counter: '알파 스쿼드 · MK-4 센티넬 · 시즈 박격포',
  },
  {
    enemy: '카라페이스 브루트 · 타이탄',
    feature: '높은 물리 장갑(45~48%) · 공속 둔화 포효',
    counter: '아이언 팽 · 레일 발키리 · 이지스 레이더 시너지',
  },
  {
    enemy: '버로워',
    feature: '주기적 지중 잠복(타겟 회피 + 고속 이동)',
    counter: '파이로/크라이오 감속 · FX-22/위성 EMP 강제 해제',
  },
  {
    enemy: '실드 위버 · 보이드 스토커',
    feature: '에너지 보호막 부여 및 고속 기동',
    counter: '아크 플라즈마(실드 2.2배) · 위성 EMP 실드 파쇄',
  },
  {
    enemy: '오메가 스파이어 (W10 보스)',
    feature: '3페이즈 실드 → 소환 → 가속·체력 재생',
    counter: '열충격 링크(방어 -20%) + 레일 발키리 집중 포화',
  },
];

const FAQ_ITEMS: ReadonlyArray<{ readonly q: string; readonly a: string }> = [
  {
    q: '전투 중 아군 유닛은 어떻게 배치하고 수리·강화하나요?',
    a: '인구수 제한 없이 코인(시작 150G + 전초기지 보너스, 배치 비용 100G~350G)만 충분하면 빈 핵심 전략 거점 타일(S-커브 11곳 · Y-분기 12곳)에 배치할 수 있습니다. 하단 엄지 트레이에서 카드를 드래그(+44px 오프셋)하거나 2-탭으로 배치하고, 피해 입은 배치 유닛을 탭하면 [수리]로 즉시 100% 복구하거나 [강화](Lv.2~5) 및 [철거](70% 환급)를 실행할 수 있습니다.',
  },
  {
    q: '적의 반격으로 아군 유닛이 파괴될 수도 있나요?',
    a: '네. 모든 크리살리스 적은 사거리 내 아군 디펜서를 직접 반격하며, 보스는 붉은 예고 레이저 후 강력한 타격을 가합니다. 유닛 HP가 0이 되면 폭발 파괴되며 소량의 코인 손실이 발생하지만, 웨이브를 클리어할 때마다 생존한 모든 아군 유닛의 체력이 최대치의 30% 자동 복구됩니다.',
  },
  {
    q: '3종 화선 링크 시너지는 어떻게 발동하나요?',
    a: '1) 화력 집중: 상하좌우 인접 4방향에 아군을 붙이면 공속 +15%. 2) 열충격: 파이로 브리처와 크라이오 워든을 인접 배치하거나 화상·빙결을 교차 적중시키면 반경 1.2셀 추가 폭발(+35% 피해, 방어력 -20%). 3) 전술 지휘·대갑: 이지스 레이더 반경 1.8셀 내 아이언 팽·뱅가드 스나이퍼·레일 발키리 배치 시 사거리 +12%, 대갑 피해 +25%가 적용됩니다.',
  },
  {
    q: '보상 코어와 전초기지 강화는 패배해도 유지되나요?',
    a: '네. 각 웨이브를 돌파할 때마다 즉시 획득한 보상 코어는 브라우저 로컬 저장소에 영구 누적됩니다. 패배 후에도 전초기지 탭에서 신규 부대·전술 지원을 순서대로 해금하거나 방벽 내구도·초기 군자금·전군 화력을 영구 강화할 수 있습니다.',
  },
  {
    q: '비상 복구(E) 버튼은 어떤 효과가 있나요?',
    a: '한 작전당 1회 사용할 수 있는 최후의 전술 수단으로, 발동 즉시 방벽 체력을 최대치의 50% 회복하고 전장 전체 크리살리스의 보호막을 제거하며 3초간 EMP 기절을 겁니다.',
  },
  {
    q: '로그인하지 않아도 플레이와 기록 저장이 가능한가요?',
    a: '네, 별도 로그인 없이 1~10웨이브 캠페인, W11+ 무한 방어 모드, 전초기지 성장 및 로컬 최고 기록 저장까지 모든 기능을 제한 없이 이용할 수 있습니다. VeraNex 로그인 유저만 공식 명예의 전당(리더보드)에 점수가 등재됩니다.',
  },
];

export function GuideAndFaq({ mode }: GuideAndFaqProps) {
  if (mode === 'faq') {
    return (
      <section className="bg-white rounded-3xl border border-[#EBE6DD] shadow-2xs p-4 space-y-3">
        <div className="flex items-center gap-2">
          <HelpCircle className="w-5 h-5 text-indigo-600" />
          <h2 className="text-sm font-black text-[#2D2A26]">자주 묻는 질문 (FAQ)</h2>
        </div>
        <div className="space-y-2">
          {FAQ_ITEMS.map((item, idx) => (
            <details
              key={idx}
              open={idx === 0}
              className="group rounded-2xl bg-[#F7F4EE] border border-[#E5DDD0] px-3.5 py-2.5"
            >
              <summary className="list-none flex items-center justify-between gap-2 cursor-pointer text-xs font-black text-[#2D2A26]">
                <span>
                  Q{idx + 1}. {item.q}
                </span>
                <span className="text-indigo-600 text-sm font-black shrink-0 group-open:rotate-45 transition-transform">
                  +
                </span>
              </summary>
              <p className="mt-2 pt-2 border-t border-[#E5DDD0] text-xs text-[#5C564E] leading-relaxed">
                {item.a}
              </p>
            </details>
          ))}
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-3">
      {/* 3단계 핵심 작전 가이드 */}
      <section className="bg-white rounded-3xl border border-[#EBE6DD] shadow-2xs p-4 space-y-3">
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-indigo-600" />
          <h2 className="text-sm font-black text-[#2D2A26]">3단계 전술 방어 가이드</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          <div className="rounded-2xl bg-[#F7F4EE] border border-[#E5DDD0] p-3 space-y-1">
            <span className="inline-block px-2 py-0.5 rounded-lg bg-indigo-600 text-white text-[10px] font-black">
              STEP 1 · 배치 &amp; 링크
            </span>
            <h3 className="text-xs font-black text-[#2D2A26]">핵심 전략 거점 배치 &amp; 링크</h3>
            <p className="text-[11px] text-[#7A756D] leading-relaxed">
              핵심 전략 거점(S-커브 11곳 · Y-분기 12곳)에 유닛을 드래그(+44px) 또는 2-탭 배치하고 Lv.5까지 강화하세요. 인접 배치 시 화선 링크 시너지가 켜집니다.
            </p>
          </div>

          <div className="rounded-2xl bg-[#F7F4EE] border border-[#E5DDD0] p-3 space-y-1">
            <span className="inline-block px-2 py-0.5 rounded-lg bg-amber-600 text-white text-[10px] font-black">
              STEP 2 · 반격 대응 &amp; 수리
            </span>
            <h3 className="text-xs font-black text-[#2D2A26]">유닛 수리·강화 및 전술 지원</h3>
            <p className="text-[11px] text-[#7A756D] leading-relaxed">
              적 반격과 보스 예고 레이저로 피해를 입은 유닛은 탭 후 [수리]로 100% 복구하세요. 웨이브 클리어 시 생존 유닛 HP가 30% 자동 회복됩니다.
            </p>
          </div>

          <div className="rounded-2xl bg-[#F7F4EE] border border-[#E5DDD0] p-3 space-y-1">
            <span className="inline-block px-2 py-0.5 rounded-lg bg-emerald-600 text-white text-[10px] font-black">
              STEP 3 · 코어 &amp; 무한모드
            </span>
            <h3 className="text-xs font-black text-[#2D2A26]">전초기지 성장 및 W11+ 도전</h3>
            <p className="text-[11px] text-[#7A756D] leading-relaxed">
              웨이브 클리어 코어로 전초기지 탭에서 신규 부대를 해금하고, W10 오메가 스파이어 격파 후 무한 방어 모드에서 최고 점수에 도전하세요.
            </p>
          </div>
        </div>
      </section>

      {/* 키보드 단축키 */}
      <section className="bg-white rounded-3xl border border-[#EBE6DD] shadow-2xs p-4 space-y-2.5">
        <div className="flex items-center gap-2">
          <Keyboard className="w-4 h-4 text-indigo-600" />
          <h3 className="text-sm font-black text-[#2D2A26]">전투 화면 키보드 단축키 (PC 지원)</h3>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
          {[
            ['1 ~ 4', '출격 유닛 1~4 선택/해제'],
            ['Q / W', '전술 지원 1 / 2 선택'],
            ['E', '비상 복구 즉시 발동'],
            ['Space', '웨이브 시작 / 일시정지 토글'],
            ['M', '효과음 음소거 토글'],
            ['Esc', '선택 및 모달 취소'],
          ].map(([key, desc]) => (
            <div
              key={key}
              className="flex items-center gap-2 bg-[#F7F4EE] border border-[#E5DDD0] rounded-xl px-2.5 py-1.5"
            >
              <kbd className="px-1.5 py-0.5 rounded bg-white border border-[#D8D0C3] font-mono-num text-[10px] font-black text-indigo-700 shrink-0">
                {key}
              </kbd>
              <span className="text-[11px] font-bold text-[#2D2A26] truncate">{desc}</span>
            </div>
          ))}
        </div>
      </section>

      {/* 크리살리스 상성표 */}
      <section className="bg-white rounded-3xl border border-[#EBE6DD] shadow-2xs p-4 space-y-2.5">
        <div className="flex items-center gap-2">
          <Swords className="w-4 h-4 text-indigo-600" />
          <h3 className="text-sm font-black text-[#2D2A26]">유닛 · 크리살리스 핵심 상성표</h3>
        </div>
        <div className="divide-y divide-[#EBE6DD]">
          {MATCHUP_ROWS.map((row) => (
            <div
              key={row.enemy}
              className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
            >
              <div className="flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                <span className="font-black text-[#2D2A26]">{row.enemy}</span>
                <span className="text-[11px] text-[#7A756D]">({row.feature})</span>
              </div>
              <span className="text-[11px] font-black text-indigo-700 sm:text-right">
                추천: {row.counter}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
