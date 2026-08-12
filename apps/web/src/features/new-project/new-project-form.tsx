import { useRef, useState, type SyntheticEvent } from "react";
import type { Project } from "@scenesvg/schema";

import {
  createLocalProject,
  type BrandPreset,
  type CompositionRatio,
  type NarrationMode,
  type VisualStyle,
} from "./create-local-project.js";

interface NewProjectFormProps {
  readonly onCreated: (project: Project) => void;
  readonly onStoryboardCreated?: (project: Project) => void;
}

interface ProjectOptions {
  readonly ratio: CompositionRatio;
  readonly durationSeconds: number;
  readonly useCase: string;
  readonly narrationMode: NarrationMode;
  readonly style: VisualStyle;
  readonly brandPreset: BrandPreset;
}

interface OptionsProps {
  readonly options: ProjectOptions;
  readonly onChange: (options: ProjectOptions) => void;
}

const initialOptions: ProjectOptions = {
  ratio: "9:16",
  durationSeconds: 30,
  useCase: "产品讲解",
  narrationMode: "voiceover",
  style: "editorial",
  brandPreset: "midnight",
};

const FormatFields = ({ options, onChange }: OptionsProps) => (
  <>
    <label className="field">
      <span>使用场景</span>
      <select
        value={options.useCase}
        onChange={(event) => {
          onChange({ ...options, useCase: event.target.value });
        }}
      >
        <option>产品讲解</option>
        <option>数据报告</option>
        <option>知识科普</option>
        <option>社交媒体</option>
      </select>
    </label>
    <label className="field">
      <span>画面比例</span>
      <select
        value={options.ratio}
        onChange={(event) => {
          onChange({
            ...options,
            ratio: event.target.value as CompositionRatio,
          });
        }}
      >
        <option value="9:16">9:16 · 竖屏</option>
        <option value="16:9">16:9 · 横屏</option>
        <option value="1:1">1:1 · 方形</option>
      </select>
    </label>
    <label className="field">
      <span>目标时长</span>
      <select
        value={options.durationSeconds}
        onChange={(event) => {
          onChange({ ...options, durationSeconds: Number(event.target.value) });
        }}
      >
        <option value={15}>15 秒</option>
        <option value={30}>30 秒</option>
        <option value={60}>60 秒</option>
        <option value={90}>90 秒</option>
        <option value={120}>2 分钟</option>
        <option value={180}>3 分钟</option>
        <option value={300}>5 分钟</option>
      </select>
    </label>
  </>
);

const CreativeFields = ({ options, onChange }: OptionsProps) => (
  <>
    <label className="field">
      <span>旁白方式</span>
      <select
        value={options.narrationMode}
        onChange={(event) => {
          onChange({
            ...options,
            narrationMode: event.target.value as NarrationMode,
          });
        }}
      >
        <option value="voiceover">AI 旁白</option>
        <option value="presenter">真人讲述</option>
        <option value="none">无旁白</option>
      </select>
    </label>
    <label className="field">
      <span>视觉风格</span>
      <select
        value={options.style}
        onChange={(event) => {
          onChange({ ...options, style: event.target.value as VisualStyle });
        }}
      >
        <option value="editorial">编辑设计</option>
        <option value="minimal">极简留白</option>
        <option value="bold">醒目动感</option>
      </select>
    </label>
    <label className="field">
      <span>品牌预设</span>
      <select
        value={options.brandPreset}
        onChange={(event) => {
          onChange({
            ...options,
            brandPreset: event.target.value as BrandPreset,
          });
        }}
      >
        <option value="midnight">午夜紫</option>
        <option value="paper">纸张橙</option>
        <option value="cobalt">钴蓝</option>
      </select>
    </label>
  </>
);

interface ScriptFieldProps {
  readonly script: string;
  readonly invalid: boolean;
  readonly onChange: (script: string) => void;
}

const ScriptField = ({ script, invalid, onChange }: ScriptFieldProps) => (
  <div className="field field-script">
    <div className="field-heading">
      <label htmlFor="script">脚本内容</label>
      <span>{script.length.toLocaleString("zh-CN")} / 8,000</span>
    </div>
    <textarea
      id="script"
      rows={9}
      value={script}
      aria-invalid={invalid}
      aria-describedby={invalid ? "script-error" : "script-help"}
      onChange={(event) => {
        onChange(event.target.value);
      }}
    />
    <span id="script-help" className="field-hint">
      粘贴成稿或提纲。内容只保存在当前设备。
    </span>
    {invalid && (
      <span id="script-error" className="field-error">
        脚本需为 50–8,000 个字符。
      </span>
    )}
  </div>
);

export const NewProjectForm = ({
  onCreated,
  onStoryboardCreated,
}: NewProjectFormProps) => {
  const [script, setScript] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [options, setOptions] = useState(initialOptions);
  const intent = useRef<"editor" | "storyboard">("editor");
  const scriptInvalid =
    submitted && (script.length < 50 || script.length > 8_000);
  const submit = (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
    if (script.length < 50 || script.length > 8_000) return;
    const project = createLocalProject({ script, ...options });
    if (intent.current === "storyboard" && onStoryboardCreated !== undefined)
      onStoryboardCreated(project);
    else onCreated(project);
  };

  return (
    <form
      className="project-form"
      aria-label="新建项目"
      noValidate
      onSubmit={submit}
    >
      {scriptInvalid && (
        <div className="validation-summary" role="alert">
          <strong>请修正以下内容</strong>
          <span>脚本需为 50–8,000 个字符。</span>
        </div>
      )}
      <ScriptField
        script={script}
        invalid={scriptInvalid}
        onChange={setScript}
      />
      <div className="form-grid">
        <FormatFields options={options} onChange={setOptions} />
        <CreativeFields options={options} onChange={setOptions} />
      </div>
      <div className="form-footer">
        <p>创建后可逐场景调整文字、布局和动画。</p>
        <div className="form-actions">
          <button
            className="button button-ghost"
            type="submit"
            onClick={() => {
              intent.current = "editor";
            }}
          >
            创建项目
          </button>
          <button
            className="button button-primary"
            type="submit"
            onClick={() => {
              intent.current = "storyboard";
            }}
          >
            生成分镜<span aria-hidden="true">→</span>
          </button>
        </div>
      </div>
    </form>
  );
};
