import { Loader2, Send, Trash2 } from "lucide-react";
import { useId, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  HAZARD_LABELS,
  hazardTypeSchema,
  PICK_LABELS,
  pickTypeSchema,
  PRICE_LABELS,
  priceItemSchema,
  ROAD_LABELS,
  TOWNS,
  VILLAGE_LABELS,
  villageStatusSchema,
} from "@/lib/sot";
import {
  FIELD_QUESTIONS_SQ,
  KIND_LABELS_SQ,
  missingFields,
  REPORT_KINDS,
  type FieldKey,
  type ReportForm,
} from "@/lib/sot-draft";
import { cn } from "@/lib/utils";

const YES_NO = [
  { value: "yes", label: "Po" },
  { value: "no", label: "Jo" },
];
const control =
  "h-14 w-full rounded-xl border-2 bg-background px-3 text-lg font-medium focus-visible:outline-2 focus-visible:outline-ring";

function Field({
  label,
  field,
  missing,
  children,
}: {
  label: string;
  field: FieldKey;
  missing: readonly FieldKey[];
  children: (props: { id: string; className: string; invalid: boolean }) => ReactNode;
}) {
  const id = useId();
  const invalid = missing.includes(field);
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-base font-semibold">
        {label}
      </label>
      {children({ id, invalid, className: cn(control, invalid ? "border-destructive" : "border-input") })}
      {invalid && (
        <p className="text-base font-semibold text-destructive">{FIELD_QUESTIONS_SQ[field]}</p>
      )}
    </div>
  );
}

function Choice({
  label,
  field,
  missing,
  value,
  options,
  onChange,
}: {
  label: string;
  field: FieldKey;
  missing: readonly FieldKey[];
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  const id = useId();
  const invalid = missing.includes(field);
  return (
    <div className="space-y-1">
      <p id={id} className="text-base font-semibold">
        {label}
      </p>
      <div role="group" aria-labelledby={id} className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
            className={cn(
              "min-h-14 flex-1 rounded-xl border-2 px-3 text-lg font-semibold focus-visible:outline-2 focus-visible:outline-ring",
              value === option.value
                ? "border-primary bg-primary text-primary-foreground"
                : invalid
                  ? "border-destructive bg-card"
                  : "border-border bg-card hover:border-stone",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
      {invalid && (
        <p className="text-base font-semibold text-destructive">{FIELD_QUESTIONS_SQ[field]}</p>
      )}
    </div>
  );
}

function TownField({
  label,
  field,
  missing,
  value,
  optional,
  onChange,
}: {
  label: string;
  field: FieldKey;
  missing: readonly FieldKey[];
  value: string;
  optional: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <Field label={label} field={field} missing={missing}>
      {({ id, className }) => (
        <select id={id} value={value} onChange={(event) => onChange(event.target.value)} className={className}>
          <option value="">{optional ? "(asnjë)" : "Zgjidh qytetin"}</option>
          {TOWNS.map((town) => (
            <option key={town.slug} value={town.slug}>
              {town.sq}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

/**
 * The card a reporter checks before anything is published. Whatever the AI could not read in the
 * message is empty and asked for here; publishing stays locked until every answer is given.
 */
export function DraftForm({
  form,
  busy,
  problem,
  onChange,
  onPublish,
  onDiscard,
}: {
  form: ReportForm;
  busy: boolean;
  problem: string | null;
  onChange: (form: ReportForm) => void;
  onPublish: () => void;
  onDiscard: () => void;
}) {
  const missing = missingFields(form);
  const set = (patch: Partial<ReportForm>) => onChange({ ...form, ...patch });
  const text = (field: FieldKey, label: string, inputMode?: "numeric") => (
    <Field label={label} field={field} missing={missing}>
      {({ id, className }) => (
        <input
          id={id}
          value={form[field]}
          inputMode={inputMode}
          onChange={(event) => set({ [field]: event.target.value })}
          className={className}
        />
      )}
    </Field>
  );

  return (
    <form
      aria-label="Kontrollo raportin"
      className="space-y-4 rounded-2xl border-2 border-primary bg-card p-4 shadow-card"
      onSubmit={(event) => {
        event.preventDefault();
        if (missing.length === 0) onPublish();
      }}
    >
      <div>
        <h2 className="text-2xl font-semibold">Kontrollo para se ta publikosh</h2>
        <p className="mt-1 text-base text-muted-foreground">
          Kështu e kuptuam mesazhin. Ndrysho çfarë nuk është e saktë.
        </p>
      </div>

      {missing.length > 0 && (
        <div role="alert" className="rounded-xl bg-destructive/10 p-3 text-destructive">
          <p className="text-lg font-bold">Na duhet edhe kjo, nuk e hamendësojmë:</p>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-base font-semibold">
            {missing.map((field) => (
              <li key={field}>{FIELD_QUESTIONS_SQ[field]}</li>
            ))}
          </ul>
        </div>
      )}

      <Choice
        label="Lloji i raportit"
        field="fromTown"
        missing={[]}
        value={form.kind}
        options={REPORT_KINDS.map((kind) => ({ value: kind, label: KIND_LABELS_SQ[kind] }))}
        onChange={(value) => {
          const kind = REPORT_KINDS.find((item) => item === value);
          if (kind) set({ kind });
        }}
      />

      {form.kind === "departure" && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <TownField label="Nga" field="fromTown" missing={missing} value={form.fromTown} optional={false} onChange={(fromTown) => set({ fromTown })} />
            <TownField label="Për në" field="toTown" missing={missing} value={form.toTown} optional={false} onChange={(toTown) => set({ toTown })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Choice
              label="Dita"
              field="time"
              missing={[]}
              value={form.day}
              options={[
                { value: "today", label: "Sot" },
                { value: "tomorrow", label: "Nesër" },
              ]}
              onChange={(value) => set({ day: value === "tomorrow" ? "tomorrow" : "today" })}
            />
            <Field label="Ora e nisjes" field="time" missing={missing}>
              {({ id, className }) => (
                <input
                  id={id}
                  type="time"
                  value={form.time}
                  onChange={(event) => set({ time: event.target.value })}
                  className={className}
                />
              )}
            </Field>
          </div>
          <Choice
            label="Si niset"
            field="timing"
            missing={missing}
            value={form.timing}
            options={[
              { value: "scheduled", label: "Me orar" },
              { value: "when_full", label: "Kur mbushet" },
            ]}
            onChange={(timing) => set({ timing })}
          />
          {text("point", "Vendi i nisjes")}
          <div className="grid grid-cols-2 gap-3">
            {text("seats", "Vende të lira", "numeric")}
            {text("amount", "Çmimi (lekë)", "numeric")}
          </div>
        </>
      )}

      {form.kind === "road" && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <TownField label="Qyteti" field="fromTown" missing={missing} value={form.fromTown} optional={false} onChange={(fromTown) => set({ fromTown })} />
            <TownField label="Deri në" field="toTown" missing={missing} value={form.toTown} optional onChange={(toTown) => set({ toTown })} />
          </div>
          {text("roadName", "Rruga")}
          <Choice
            label="Gjendja"
            field="roadStatus"
            missing={missing}
            value={form.roadStatus}
            options={[
              { value: "open", label: ROAD_LABELS.open.sq },
              { value: "slow", label: ROAD_LABELS.slow.sq },
              { value: "closed", label: ROAD_LABELS.closed.sq },
            ]}
            onChange={(roadStatus) => set({ roadStatus })}
          />
        </>
      )}

      {form.kind === "price" && (
        <>
          <TownField label="Qyteti" field="fromTown" missing={missing} value={form.fromTown} optional={false} onChange={(fromTown) => set({ fromTown })} />
          <Field label="Çmimi i çfarë gjëje" field="priceItem" missing={missing}>
            {({ id, className }) => (
              <select id={id} value={form.priceItem} onChange={(event) => set({ priceItem: event.target.value })} className={className}>
                <option value="">Zgjidh</option>
                {priceItemSchema.options.map((item) => (
                  <option key={item} value={item}>
                    {PRICE_LABELS[item].sq}
                  </option>
                ))}
              </select>
            )}
          </Field>
          {form.priceItem === "furgon" && (
            <TownField label="Për në" field="toTown" missing={missing} value={form.toTown} optional={false} onChange={(toTown) => set({ toTown })} />
          )}
          {text("amount", "Çmimi (lekë)", "numeric")}
        </>
      )}

      {form.kind === "pick" && (
        <>
          <TownField label="Qyteti" field="fromTown" missing={missing} value={form.fromTown} optional={false} onChange={(fromTown) => set({ fromTown })} />
          {text("place", "Vendi")}
          <Choice
            label="Lloji"
            field="pickType"
            missing={missing}
            value={form.pickType}
            options={pickTypeSchema.options.map((type) => ({ value: type, label: PICK_LABELS[type].sq }))}
            onChange={(pickType) => set({ pickType })}
          />
          {text("bestTime", "Koha më e mirë")}
        </>
      )}

      {form.kind === "village" && (
        <>
          <TownField label="Fshati" field="fromTown" missing={missing} value={form.fromTown} optional={false} onChange={(fromTown) => set({ fromTown })} />
          <Choice
            label="Si është sonte"
            field="villageStatus"
            missing={missing}
            value={form.villageStatus}
            options={villageStatusSchema.options.map((status) => ({ value: status, label: VILLAGE_LABELS[status].sq }))}
            onChange={(villageStatus) => set({ villageStatus })}
          />
          {text("beds", "Shtretër të lirë sonte", "numeric")}
        </>
      )}

      {form.kind === "hazard" && (
        <>
          <TownField label="Fshati" field="fromTown" missing={missing} value={form.fromTown} optional={false} onChange={(fromTown) => set({ fromTown })} />
          <Choice
            label="Rreziku"
            field="hazardType"
            missing={missing}
            value={form.hazardType}
            options={hazardTypeSchema.options.map((type) => ({ value: type, label: HAZARD_LABELS[type].sq }))}
            onChange={(hazardType) => set({ hazardType })}
          />
          {text("place", "Ku saktësisht")}
        </>
      )}

      {form.kind === "cash" && (
        <>
          <TownField label="Fshati" field="fromTown" missing={missing} value={form.fromTown} optional={false} onChange={(fromTown) => set({ fromTown })} />
          <Choice label="Ka bankomat" field="atm" missing={missing} value={form.atm} options={YES_NO} onChange={(atm) => set({ atm })} />
          <Choice label="Pranohet karta" field="cards" missing={missing} value={form.cards} options={YES_NO} onChange={(cards) => set({ cards })} />
          <Choice label="Pranohet euro" field="euro" missing={missing} value={form.euro} options={YES_NO} onChange={(euro) => set({ euro })} />
          {text("place", "Bankomati i fundit para maleve")}
          {text("amount", "Para në ditë për person (lekë)", "numeric")}
        </>
      )}

      {(form.kind === "road" || form.kind === "pick" || form.kind === "village" || form.kind === "hazard") && (
        <Field label={form.kind === "pick" ? "Pse e rekomandon" : form.kind === "village" ? "Rruga dhe moti, si i shihni ju" : "Çfarë duhet të dijë turisti"} field="note" missing={missing}>
          {({ id, className }) => (
            <textarea
              id={id}
              value={form.note}
              maxLength={300}
              rows={3}
              onChange={(event) => set({ note: event.target.value })}
              className={cn(className, "h-auto py-2")}
            />
          )}
        </Field>
      )}

      {problem && (
        <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-lg font-semibold text-destructive">
          {problem}
        </p>
      )}

      <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-2">
        <Button type="submit" size="xl" className="h-16 text-xl hover:bg-primary-deep" disabled={busy || missing.length > 0}>
          {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Send aria-hidden="true" />}
          Publiko
        </Button>
        <Button type="button" variant="outline" size="xl" className="h-16 text-lg" onClick={onDiscard} disabled={busy}>
          <Trash2 aria-hidden="true" />
          Fshi
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        Turistët e shohin menjëherë, me rolin tuaj dhe orën e raportimit. Vendi në hartë është i
        përafërt (demo).
      </p>
    </form>
  );
}
