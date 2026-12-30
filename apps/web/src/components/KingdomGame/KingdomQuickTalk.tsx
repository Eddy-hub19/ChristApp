"use client";

import { useState } from "react";
import {
  ACTIONS,
  CATEGORIES,
  COUNTS,
  PLACES,
  RESOURCES,
  TEMPLATES,
  gatherSentence,
  letsSentence,
  meetSentence,
  needSentence,
  type TalkLang,
  type Template,
} from "./kingdomPhrases";
import s from "./KingdomQuickTalk.module.scss";

const UI = {
  builder: { ru: "Конструктор", ua: "Конструктор", en: "Builder" },
  send: { ru: "Отправить", ua: "Надіслати", en: "Send" },
  any: { ru: "без числа", ua: "без числа", en: "any" },
};

function Chips({ items, value, onPick }: { items: { id: string; label: string }[]; value: string; onPick: (id: string) => void }) {
  return (
    <div className={s.chips}>
      {items.map((i) => (
        <button key={i.id} type="button" aria-pressed={i.id === value} onClick={() => onPick(i.id)}>
          {i.label}
        </button>
      ))}
    </div>
  );
}

/** Фразы по темам и конструктор предложений: всё собирается кнопками, без клавиатуры. */
export default function KingdomQuickTalk({ lang, onSend, onClose }: { lang: TalkLang; onSend: (text: string) => void; onClose: () => void }) {
  const [tab, setTab] = useState(CATEGORIES[0].id);
  const [template, setTemplate] = useState<Template>("need");
  const [res, setRes] = useState("w");
  const [count, setCount] = useState(0);
  const [action, setAction] = useState("build");
  const [object, setObject] = useState("house");
  const [place, setPlace] = useState("storage");
  const category = CATEGORIES.find((c) => c.id === tab);
  const acting = ACTIONS.find((a) => a.id === action) ?? ACTIONS[0];
  const target = acting.objects.some((o) => o.id === object) ? object : acting.objects[0].id;
  const gathered = RESOURCES.filter((r) => r.gather);
  const gatherRes = gathered.some((r) => r.id === res) ? res : gathered[0].id;
  const sentence =
    template === "need" ? needSentence(lang, res, count) : template === "lets" ? letsSentence(lang, action, target) : template === "meet" ? meetSentence(lang, place) : gatherSentence(lang, gatherRes);
  return (
    <div
      className={s.talk}
      // клавиши на кнопках фраз не должны управлять овечкой
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape") onClose();
      }}
    >
      <Chips items={[...CATEGORIES.map((c) => ({ id: c.id, label: c.title[lang] })), { id: "builder", label: UI.builder[lang] }]} value={tab} onPick={setTab} />
      <div className={s.body}>
        {category ? (
          <div className={s.phrases}>
            {category.phrases.map((p) => (
              <button key={p.en} type="button" onClick={() => onSend(p[lang])}>
                {p[lang]}
              </button>
            ))}
          </div>
        ) : (
          <>
            <Chips items={TEMPLATES.map((t) => ({ id: t.id, label: t.label[lang] }))} value={template} onPick={(id) => setTemplate(id as Template)} />
            {template === "need" ? (
              <>
                <Chips items={COUNTS.map((n) => ({ id: String(n), label: n ? String(n) : UI.any[lang] }))} value={String(count)} onPick={(id) => setCount(Number(id))} />
                <Chips items={RESOURCES.map((r) => ({ id: r.id, label: lang === "en" ? r.name.en : r.name[lang][0] }))} value={res} onPick={setRes} />
              </>
            ) : null}
            {template === "lets" ? (
              <>
                <Chips items={ACTIONS.map((a) => ({ id: a.id, label: a.label[lang] }))} value={action} onPick={setAction} />
                <Chips items={acting.objects.map((o) => ({ id: o.id, label: o.label[lang] }))} value={target} onPick={setObject} />
              </>
            ) : null}
            {template === "meet" ? <Chips items={PLACES.map((p) => ({ id: p.id, label: p.near[lang] }))} value={place} onPick={setPlace} /> : null}
            {template === "gather" ? <Chips items={gathered.map((r) => ({ id: r.id, label: r.gather![lang] }))} value={gatherRes} onPick={setRes} /> : null}
          </>
        )}
      </div>
      {category ? null : (
        <button type="button" className={s.send} onClick={() => onSend(sentence)}>
          <span>{sentence}</span>
          <b>{UI.send[lang]} ➤</b>
        </button>
      )}
    </div>
  );
}
