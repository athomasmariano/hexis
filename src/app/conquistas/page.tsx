"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { computeAchievements } from "@/lib/achievements";
import { Band, Card, SectionTitle } from "@/components/ui";
import { Medal } from "@/components/Medal";

export default function Conquistas() {
  const data = useLiveQuery(() => computeAchievements(), []);
  if (!data) return <div className="deep deep-edge h-[240px]" />;
  const unlocked = data.list.filter((a) => a.unlocked).sort((a, b) => (b.unlockedAt ?? 0) - (a.unlockedAt ?? 0));
  const locked = data.list.filter((a) => !a.unlocked).sort((a, b) => b.current / b.goal - a.current / a.goal);
  const total = data.list.length;

  return (
    <div className="pb-36">
      <Band back="/progresso/" backLabel="Progresso" title="Conquistas">
        <div className="mt-5 flex items-end justify-between gap-4">
          <p className="t-num text-[48px] leading-[0.85]">
            {unlocked.length}
            <span className="text-ice/40">/{total}</span>
          </p>
          <p className="pb-0.5 text-[14px] font-medium text-ice/75">desbloqueadas</p>
        </div>
        {/* uma marca por conquista: a mesma linguagem da linha */}
        <div className="mt-5 flex h-[26px] items-end justify-between" aria-hidden>
          {data.list.map((a, i) => (
            <span key={a.id} className="block h-full w-[6px] rounded-full" style={{ background: i < unlocked.length ? "#fff" : "rgba(255,255,255,0.14)" }} />
          ))}
        </div>
      </Band>

      <div className="space-y-9 px-4 pt-6">
        {unlocked.length > 0 && (
          <section>
            <SectionTitle>Desbloqueadas</SectionTitle>
            <div className="grid grid-cols-3 gap-2.5">
              {unlocked.map((a) => (
                <Card key={a.id} className="flex flex-col items-center px-2.5 pt-4 pb-3.5 text-center">
                  <Medal a={a} size={64} />
                  <p className="t-head mt-3 text-[14px] leading-[1.15]">{a.title}</p>
                  <p className="mt-1 text-[12px] leading-snug text-muted">{a.desc}</p>
                  {a.unlockedAt && (
                    <p className="t-num mt-auto pt-2 text-[13px] text-blue-ink">
                      {new Date(a.unlockedAt).toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(".", "")}
                    </p>
                  )}
                </Card>
              ))}
            </div>
          </section>
        )}

        <section>
          <SectionTitle>Próximas</SectionTitle>
          <Card className="overflow-hidden">
            {locked.map((a, i) => (
              <div key={a.id} className={`flex items-center gap-4 px-4 py-3.5 ${i ? "border-t border-line" : ""}`}>
                <Medal a={a} size={52} />
                <div className="min-w-0 flex-1">
                  <p className="t-head truncate text-[16px]">{a.title}</p>
                  <p className="mt-0.5 text-[13px] leading-snug text-muted">{a.desc}</p>
                  <div className="mt-2 flex items-center gap-2.5">
                    <span className="block h-[5px] flex-1 overflow-hidden rounded-full bg-soft">
                      <span className="block h-full rounded-full bg-blue" style={{ width: `${Math.min(100, (a.current / a.goal) * 100)}%` }} />
                    </span>
                    <span className="shrink-0 text-[12.5px] font-semibold text-ink-2">{a.progressLabel}</span>
                  </div>
                </div>
              </div>
            ))}
          </Card>
        </section>
      </div>
    </div>
  );
}
