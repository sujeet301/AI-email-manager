import { CalendarClock, CircleHelp, ListChecks } from 'lucide-react';

function Block({ icon: Icon, title, children }) {
  return (
    <div>
      <p className="mb-2 flex items-center gap-2 text-[13px] font-medium text-muted-foreground"><Icon className="size-4" aria-hidden />{title}</p>
      {children}
    </div>
  );
}
const Empty = ({ children }) => <p className="text-sm text-muted-foreground">{children}</p>;

// sections: any of 'summary' | 'actions' | 'deadlines' | 'questions'
export function SummaryView({ data, sections = ['summary', 'actions', 'deadlines', 'questions'] }) {
  const has = (s) => sections.includes(s);
  const dated = [...(data.deadlines || []).map((d) => ({ ...d, kind: 'Deadline' })), ...(data.dates || []).map((d) => ({ ...d, kind: 'Date' }))];
  return (
    <div className="space-y-5">
      {has('summary') && (
        <div>
          <p className="text-[15px] leading-relaxed">{data.summary}</p>
          {data.keyPoints?.length > 0 && <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-foreground/85 marker:text-primary">{data.keyPoints.map((k, i) => <li key={i}>{k}</li>)}</ul>}
        </div>
      )}
      {has('actions') && (
        <Block icon={ListChecks} title="Requested actions">
          {data.actionItems?.length ? <ul className="space-y-1.5 text-sm">{data.actionItems.map((a, i) => <li key={i} className="flex gap-2"><span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-cyan" />{a}</li>)}</ul> : <Empty>Nothing is being asked of you.</Empty>}
        </Block>
      )}
      {has('deadlines') && (
        <Block icon={CalendarClock} title="Dates and deadlines">
          {dated.length ? <ul className="space-y-1.5 text-sm">{dated.map((d, i) => <li key={i} className="flex flex-wrap gap-x-2"><span className="font-medium text-warning">{d.date}</span><span className="text-xs text-muted-foreground">{d.kind}</span><span className="basis-full text-foreground/85 sm:basis-auto">{d.description}</span></li>)}</ul> : <Empty>No dates or deadlines found.</Empty>}
        </Block>
      )}
      {has('questions') && (
        <Block icon={CircleHelp} title="Unanswered questions">
          {data.unansweredQuestions?.length ? <ul className="space-y-1.5 text-sm">{data.unansweredQuestions.map((q, i) => <li key={i} className="flex gap-2"><span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-violet" />{q}</li>)}</ul> : <Empty>No open questions.</Empty>}
        </Block>
      )}
      {data.cached && <p className="text-xs text-muted-foreground">Saved result. Use Regenerate for a fresh one.</p>}
    </div>
  );
}
