"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { computeAchievements } from "@/lib/achievements";
import { Band, Card, SectionTitle } from "@/components/ui";
import { Medal } from "@/components/Medal";

export default function Conquistas() {
  const data = useLiveQuery(() => computeAchievements(), []);
  if (!data) return <div className="band h-[240px]" />;
  const unlocked = data.list.filter((a) => a.unlocked).sort((a, b) => (b.unlockedAt ?? 0) - (a.unlockedAt ?? 0));
  const locked = data.list.filter((a) => !a.unlocked).sort((a, b) => b.current / b.goal - a.current / a.goal);

  return (
    <div className="pb-36">
      <Band back="/progresso/" backLabel="Progresso" eyebrow={`${unlocked.length} de ${data.list.length} desbloqueadas`} title="Conquistas" className="pb-7">
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-gradient-to-r from-royal via-sky to-white" style={{ width: `${(unlocked.length / data.list.length) * 100}%` }} />
        </div>
      </Band>

      <div className="space-y-6 px-4 pt-5">
        {unlocked.length > 0 && (
          <section>
            <SectionTitle>Desbloqueadas</SectionTitle>
            <div className="grid grid-cols-3 gap-2.5">
              {unlocked.map((a, i) => (
                <Card key={a.id} className="animate-rise flex flex-col items-center px-2 pt-4 pb-3 text-center" style={{ animationDelay: `${Math.min(i, 9) * 35}ms` }}>
                  <Medal a={a} size={62} />
                  <p className="mt-2.5 font-display text-[13.5px] leading-tight font-extrabold tracking-[-0.01em]">{a.title}</p>
                  <p className="mt-0.5 text-[11.5px] leading-snug text-muted">{a.desc}</p>
                  {a.unlockedAt && (
                    <p className="mt-1.5 text-[10.5px] font-bold uppercase tracking-[0.08em] text-royal">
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
              <div key={a.id} className={`flex items-center gap-3.5 px-4 py-3.5 ${i ? "border-t border-line" : ""}`}>
                <Medal a={a} size={52} />
                <div className="min-w-0 flex-1">
                  <p className="font-display text-[15.5px] font-bold tracking-[-0.01em]">{a.title}</p>
                  <p className="text-[13px] text-muted">{a.desc}</p>
                  <div className="mt-1.5 flex items-center gap-2">
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-soft">
                      <span className="block h-full rounded-full bg-royal" style={{ width: `${Math.min(100, (a.current / a.goal) * 100)}%` }} />
                    </span>
                    <span className="tabular shrink-0 text-[11.5px] font-semibold text-muted">{a.progressLabel}</span>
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
