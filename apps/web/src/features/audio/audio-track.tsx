import { useEditorStore } from "../editor/editor-provider.js";
import { SetProjectMetadataCommand } from "./project-metadata-command.js";

interface AudioTrackProps {
  readonly sceneId: string;
}

export const AudioTrack = ({ sceneId }: AudioTrackProps) => {
  const project = useEditorStore((state) => state.project);
  const execute = useEditorStore((state) => state.execute);
  return (
    <section className="media-track">
      <label>
        <span>音频元数据</span>
        <input
          aria-label="选择音频"
          type="file"
          accept="audio/*"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file === undefined) return;
            const existing = project.audioTracks ?? [];
            execute(
              new SetProjectMetadataCommand({
                audioTracks: [
                  ...existing,
                  {
                    id: `audio-${String(existing.length + 1)}`,
                    fileName: file.name,
                    mediaType: file.type || "application/octet-stream",
                    byteLength: file.size,
                    startFrame: 0,
                    durationFrames:
                      project.scenes.find(({ id }) => id === sceneId)
                        ?.durationFrames ?? 1,
                    sceneId,
                    volume: 1,
                  },
                ],
                ...(project.captions === undefined
                  ? {}
                  : { captions: project.captions }),
              }),
            );
          }}
        />
      </label>
      <small>
        {project.audioTracks?.at(-1)?.fileName ?? "仅保存文件元数据"}
      </small>
    </section>
  );
};
