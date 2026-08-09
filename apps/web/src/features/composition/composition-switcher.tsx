import type { Project } from "@scenesvg/schema";

interface CompositionSwitcherProps {
  readonly compositions: Project["compositions"];
  readonly activeId: string;
  readonly onSelect: (id: string) => void;
}

const ratioLabel = ({ width, height }: Project["compositions"][number]) => {
  if (width === height) return "1:1";
  return width > height ? "16:9" : "9:16";
};

export const CompositionSwitcher = ({
  compositions,
  activeId,
  onSelect,
}: CompositionSwitcherProps) => (
  <nav className="composition-switcher" aria-label="画幅">
    {compositions.map((composition) => {
      const label = ratioLabel(composition);
      return (
        <button
          key={composition.id}
          type="button"
          aria-label={`切换到 ${label}`}
          aria-pressed={composition.id === activeId}
          onClick={() => {
            onSelect(composition.id);
          }}
        >
          {label}
        </button>
      );
    })}
  </nav>
);
