import { Reveal } from "../motion/Reveal";
import { SectionHead } from "./SectionHead";

export function WorkspacePanel({
  kicker,
  kickerTone,
  title,
  desc,
  actions,
  headingLevel = 2,
  className = "",
  bleed = false,
  delay = 0,
  observe,
  children,
  ...rest
}) {
  return (
    <Reveal
      as="section"
      delay={delay}
      observe={observe}
      className={`portal-surface${bleed ? " portal-surface-bleed" : ""} ${className}`.trim()}
      {...rest}
    >
      {title && (
        <SectionHead
          kicker={kicker}
          kickerTone={kickerTone}
          title={title}
          desc={desc}
          actions={actions}
          level={headingLevel}
        />
      )}
      {children}
    </Reveal>
  );
}
