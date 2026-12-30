import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { ImagePlus, Music, X } from "lucide-react";
import { uploadToChannel, type ChannelAccess, type Uploaded, type UploadKind } from "@/lib/channels/api";
import { useChannelError } from "@/lib/channels/hooks";
import s from "./Channels.module.scss";

type Props = {
  channel: string;
  kind: UploadKind;
  label: string;
  access?: ChannelAccess;
  purpose?: "decor";
  multiple?: boolean;
  /** Без подтверждения прав кнопка выключена. */
  disabled?: boolean;
  preview?: string;
  onDone: (uploaded: Uploaded, file: File, localUrl: string) => void;
  onClear?: () => void;
};

/** Выбор файла с прогрессом загрузки. */
export default function Uploader({ channel, kind, label, access, purpose, multiple, disabled, preview, onDone, onClear }: Props) {
  const t = useTranslations("channels");
  const errorText = useChannelError();
  const id = useId();
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pick = async (files: FileList | null) => {
    if (!files?.length) return;
    setError(null);
    try {
      for (const file of Array.from(files)) {
        setProgress(0);
        const uploaded = await uploadToChannel(channel, file, { kind, access, purpose, onProgress: setProgress });
        onDone(uploaded, file, URL.createObjectURL(file));
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      setProgress(null);
    }
  };

  const Icon = kind === "audio" ? Music : ImagePlus;
  return (
    <div className={s.uploader}>
      <label htmlFor={id} className={s.uploadButton} data-disabled={disabled || progress !== null || undefined}>
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="" className={s.uploadPreview} />
        ) : (
          <Icon size={18} aria-hidden />
        )}
        <span>{progress === null ? label : t("uploading", { percent: Math.round(progress * 100) })}</span>
      </label>
      <input
        id={id}
        type="file"
        hidden
        multiple={multiple}
        disabled={disabled || progress !== null}
        accept={kind === "audio" ? "audio/*,.mp3,.m4a,.aac,.ogg,.wav" : "image/*"}
        onChange={(e) => {
          void pick(e.target.files);
          e.target.value = "";
        }}
      />
      {preview && onClear ? (
        <button type="button" className={s.iconButton} onClick={onClear} aria-label={t("remove")}>
          <X size={16} aria-hidden />
        </button>
      ) : null}
      {progress !== null ? <progress className={s.progress} max={1} value={progress} /> : null}
      {error ? <p className={s.error} role="alert">{error}</p> : null}
    </div>
  );
}
