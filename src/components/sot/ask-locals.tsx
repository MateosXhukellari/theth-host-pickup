import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, MessageCircleQuestion } from "lucide-react";
import { useCallback, useEffect, useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ARRIVAL_CLASS, useArrivals } from "@/hooks/use-arrivals";
import { langAttrs, type TouristLang } from "@/lib/pickup";
import { ageLabel, ROLE_LABELS, type Question } from "@/lib/sot";
import { NO_REPORT, type AskResult } from "@/lib/sot-ask";
import { askLocalPeople } from "@/lib/sot.functions";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "sot-my-questions";

/** Ids of the questions this browser asked, so their answers can be shown when they arrive. */
function useMyQuestions(): [string[], (id: string) => void] {
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) setIds(saved.split(",").filter((id) => id !== ""));
    } catch {
      // Storage can be blocked; questions asked in this visit are still followed.
    }
  }, []);
  const add = useCallback((id: string) => {
    setIds((current) => {
      const next = [id, ...current.filter((item) => item !== id)].slice(0, 10);
      try {
        window.localStorage.setItem(STORAGE_KEY, next.join(","));
      } catch {
        // Not remembered, but still followed for this visit.
      }
      return next;
    });
  }, []);
  return [ids, add];
}

function QuestionCard({ question, now, fresh }: { question: Question; now: number; fresh: boolean }) {
  const attrs = langAttrs(question.touristLang);
  return (
    <li
      className={cn(
        "space-y-2 rounded-2xl border border-border bg-card p-4 shadow-card",
        fresh && ARRIVAL_CLASS,
      )}
    >
      <p {...attrs} className="text-lg font-semibold">
        {question.question}
      </p>
      {question.status === "answered" && question.answer && question.role ? (
        <>
          <p {...attrs} className="text-lg leading-snug">
            {question.answer}
          </p>
          <p className="text-sm text-muted-foreground">
            <span className="font-semibold text-foreground">{ROLE_LABELS[question.role].en}</span>{" "}
            answered {ageLabel(question.answeredAt ?? question.createdAt, now)}
          </p>
        </>
      ) : (
        <p className="text-base text-muted-foreground">
          {NO_REPORT}. Sent to local reporters {ageLabel(question.createdAt, now)}; the answer will
          appear here.
        </p>
      )}
    </li>
  );
}

/** Answers come only from current local reports; otherwise the question goes to the reporters. */
export function AskLocals({
  questions,
  lang,
  now,
  heading = true,
}: {
  questions: readonly Question[];
  lang: TouristLang;
  now: number;
  /** False when the page already gives this section its heading. */
  heading?: boolean;
}) {
  const id = useId();
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [result, setResult] = useState<AskResult | null>(null);
  const [mine, remember] = useMyQuestions();
  const ask = useServerFn(askLocalPeople);
  const mutation = useMutation({
    mutationFn: ask,
    onSuccess: async (answer) => {
      setResult(answer);
      if (answer.ok && !answer.answered) {
        remember(answer.questionId);
        setText("");
        await queryClient.invalidateQueries({ queryKey: ["sot"] });
      }
    },
    onError: () => setResult({ ok: false, message: "Your question could not be sent. Please try again." }),
  });

  const followed = questions.filter((question) => mine.includes(question.id));
  const fresh = useArrivals(
    followed.filter((question) => question.status === "answered").map((question) => question.id),
  );

  return (
    <section aria-labelledby={`${id}-title`} className="space-y-3">
      <h2
        id={`${id}-title`}
        className={heading ? "flex items-center gap-2 text-2xl font-semibold" : "sr-only"}
      >
        <MessageCircleQuestion className="size-6 text-primary" aria-hidden="true" />
        Ask locals
      </h2>
      <p className="text-base text-muted-foreground">
        Answers come only from today's local reports, never from general knowledge. No report? Your
        question goes to the reporters.
      </p>
      <form
        className="space-y-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (text.trim().length < 3) return;
          setResult(null);
          mutation.mutate({ data: { question: text.trim(), lang } });
        }}
      >
        <label htmlFor={id} className="sr-only">
          Your question
        </label>
        <Textarea
          id={id}
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={300}
          rows={2}
          placeholder="Is there a furgon to Berat this afternoon?"
          className="min-h-20 text-lg"
        />
        <Button type="submit" size="xl" className="w-full hover:bg-primary-deep" disabled={mutation.isPending}>
          {mutation.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
          Ask
        </Button>
      </form>

      {result && !result.ok && (
        <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-base font-semibold text-destructive">
          {result.message}
        </p>
      )}
      {result?.ok && result.answered && (
        <div role="status" className="space-y-3 rounded-2xl border-2 border-primary bg-card p-4 shadow-card">
          <p {...langAttrs(lang)} className="text-xl leading-snug font-semibold">
            {result.answer}
          </p>
          <div>
            <h3 className="font-sans text-sm font-bold tracking-wide text-muted-foreground uppercase">
              From these local reports
            </h3>
            <ul className="mt-1 space-y-2">
              {result.cited.map((item) => (
                <li key={item.ref} className="rounded-xl bg-secondary p-3 text-base">
                  {item.label}
                  <span className="block text-sm text-muted-foreground">
                    <span className="font-semibold text-foreground">{ROLE_LABELS[item.role].en}</span>{" "}
                    reported {ageLabel(item.reportedAt, now)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
      {result?.ok && !result.answered && (
        <p role="status" className="rounded-xl bg-secondary p-3 text-lg font-semibold">
          {NO_REPORT}. We sent your question to local reporters.
        </p>
      )}

      {followed.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-lg font-semibold">Your questions</h3>
          <ul className="space-y-3">
            {followed.map((question) => (
              <QuestionCard
                key={question.id}
                question={question}
                now={now}
                fresh={fresh.has(question.id)}
              />
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
