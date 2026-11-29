// Crea una cuenta de entrenador en el EMULADOR local (no toca el proyecto real).
// Uso: con los emuladores arrancados (npm run emuladores), ejecuta:
//   npm run crear-entrenador -- tu@email.com TuContraseña "Tu nombre"
const [email = 'entrenador@alm.test', password = 'entrena123', name = 'Aaron'] = process.argv.slice(2)
const PROJECT = 'demo-alm-performance'

const signUp = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: email.toLowerCase(), password, returnSecureToken: true }),
})
const account = await signUp.json()
if (!signUp.ok) {
  console.error('No se pudo crear la cuenta:', account.error?.message ?? account)
  process.exit(1)
}

const url = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents/users/${account.localId}`
const res = await fetch(url, {
  method: 'PATCH',
  headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
  body: JSON.stringify({
    fields: {
      role: { stringValue: 'trainer' },
      displayName: { stringValue: name },
      email: { stringValue: email.toLowerCase() },
      createdAt: { timestampValue: new Date().toISOString() },
    },
  }),
})
if (!res.ok) {
  console.error('No se pudo guardar el rol de entrenador:', await res.text())
  process.exit(1)
}
console.log(`Entrenador creado en el emulador: ${email} / ${password}`)
