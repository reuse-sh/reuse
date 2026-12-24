import { chartChoices, docHref, type Library } from "@reuse-sh/catalog";
import { ChartSample } from "./chart-samples";
import { DocLink } from "./doc-link";
import { Section } from "./parts";

/** Every chart by the question it answers, with a live sample. */
export function ChartChooser({ library }: { library: Library }) {
  return chartChoices.map(({ title, choices }) => (
    <Section key={title} title={title}>
      <ul className="divide-y divide-border border-t border-border">
        {choices.map((choice) => (
          <li
            key={choice.question}
            className="grid items-center gap-x-8 gap-y-4 py-6 sm:grid-cols-2"
          >
            <div className="space-y-1.5 text-ui">
              <h3 className="font-medium text-foreground">{choice.question}</h3>
              <p className="text-muted-foreground">{choice.use}</p>
              <p className="text-muted-foreground">{choice.avoid}</p>
              <p>
                <DocLink
                  href={docHref(library, choice.page)}
                  className="text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                >
                  {choice.name}
                </DocLink>
              </p>
            </div>
            <ChartSample name={choice.name} />
          </li>
        ))}
      </ul>
    </Section>
  ));
}
