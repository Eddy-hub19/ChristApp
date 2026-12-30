import { useState } from "react";
import { useTranslations } from "next-intl";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { channelKeys, channelsFetch, type Poll } from "@/lib/channels/api";
import { useChannelError } from "@/lib/channels/hooks";
import s from "./Channels.module.scss";

export default function PollBlock({ postId, poll, member }: { postId: string; poll: Poll; member: boolean }) {
  const t = useTranslations("channels");
  const errorText = useChannelError();
  const queryClient = useQueryClient();
  const [picked, setPicked] = useState<number[] | null>(null);
  const chosen = picked ?? poll.mine;
  const vote = useMutation({
    mutationFn: (options: number[]) => channelsFetch(`/posts/${postId}/vote`, "POST", { options }),
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: channelKeys.all });
      setPicked(null);
    },
  });
  const total = poll.counts?.reduce((a, b) => a + b, 0) ?? 0;
  const pick = (index: number) => {
    if (!poll.multiple) return vote.mutate(poll.mine.includes(index) ? [] : [index]);
    setPicked(chosen.includes(index) ? chosen.filter((i) => i !== index) : [...chosen, index]);
  };

  return (
    <div className={s.poll}>
      <strong>{poll.question}</strong>
      {poll.options.map((option, index) => {
        const share = poll.counts && total ? Math.round((poll.counts[index] / total) * 100) : 0;
        return (
          <button key={index} type="button" className={s.pollOption} aria-pressed={chosen.includes(index)} disabled={!member || vote.isPending} onClick={() => pick(index)}>
            {poll.counts ? <span className={s.pollBar} style={{ width: `${share}%` }} /> : null}
            <span className={s.pollMark}>{chosen.includes(index) ? <Check size={12} aria-hidden /> : null}</span>
            <span className={s.pollLabel}>{option}</span>
            {poll.counts ? <b>{share}%</b> : null}
          </button>
        );
      })}
      {poll.multiple && picked ? (
        <button type="button" className={s.primary} disabled={vote.isPending} onClick={() => vote.mutate(picked)}>
          {t("vote")}
        </button>
      ) : null}
      <small>
        {t("voters", { count: poll.voters })}
        {poll.multiple ? ` · ${t("pollMultiple")}` : ""}
        {!member ? ` · ${t("subscribeToVote")}` : ""}
      </small>
      {vote.isError ? <p className={s.error} role="alert">{errorText(vote.error)}</p> : null}
    </div>
  );
}
