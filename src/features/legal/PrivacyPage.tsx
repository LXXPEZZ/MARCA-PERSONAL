import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../../components/ui/Icon'
import { Logo } from '../../components/ui/Logo'
import { Notice } from '../../components/ui/Notice'
import { LEGAL } from '../../brand/legal'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg font-bold">{title}</h2>
      <div className="flex flex-col gap-2 text-sm leading-relaxed text-muted">{children}</div>
    </section>
  )
}

const pending = <span className="text-warning">pendiente de completar</span>

/** Política de privacidad. Texto base pensado para el RGPD; debe revisarlo un profesional. */
export function PrivacyPage() {
  const complete = LEGAL.controller && LEGAL.taxId && LEGAL.privacyEmail
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-6 pb-16 pt-[max(1.5rem,env(safe-area-inset-top))]">
      <div className="flex h-11 items-center justify-between">
        <Link to="/" className="-ml-2 rounded-lg p-2 text-muted hover:text-fg" aria-label="Volver al inicio">
          <Icon name="back" />
        </Link>
        <Logo variant="symbol" className="h-6 w-auto" />
      </div>
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-extrabold tracking-tight">Política de privacidad</h1>
        <p className="text-sm text-faint">Última actualización: {LEGAL.updated.split('-').reverse().join('/')}</p>
      </header>
      {!complete && <Notice tone="error">Faltan los datos del responsable. Esta política no es definitiva.</Notice>}

      <Section title="Quién trata tus datos">
        <p>Responsable: {LEGAL.controller || pending}. NIF: {LEGAL.taxId || pending}.</p>
        <p>Contacto para privacidad: {LEGAL.privacyEmail || pending}.</p>
      </Section>

      <Section title="Qué datos tratamos">
        <p>Datos de cuenta: nombre y email. Datos de entrenamiento: ejercicios, cargas, repeticiones, esfuerzo y comentarios.</p>
        <p>
          Datos de salud y forma física: peso, altura, perímetros, pliegues cutáneos, resultados de tests y, si los indicas, lesiones o
          antecedentes. Son datos de categoría especial y solo se tratan con tu consentimiento explícito.
        </p>
        <p>Los vídeos que analizas con la cámara se procesan en tu móvil y no se suben a ningún servidor.</p>
      </Section>

      <Section title="Para qué y con qué base legal">
        <p>Para preparar tus entrenamientos, registrar lo que haces y seguir tu progreso con tu entrenador.</p>
        <p>
          Base legal: la prestación del servicio de entrenamiento que has contratado (art. 6.1.b RGPD) y tu consentimiento explícito para los
          datos de salud (art. 9.2.a RGPD), que das al crear tu cuenta.
        </p>
      </Section>

      <Section title="Quién más accede">
        <p>Solo tu entrenador y tú. No vendemos ni cedemos tus datos.</p>
        <p>
          Los datos se guardan en Firebase (Google), que actúa como encargado del tratamiento, en servidores de la Unión Europea (Madrid).
          Google solo puede tratarlos para prestar el servicio, con las garantías del RGPD.
        </p>
      </Section>

      <Section title="Calendario">
        <p>
          El calendario junta tus entrenamientos, la semana de tu rutina, tu semana tipo (qué días entrenas y con qué intensidad) y tus
          competiciones. La semana tipo y las competiciones las ves y cambias tú; tu entrenador, si tienes uno activo, las ve para planificar,
          sin poder cambiarlas. No son datos de salud y no se borran al retirar el consentimiento de ALM Nutrition.
        </p>
      </Section>

      <Section title="Fotos de progreso">
        <p>
          Si decides subir fotos de tu cuerpo para ver tu evolución, se reducen en tu móvil (se quitan los datos ocultos del archivo, como la
          ubicación) y se guardan comprimidas en tu cuenta, en los servidores de Firebase en la Unión Europea. Solo las ves tú. Tu entrenador
          solo ve las que compartas expresamente con él, y puedes dejar de compartirlas o borrarlas en cualquier momento; al borrarlas se
          eliminan del todo. Subirlas es opcional y se incluyen en la descarga de tus datos.
        </p>
      </Section>

      <Section title="Mensajes y check-in semanal">
        <p>
          Los mensajes que te cruzas con tu entrenador y tus check-ins semanales (cómo valoras tu energía, descanso, estrés, molestias y
          cumplimiento, tu peso si lo indicas y tus comentarios, con su respuesta) se guardan en Firebase, en la Unión Europea. Solo los
          veis tú y tu entrenador. Se incluyen en la descarga de tus datos. No los uses para urgencias ni para consultas médicas.
        </p>
      </Section>

      <Section title="ALM Nutrition">
        <p>
          Si usas ALM Nutrition, tratamos además tus respuestas al cuestionario nutricional: objetivos, actividad, hábitos y gustos y, si los indicas, alergias, intolerancias, restricciones alimentarias, suplementos y si tienes una
          patología relacionada con la alimentación, tu plan de comidas, tu seguimiento diario (cumplimiento, agua, hambre, saciedad, digestión y notas) y tu lista de la compra. Tu peso se guarda una sola vez, en tus medidas de Progreso. Algunas restricciones pueden revelar creencias religiosas.
        </p>
        <p>
          Solo se usan para orientarte sobre tu alimentación deportiva y con tu consentimiento explícito (art. 9.2.a RGPD), que se pide aparte
          antes de empezar. Solo tú ves estos datos: tu entrenador únicamente verá lo que decidas compartir con él, apartado por apartado. Puedes retirar el consentimiento y borrar todos tus datos de nutrición cuando quieras desde tu perfil nutricional.
        </p>
        <p>
          ALM Nutrition ofrece información educativa y orientativa. No diagnostica ni trata enfermedades ni sustituye a un
          dietista-nutricionista.
        </p>
        <p>
          Nutri AI, el asistente con inteligencia artificial, es opcional y tiene un consentimiento propio. Usa Gemini (Google) a través de
          Firebase, en su nivel gratuito, en el que Google puede usar el contenido para mejorar sus productos. Se le envía lo mínimo: tus
          objetivos, calorías y macros estimados, preferencias y gustos, los alimentos que puedes tomar, tu plan y, en el chat, lo que escribas y
          los últimos mensajes. No se le envían tu nombre, email, edad, peso ni tus datos de salud. La conversación se guarda para que puedas
          seguirla; solo la ves tú, puedes borrarla cuando quieras y se borra al retirar el permiso.
        </p>
      </Section>

      <Section title="Cuánto tiempo">
        <p>Mientras mantengas la relación con tu entrenador. Después, se borran o se bloquean durante los plazos que exija la ley.</p>
      </Section>

      <Section title="Tus derechos">
        <p>
          Puedes acceder, rectificar, suprimir, oponerte, limitar el tratamiento y llevarte tus datos. Desde tu perfil puedes descargarlos
          todos con «Descargar mis datos». Puedes retirar el consentimiento en cualquier momento escribiendo al contacto de privacidad.
        </p>
        <p>Si crees que no se respetan tus derechos, puedes reclamar ante la Agencia Española de Protección de Datos (aepd.es).</p>
      </Section>
    </main>
  )
}
