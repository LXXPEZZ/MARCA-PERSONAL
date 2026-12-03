import { Field, TextArea } from '../../../components/ui/Field'
import { Icon } from '../../../components/ui/Icon'
import { Notice } from '../../../components/ui/Notice'
import { Select } from '../../../components/ui/Select'
import { LEVEL_OPTIONS, SEX_OPTIONS } from '../../../lib/intake'
import {
  ACTIVITY_LEVEL_OPTIONS,
  BUDGET_OPTIONS,
  COMPETITION_KIND_OPTIONS,
  COOKING_TIME_OPTIONS,
  DAY_TYPE_OPTIONS,
  EATS_OUT_OPTIONS,
  EU_ALLERGENS,
  GOAL_OPTIONS,
  INTOLERANCE_OPTIONS,
  PREFERENCE_OPTIONS,
  RESTRICTION_OPTIONS,
  SEVERITY_OPTIONS,
  TIME_OPTIONS,
  WEEKDAYS,
  WEIGHT_TREND_OPTIONS,
  WHO_COOKS_OPTIONS,
} from '../../../lib/nutrition/options'
import { NUTRITION_LIMITS, type QuestionnaireForm } from '../../../lib/nutrition/profile'
import type { Allergy, Competition, DayType, Intolerance, NutritionGoal, NutritionOrganization, TrainingTime, WeightTrend } from '../../../lib/nutrition/types'
import { Chips, Choice, Question, Scale5, TagInput, YesNo } from '../ui'

export interface StepProps {
  f: QuestionnaireForm
  set: <K extends keyof QuestionnaireForm>(key: K, value: QuestionnaireForm[K]) => void
  errors: Record<string, string>
  /** Cliente: sus datos de base también se ven en su ficha (lo avisa). */
  sharedWithIntake: boolean
}

const L = NUTRITION_LIMITS

export function StepPersonal({ f, set, errors, sharedWithIntake }: StepProps) {
  return (
    <div className="flex flex-col gap-5">
      {sharedWithIntake && (
        <p className="text-sm text-faint">Algunos datos ya estaban en tu ficha y aparecen rellenados. Si los cambias, se actualizan en los dos sitios.</p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Fecha de nacimiento" type="date" value={f.birthDate} onChange={(e) => set('birthDate', e.target.value)} error={errors.birthDate} />
        <Select
          label="Sexo"
          value={f.sex}
          onChange={(v) => set('sex', v as QuestionnaireForm['sex'])}
          options={SEX_OPTIONS}
          hint="Solo se usa para estimar tu gasto energético. Si no lo indicas, se usa una media."
        />
        <Field label="Altura (cm)" inputMode="decimal" value={f.heightCm} onChange={(e) => set('heightCm', e.target.value)} error={errors.heightCm} />
        <Field
          label="Peso actual (kg)"
          inputMode="decimal"
          value={f.weightKg}
          onChange={(e) => set('weightKg', e.target.value)}
          error={errors.weightKg}
          hint="Si cambia, se guarda como una medición nueva en Progreso."
        />
      </div>
      <Question title="¿Cómo ha ido tu peso en las últimas semanas?">
        <Choice<WeightTrend> options={WEIGHT_TREND_OPTIONS} value={f.weightTrend} onChange={(v) => set('weightTrend', v)} />
      </Question>
      <Question title="¿Tienes un peso objetivo?">
        <YesNo value={f.hasTarget} onChange={(v) => set('hasTarget', v)} />
      </Question>
      {f.hasTarget && (
        <Field
          label="Peso objetivo (kg)"
          inputMode="decimal"
          value={f.targetWeightKg}
          onChange={(e) => set('targetWeightKg', e.target.value)}
          error={errors.targetWeightKg}
          className="sm:max-w-xs"
        />
      )}
    </div>
  )
}

export function StepGoals({ f, set, errors }: StepProps) {
  const both = f.goals.includes('fat_loss') && f.goals.includes('muscle_gain') && !f.goals.includes('recomposition')
  return (
    <div className="flex flex-col gap-4">
      <Question title="¿Qué quieres conseguir? Puedes elegir varios." error={errors.goals}>
        <Chips<NutritionGoal> options={GOAL_OPTIONS} value={f.goals} onChange={(v) => set('goals', v)} />
      </Question>
      {both && (
        <Notice>
          Perder grasa y ganar músculo a la vez se llama recomposición corporal.{' '}
          <button type="button" className="font-semibold text-accent underline" onClick={() => set('goals', [...f.goals, 'recomposition'])}>
            Añadirla
          </button>
        </Notice>
      )}
    </div>
  )
}

export function StepActivity({ f, set, errors }: StepProps) {
  const setDay = (i: number, patch: Partial<QuestionnaireForm['week'][number]>) =>
    set('week', f.week.map((d, j) => (j === i ? { ...d, ...patch } : d)))
  const setCompetition = (i: number, patch: Partial<Competition>) =>
    set('competitions', f.competitions.map((c, j) => (j === i ? { ...c, ...patch } : c)))
  const trainingDays = f.week.filter((d) => d.type !== 'rest').length

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Deporte que practicas" placeholder="Fútbol, running, gimnasio…" value={f.sport} maxLength={200} onChange={(e) => set('sport', e.target.value)} />
        <Select label="Nivel" value={f.level} onChange={(v) => set('level', v as QuestionnaireForm['level'])} options={LEVEL_OPTIONS} />
      </div>

      <Question title="Tu semana tipo" hint={`Qué tipo de día es cada uno y a qué hora entrenas. ${trainingDays} días de entreno a la semana.`}>
        <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
          {f.week.map((d, i) => (
            <li key={WEEKDAYS[i]} className="flex flex-col gap-2 px-3 py-3 sm:flex-row sm:items-center">
              <span className="w-24 shrink-0 text-sm font-medium">{WEEKDAYS[i]}</span>
              <div className="flex flex-1 flex-wrap items-center gap-2">
                <Choice<DayType> options={DAY_TYPE_OPTIONS} value={d.type} onChange={(v) => setDay(i, { type: v, time: v === 'rest' ? '' : d.time })} />
                {d.type !== 'rest' && (
                  <select
                    aria-label={`Hora del ${WEEKDAYS[i].toLowerCase()}`}
                    value={d.time}
                    onChange={(e) => setDay(i, { time: e.target.value as TrainingTime })}
                    className="h-10 rounded-full border border-line bg-surface px-3 text-sm text-muted focus:border-accent focus:outline-none"
                  >
                    {TIME_OPTIONS.map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </li>
          ))}
        </ul>
      </Question>

      <Field
        label="¿Cuánto dura una sesión normal? (minutos)"
        inputMode="numeric"
        value={f.sessionMinutes}
        onChange={(e) => set('sessionMinutes', e.target.value)}
        error={errors.sessionMinutes}
        className="sm:max-w-xs"
      />

      <Select
        label="Actividad diaria fuera del entrenamiento"
        value={f.dailyActivity}
        onChange={(v) => set('dailyActivity', v as QuestionnaireForm['dailyActivity'])}
        options={ACTIVITY_LEVEL_OPTIONS}
      />

      <Question title="¿Tienes competiciones o partidos?">
        <YesNo
          value={f.competes}
          onChange={(v) => {
            set('competes', v)
            if (v && f.competitions.length === 0) set('competitions', [{ date: '', name: '', kind: 'match' }])
          }}
        />
      </Question>
      {f.competes && (
        <Question title="Próximas competiciones" hint="Sirven para adaptar la alimentación de los días de antes, el día de la competición y la recuperación.">
          <ul className="flex flex-col gap-3">
            {f.competitions.map((c, i) => (
              <li key={i} className="flex flex-col gap-2 rounded-xl border border-line p-3">
                <div className="grid gap-2 sm:grid-cols-[10rem_1fr_10rem_auto] sm:items-end">
                  <Field label="Fecha" type="date" value={c.date} onChange={(e) => setCompetition(i, { date: e.target.value })} />
                  <Field label="Nombre" placeholder="Liga, jornada 12" maxLength={80} value={c.name} onChange={(e) => setCompetition(i, { name: e.target.value })} />
                  <Select label="Tipo" value={c.kind} onChange={(v) => setCompetition(i, { kind: v as Competition['kind'] })} options={COMPETITION_KIND_OPTIONS} />
                  <button
                    type="button"
                    onClick={() => set('competitions', f.competitions.filter((_, j) => j !== i))}
                    className="grid h-12 w-12 place-items-center rounded-xl text-faint hover:bg-raised hover:text-fg"
                    aria-label="Quitar competición"
                  >
                    <Icon name="trash" size={18} />
                  </button>
                </div>
                {errors[`competition${i}`] && <p className="text-sm text-danger">{errors[`competition${i}`]}</p>}
              </li>
            ))}
          </ul>
          {f.competitions.length < L.competitions && (
            <button
              type="button"
              onClick={() => set('competitions', [...f.competitions, { date: '', name: '', kind: 'match' }])}
              className="inline-flex h-10 items-center gap-2 self-start rounded-full border border-line px-4 text-sm font-medium text-muted hover:text-fg"
            >
              <Icon name="plus" size={16} /> Añadir competición
            </button>
          )}
        </Question>
      )}
    </div>
  )
}

export function StepFood({ f, set, errors }: StepProps) {
  const allergyCodes = f.allergies.map((a) => a.code)
  const toggleAllergens = (codes: string[]) =>
    set('allergies', [
      ...codes.filter((c) => !allergyCodes.includes(c)).map((code): Allergy => ({ code, label: '', severity: '' })),
      ...f.allergies.filter((a) => a.code === 'other' || codes.includes(a.code)),
    ])
  const setAllergy = (i: number, patch: Partial<Allergy>) => set('allergies', f.allergies.map((a, j) => (j === i ? { ...a, ...patch } : a)))
  const intoleranceCodes = f.intolerances.map((t) => t.code)
  const toggleIntolerances = (codes: string[]) =>
    set('intolerances', [
      ...f.intolerances.filter((t) => t.code === 'other' || codes.includes(t.code)),
      ...codes.filter((c) => !intoleranceCodes.includes(c)).map((code): Intolerance => ({ code, label: '' })),
    ])
  const severe = f.allergies.some((a) => a.severity === 'severe') || intoleranceCodes.includes('celiac')
  const allergenName = (code: string) => EU_ALLERGENS.find(([c]) => c === code)?.[1] ?? code

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
        <Field label="Comidas al día" inputMode="numeric" value={f.mealsPerDay} onChange={(e) => set('mealsPerDay', e.target.value)} error={errors.mealsPerDay} />
        <Field
          label="Horarios habituales"
          placeholder="Desayuno 7:30, comida 14:00, cena 21:30"
          maxLength={L.shortText}
          value={f.mealTimes}
          onChange={(e) => set('mealTimes', e.target.value)}
        />
      </div>

      <section className="flex flex-col gap-5 rounded-[var(--radius-card)] border border-line p-4 sm:p-5" aria-labelledby="salud-alimentaria">
        <div>
          <h3 id="salud-alimentaria" className="flex items-center gap-2 font-display font-bold">
            <Icon name="target" size={18} className="text-accent" /> Seguridad alimentaria
          </h3>
          <p className="mt-1 text-sm text-faint">Datos sensibles: solo los ves tú, salvo que más adelante decidas compartirlos.</p>
        </div>

        <Question title="Alergias" hint="Reacción del sistema inmunitario. Un alimento con un alérgeno tuyo no se incluirá nunca.">
          <Chips options={EU_ALLERGENS} value={allergyCodes.filter((c) => c !== 'other')} onChange={toggleAllergens} />
          {f.allergies.length > 0 && (
            <ul className="flex flex-col gap-2">
              {f.allergies.map((a, i) => (
                <li key={`${a.code}-${i}`} className="flex flex-col gap-2 rounded-xl bg-surface p-3 sm:flex-row sm:items-center">
                  {a.code === 'other' ? (
                    <input
                      aria-label="Alérgeno"
                      placeholder="¿A qué eres alérgico?"
                      maxLength={L.tagLength}
                      value={a.label}
                      onChange={(e) => setAllergy(i, { label: e.target.value })}
                      className="h-10 flex-1 rounded-lg border border-line bg-bg px-3 text-sm focus:border-accent focus:outline-none"
                    />
                  ) : (
                    <span className="flex-1 text-sm font-medium">{allergenName(a.code)}</span>
                  )}
                  <select
                    aria-label={`Gravedad de la alergia a ${a.code === 'other' ? a.label || 'otro alimento' : allergenName(a.code)}`}
                    value={a.severity}
                    onChange={(e) => setAllergy(i, { severity: e.target.value as Allergy['severity'] })}
                    className="h-10 rounded-lg border border-line bg-bg px-3 text-sm text-muted focus:border-accent focus:outline-none"
                  >
                    {SEVERITY_OPTIONS.map(([v, l]) => (
                      <option key={v} value={v}>
                        {v ? `Gravedad: ${l}` : 'Gravedad: no lo sé'}
                      </option>
                    ))}
                  </select>
                  {a.code === 'other' && (
                    <button
                      type="button"
                      onClick={() => set('allergies', f.allergies.filter((_, j) => j !== i))}
                      className="grid h-10 w-10 place-items-center rounded-lg text-faint hover:text-fg"
                      aria-label="Quitar alergia"
                    >
                      <Icon name="trash" size={16} />
                    </button>
                  )}
                  {errors[`allergy${i}`] && <p className="text-sm text-danger">{errors[`allergy${i}`]}</p>}
                </li>
              ))}
            </ul>
          )}
          {f.allergies.length < L.allergies && (
            <button
              type="button"
              onClick={() => set('allergies', [...f.allergies, { code: 'other', label: '', severity: '' }])}
              className="inline-flex h-9 items-center gap-2 self-start text-sm font-medium text-accent"
            >
              <Icon name="plus" size={16} /> Otra alergia
            </button>
          )}
        </Question>

        <Question title="Intolerancias" hint="El cuerpo no digiere bien un alimento. Se evita o se limita según el caso.">
          <Chips options={INTOLERANCE_OPTIONS} value={intoleranceCodes.filter((c) => c !== 'other')} onChange={toggleIntolerances} />
          {f.intolerances
            .map((t, i) => [t, i] as const)
            .filter(([t]) => t.code === 'other')
            .map(([t, i]) => (
              <div key={i} className="flex gap-2">
                <input
                  aria-label="Intolerancia"
                  placeholder="¿Qué intolerancia?"
                  maxLength={L.tagLength}
                  value={t.label}
                  onChange={(e) => set('intolerances', f.intolerances.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
                  className="h-10 flex-1 rounded-lg border border-line bg-surface px-3 text-sm focus:border-accent focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => set('intolerances', f.intolerances.filter((_, j) => j !== i))}
                  className="grid h-10 w-10 place-items-center rounded-lg text-faint hover:text-fg"
                  aria-label="Quitar intolerancia"
                >
                  <Icon name="trash" size={16} />
                </button>
                {errors[`intolerance${i}`] && <p className="text-sm text-danger">{errors[`intolerance${i}`]}</p>}
              </div>
            ))}
          {f.intolerances.length < L.intolerances && (
            <button
              type="button"
              onClick={() => set('intolerances', [...f.intolerances, { code: 'other', label: '' }])}
              className="inline-flex h-9 items-center gap-2 self-start text-sm font-medium text-accent"
            >
              <Icon name="plus" size={16} /> Otra intolerancia
            </button>
          )}
        </Question>

        {severe && (
          <Notice tone="error">
            Con una alergia grave o celiaquía, comprueba siempre las etiquetas y la contaminación cruzada. ALM Nutrition no puede garantizar
            que un producto concreto esté libre de trazas: consulta con tu médico o un dietista-nutricionista.
          </Notice>
        )}

        <Question title="Restricciones alimentarias" hint="Una forma de comer que sigues siempre, por convicción, religión u otro motivo.">
          <Chips options={RESTRICTION_OPTIONS} value={f.restrictions} onChange={(v) => set('restrictions', v)} />
          <Field
            label="Otra restricción o aclaración"
            maxLength={L.shortText}
            value={f.restrictionNotes}
            onChange={(e) => set('restrictionNotes', e.target.value)}
          />
        </Question>

        <Question title="Alimentos que no quieres consumir" hint="No tienes alergia, pero no los quieres en tu plan. Nunca se incluirán.">
          <TagInput label="Alimentos excluidos" value={f.excluded} onChange={(v) => set('excluded', v)} placeholder="Ej.: carne roja" max={L.tags} maxLength={L.tagLength} />
        </Question>
      </section>

      <Question title="Alimentos que no te gustan" hint="Se evitan cuando haya una alternativa, pero no son una prohibición.">
        <TagInput label="Alimentos que no te gustan" value={f.dislikes} onChange={(v) => set('dislikes', v)} placeholder="Ej.: brócoli" max={L.tags} maxLength={L.tagLength} />
      </Question>

      <Question title="Alimentos favoritos">
        <TagInput label="Alimentos favoritos" value={f.favorites} onChange={(v) => set('favorites', v)} placeholder="Ej.: salmón" max={L.tags} maxLength={L.tagLength} />
      </Question>

      <Question title="Preferencias">
        <Chips options={PREFERENCE_OPTIONS} value={f.preferences} onChange={(v) => set('preferences', v)} />
      </Question>
    </div>
  )
}

export function StepOrganization({ f, set }: StepProps) {
  const setOrg = <K extends keyof NutritionOrganization>(key: K, value: NutritionOrganization[K]) => set('organization', { ...f.organization, [key]: value })
  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label="Tiempo para cocinar"
          value={f.organization.cookingTime}
          onChange={(v) => setOrg('cookingTime', v as NutritionOrganization['cookingTime'])}
          options={COOKING_TIME_OPTIONS}
        />
        <Select label="Presupuesto" value={f.organization.budget} onChange={(v) => setOrg('budget', v as NutritionOrganization['budget'])} options={BUDGET_OPTIONS} />
        <Select label="¿Quién cocina?" value={f.organization.whoCooks} onChange={(v) => setOrg('whoCooks', v as NutritionOrganization['whoCooks'])} options={WHO_COOKS_OPTIONS} />
        <Select label="¿Comes fuera de casa?" value={f.organization.eatsOut} onChange={(v) => setOrg('eatsOut', v as NutritionOrganization['eatsOut'])} options={EATS_OUT_OPTIONS} />
      </div>
      <Question title="¿Necesitas comidas fáciles de llevar (tupper, bocadillo)?">
        <YesNo value={f.organization.portable} onChange={(v) => setOrg('portable', v)} />
      </Question>
    </div>
  )
}

export function StepHabits({ f, set, errors }: StepProps) {
  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Horas de sueño por noche" inputMode="decimal" value={f.sleepHours} onChange={(e) => set('sleepHours', e.target.value)} error={errors.sleepHours} />
        <Field label="Agua al día (litros)" inputMode="decimal" value={f.waterLiters} onChange={(e) => set('waterLiters', e.target.value)} error={errors.waterLiters} />
      </div>
      <Question title="¿Con qué frecuencia tienes hambre entre comidas?">
        <Scale5 value={f.hunger} onChange={(v) => set('hunger', v)} low="Casi nunca" high="Casi siempre" />
      </Question>
      <Question title="¿Cómo te quedas después de comer?">
        <Scale5 value={f.satiety} onChange={(v) => set('satiety', v)} low="Con hambre" high="Muy lleno" />
      </Question>
      <Question title="¿Tomas suplementos?">
        <YesNo value={f.usesSupplements} onChange={(v) => set('usesSupplements', v)} />
      </Question>
      {f.usesSupplements && (
        <Question title="¿Cuáles?">
          <TagInput label="Suplementos" value={f.supplements} onChange={(v) => set('supplements', v)} placeholder="Ej.: creatina" max={L.supplements} maxLength={L.tagLength} />
        </Question>
      )}
      <Question title="¿Tienes alguna enfermedad, tratamiento o trastorno relacionado con la alimentación?" hint="Por ejemplo, diabetes, problemas digestivos o un trastorno de la conducta alimentaria.">
        <YesNo value={f.clinical} onChange={(v) => set('clinical', v)} />
      </Question>
      {f.clinical && (
        <Notice tone="error">
          En tu caso, tu alimentación debe pautarla un profesional sanitario o un dietista-nutricionista. ALM Nutrition te ofrecerá solo
          información general y orientativa, nunca un plan terapéutico.
        </Notice>
      )}
      <TextArea
        label="Otros hábitos que quieras contar (opcional)"
        maxLength={L.text}
        value={f.otherHabits}
        onChange={(e) => set('otherHabits', e.target.value)}
      />
    </div>
  )
}
